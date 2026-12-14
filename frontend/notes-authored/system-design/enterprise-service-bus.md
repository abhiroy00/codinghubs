---
title: Enterprise Service Bus
description: What an enterprise service bus is and what it does — routing, transformation, protocol bridging and orchestration — the SOA era it came from, why "smart pipes" fell out of favour, how it compares with API gateways, message brokers and service meshes, and where integration hubs still make sense today.
---

## The idea in one sentence

**An enterprise service bus (ESB) is a central piece of middleware that connects many different applications, receiving their messages and routing, transforming and translating them so that systems with different formats and protocols can work together without connecting to each other directly.**

It belongs to the era of **service-oriented architecture (SOA)** in the 2000s, and it is still found in banks, insurers, telecoms, government and large manufacturers. Understanding it explains why microservices moved to "smart endpoints and dumb pipes" — and when a central integration hub is still the right answer.

## A real-life picture: the translator at an international meeting

A company in Pune buys parts from Japan, sells to Germany and banks in India. Each partner speaks a different language and uses different forms. Instead of every department learning every language, the company hires **one central translation and courier office**:

- every department hands its documents to the office,
- the office **translates** them into the recipient's language and format,
- decides **who** should receive each document,
- sends it by the right **channel** (email, fax, courier),
- keeps a **record** of everything sent.

Departments only need to talk to the office. That office is the ESB. It is extremely convenient — until the office becomes overloaded, every change waits for the office staff, and nobody remembers why a document is routed the way it is.

## The problem: point-to-point integration

A large organisation might have an ERP (SAP), a CRM (Salesforce), a billing system, an HR system, a warehouse system, a mainframe and dozens of custom applications — each with its own data formats and protocols (SOAP, REST, files over FTP, message queues, database tables).

Connecting each pair directly:

```text
     CRM ─────── Billing
      │ ╲       ╱  │
      │   ╲   ╱    │
      │    ╱ ╲     │
     ERP ─────── Warehouse          n systems → up to n(n−1)/2 connections
      │  ╲     ╱   │                10 systems → 45 custom integrations
      │    HR      │
   Mainframe ──────┘
```

Every connection has its own code, its own format conversion and its own failure handling. This "spaghetti integration" becomes impossible to change: replacing the billing system means rewriting every integration that touches it.

## The ESB solution: hub and spoke

```text
    CRM      ERP      Billing     HR      Warehouse    Mainframe
     │        │          │        │           │            │
  [adapter][adapter] [adapter][adapter]  [adapter]    [adapter]
     │        │          │        │           │            │
 ════╪════════╪══════════╪════════╪═══════════╪════════════╪════  Enterprise Service Bus
     routing · transformation · protocol bridging · orchestration · security · monitoring
```

Each system connects **once** to the bus through an **adapter** (connector). The bus does the rest. Replacing the billing system now means changing one adapter and a few mappings.

## What an ESB does

| Capability | What it means | Example |
| --- | --- | --- |
| **Routing** | Decide where a message goes, based on content or rules (content-based routing) | Orders above ₹10 lakh go to the approval system; others go straight to the ERP |
| **Transformation** | Convert data formats and structures | CRM JSON customer → ERP XML/IDoc customer; field `cust_name` → `CustomerName` |
| **Protocol bridging** | Connect systems speaking different protocols | Receive REST, send SOAP; read a file from SFTP, publish to a JMS queue |
| **Message enrichment** | Add data from other sources | Look up the customer's credit limit and add it to the order |
| **Orchestration** | Run multi-step processes across systems | "New employee": create HR record → create email account → assign laptop → notify manager |
| **Reliable messaging** | Queues, retries, guaranteed delivery, dead letters | Hold invoices until the ERP is back from maintenance |
| **Security** | Central authentication, authorisation, encryption | Only the billing system may call "issue refund" |
| **Monitoring and auditing** | Track every message across the enterprise | "Where is purchase order 4471?" |
| **Service registry** | Catalogue of available services and their contracts | Discover the "get customer" service |

