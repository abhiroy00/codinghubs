---
title: "Case Study: Design a Social Media Feed"
description: An interview-style design of a news feed — requirements and estimates, the post and follow data model, fan-out on write vs fan-out on read, the hybrid approach for celebrity accounts, feed storage in Redis, ranking with candidate generation and scoring, pagination with cursors, media, counters, and handling spikes and failures.
---

## The problem

Design the home feed of a social network — like Instagram, X (Twitter), LinkedIn or a community feed inside a learning app where students follow educators and classmates. Users create posts and follow other users; when they open the app, they see a feed of recent and relevant posts from the people they follow.

The interesting parts: an **extremely read-heavy** workload, the **fan-out** problem (one post must appear in millions of feeds), **celebrity accounts**, **ranking**, and keeping it all **fast**. Use the [interview framework](/notes/system-design/interview-framework/).

## Step 1 — Requirements

### Functional

1. Create a post (text, images, video links).
2. Follow and unfollow users.
3. View the home feed: posts from followed accounts, newest or most relevant first, with infinite scrolling.
4. Like and comment (counts shown on posts).

Out of scope: messaging, stories, search, ads (mention them briefly).

### Non-functional

- **Fast feed loads**: p99 under ~300 ms for the first page.
- **High availability**: a slightly stale feed is far better than no feed.
- **Eventual consistency is acceptable**: a new post may take a few seconds to appear in followers' feeds.
- **Scale**: 300 million daily active users.

## Step 2 — Estimation

| Quantity | Estimate |
| --- | --- |
| DAU | 300 M |
| Posts | 10% of users post once a day → 30 M posts/day ≈ **350 posts/s** (peak ~2,000/s) |
| Feed reads | 10 feed loads per user per day → 3 B/day ≈ **35,000 feed reads/s** (peak ~150,000/s) |
| Followers | Average 200; some accounts have **tens of millions** |
| Fan-out deliveries | 350 posts/s × 200 followers = **70,000 feed inserts/s** on average — and one celebrity post alone = 50 M inserts |
| Post storage | 30 M × 1 KB ≈ 30 GB/day of metadata (media stored separately in object storage) |

**What the numbers tell us**: reads outnumber writes by about 100:1, so precomputing feeds is attractive — but celebrity fan-out would explode, so we need a hybrid.

## Step 3 — API

```text
POST   /v1/posts                        {text, media_ids[]}                    → 201 {post_id}
POST   /v1/users/{id}/follow                                                   → 204
DELETE /v1/users/{id}/follow                                                   → 204
GET    /v1/feed?limit=20&cursor=…                                              → {posts: […], next_cursor}
POST   /v1/posts/{id}/likes                                                    → 204 (idempotent)
```

The feed uses **cursor pagination** ([REST, GraphQL and gRPC](/notes/system-design/rest-graphql-grpc/)): offsets break when new posts arrive at the top while the user scrolls.

## Step 4 — Data model

```text
users        user_id | name | avatar | follower_count | is_celebrity
posts        post_id (Snowflake, time-ordered) | author_id | text | media_refs | created_at
follows      follower_id | followee_id | created_at
             (stored twice: by follower → "whom do I follow", and by followee → "who follows me")
likes        post_id | user_id | created_at       (unique pair → liking is idempotent)
counters     post_id | likes | comments           (approximate, updated asynchronously)
feeds        user_id → list of post_ids (Redis sorted set or list, bounded length)
```

Posts are sharded by `post_id` or `author_id`; follow relations are large (tens of billions of rows) and are stored in a horizontally scalable store, partitioned by user ID ([sharding and consistent hashing](/notes/system-design/sharding-and-consistent-hashing/)).

## Step 5 — The central question: when do we build the feed?

### Option A — Fan-out on read (pull)

When a user opens the app, fetch the recent posts of everyone they follow and merge them.

```text
 GET /feed ─► get the 200 accounts I follow ─► fetch recent posts of each ─► merge, rank, return
```

- ✔ Posting is cheap; no wasted work for inactive users; celebrities are no problem.
- ✘ Slow, expensive reads: 200 lookups and a merge **on every feed load**, at 35,000 loads per second.

### Option B — Fan-out on write (push)

When someone posts, insert the post ID into **every follower's precomputed feed**.

