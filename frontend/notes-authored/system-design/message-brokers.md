---
title: Message Brokers
description: What a message broker is and how it works inside — producers, consumers, acknowledgements, persistence, queue-based brokers like RabbitMQ vs log-based brokers like Kafka, partitions and consumer groups, delivery guarantees, back-pressure, and how to choose and operate one.
---

## The idea in one sentence

**A message broker is a server that sits between applications, accepts messages from producers, stores them safely, and delivers them to consumers — so that the sender and receiver do not need to be online at the same time, know each other's address, or work at the same speed.**

In Module 5 we used events and an outbox to decouple services ([event-driven architecture](/notes/system-design/event-driven-architecture/)). The broker is the piece of infrastructure that makes that decoupling real.

## A real-life picture: the post office

You drop a letter at the post office. You do not need to know whether your friend is at home, you do not wait at their door, and if they are away for a week, the post office keeps the letter. The post office:

- **accepts** the letter (and gives you a receipt),
- **stores** it safely,
- **routes** it to the right town and the right address,
- **delivers** it when the receiver can take it,
- and can handle a festival rush by letting letters pile up for a while instead of turning people away.

A broker does the same for messages between programs.

## Why not just call the other service directly?

| Direct call (HTTP/gRPC) | Through a broker |
| --- | --- |
| Both sides must be up at the same moment | Producer works even if the consumer is down; messages wait |
| Caller waits for the work to finish | Caller hands over the message and continues |
| A traffic spike hits the receiver immediately | The broker absorbs the spike; consumers work at their own pace |
| One receiver per call | One message can reach many consumers |
| Caller must know where the receiver is | Both only know the broker and a queue or topic name |
| Retries are the caller's problem | Broker redelivers unacknowledged messages |

The broker gives you **temporal decoupling** (not at the same time), **location decoupling** (no addresses) and **load levelling** (absorb bursts).

## The vocabulary

| Term | Meaning |
| --- | --- |
| **Producer / publisher** | Sends messages |
| **Consumer / subscriber** | Receives and processes messages |
| **Message** | A payload (bytes: JSON, Avro, Protobuf) plus headers/metadata (ID, type, timestamp, correlation ID) |
| **Queue** | A buffer where messages wait for consumers; each message goes to one consumer |
| **Topic** | A named channel; messages published to it can reach many subscribers |
| **Exchange** (RabbitMQ) | A router that receives messages and decides which queues they go to |
| **Partition** (Kafka) | One ordered, append-only slice of a topic; the unit of parallelism and ordering |
| **Offset** | A message's position in a partition |
| **Consumer group** | A set of consumers sharing the work of one subscription |
| **Ack (acknowledgement)** | The consumer's signal "I have finished with this message" |
| **Dead-letter queue (DLQ)** | Where messages go after failing too many times |
| **Retention** | How long the broker keeps messages |

## What happens to one message

```text
 Producer                   Broker                                Consumer
    │  1. publish(msg)        │                                       │
    │ ──────────────────────► │ 2. write to disk / replicate          │
    │ ◄────────────────────── │ 3. confirm to producer ("stored")     │
    │                         │ 4. deliver ─────────────────────────► │
    │                         │                                       │ 5. process
    │                         │ ◄──────────────────────── 6. ack ──── │
    │                         │ 7. mark done (delete or advance offset)│
```

Two acknowledgements matter:

- **Producer confirms** (step 3): the producer should only treat the message as sent once the broker confirms it is safely stored — otherwise a broker crash can lose it.
- **Consumer acks** (step 6): the consumer should ack **after** processing. If it crashes before acking, the broker redelivers the message to another consumer. Acking before processing risks losing the message if the consumer crashes mid-work.

## Two families of broker

### 1. Queue-based brokers (RabbitMQ, ActiveMQ, Amazon SQS)

The broker tracks each message individually. Once a consumer acks a message, it is **removed**.

```text
 Producer ──► [ m5 m4 m3 m2 m1 ] ──► Consumer A gets m1
                                 ──► Consumer B gets m2     (competing consumers)
                                 ──► Consumer A gets m3 …
```

- **Smart broker, simple consumers**: the broker handles routing, per-message acks, redelivery, priorities, delayed messages and dead-lettering.
- Great for **task distribution** — "resize this image", "send this email" — where each job must be done once by someone.
- Messages are not kept after processing, so you **cannot replay** history.
- Ordering is per queue, but with several consumers working in parallel, messages may *finish* out of order.

**RabbitMQ routing with exchanges:**

| Exchange type | Routes a message to | Example |
| --- | --- | --- |
| **Direct** | Queues whose binding key equals the routing key | `routing_key="email"` → email queue |
| **Topic** | Queues whose binding pattern matches (`*` one word, `#` many words) | `order.*.paid` matches `order.india.paid` |
| **Fanout** | Every bound queue, ignoring keys | Broadcast "cache invalidated" to all services |
| **Headers** | Queues matching message header values | Route by `format=pdf` |