These patterns were catalogued in the influential book *Enterprise Integration Patterns* (Hohpe and Woolf): content-based router, message translator, splitter, aggregator, scatter-gather, dead-letter channel and many more. The vocabulary is still used today in tools such as Apache Camel.

Well-known products: MuleSoft Anypoint, IBM App Connect (formerly Integration Bus), Oracle Service Bus, TIBCO BusinessWorks, WSO2 Enterprise Integrator, Apache ServiceMix and Camel, Microsoft BizTalk (and its cloud successor, Azure Logic Apps).

## SOA: the context the ESB came from

Service-oriented architecture (SOA) proposed building enterprise systems as **reusable services** with formal contracts, typically SOAP web services described in WSDL, and connecting them through the ESB. Ideas from SOA that survive today: services with clear contracts, loose coupling, reuse of business capabilities.

What went wrong in many SOA projects:

- The ESB became a **central bottleneck team**: every change to any integration needed the ESB team.
- **Business logic leaked into the bus** — routing rules, transformations and orchestrations encoded important business decisions in a proprietary tool few people understood.
- **The bus became a single point of failure and a performance bottleneck.**
- **Heavyweight standards** (the WS-* stack) and expensive licences slowed teams down.
- Services were designed for theoretical reuse rather than real team ownership.

## Smart pipes vs smart endpoints

Microservices explicitly reacted against the ESB with the principle **"smart endpoints and dumb pipes"**:

| | ESB style ("smart pipes") | Microservices style ("smart endpoints, dumb pipes") |
| --- | --- | --- |
| Where logic lives | In the bus: routing, transformation, orchestration | In the services; the network only carries messages |
| Pipes | Feature-rich central middleware | Simple HTTP or a lightweight message broker |
| Ownership | Central integration team | Each service team owns its integration |
| Changing an integration | Change the bus (central queue of requests) | Change your own service and deploy it |
| Failure | Bus problems affect everything | Failures more isolated |
| Contracts | Often canonical enterprise-wide data models | Each service publishes its own API and events |

A key lesson concerns the **canonical data model**: ESBs often enforced one enterprise-wide "Customer" format that every system had to map to. Agreeing on and changing it across a large organisation was slow. Microservices favour bounded contexts — each service its own model, translating at its edges ([monoliths and microservices](/notes/system-design/monoliths-and-microservices/)).

## How the ESB compares with today's tools

Several modern components each take over **part** of what the ESB did — without centralising business logic:

| Tool | Takes over from the ESB | Does not do |
| --- | --- | --- |
| **Message broker** (Kafka, RabbitMQ) | Reliable asynchronous delivery, publish–subscribe, buffering | Transformation and business orchestration (by design) |
| **API gateway** | Single entry point for external clients: routing, authentication, rate limiting, request shaping | Deep business transformations or long-running workflows |
| **Service mesh** (Istio, Linkerd) | Service-to-service traffic: mTLS, retries, timeouts, traffic splitting, telemetry — as infrastructure | Message transformation or business routing |
| **Workflow engine** (Temporal, Camunda, Step Functions) | Orchestration of multi-step processes with durable state | Protocol bridging for legacy systems |
| **iPaaS** (MuleSoft, Boomi, Workato, Azure Logic Apps) | Connectors and mappings to SaaS and legacy systems, managed in the cloud | — this is essentially the ESB's modern, cloud-hosted descendant |
| **CDC and stream processing** (Debezium, Kafka Connect, Flink) | Moving and transforming data between systems | Synchronous request handling |

## When an ESB or integration hub still makes sense

Despite its reputation, a central integration layer is often the **right** choice when:

- you integrate **many packaged and legacy systems** you cannot change — SAP, mainframes, old SOAP services, file-based partner exchanges,
- formats and protocols are genuinely heterogeneous (EDI, XML, fixed-width files, SFTP, AS2, message queues),
- a central team must provide **compliance, auditing and monitoring** of all data flows (banks, healthcare, government),
- you connect **SaaS applications** (CRM, HR, accounting) where you only control configuration, not code.

