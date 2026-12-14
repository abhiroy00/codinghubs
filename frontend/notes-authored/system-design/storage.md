---
title: Storage
description: Where data physically lives — HDD, SSD and NVMe, RAID levels, block vs file vs object storage, storage tiers and lifecycle rules, and how to choose storage for uploads, databases and backups.
---

## The idea in one sentence

**Storage is where a system keeps data that must survive restarts — and choosing the right kind (block, file or object storage, on the right disks, with the right redundancy) decides how fast, safe and affordable that data is.**

Databases, caches and queues are covered in their own modules. This note is about the layer underneath them: disks, RAID, and the three families of storage you will use in every cloud design.

## A real-life picture: three ways to store things

- **Block storage is a private locker.** It is attached to one person (one server). You can organise its inside however you like, and access is very fast — but only you can open it.
- **File storage is a shared office cabinet.** Folders and files, organised in a hierarchy, and the whole team can open it at the same time.
- **Object storage is a huge warehouse with a ticket system.** You hand over a box and get a ticket (a key). You cannot rearrange the inside of a box — you replace the whole box — but the warehouse holds almost unlimited boxes, very cheaply, and anyone with permission can collect one by ticket from anywhere.

## The physical layer: HDD, SSD and NVMe

| | HDD (hard disk) | SATA SSD | NVMe SSD |
| --- | --- | --- | --- |
| How it works | Spinning platters, moving head | Flash memory over an older interface | Flash memory directly on the PCIe bus |
| Random read latency | ~5–10 ms | ~0.1 ms | ~0.02–0.1 ms |
| Random IOPS (rough) | ~100–200 | tens of thousands | hundreds of thousands or more |
| Sequential throughput | ~100–250 MB/s | ~500 MB/s | several GB/s |
| Cost per GB | Lowest | Higher | Higher still |
| Good for | Large sequential data, archives, backups | General servers | Databases, search indexes, anything random-access heavy |

Key terms:

- **IOPS** — input/output operations per second: how many small reads/writes a disk can do. Databases care most about this.
- **Throughput** — megabytes per second: matters for large sequential reads and writes (logs, video, backups).
- **Latency** — how long one operation takes.

The jump from HDD to SSD is roughly **100× in random-access speed**. That is why databases moved to SSDs and why "disk seek" numbers from old textbooks no longer describe modern servers.

## RAID: combining disks for speed and safety

**RAID** (Redundant Array of Independent Disks) combines several physical disks into one logical disk.

| Level | How it works | Usable capacity (n disks) | Survives | Read/write performance | Typical use |
| --- | --- | --- | --- | --- | --- |
| **RAID 0** — striping | Data split across disks | n (100%) | **No** disk failure | Fastest | Scratch space, caches you can rebuild |
| **RAID 1** — mirroring | Every disk has a full copy | 1 disk's worth (50% with 2) | All but one disk | Fast reads, normal writes | OS disks, small databases |
| **RAID 5** — striping + parity | Parity spread across disks | n − 1 | 1 disk | Good reads, slower writes (parity) | General storage (less common on big modern disks) |
| **RAID 6** — double parity | Two parity blocks | n − 2 | 2 disks | Good reads, slower writes | Large arrays of big disks |
| **RAID 10** — mirrors, then striped | Pairs of mirrors, striped together | n ÷ 2 | 1 disk per mirror pair | Fast reads and writes | Busy databases |

**Parity** is extra information calculated from the data (using XOR) that lets the array rebuild a lost disk's contents from the remaining ones.

Two warnings:

1. **RAID is not a backup.** It protects against a disk dying. It does **not** protect against deleting a table, ransomware, a software bug writing garbage, or the whole server burning — RAID faithfully copies the damage. You still need backups (Module 7).
2. **Rebuilds are risky.** Rebuilding a large disk can take many hours, during which another failure can lose the array. This is why RAID 6 or RAID 10 is preferred for large disks.

In the cloud, you rarely configure RAID yourself — cloud block volumes are already replicated by the provider behind the scenes.

## The three families of storage

### 1. Block storage

Storage presented to a server as a **raw disk** (a "block device"). The operating system puts a file system on it (ext4, XFS, NTFS) and uses it like a local drive.

