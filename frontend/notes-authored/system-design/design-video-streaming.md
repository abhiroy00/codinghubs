---
title: "Case Study: Design a Video Streaming Platform"
description: An interview-style design of a video platform for recorded lessons and public videos — requirements and estimates, resumable uploads to object storage, the transcoding pipeline as a DAG of parallel jobs, adaptive bitrate streaming with HLS and DASH, CDN delivery and cost, watch progress, metadata and search, DRM and signed URLs, and live streaming differences.
---

## The problem

Design a platform where creators upload videos and viewers watch them on phones, laptops and TVs — like YouTube, or the recorded-lesson library of an online learning platform where thousands of students watch course videos every evening.

The hard parts are **huge files**, **expensive processing (transcoding)**, **enormous bandwidth**, **smooth playback on unreliable mobile networks**, and **protecting paid content**. Use the [interview framework](/notes/system-design/interview-framework/).

## Step 1 — Requirements

### Functional

1. Creators upload videos (up to a few GB each).
2. Videos are processed into formats and qualities suitable for every device.
3. Viewers stream videos with quick start and no buffering, choosing or automatically adapting quality.
4. The player remembers **watch progress** and resumes where the viewer stopped.
5. Video metadata: title, description, thumbnails, chapters, subtitles.

Out of scope: recommendations in depth, comments, monetisation; live streaming discussed at the end.

### Non-functional

- **Playback start** under ~2 seconds; **rebuffering** rare.
- **High availability for playback**; uploads and processing can tolerate some delay.
- **Durability**: original uploads must never be lost.
- **Global or national reach**, including slow 3G/4G networks.
- **Cost efficiency**: bandwidth and storage dominate the bill.
- **Access control** for paid course videos.

## Step 2 — Estimation

Assume a large public platform (scale down for a learning platform):

| Quantity | Estimate |
| --- | --- |
| Daily active viewers | 50 M, watching 30 min/day on average |
| Concurrent viewers at peak | ~5 M |
| Average streaming bitrate | ~2 Mbps (mix of 480p–1080p) |
| Peak egress bandwidth | 5 M × 2 Mbps = **10 Tbps** — only a CDN can serve this |
| Uploads | 500,000 videos/day, average 10 min |
| Raw upload storage | 10 min at ~50 MB/min ≈ 500 MB each → 250 TB/day of originals |
| Encoded renditions | Several qualities often add 50–100% on top of the original |

For a learning platform with 20,000 students: maybe 2,000 concurrent viewers × 2 Mbps = **4 Gbps** at peak — still a job for a CDN, not for app servers.

**What the numbers tell us**: video bytes must never flow through application servers; storage must be cheap object storage with lifecycle tiers; delivery must use CDNs with high cache hit ratios; processing is a large, parallel, asynchronous batch workload.

## Step 3 — High-level design

```text
 Creator ─► Upload API ─► pre-signed URL ─► Object storage: originals bucket
                                                │ "upload completed" event
                                                ▼
                                   Processing orchestrator (workflow)
                    ┌─────────────┬──────────────┼─────────────────┬───────────────┐
                    ▼             ▼              ▼                 ▼               ▼
               Inspect &     Split into     Transcode chunks   Thumbnails      Subtitles /
               validate      chunks         × renditions       & previews      speech-to-text
                    └─────────────┴──────────────┼─────────────────┴───────────────┘
                                                 ▼
                                   Package (HLS/DASH) + encrypt ─► Object storage: streaming bucket
                                                 │
                                   Metadata DB: status = ready, renditions, duration
 Viewer ─► App ─► Video API (metadata, playback authorisation, signed URLs)
        └─► Player ═══ manifest + segments ═══► CDN edge ─(miss)─► origin (streaming bucket)
        └─► Progress API (heartbeats) ─► progress store
```

## Step 4 — Deep dives

### Deep dive 1: uploading large files reliably

Uploading a 2 GB file over a mobile connection in a single HTTP request fails often. Instead:

1. The client asks the upload API to **start an upload**; the API creates a video record (`status = uploading`) and returns **pre-signed URLs** for a **multipart upload** directly to object storage (S3 multipart, GCS resumable uploads, or the tus protocol).
2. The client uploads parts of 5–100 MB **in parallel**, retrying failed parts individually; it can **resume** after the app closes.
3. On completion, object storage assembles the file and emits an event (or the client calls "complete").

Benefits: application servers never handle video bytes, uploads resume after network drops, and parallel parts use bandwidth well. Validate size, type and the user's permission before issuing URLs; scan files in processing.

### Deep dive 2: transcoding

The uploaded file may be a 4K iPhone recording, a screen recording or an old AVI. Viewers need versions that play on **every device** at **several qualities**. Transcoding converts the original into a **bitrate ladder**, for example:

| Rendition | Resolution | Video bitrate (H.264, approx.) |
| --- | --- | --- |
| 240p | 426 × 240 | 300–400 kbps |
| 360p | 640 × 360 | 600–800 kbps |
| 480p | 854 × 480 | 1–1.5 Mbps |
| 720p | 1280 × 720 | 2.5–3.5 Mbps |
| 1080p | 1920 × 1080 | 4.5–6 Mbps |

Plus audio tracks (e.g. AAC 128 kbps). Newer codecs (H.265/HEVC, VP9, AV1) give the same quality at 30–50% fewer bits, saving bandwidth at the cost of more encoding CPU and narrower device support — so platforms often encode popular videos in additional codecs later.

Screen-recorded lectures (slides, code) compress extremely well — a lower ladder (e.g. 1080p at 1.5–2 Mbps) is often enough, which saves money for a learning platform.

**Making it fast: a DAG of parallel jobs.** Transcoding a long video on one machine takes a long time. Instead, split the video into **chunks** (for example at keyframes every few seconds), transcode chunks × renditions **in parallel** on many workers, then join:

```text
 original ─► split into N chunks ─► [chunk 1 × 5 renditions] … [chunk N × 5 renditions] ─► join per rendition ─► package
                                    (N × 5 independent jobs on a worker fleet)
```

- Jobs are queued ([message queues](/notes/system-design/message-queues/)) and processed by an autoscaling worker fleet (often on cheap **spot/preemptible** instances, since jobs can be retried).
- A **workflow engine** (Temporal, Step Functions, or a DAG scheduler) tracks progress, retries failed steps and marks the video `ready`.
- Every step must be **idempotent** — rerunning chunk 17 overwrites the same output object.
- Tools: FFmpeg on your own workers, or managed services (AWS Elemental MediaConvert, Google Transcoder API, Mux, Cloudflare Stream) — a big buy-vs-build decision.

A single FFmpeg command for one 720p rendition packaged as HLS:

```bash
$ ffmpeg -i lecture.mp4 -c:v libx264 -preset medium -b:v 3000k -maxrate 3200k -bufsize 6000k \
         -vf scale=-2:720 -g 48 -keyint_min 48 -sc_threshold 0 -c:a aac -b:a 128k \
         -hls_time 6 -hls_playlist_type vod -hls_segment_filename '720p_%04d.ts' 720p.m3u8
```

Fixed keyframe intervals (`-g 48`) align segment boundaries across renditions so players can switch quality cleanly.

### Deep dive 3: adaptive bitrate streaming (HLS and DASH)

Instead of one big MP4 file, each rendition is cut into **segments** of 2–10 seconds, described by **manifests** (playlists):

```text
 master.m3u8                          (lists the renditions)
 ├── 240p.m3u8  → 240p_0000.ts, 240p_0001.ts, …
 ├── 480p.m3u8  → 480p_0000.ts, …
 └── 1080p.m3u8 → 1080p_0000.ts, …
```

```text
#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360
360p.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=3200000,RESOLUTION=1280x720
720p.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=1920x1080
1080p.m3u8
```

The **player** downloads the master manifest, starts with a modest rendition for a fast start, measures download speed and buffer level, and **switches renditions segment by segment**. On a train going through a tunnel, quality drops to 240p instead of freezing; on Wi-Fi it climbs back to 1080p.

- **HLS** (Apple) and **MPEG-DASH** are the two standards; with **CMAF** (fragmented MP4 segments) one set of files can serve both.
- Players: hls.js, Shaka Player, Video.js on the web; AVPlayer and ExoPlayer natively.
- Segments are ordinary static files — which makes them perfect for CDN caching.

### Deep dive 4: delivery through CDNs

