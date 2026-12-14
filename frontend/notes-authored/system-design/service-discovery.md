---
title: Service Discovery
description: How services find each other when instances start, stop and move — the service registry, self-registration and third-party registration, client-side vs server-side discovery, DNS-based discovery and its caching problems, health checks, Kubernetes Services, Consul and etcd, and how a service mesh builds on discovery.
---

## The idea in one sentence

**Service discovery is the mechanism that lets one service find the current network addresses of the healthy instances of another service, automatically, even as instances are added, removed, restarted or moved to different machines.**

With one server, you could hard-code `payments.internal:8003`. With autoscaling containers that come and go every few minutes and get new IP addresses each time, hard-coded addresses break immediately.

## A real-life picture: the hospital switchboard

You need a cardiologist in a large hospital. You do not memorise which doctor sits in which room — doctors change shifts, go on leave, move rooms. You call the **switchboard**: "Connect me to cardiology." The switchboard knows who is on duty right now and which extension is free, and it connects you to a doctor who is actually available.

- The **switchboard's duty list** is the service registry.
- **Doctors signing in and out** is registration and deregistration.
- **Checking that a doctor is actually at their desk** is the health check.
- **"Cardiology"** is the stable service name; the doctors are its instances.

## Why it is needed

In a modern deployment:

- **Autoscaling** adds and removes instances with the load ([availability and scalability](/notes/system-design/availability-and-scalability/)).
- **Containers get new IPs** every time they restart or are rescheduled to another machine.
- **Deployments** replace every instance with a new one, gradually.
- **Failures** remove instances without warning.

So a caller needs to answer a question many times a minute: *"Where are the healthy instances of `payments` right now?"*

## The service registry

At the heart of discovery is a **registry**: a database of service names and their instances.

```text
 Service registry
 ┌──────────────┬───────────────────────────┬─────────┬──────────────────────┐
 │ service      │ instance address          │ status  │ metadata             │
 ├──────────────┼───────────────────────────┼─────────┼──────────────────────┤
 │ payments     │ 10.0.3.17:8000            │ healthy │ version=2.4, zone=a  │
 │ payments     │ 10.0.5.42:8000            │ healthy │ version=2.4, zone=b  │
 │ payments     │ 10.0.4.9:8000             │ failing │ version=2.5, zone=a  │
 │ courses      │ 10.0.3.88:8000            │ healthy │ version=7.1, zone=a  │
 └──────────────┴───────────────────────────┴─────────┴──────────────────────┘
```

Because every call depends on it, the registry must be **highly available and consistent enough**. Registries such as etcd, Consul and ZooKeeper replicate their data across 3 or 5 nodes using consensus protocols (Raft, ZAB), so they survive node failures ([CAP theorem](/notes/system-design/cap-theorem/)).

## How instances get into the registry

### Self-registration

Each instance registers itself on start-up, renews its registration with heartbeats, and deregisters on shutdown.

```text
 payments instance starts ──► "register payments at 10.0.3.17:8000, TTL 30 s"
                         ──► heartbeat every 10 s
                         ──► (crashes — heartbeats stop) → registry drops it after the TTL
```

- ✔ Simple; the instance knows its own address and readiness.
- ✘ Every service (in every language) must include registry client code.

### Third-party registration

A separate **registrar** watches the deployment platform and registers instances on their behalf. Kubernetes is the main example: it already knows every pod, its IP and its readiness, and keeps the service's endpoint list up to date automatically.

- ✔ Services contain no discovery code.
- ✘ Depends on the platform providing the information.

## How callers find instances

### Client-side discovery

The calling service queries the registry and chooses an instance itself, using its own load-balancing logic.

```text
 Course service ──(1) "where is payments?"──► Registry
                ◄─(2) [10.0.3.17, 10.0.5.42]──
                ──(3) call 10.0.5.42 directly (round robin / least requests)──► payments
```

- ✔ No extra network hop; smart choices (prefer the same zone, avoid slow instances).
- ✘ Discovery and load-balancing logic in every client library and language.
- Examples: Netflix Eureka with Ribbon (historic), gRPC client-side load balancing, Consul-aware clients.

### Server-side discovery