- **Examples:** a laptop's SSD; cloud volumes such as AWS EBS, Google Persistent Disk, Azure Managed Disks; SAN storage in data centres.
- **Access:** usually attached to **one server at a time**.
- **Strengths:** lowest latency and highest IOPS; supports random reads and in-place updates — exactly what **databases** need.
- **Weaknesses:** tied to one machine (and in the cloud usually to one availability zone); you size and pay for provisioned capacity whether you use it or not; scaling means resizing volumes.
- **Snapshots:** cloud volumes support point-in-time snapshots, a common building block for backups.

Also know **instance (ephemeral) storage** — very fast local disks physically in the host machine, which are **wiped when the instance stops**. Fine for caches and scratch data; never for anything you cannot lose.

### 2. File storage

A shared **file system** with folders and files, accessed over the network with protocols like **NFS** (Linux) or **SMB** (Windows).

- **Examples:** AWS EFS, Azure Files, Google Filestore, a NAS box in an office.
- **Access:** **many servers at once** can mount the same files.
- **Strengths:** familiar folder structure; works with existing applications that expect a file system; easy sharing between servers.
- **Weaknesses:** slower than block storage for databases; file locking and metadata operations get slow at large scale; not designed for billions of files served over the internet.
- **Typical uses:** shared content for a fleet of legacy app servers, home directories, machine-learning training data shared by several workers, CMS media folders.

### 3. Object storage

Data stored as **objects** in flat **buckets**. Each object is the data itself + **metadata** + a unique **key** (which can look like a path: `uploads/2026/12/photo-91.jpg`, but there are no real folders). Access is through an **HTTP API**: `PUT`, `GET`, `DELETE`.

- **Examples:** Amazon S3, Google Cloud Storage, Azure Blob Storage, Cloudflare R2, MinIO (self-hosted).
- **Strengths:**
  - **Practically unlimited scale** — billions of objects, petabytes of data.
  - **Very high durability** — providers keep multiple copies across facilities; S3 is designed for 99.999999999% ("eleven nines") durability.
  - **Cheap per GB**, pay only for what you store.
  - **Directly accessible over HTTP**, so CDNs and browsers can fetch objects without passing through your servers.
- **Weaknesses:**
  - Higher latency per operation than block storage (tens of milliseconds).
  - **Objects are replaced, not edited** — you cannot change bytes in the middle of an object; you upload a new version.
  - Not a database: no queries, no transactions across objects (listing by key prefix is all you get).
- **Typical uses:** user uploads (photos, videos, documents), static website assets, backups and database dumps, logs, data lakes, ML datasets and model files.

### Side by side

| | Block | File | Object |
| --- | --- | --- | --- |
| Looks like | A raw disk | Folders and files | Keys in a flat bucket |
| Accessed by | One server (usually) | Many servers via NFS/SMB | Anyone with permission via HTTP API |
| Latency | Lowest (sub-millisecond) | Low | Higher (tens of ms) |
| Edit part of the data | Yes | Yes | No — replace the whole object |
| Scale | One volume (up to tens of TB) | Large | Practically unlimited |
| Cost per GB | Higher | Medium–high | Lowest |
| Best for | Databases, boot disks | Shared files for existing apps | Uploads, media, backups, logs, data lakes |

## Storage tiers and lifecycle rules

Object stores offer cheaper **classes** for data you rarely read:

| Tier | Access pattern | Trade-off |
| --- | --- | --- |
| Hot / standard | Frequently read | Highest storage price, no retrieval fee |
| Infrequent access / cool | Read a few times a month | Cheaper storage, small retrieval fee, minimum storage duration |
| Archive / cold (e.g. Glacier) | Read rarely, e.g. for compliance | Very cheap storage; retrieval can take minutes to hours and costs more |

**Lifecycle rules** move objects automatically: for example, keep upload originals in standard for 30 days, move to infrequent access for a year, then to archive; delete temporary files after 7 days. On large data sets this saves a lot of money with no code.

## How storage shows up in system design

### The golden rule for user uploads

**Put files in object storage; put only metadata in the database.**

```text
1. Client asks the API: "I want to upload a photo."
2. API checks permissions and returns a short-lived **pre-signed upload URL** for the bucket.
3. Client uploads the file **directly to object storage** (not through your servers).
4. Storage emits an event (or the client confirms); a worker creates thumbnails / scans for viruses.
5. Database stores: photo_id, owner, storage key, size, content type, created_at.
6. Viewers load the file through a CDN in front of the bucket.
```

This keeps large files off your app servers and database, uses the cheapest and most durable storage for the bytes, and lets the CDN serve them. Large files use **multipart upload** (split into parts uploaded in parallel and resumable after network failures).