```text
 POST ─► store post ─► Kafka ─► fan-out workers ─► for each follower: push post_id into feed:{follower}
 GET /feed ─► read feed:{me} (already built) ─► hydrate post details ─► return
```

- ✔ Very fast reads: the feed is a single precomputed list.
- ✘ Huge write amplification; a celebrity with 50 million followers turns one post into 50 million inserts, delaying delivery for minutes ("hot key" problem); wasted work for followers who never log in.

### Option C — Hybrid (what large networks actually do)

- **Normal users** (say under 10,000 followers): **push** their posts into followers' feeds.
- **Celebrities**: do **not** fan out. Their posts are **pulled** at read time and merged.
- **Inactive users**: skip pushing to them; rebuild their feed by pulling when they return.

```text
 GET /feed for user U
   1. read precomputed feed:{U}                    (posts pushed from normal accounts)
   2. fetch recent posts of the few celebrities U follows   (cached per celebrity — shared by millions)
   3. merge → rank → take the first page
```

The celebrity's recent posts are read by millions of users, so they sit in a cache and cost almost nothing per read. This is the standard interview answer and the approach described publicly by Twitter/X and others.

## Step 6 — High-level design

```text
 Author ─► Post service ─► Posts DB ─► Kafka "post-created" ─┬─► Fan-out workers ─► Feed cache (Redis): feed:{follower}
                │                                             ├─► Search indexing, notifications
                └─► Media service ─► object storage + CDN    └─► Analytics / ranking features

 Reader ─► Feed service ─► Feed cache (pushed post IDs) ──┐
                       ├─► Celebrity posts cache ──────────┤ merge
                       ├─► Ranking service ◄───────────────┘
                       └─► Post hydration: posts cache, users cache, counters ─► response
                 Graph service (follows)    Counter service (likes, comments)
```

### Writing a post

1. The post service stores the post and returns immediately to the author (who sees it in their own feed via an immediate local insert).
2. A `PostCreated` event goes to Kafka ([event-driven architecture](/notes/system-design/event-driven-architecture/)).
3. Fan-out workers look up the author's followers in pages (from the graph service), skip inactive followers, and push the post ID into each follower's feed list:

```python
import redis

r = redis.Redis()
FEED_LENGTH = 800                           # keep only the newest 800 post IDs per user


def push_to_feeds(post_id: int, created_at_ms: int, follower_ids: list[int]) -> None:
    pipe = r.pipeline(transaction=False)
    for follower_id in follower_ids:
        key = f"feed:{follower_id}"
        pipe.zadd(key, {post_id: created_at_ms})               # score = time; idempotent for the same post
        pipe.zremrangebyrank(key, 0, -FEED_LENGTH - 1)         # trim the oldest
    pipe.execute()                                              # one round trip for a batch of followers
```

Feed entries are just **IDs** (8 bytes each), so 800 entries for 300 M users is roughly 2 TB before overhead — large, so many systems keep feeds only for **active** users and rebuild others on demand.

### Reading the feed

1. Read the top N post IDs from `feed:{user}` (and from celebrity caches).
2. Merge and **rank**.
3. **Hydrate**: fetch post content, author names and avatars, like counts — all from caches (multi-get), falling back to databases.
4. Filter out deleted posts, blocked users and posts the user has already seen.
5. Return the page plus a **cursor** that encodes where to continue (for example the score and post ID of the last item).

## Step 7 — Deep dives

### Deep dive 1: ranking

Purely chronological feeds are simple; most networks rank by predicted interest. A typical two-stage approach:

1. **Candidate generation**: gather a few hundred to a few thousand candidates — pushed posts, celebrity posts, posts liked by friends, recommended posts from accounts you do not follow.
2. **Scoring**: a model predicts, for each candidate, the probability of engagement (like, comment, share, dwell time) using features such as the author–viewer affinity, post age, post type, early engagement and the viewer's history.
3. **Re-ranking and rules**: diversity (not ten posts from one author), freshness, removing low-quality content, inserting ads.

A simple, explainable score to discuss if machine learning is out of scope:

```text
 score = affinity(viewer, author) × weight(post type) × engagement_boost × time_decay
 time_decay = 1 / (1 + hours_since_post) ^ 1.5
```