The key is to keep the hub for **integration** — moving and translating data — and keep **business decisions** in the owning applications.

## A small taste: an integration route in code

Modern integration frameworks express ESB patterns as code. A content-based router and translator in Python (the idea, not a specific product):

```python
import json
import xml.etree.ElementTree as ET


def to_erp_xml(order: dict) -> str:
    """Message translator: CRM JSON order → ERP XML format."""
    root = ET.Element("SalesOrder")
    ET.SubElement(root, "CustomerNumber").text = str(order["customer_id"])
    ET.SubElement(root, "TotalAmount", currency="INR").text = f'{order["total_paise"] / 100:.2f}'
    lines = ET.SubElement(root, "Lines")
    for item in order["items"]:
        line = ET.SubElement(lines, "Line")
        ET.SubElement(line, "Material").text = item["sku"]
        ET.SubElement(line, "Quantity").text = str(item["qty"])
    return ET.tostring(root, encoding="unicode")


def route(order: dict, send) -> None:
    """Content-based router: high-value orders go to approval first."""
    if order["total_paise"] >= 10_00_000_00:          # ₹10 lakh
        send("queue:order-approvals", json.dumps(order))
    else:
        send("sftp:erp/inbound", to_erp_xml(order))
```

Every integration route like this is simple on its own. ESBs became painful when there were thousands of them, owned centrally and encoding business policy (like the ₹10 lakh approval rule) that the business teams could not see or change.

## Common mistakes

- **Putting business logic in the bus** — pricing, approval and eligibility rules hidden in mappings.
- **One central team owning all integrations**, creating a bottleneck for every project.
- **A single shared bus without redundancy**, so one outage stops the whole enterprise.
- **Forcing one canonical data model on every system.**
- **Recreating an ESB inside a "microservices" platform** — for example, a central "integration service" through which every service must talk, or an API gateway full of business transformations.
- **Throwing away a working integration hub** for legacy systems just because ESBs are unfashionable.

## Interview questions to practise

**1. What is an enterprise service bus?**
Central integration middleware that connects many applications through adapters and provides routing, message transformation, protocol bridging, orchestration, reliable messaging, security and monitoring, replacing point-to-point integrations with hub-and-spoke.

**2. Why did microservices move away from ESBs?**
ESBs centralised logic and ownership: business rules leaked into the bus, a central team became a bottleneck, the bus was a single point of failure and scaling limit, and canonical data models were slow to change. Microservices prefer smart endpoints and dumb pipes — teams own their logic and integration, and the network just carries messages.

**3. How does an ESB differ from an API gateway?**
An API gateway is the entry point for external clients into a set of services — routing, authentication, rate limiting and light request shaping. An ESB is internal integration middleware between many applications, with heavy transformation, protocol bridging and orchestration.

**4. How does an ESB differ from a message broker like Kafka?**
A broker delivers messages reliably and lets producers and consumers stay decoupled, but deliberately does not transform messages or run business routing. An ESB adds transformation, content-based routing, orchestration and adapters on top of messaging.

**5. When would you still recommend an integration hub?**
When integrating many packaged, SaaS or legacy systems you cannot modify, with diverse formats and protocols, and with central audit and compliance needs — provided the hub handles integration and translation while business decisions stay in the owning systems.

## Key takeaways

- An ESB is a central hub that routes, transforms and bridges messages between many systems.
- It replaced point-to-point spaghetti, but often became a bottleneck full of hidden business logic.
- Microservices favour smart endpoints and dumb pipes; brokers, gateways, meshes and workflow engines each take over part of the ESB's job.
- Integration hubs (today often iPaaS) still fit legacy, SaaS and heavily regulated environments.
- Keep business rules in applications, not in the pipes.

**Next:** put the module into practice — split a monolith into services with the strangler fig pattern in the [Module 5 lab](/notes/system-design/lab-monolith-to-services/).