### Databases sit on block storage

Relational databases need low-latency random reads and writes, so they run on SSD/NVMe block volumes. Managed databases (RDS, Cloud SQL) handle this for you, including replication of the underlying volumes. Size volumes for **IOPS and throughput**, not just capacity — a database can be slow on a huge but low-IOPS volume.

### Consistency of object storage

Amazon S3 has provided **strong read-after-write consistency** for all object operations since December 2020: after a successful write, every read returns the new object. Other stores and older documentation may describe weaker guarantees; always check, because it affects designs where one service writes a file and another reads it immediately.

### Backups

Follow the **3-2-1 rule**: at least **3** copies of the data, on **2** different kinds of storage, with **1** copy off-site (another region or provider). Use snapshots for fast restores, object storage with versioning for long-term retention, and **regularly test restores** — a backup you have never restored is only a hope.

## A worked example: storage for a learning platform

Assume 50,000 course videos, each about 1.5 GB after encoding into several qualities, plus 2 million student-uploaded assignments of about 3 MB each.

1. **Videos:** 50,000 × 1.5 GB = **75 TB** → object storage + CDN; originals moved to infrequent access after encoding.
2. **Assignments:** 2,000,000 × 3 MB = **6 TB** → object storage, uploaded via pre-signed URLs; moved to a cheaper tier after the course ends.
3. **Database:** course catalogue, users, enrolments, progress — maybe **200 GB** → a managed relational database on SSD block storage with replicas.
4. **Search index:** on NVMe-backed nodes for fast random reads.
5. **Backups:** nightly database snapshots + continuous log backups to object storage in another region; bucket versioning to protect against accidental deletes.

Notice how each kind of data lands on the storage that fits its access pattern.

## Common mistakes

- **Storing images or videos in the database** as large binary columns — bloats backups, slows queries, and cannot be served by a CDN.
- **Uploading files through your app servers** instead of pre-signed direct uploads, tying up servers and bandwidth.
- **Treating RAID or replication as a backup.**
- **Using instance (ephemeral) storage for data that must survive.**
- **Choosing volumes by size only** and hitting IOPS limits.
- **Public buckets by accident** — one of the most common causes of data leaks. Keep buckets private and serve through signed URLs or the CDN.
- **No lifecycle rules**, paying hot-storage prices for years of untouched data.

## Interview questions to practise

**1. Block vs file vs object storage — give one use case for each.**
Block: a database's data volume (low latency, random access, one server). File: a shared folder mounted by several legacy app servers. Object: user-uploaded photos and videos served through a CDN, or backups — huge scale, cheap, HTTP-accessible.

**2. Is RAID a backup? Explain.**
No. RAID protects against disk hardware failure, keeping the system running. It copies deletions, corruption and ransomware just as faithfully, and does not survive the loss of the whole machine or site. Backups are separate, versioned copies, ideally off-site, that can be restored.

**3. How would you design file uploads for a social media app?**
The client gets a pre-signed URL from the API and uploads directly to object storage (multipart for big files). An event triggers workers for thumbnails, transcoding and scanning. The database stores only metadata and the object key. Files are served through a CDN; the bucket is private and only reachable through the CDN or signed URLs.

**4. RAID 5 vs RAID 10 for a busy database?**
RAID 10 — fast reads and writes, no parity calculation penalty on writes, faster and safer rebuilds — at the cost of 50% capacity. RAID 5 gives more usable space but slower writes and risky rebuilds on large disks.

**5. When would you use archive storage tiers?**
For data that must be kept but is rarely read — compliance records, old logs, original high-resolution uploads — where retrieval delays of minutes to hours are acceptable. Lifecycle rules move data there automatically.

## Key takeaways

- SSDs/NVMe are roughly 100× faster than HDDs for random access; databases need IOPS, media needs throughput.
- RAID combines disks for speed and/or redundancy, but RAID is not a backup.
- Block storage = fast private disk (databases); file storage = shared folders (existing apps); object storage = huge, cheap, durable, HTTP-accessible (uploads, media, backups).
- Store file bytes in object storage behind a CDN, and only metadata in the database.
- Use tiers and lifecycle rules for cost, and the 3-2-1 rule with tested restores for safety.

**Next:** put Module 2 into practice in the [hands-on lab](/notes/system-design/lab-load-balancer-and-redis-cache/) — a load balancer and a Redis cache in front of an API, measured.