### 2. Log-based brokers (Apache Kafka, Redpanda, Apache Pulsar, Amazon Kinesis, Redis Streams)

The broker appends messages to a **durable, ordered log** and **keeps them** for a retention period (hours, days, forever) whether or not anyone has read them. Consumers track their own position (offset).

```text
 Topic "enrolments", partition 0:
 offset:   0    1    2    3    4    5    6    7
         [ e0 | e1 | e2 | e3 | e4 | e5 | e6 | e7 ]  ◄── producers append here
                     ▲                   ▲
          analytics group at 2    notification group at 6
```

- **Simple broker, smarter consumers**: the broker just stores and serves the log very efficiently (sequential disk I/O, batching, zero-copy transfer).
- **Many independent consumer groups** read the same data at their own pace without affecting each other.
- **Replay**: reset a group's offset to reprocess history — rebuild a search index, fix a bug, backfill a new service.
- **Massive throughput**: hundreds of thousands to millions of messages per second on a cluster.
- Ordering is guaranteed **within a partition**.

## Partitions and consumer groups (Kafka model)

A topic is split into **partitions** spread across brokers. The producer picks a partition by hashing the message **key**:

```text
 key "student-5012" → hash → partition 1   (all events for this student, in order)

 Topic "enrolments" (3 partitions)          Consumer group "notification-service"
   partition 0  ───────────────────────────► consumer A
   partition 1  ───────────────────────────► consumer B
   partition 2  ───────────────────────────► consumer C
```

Rules to remember:

1. **Within a group, each partition is read by exactly one consumer.** That is how ordering per partition is preserved.
2. **Maximum parallelism of a group = number of partitions.** With 3 partitions, a 4th consumer sits idle. Choose partition counts with growth in mind (adding partitions later changes which partition a key maps to).
3. **Different groups are independent.** The analytics group and the notification group each get every message.
4. **Rebalancing:** when a consumer joins or dies, partitions are reassigned among the group's members.
5. **Hot partitions:** if one key is very busy (a celebrity's posts), its partition becomes a bottleneck — the same problem as hot shards in [sharding](/notes/system-design/sharding-and-consistent-hashing/).

## Durability and replication

A broker that loses messages is worse than useless. Production setups:

- **Persist to disk** (RabbitMQ durable queues with persistent messages; Kafka always writes to disk).
- **Replicate** across brokers: Kafka keeps each partition on several brokers (replication factor 3), one being the leader. RabbitMQ uses **quorum queues** replicated with the Raft protocol.
- **Wait for replicas before confirming**: in Kafka, producer setting `acks=all` with topic setting `min.insync.replicas=2` means a write is confirmed only once at least two replicas have it.

The trade-off is the classic one: waiting for more replicas costs latency but protects against data loss ([PACELC](/notes/system-design/pacelc-theorem/)).

## Delivery guarantees

| Guarantee | How it arises | Consequence |
| --- | --- | --- |
| **At most once** | Ack/commit before processing, no retries | Fast, may lose messages — fine for metrics samples |
| **At least once** | Ack after processing, redeliver on failure | No loss, but duplicates — the usual default |
| **Exactly once (effectively)** | At-least-once + idempotent processing, or broker transactions within one system | Kafka's idempotent producer and transactions give exactly-once *within Kafka* (read-process-write between topics); side effects outside still need idempotency |

The practical recipe, again: **at-least-once delivery + idempotent consumers** ([event-driven architecture](/notes/system-design/event-driven-architecture/)).

## A taste of both in Python

RabbitMQ (with the `pika` library), a work queue:

```python
import json
import pika

connection = pika.BlockingConnection(pika.ConnectionParameters("localhost"))
channel = connection.channel()
channel.queue_declare(queue="certificates", durable=True)          # survives broker restarts
channel.confirm_delivery()                                          # wait for the broker to confirm stores

channel.basic_publish(
    exchange="",
    routing_key="certificates",
    body=json.dumps({"enrolment_id": 88123}),
    properties=pika.BasicProperties(delivery_mode=pika.DeliveryMode.Persistent),
)


def on_message(ch, method, properties, body):
    job = json.loads(body)
    generate_certificate(job["enrolment_id"])                       # must be idempotent
    ch.basic_ack(delivery_tag=method.delivery_tag)                  # ack only after the work is done


channel.basic_qos(prefetch_count=10)                                # at most 10 unacked messages per consumer
channel.basic_consume(queue="certificates", on_message_callback=on_message)
channel.start_consuming()
```

Kafka (with `confluent-kafka`), keyed events and manual offset commits:

```python
import json
from confluent_kafka import Consumer, Producer

producer = Producer({"bootstrap.servers": "localhost:9092", "acks": "all", "enable.idempotence": True})
producer.produce("enrolments", key="student-5012",
                 value=json.dumps({"type": "StudentEnrolled", "course_id": 17}))
producer.flush()                                                    # wait for delivery confirmations

consumer = Consumer({
    "bootstrap.servers": "localhost:9092",
    "group.id": "notification-service",
    "auto.offset.reset": "earliest",
    "enable.auto.commit": False,                                    # commit only after processing
})
consumer.subscribe(["enrolments"])
while True:
    message = consumer.poll(1.0)
    if message is None or message.error():
        continue
    handle(json.loads(message.value()))                             # idempotent handler
    consumer.commit(message=message)
```

## Back-pressure: when consumers cannot keep up

If producers send faster than consumers process, messages pile up. Signs and responses:

- **Monitor queue depth / consumer lag** — the most important broker metric. Alert when it grows steadily.
- **Scale consumers** (up to the partition count for Kafka; freely for queues).
- **Prefetch limits** (RabbitMQ `basic_qos`) so one slow consumer does not hoard thousands of messages.
- **Bounded queues** with a policy (reject new messages, drop oldest, or block producers) so the broker itself does not run out of memory or disk.
- **Shed or degrade** non-essential work under extreme load.

## Choosing a broker

| Need | Good choices |
| --- | --- |
| Background jobs, task queues, complex routing, per-message retries and delays | RabbitMQ, Amazon SQS, Celery on Redis/RabbitMQ |
| High-throughput event streams, many consumer groups, replay, stream processing | Kafka, Redpanda, Pulsar, Kinesis |
| Already running Redis, modest volume, simple streams | Redis Streams |
| Fully managed, minimal operations | SQS/SNS, Google Pub/Sub, Azure Service Bus, Confluent Cloud |
| Lightweight, very low latency messaging and request-reply | NATS (with JetStream for persistence) |

Cost and operations matter: a self-managed Kafka cluster needs real expertise (partitions, replication, upgrades, disk). For a small team, a managed service or a simpler broker you already run is often the better choice.

## Operating a broker

- **Monitor**: lag/depth per consumer group, publish and consume rates, broker disk and memory, under-replicated partitions, DLQ size.
- **Set retention deliberately**: long enough for consumers to recover from an outage and for replays you need.
- **Version message schemas** and use a schema registry for shared topics.
- **Secure it**: TLS, authentication, per-topic permissions (who may publish, who may consume).
- **Plan capacity**: partitions, disk for retention × throughput, network.
- **Test failure**: kill a broker node and a consumer; check nothing is lost and lag recovers.

## Common mistakes

- **Acking before processing** — messages lost when a consumer crashes.
- **Assuming exactly-once** and writing non-idempotent consumers.
- **Too few partitions**, capping consumer parallelism; or far too many, overloading the cluster.
- **No message keys**, losing per-entity ordering.
- **Ignoring lag** until users notice that emails arrive hours late.
- **Using the broker as a database** for queries — it is for moving data, not searching it.
- **Huge messages** (videos, PDFs) inside the broker — store the file in object storage and send a reference.
- **No dead-letter handling**, so a poison message blocks a queue or partition.

## Interview questions to practise

**1. Why put a message broker between two services?**
It decouples them in time (the consumer can be down), location (no addresses) and speed (the broker absorbs bursts), enables one-to-many delivery, and gives reliable redelivery. The cost is eventual consistency, extra infrastructure and duplicate handling.

**2. RabbitMQ vs Kafka — what is the core difference?**
RabbitMQ is a queue-based broker: it routes and tracks individual messages and deletes them once acknowledged — ideal for task distribution and flexible routing. Kafka is a distributed log: it appends messages to partitions and retains them, consumers track offsets, many groups read independently and can replay — ideal for high-throughput event streams.

**3. How does Kafka guarantee ordering, and what limits consumer parallelism?**
Ordering is guaranteed within a partition; messages with the same key go to the same partition. In a consumer group, each partition is consumed by one consumer, so the number of partitions caps the group's parallelism.

**4. How do you avoid losing messages?**
Persist and replicate messages in the broker (durable queues, replication factor 3, `acks=all` with `min.insync.replicas`), have producers wait for confirms, and have consumers ack only after successful processing. Combine with idempotent consumers to handle the resulting redeliveries.

**5. Consumer lag is growing. What do you do?**
Find out why: a slow dependency, errors causing retries, a poison message, or plain volume. Scale consumers (up to the partition count), fix or dead-letter failing messages, batch work, optimise the handler, and add partitions if throughput needs more parallelism.

## Key takeaways

- A broker stores and forwards messages, decoupling producers and consumers in time, location and speed.
- Queue brokers (RabbitMQ, SQS) route and delete individual messages — great for tasks.
- Log brokers (Kafka) retain ordered partitions — great for streams, many consumers and replay.
- Confirm on publish, ack after processing, replicate, and design idempotent consumers.
- Watch lag, use keys for ordering, size partitions for parallelism, and dead-letter poison messages.

**Next:** a closer look at the simplest and most common pattern — [message queues](/notes/system-design/message-queues/).