- The player fetches manifests and segments from a **CDN**, which caches them at edge locations close to viewers ([CDN](/notes/system-design/cdn/)). Popular videos are served almost entirely from the edge; the origin (object storage) only serves misses.
- **Cache hit ratio is the key cost metric**: every miss costs origin egress and latency. Use an **origin shield** (a mid-tier cache) to collapse misses from many edges.
- The **long tail** (millions of rarely watched videos) has poor hit ratios — accept origin traffic for those, or pre-position only popular content.
- Very large platforms build **their own CDNs** with servers inside ISPs (Netflix Open Connect, YouTube's Google Global Cache), because bandwidth is their largest cost.
- **Cost control**: efficient codecs, sensible maximum quality per content type, and not autoplaying high bitrates in the background.

### Deep dive 5: protecting paid content

For course videos only enrolled students should watch:

| Level | Mechanism | Protects against |
| --- | --- | --- |
| Basic | **Signed URLs or signed cookies** with short expiry, issued by the video API only to authorised users | Sharing a link publicly; hotlinking |
| Medium | **HLS AES-128 encryption**: segments encrypted; the key is served by an authenticated key endpoint | Downloading segments and playing them elsewhere |
| Strong | **DRM** (Widevine, FairPlay, PlayReady) via a licence server; content decrypted inside a protected module | Most casual and many determined downloads; required by film studios |
| Deterrence | **Watermarking** (visible name/email overlay, or forensic watermarks) | Screen recording — no technology fully prevents it |

Authorisation happens in the **video API** ("is this student enrolled in this course, and is the enrolment active?") before signed URLs are issued — the CDN itself only checks signatures.

### Deep dive 6: watch progress and resume

- The player sends a **heartbeat** every 10–30 seconds: `{video_id, position_seconds, duration}`.
- Store the latest position per (user, video) in a fast store (Redis for hot data, persisted to a database), writing only when the position changes meaningfully.
- On play, fetch the last position and resume. Mark a lesson **completed** when the viewer passes ~90% — the trigger for course progress and certificates in a learning platform.
- Heartbeats at scale (millions per minute) go through a queue or log and are aggregated; losing one heartbeat is harmless.

### Deep dive 7: metadata, thumbnails and search

- Metadata (title, description, owner, status, renditions, duration, chapters) in a relational database; cached heavily for video pages.
- **Thumbnails** generated during processing (several frames; creators may upload a custom one), served via CDN.
- **Subtitles**: uploaded or generated by speech-to-text (Module 10 covers AI models), stored as WebVTT files referenced from the manifest. Transcripts also feed **search** and the AI mentor.
- **Search** via a search engine indexing titles, descriptions and transcripts.

## Live streaming: what changes

Live classes and live events add:

- **Ingest**: the broadcaster sends a stream (RTMP or SRT, or WebRTC/WHIP) to an ingest server.
- **Real-time transcoding** into a bitrate ladder with **no time to split and parallelise** the whole video — encoders must keep up with real time.
- **Short segments** (1–2 s) and **Low-Latency HLS/DASH** bring delay down to a few seconds; true real-time interaction (under 500 ms, like a live class Q&A) needs **WebRTC** with selective forwarding units (SFUs) — the technology behind Zoom, Google Meet and similar tools.
- **Recording**: the live stream is recorded and processed into a normal on-demand video afterwards.
- A learning platform usually integrates an existing provider (Zoom, Google Meet, Jitsi, or a managed live service) rather than building this.

## Failures and bottlenecks

| Problem | Mitigation |
| --- | --- |
| Upload interrupted | Multipart/resumable uploads; retry parts |
| Transcoding worker crashes | Idempotent chunk jobs retried by the workflow; spot interruption is harmless |
| Processing backlog after a big upload day | Queue absorbs it; autoscale workers; prioritise short or paid-course videos |
| CDN edge or provider outage | Multi-CDN with DNS-based switching for large platforms |
| Origin overload on a viral video | Origin shield, request collapsing, pre-warming popular content |
| Viewer on a slow network | Adaptive bitrate down to 240p or audio-only; offline downloads in the mobile app |

SLIs: video start time, rebuffering ratio (time spent buffering ÷ watch time), playback failure rate, average delivered bitrate, processing time from upload to ready.

## Interview questions to practise

**1. How do creators upload multi-gigabyte files reliably?**
Through multipart, resumable uploads directly to object storage using pre-signed URLs issued by the API, with parts uploaded in parallel and retried individually, so application servers never carry the bytes.

**2. Why transcode, and how do you make it fast?**
Originals come in many formats and sizes; viewers need device-compatible renditions at several bitrates. Split videos into chunks at keyframes and transcode chunks × renditions in parallel on an autoscaling fleet, orchestrated by a workflow engine with idempotent, retryable jobs.

**3. What is adaptive bitrate streaming?**
Each rendition is cut into short segments listed in manifests (HLS or DASH); the player measures bandwidth and buffer and switches rendition segment by segment, so playback continues at lower quality instead of stalling.

**4. How do you serve terabits per second of video?**
Through CDNs caching segments at edges near viewers, with origin shields, high cache-hit ratios, efficient codecs and, at the very largest scale, a custom CDN placed inside ISPs.

**5. How do you restrict course videos to enrolled students?**
The video API checks enrolment and issues short-lived signed URLs or cookies; segments are encrypted with keys served only to authorised players (or DRM for stronger protection); watermarks deter screen recording.

## Key takeaways

- Video bytes go directly between clients, object storage and CDNs — never through app servers.
- Processing is an asynchronous, parallel, idempotent pipeline of chunked transcoding jobs.
- Adaptive bitrate streaming (HLS/DASH) keeps playback smooth on changing networks.
- CDN hit ratio and codec efficiency drive cost; protect paid content with signed URLs, encryption or DRM.
- Watch progress heartbeats power resume, completion and certificates.

**Next:** a real-time, location-heavy problem — [design a ride-hailing service](/notes/system-design/design-ride-hailing/).