The caller sends requests to a **stable address** — a load balancer or proxy — which consults the registry and forwards the request.

```text
 Course service ──► payments.internal (load balancer / proxy) ──► one healthy payments instance
                                         ▲
                                   watches the registry
```

- ✔ Clients stay simple: they just call a name.
- ✘ An extra hop and another component to run and scale.
- Examples: AWS load balancers with target groups, Kubernetes Services (via kube-proxy), Nginx or Envoy configured from the registry.

| | Client-side | Server-side |
| --- | --- | --- |
| Who picks the instance | The caller | A load balancer or proxy |
| Extra network hop | No | Yes |
| Client complexity | Higher | Low |
| Language independence | Needs a library per language | Yes |
| Typical today | gRPC, service meshes (the sidecar is a "client") | Kubernetes Services, cloud load balancers |

## DNS-based discovery

The simplest discovery mechanism is DNS, which every program already uses ([DNS](/notes/system-design/dns/)):

- **A records**: `payments.internal` resolves to the IPs of the healthy instances.
- **SRV records**: also return ports, priorities and weights (`_http._tcp.payments.internal`).

DNS has well-known problems for fast-changing infrastructure:

- **Caching**: resolvers, operating systems and language runtimes cache answers, sometimes ignoring short TTLs. Old JVM settings famously cached DNS forever. Callers can keep sending traffic to instances that no longer exist.
- **Long-lived connections**: once a client opens a connection (HTTP/2, gRPC, database), it does not re-resolve DNS, so new instances get no traffic.
- **Limited health information**: plain DNS does not know whether an instance is healthy unless the DNS server is fed by health checks (Consul DNS and cloud private DNS can do this).

DNS works well for **stable names in front of load balancers**, which is exactly what Kubernetes does.

## Health checks: only route to healthy instances

Discovery must return **healthy** instances, not just running ones.

| Check | Question | Used for |
| --- | --- | --- |
| **Liveness** | Is the process alive, or stuck and in need of a restart? | Restarting broken instances |
| **Readiness** | Can it serve traffic right now (warmed up, connected to its database)? | Adding to or removing from the registry or load balancer |
| **Startup** | Has a slow-starting app finished starting? | Avoiding restarts during long start-ups |

A good readiness endpoint:

```python
from fastapi import FastAPI, Response

app = FastAPI()
shutting_down = False


@app.get("/healthz/live")
def live():
    return {"status": "ok"}                       # just "the process responds"


@app.get("/healthz/ready")
def ready(response: Response):
    if shutting_down or not database_reachable(timeout=0.2):
        response.status_code = 503                # take me out of rotation
        return {"status": "not ready"}
    return {"status": "ready"}
```

Be careful: if readiness fails whenever a **shared** dependency is down, every instance becomes "not ready" at once, and the load balancer has nowhere to send traffic. Readiness should reflect whether *this instance* can serve, not whether the whole world is healthy.

## Graceful shutdown: leaving the registry cleanly

During a deployment, an instance should not disappear while requests are still in flight:

1. Receive the stop signal (`SIGTERM`).
2. **Fail readiness**, so the registry or load balancer stops sending new requests (wait a few seconds for this to spread).
3. **Finish in-flight requests** (drain), with a time limit.
4. Close connections and exit.

Skipping step 2 causes a burst of errors on every deployment — a very common source of "random 502s".

## Kubernetes service discovery

Kubernetes has discovery built in, and it is what most teams use today:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: payments
  namespace: learning
spec:
  selector:
    app: payments            # every pod labelled app=payments is an instance
  ports:
    - port: 80               # the stable port callers use
      targetPort: 8000       # the container port
