---
title: Virtual Machines and Containers
description: How applications are packaged and isolated — bare metal, hypervisors and virtual machines, containers with namespaces and cgroups, images and layers, Dockerfiles done well, registries, orchestration with Kubernetes, serverless, security and isolation trade-offs, and how to choose for a given system.
---

## The idea in one sentence

**A virtual machine pretends to be a whole computer, with its own operating system, running on shared hardware; a container is a lighter package that holds just an application and its dependencies and shares the host's operating system kernel — both let you run many isolated workloads on one physical machine and move them between machines easily.**

## A real-life picture: houses, flats and PG rooms

- **Bare metal** is an independent house: the whole building is yours, with no neighbours, but it is expensive and slow to get.
- **Virtual machines** are flats in an apartment building. Each flat has its own kitchen, bathroom and locks (its own operating system). The building's structure (the hardware) is shared, and the walls between flats are thick.
- **Containers** are rooms in a PG (paying guest) accommodation. Each room is private and has your things, but everyone shares the kitchen and plumbing (the host's kernel). Rooms are cheap and quick to move into, but the walls are thinner.

## Bare metal

The application runs directly on a physical server's operating system.

- ✔ Maximum performance, no virtualisation overhead, full hardware access (GPUs, special network cards).
- ✘ Slow to provision (days to weeks), often underused (a server at 10% CPU most of the day), and one bad app can affect everything on the machine.
- Still used for very large databases, high-frequency trading, some AI training clusters, and by cloud providers themselves.

## Virtual machines

A **hypervisor** divides one physical server into several **virtual machines (VMs)**, each with virtual CPUs, memory, disks and network cards, and each running its **own full operating system** (the guest OS).

```text
 ┌───────────── VM 1 ─────────────┐ ┌───────────── VM 2 ─────────────┐
 │ App A        App B             │ │ App C                          │
 │ Libraries                      │ │ Libraries                      │
 │ Guest OS (Ubuntu)              │ │ Guest OS (Windows Server)      │
 └────────────────────────────────┘ └────────────────────────────────┘
 ┌────────────────────────── Hypervisor (KVM, Xen, Hyper-V, VMware ESXi) ─────────────┐
 └────────────────────────────── Physical server hardware ───────────────────────────┘
```

- **Type 1 (bare-metal) hypervisors** run directly on hardware: KVM, Xen, VMware ESXi, Hyper-V. Clouds use these; an AWS EC2 or Google Compute Engine instance is a VM.
- **Type 2 (hosted) hypervisors** run on top of a normal operating system: VirtualBox and VMware Workstation, mostly for desktops.

Modern CPUs have hardware support for virtualisation (Intel VT-x, AMD-V), so the overhead is small.

**Strengths**

- **Strong isolation**: each VM has its own kernel; a crash or a compromise inside one VM rarely affects others.
- **Any operating system**: run Linux and Windows side by side.
- **Mature tooling**: snapshots, live migration between hosts, images (AMIs).

**Weaknesses**

- **Heavy**: each VM carries a full OS (gigabytes of disk, hundreds of MB of RAM) that must be patched and maintained.
- **Slower to start**: tens of seconds to minutes.
- **Lower density**: fewer workloads fit on one server.

## Containers

A **container** packages an application with its libraries and runtime, and runs it as an **isolated process on the host's kernel**. There is no guest OS.

```text
 ┌── Container 1 ──┐ ┌── Container 2 ──┐ ┌── Container 3 ──┐
 │ Django API      │ │ Celery worker   │ │ Nginx           │
 │ Python 3.12     │ │ Python 3.12     │ │ nginx libs      │
 └─────────────────┘ └─────────────────┘ └─────────────────┘
 ┌──────────────── Container runtime (containerd, CRI-O, Docker Engine) ────────────┐
 ┌──────────────────────────────── Host OS kernel (Linux) ─────────────────────────┐
 └─────────────────────────── Hardware (or a VM in the cloud) ─────────────────────┘
```

### How the isolation works (Linux)

Containers are not magic; they are ordinary processes, restricted by kernel features:

| Feature | What it isolates or limits |
| --- | --- |
| **Namespaces** | What a process can **see**: its own process IDs (PID), network interfaces and ports (NET), filesystem mounts (MNT), hostname (UTS), users (USER), shared memory (IPC) |
| **cgroups (control groups)** | What a process can **use**: CPU shares and limits, memory limits (exceed them and the process is killed: "OOMKilled"), disk I/O, number of processes |
| **Union / overlay filesystems** | Read-only image layers plus a thin writable layer per container |
| **Capabilities, seccomp, AppArmor/SELinux** | Which privileged operations and system calls are allowed |

Because a container is just a process, it **starts in milliseconds to seconds** and uses only the memory the app needs.

### Images and layers

A **container image** is a read-only template made of **layers**, each layer recording filesystem changes. A **container** is a running instance of an image, with a writable layer on top.

```dockerfile
FROM python:3.12-slim                               # layer: base OS files + Python
WORKDIR /app
COPY requirements.txt .                             # layer: the dependency list
RUN pip install --no-cache-dir -r requirements.txt  # layer: installed packages (cached until requirements change)
COPY . .                                            # layer: application code (changes often)
USER 1000                                           # do not run as root
EXPOSE 8000
CMD ["gunicorn", "config.wsgi", "--bind", "0.0.0.0:8000", "--workers", "4"]
```

Layers are **cached and shared**: ten images built on `python:3.12-slim` store that base layer once, and rebuilding after a code change reuses the dependency layer. That is why the order above (dependencies before code) matters.

### Good image practices

- **Small base images** (`-slim`, Alpine, distroless): faster pulls and fewer vulnerabilities.
- **Multi-stage builds**: compile in a "builder" stage, copy only the result into a minimal runtime image.
- **Run as a non-root user** and with a read-only filesystem where possible.
- **Pin versions** (base image tags or digests, dependency lockfiles) for reproducible builds.
- **No secrets in images**: they stay in the layers forever. Inject secrets at runtime.
- **One main process per container**; log to stdout/stderr.
- **Scan images** for known vulnerabilities (Trivy, Grype) in CI.
- **`.dockerignore`** to keep `.git`, `node_modules` and local files out of the image.

A multi-stage example for a React front end served by Nginx:

```dockerfile
FROM node:20-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /src/dist /usr/share/nginx/html     # only the built files; no Node, no source code
```

### Registries

Images are stored in **registries**: Docker Hub, GitHub Container Registry, Amazon ECR, Google Artifact Registry, or a self-hosted Harbor. CI builds an image, tags it (ideally with the Git commit SHA), pushes it, and deployments pull exactly that tag. "Build once, deploy the same image to staging and production" is one of the biggest benefits of containers.

## VMs vs containers

| | Virtual machines | Containers |
| --- | --- | --- |
| Isolation unit | Whole OS with its own kernel | Process sharing the host kernel |
| Isolation strength | Strong (hardware-level boundary) | Good, but weaker: a kernel vulnerability can affect all containers |
| Start time | Tens of seconds to minutes | Milliseconds to seconds |
| Size | Gigabytes | Megabytes to hundreds of MB |
| Density | Tens per host | Hundreds per host |
| OS flexibility | Any OS per VM | Same kernel family as the host (Linux containers need a Linux kernel) |
| Typical use | Isolating tenants, legacy apps, different OSes, the base layer of cloud servers | Packaging and deploying applications and microservices |

In practice they are **used together**: cloud providers give you VMs, and you run containers on those VMs. For stronger isolation of untrusted code, **micro-VMs** (AWS Firecracker, used by Lambda and Fargate) and **sandboxed runtimes** (gVisor, Kata Containers) combine VM-like isolation with container-like speed. This matters for running **learner code** safely on a coding platform: never run untrusted code in an ordinary container on a shared host without extra sandboxing, network restrictions and resource limits.

## Orchestration: running containers at scale

Running three containers by hand is easy. Running 300 across 20 machines, restarting failed ones, rolling out new versions and scaling with load needs an **orchestrator**. **Kubernetes** is the standard.

| Kubernetes object | What it does |
| --- | --- |
| **Pod** | One or more containers scheduled together, sharing a network address |
| **Deployment** | Keeps N replicas of a pod running; performs rolling updates and rollbacks |
| **Service** | A stable name and virtual IP in front of a set of pods ([service discovery](/notes/system-design/service-discovery/)) |
| **Ingress / Gateway** | HTTP routing from outside the cluster to Services |
| **ConfigMap / Secret** | Configuration and secrets injected into pods |
| **HorizontalPodAutoscaler** | Adds or removes replicas based on CPU, memory or custom metrics |
| **StatefulSet** | Pods with stable identities and their own storage (databases, brokers) |
| **Job / CronJob** | Run-to-completion and scheduled tasks |

A minimal Deployment:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: courses-api
spec:
  replicas: 3
  selector:
    matchLabels: { app: courses-api }
  template:
    metadata:
      labels: { app: courses-api }
    spec:
      containers:
        - name: api
          image: ghcr.io/example/courses-api:3f9c2e1        # the exact image built by CI
          ports: [{ containerPort: 8000 }]
          resources:
            requests: { cpu: "250m", memory: "256Mi" }   # what the scheduler reserves
            limits:   { memory: "512Mi" }                # killed (OOMKilled) above this
          readinessProbe:
            httpGet: { path: /healthz/ready, port: 8000 }
          livenessProbe:
            httpGet: { path: /healthz/live, port: 8000 }
          envFrom:
            - secretRef: { name: courses-api-secrets }
```

Kubernetes is powerful but complex. Simpler options for small teams: **Docker Compose** on one or a few VMs, managed container services (AWS ECS/Fargate, Google Cloud Run, Azure Container Apps), or a platform-as-a-service. Do not adopt Kubernetes just because large companies use it; adopt it when you have many services and the people to run it.

## Serverless functions

**Functions as a service** (AWS Lambda, Google Cloud Functions, Azure Functions, Cloudflare Workers) go one step further: you upload code, and the platform runs it per request or event, scaling from zero to thousands of instances and charging per invocation.

- ✔ No servers to manage; scale to zero; excellent for spiky, event-driven work (image thumbnails, webhooks, scheduled jobs).
- ✘ **Cold starts** (latency when a new instance starts), execution time limits, harder local testing and debugging, vendor lock-in, and cost that can exceed containers at steady high load.

## Choosing for a system

| Situation | Reasonable choice |
| --- | --- |
| Small team, one Django app, a worker, Redis and PostgreSQL | A VM (or two) running Docker Compose, with a managed database if the budget allows |
| Several services, autoscaling, frequent deployments | Managed containers (Cloud Run, ECS/Fargate) or managed Kubernetes |
| Many teams and services, platform team available | Kubernetes with GitOps, a service mesh if needed |
| Spiky, event-driven tasks | Serverless functions |
| Untrusted user code (online judges, coding labs) | Micro-VMs or sandboxed runtimes, with no network, strict CPU, memory and time limits |
| Strict tenant isolation or a special OS | Separate VMs |
| Maximum performance, special hardware | Bare metal or dedicated hosts |

## Common mistakes

- **Treating containers as VMs**: SSHing into them, patching them in place, storing data inside them. Containers are disposable; rebuild and redeploy instead, and keep state in volumes or external services.
- **Huge images** with build tools, caches and source code.
- **Running as root** and with privileged mode.
- **Secrets baked into images** or committed in Compose files.
- **No resource limits**, so one container starves others or the node.
- **Using the `latest` tag** in production, making deployments non-reproducible.
- **Assuming containers are a security boundary** strong enough for hostile code.
- **Adopting Kubernetes too early** for a small team.

## Interview questions to practise

**1. What is the difference between a VM and a container?**
A VM virtualises hardware and runs its own full OS kernel on a hypervisor — strong isolation, heavier and slower to start. A container is an isolated process sharing the host kernel, using namespaces and cgroups — lightweight, fast and dense, with weaker isolation.

**2. How do containers achieve isolation on Linux?**
Namespaces limit what a process can see (process IDs, network, mounts, hostname, users), cgroups limit what it can use (CPU, memory, I/O, process count), and capabilities, seccomp and AppArmor/SELinux limit privileged operations; overlay filesystems provide the image layers.

**3. Why are image layers important?**
Layers are cached and shared, so builds reuse unchanged steps and hosts store common base layers once. Ordering the Dockerfile so rarely changing steps (dependencies) come before frequently changing ones (code) makes builds and pulls fast.

**4. How would you safely run untrusted student code on a coding platform?**
In a strongly isolated sandbox — micro-VMs (Firecracker) or gVisor/Kata — with no network access, strict CPU, memory, process and time limits, a read-only filesystem except a scratch directory, a non-root user, and the sandbox destroyed after each run.

**5. When would you not use Kubernetes?**
For a small team with a few services, where Docker Compose on VMs or a managed container service gives most of the benefits without the operational complexity of running and securing a cluster.

## Key takeaways

- VMs virtualise hardware with their own OS; containers isolate processes on a shared kernel.
- Containers are fast, small and dense; VMs isolate more strongly; they are usually used together.
- Build small, non-root, pinned, secret-free images with layered caching and multi-stage builds.
- Orchestrators like Kubernetes run containers at scale; simpler managed options suit small teams.
- Untrusted code needs stronger sandboxes than ordinary containers.

**Next:** how users and apps prove who they are and what they may access — [OAuth 2.0 and OpenID Connect](/notes/system-design/oauth2-and-openid-connect/).