Ranking must stay within the latency budget, so features are **precomputed** and cached, and expensive models run only on the top candidates.

### Deep dive 2: counters (likes and comments)

A viral post may receive thousands of likes per second; updating one database row per like creates a hot row.

- Record each like idempotently (`likes` table, unique per user and post).
- Increment counters **asynchronously and in batches**: aggregate likes per post for a few seconds in Redis (`INCR likes:{post}`) and flush to the database periodically.
- Show **approximate** counts ("12.4K"); exact numbers do not matter to users.
- For very hot keys, shard the counter (`likes:{post}:{0..15}`) and sum on read.

### Deep dive 3: media

Images and videos are uploaded directly to object storage with pre-signed URLs, processed asynchronously (resizing, thumbnails, transcoding — see [design video streaming](/notes/system-design/design-video-streaming/)) and served through a **CDN** ([CDN](/notes/system-design/cdn/)). The feed only carries references.

### Deep dive 4: consistency and edge cases

- **Unfollow**: stop new pushes immediately; filter the unfollowed author's posts at read time (cleaning up old entries lazily).
- **Deleted posts**: hydration finds them missing or marked deleted and skips them; a background job removes IDs from feeds.
- **New follow**: optionally backfill a few recent posts from the new followee into the feed.
- **The author's own post**: insert into the author's feed synchronously so they see it at once (read-your-writes).
- **Privacy**: posts visible only to friends or a batch are checked at hydration time, not just at fan-out (permissions can change).

### Deep dive 5: spikes

During a big event (an exam result, a cricket final, New Year), posts and reads spike together.

- Kafka **buffers** fan-out work; feeds may lag by seconds or minutes, which is acceptable.
- **Prioritise** fan-out to recently active users.
- Autoscale feed and hydration services; serve from caches; degrade ranking to a cheaper model or chronological order under extreme load (load shedding — see [circuit breaker](/notes/system-design/circuit-breaker/)).

## Step 8 — Failures and bottlenecks

| Problem | Mitigation |
| --- | --- |
| Feed cache (Redis) loses data | Feeds are derived data: rebuild by pulling from the posts store (fan-out on read) |
| Fan-out workers fall behind | Kafka retains events; scale workers; monitor consumer lag |
| Hot celebrity post | No fan-out for celebrities; cached celebrity timelines; replicated hot keys |
| Graph service slow | Cache follower lists; page through large follower sets |
| Ranking service down | Fall back to chronological ordering |
| Region outage | Serve feeds from another region's replicated caches and stores, accepting some staleness |

Key SLIs: feed load latency (p50/p99), feed availability, time from post to appearance in followers' feeds, fan-out lag.

## Interview questions to practise

**1. Fan-out on write vs fan-out on read?**
Fan-out on write precomputes each follower's feed when a post is created — fast reads, expensive writes, terrible for accounts with millions of followers. Fan-out on read builds the feed at request time — cheap writes, slow and expensive reads. A hybrid pushes posts from normal accounts and pulls celebrity posts at read time.

**2. How do you handle a celebrity with 50 million followers?**
Do not fan out their posts; store them in a per-author recent-posts cache, and merge them into each follower's feed at read time. The cached timeline is shared by all followers, so the cost is small.

**3. How would you rank the feed?**
Generate candidates (followed accounts, friends' interactions, recommendations), score them with a model predicting engagement from precomputed features (affinity, recency, post type, early engagement), then re-rank for diversity, freshness and policy, within a strict latency budget.

**4. How do you paginate an infinite feed?**
Cursor-based pagination: the cursor encodes the last item's score and ID; the next page continues after it. Offsets break when new posts are inserted at the top.

**5. How do you count likes on a viral post?**
Record likes idempotently, aggregate increments in Redis and flush to the database in batches, shard extremely hot counters, and show approximate counts.

## Key takeaways

- Feeds are read-heavy; precompute where possible, but avoid exploding writes.
- Use a hybrid: push for normal accounts, pull for celebrities, rebuild for inactive users.
- Store post IDs in feeds and hydrate details from caches.
- Rank in two stages — candidates, then scoring — within a latency budget.
- Treat feeds and counters as derived, eventually consistent data that can be rebuilt.

**Next:** a bandwidth-heavy problem — [design a video streaming platform](/notes/system-design/design-video-streaming/).