```

- Pods with the label `app: payments` that pass their **readiness probe** are added to the Service's **EndpointSlices** automatically.
- The Service gets a stable virtual IP and a DNS name: `payments.learning.svc.cluster.local` (or just `payments` within the same namespace).
- `kube-proxy` (or an eBPF data plane such as Cilium) spreads connections across ready pods.
- **Headless Services** (`clusterIP: None`) return the pod IPs directly through DNS, for client-side load balancing or stateful systems such as databases.

Note: kube-proxy balances **connections**, not requests. With long-lived HTTP/2 or gRPC connections, use client-side load balancing over a headless Service, or a service mesh, or one pod receives all the traffic.

## Registries you will hear about

| Tool | What it is | Notes |
| --- | --- | --- |
| **Kubernetes Services + CoreDNS** | Built-in discovery for pods | Default choice on Kubernetes |
| **Consul** (HashiCorp) | Registry with health checks, DNS and HTTP APIs, key-value store, service mesh | Works across VMs, containers and multiple data centres |
| **etcd** | Strongly consistent key-value store (Raft) | Kubernetes' own brain; used as a building block |
| **ZooKeeper** | Coordination service | Older systems (Hadoop, older Kafka versions) |
| **Eureka** | Netflix's AP-style registry | Favours availability; common in older Spring Cloud setups |
| **Cloud registries** (AWS Cloud Map, ECS service discovery) | Managed registries with DNS and API | For cloud-native deployments outside Kubernetes |

Consistency trade-off: Eureka chose **availability** (during a partition, clients may see stale instance lists, which is acceptable because clients retry on another instance), while etcd and ZooKeeper choose **consistency**. For discovery, slightly stale data is usually tolerable; being unable to discover anything is not.

## Service mesh: discovery plus much more

A **service mesh** (Istio, Linkerd, Consul Connect, Cilium) puts a proxy beside every instance (a sidecar) or on every node. The control plane pushes discovery data to all the proxies, and the proxies handle:

- discovery and per-request load balancing (including HTTP/2 and gRPC),
- retries, timeouts and outlier ejection (circuit breaking) ([circuit breaker](/notes/system-design/circuit-breaker/)),
- mutual TLS between services and identity-based authorisation (Module 8),
- metrics and tracing for every call,
- traffic splitting for canary releases.

It moves this logic out of application code, at the cost of extra moving parts, some latency, and operational complexity. Small systems usually do not need one.

## Common mistakes

- **Hard-coded IP addresses** in configuration files.
- **No readiness checks**, so traffic reaches instances that are still starting or are broken.
- **Readiness tied to shared dependencies**, removing every instance at once.
- **No graceful shutdown**, causing errors on every deployment.
- **Ignoring DNS caching** and long-lived connections, so new instances get no traffic.
- **A registry without redundancy**, making it a single point of failure.
- **Connection-level balancing for gRPC**, sending all traffic to one pod.

## Interview questions to practise

**1. Why is service discovery needed?**
Instances are created, destroyed and moved constantly by autoscaling, deployments and failures, and they get new addresses. Callers need an automatic, current list of healthy instances behind a stable service name instead of hard-coded addresses.

**2. Client-side vs server-side discovery?**
In client-side discovery, the caller queries the registry and chooses an instance, which saves a hop and allows smart choices but needs a library in every language. In server-side discovery, the caller calls a stable load balancer or proxy that consults the registry, which keeps clients simple at the cost of an extra hop and component.

**3. What are the drawbacks of DNS-based discovery?**
Caching at many layers can keep stale addresses, long-lived connections never re-resolve, and plain DNS has no health awareness. It works best for stable names pointing at load balancers or with health-checked DNS servers.

**4. Liveness vs readiness probes?**
Liveness asks whether the process should be restarted; readiness asks whether it should receive traffic now. A failing readiness check removes the instance from discovery without restarting it — used during warm-up, overload and shutdown.

**5. How does Kubernetes implement service discovery?**
A Service selects pods by label; ready pods are tracked in EndpointSlices; the Service gets a stable virtual IP and DNS name via CoreDNS; kube-proxy or an eBPF data plane spreads connections across ready pods. Headless Services expose pod IPs directly.

## Key takeaways

- Service discovery maps stable service names to the current healthy instances.
- Instances register themselves or are registered by the platform; health checks keep the list honest.
- Client-side discovery saves a hop; server-side discovery keeps clients simple.
- DNS is universal but cache-prone; Kubernetes combines DNS with stable virtual IPs.
- Use readiness checks and graceful shutdown so deployments do not cause errors; a mesh adds per-request balancing, security and telemetry.

**Next:** how to define and measure "reliable enough" — [SLA, SLO and SLI](/notes/system-design/sla-slo-sli/).
