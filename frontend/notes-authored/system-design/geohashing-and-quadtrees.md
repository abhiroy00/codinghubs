---
title: Geohashing and Quadtrees
description: How systems answer "what is near me?" at scale — why ordinary indexes fail for 2-D location, distance with the haversine formula, geohash encoding with code, prefix searches and the neighbour problem, quadtrees with a working implementation, Google S2 and Uber H3, Redis GEO and PostGIS, and designing nearby search for ride-hailing and delivery.
---

## The idea in one sentence

**Geohashing and quadtrees are ways of dividing the map into cells so that "find everything near this point" becomes a quick lookup of a few nearby cells instead of measuring the distance to every object on Earth.**

They power "drivers near me" in ride-hailing, "restaurants within 3 km", "offline centres near you" on a learning platform, and location-based matching in dating, delivery and logistics apps. You will use them in the ride-hailing case study (Module 9).

## A real-life picture: PIN codes

To deliver a letter, India Post does not search the whole country for your street. The **PIN code** narrows it down step by step: the first digit is the region, the first two digits the sub-region, the first three the sorting district, and all six digits the delivery post office. Addresses whose PIN codes **share a longer prefix** are usually **closer together**.

A geohash is a PIN code for **any point on Earth**, with as many characters as you want precision. A quadtree is like repeatedly dividing a city map into four quarters, but only in the busy areas.

## Why ordinary indexes struggle

Suppose 500,000 drivers send their location every few seconds, and a rider asks for drivers within 2 km.

- **Scan everything**: compute the distance to all 500,000 drivers per request. Far too slow at thousands of requests per second.
- **B-tree indexes on latitude and longitude** ([indexes and normalisation](/notes/system-design/indexes-and-normalization/)): a query like `lat BETWEEN a AND b AND lon BETWEEN c AND d` can use only one index efficiently; the latitude band alone contains drivers right across the country at that latitude. One-dimensional indexes do not capture **two-dimensional** closeness.

We need to turn two dimensions into something **one-dimensional and sortable** (geohash), or index space **hierarchically** (quadtrees, R-trees, S2, H3).

## Distance on a sphere: the haversine formula

Latitude and longitude are angles on a sphere, so simple Pythagoras gives wrong answers over larger distances (one degree of longitude is about 111 km at the equator but shrinks towards the poles). The **haversine** formula gives the great-circle distance:

```python
from math import asin, cos, radians, sin, sqrt

EARTH_RADIUS_KM = 6371.0


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    phi1, phi2 = radians(lat1), radians(lat2)
    d_phi = radians(lat2 - lat1)
    d_lambda = radians(lon2 - lon1)
    a = sin(d_phi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(d_lambda / 2) ** 2
    return 2 * EARTH_RADIUS_KM * asin(sqrt(a))


print(round(haversine_km(18.5204, 73.8567, 19.0760, 72.8777), 1))   # Pune to Mumbai: about 120 km in a straight line
```

Spatial indexes find a small set of **candidates** quickly; the exact distance is then computed only for those candidates.

## Geohash

### How it is built

A geohash repeatedly halves the world:

1. Start with longitude −180 to 180. Is the point in the right half? Write **1**, otherwise **0**. Keep the chosen half.
2. Do the same for latitude (−90 to 90).
3. Alternate longitude and latitude bits.
4. Every 5 bits become one character from a 32-character alphabet (`0123456789bcdefghjkmnpqrstuvwxyz`, which skips a, i, l, o to avoid confusion).

```python
BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz"


def geohash_encode(lat: float, lon: float, precision: int = 7) -> str:
    lat_range = [-90.0, 90.0]
    lon_range = [-180.0, 180.0]
    chars, bits, bit_count, use_lon = [], 0, 0, True
    while len(chars) < precision:
        value, interval = (lon, lon_range) if use_lon else (lat, lat_range)
        mid = (interval[0] + interval[1]) / 2
        if value >= mid:
            bits = bits * 2 + 1
            interval[0] = mid
        else:
            bits = bits * 2
            interval[1] = mid
        use_lon = not use_lon
        bit_count += 1
        if bit_count == 5:
            chars.append(BASE32[bits])
            bits, bit_count = 0, 0
    return "".join(chars)


centre = geohash_encode(18.5204, 73.8567)     # a point in Pune
nearby = geohash_encode(18.5210, 73.8570)     # about 70 m away
print(centre, nearby)                         # the two strings share a long common prefix
```

### Precision

Each extra character makes the cell about 32 times smaller in area:

| Length | Cell size (approx., at the equator) | Typical use |
| --- | --- | --- |
| 4 | 39 km × 20 km | City region |
| 5 | 4.9 km × 4.9 km | Neighbourhood search |
| 6 | 1.2 km × 0.6 km | "Drivers near me" |
| 7 | 153 m × 153 m | Street level |
| 8 | 38 m × 19 m | Building level |

### Why geohash is useful

- It is just a **string** (or a 64-bit integer), so you can store it in **any database with an ordinary index**, shard by its prefix, and use it as a cache key.
- **Shared prefix ≈ nearby**: all points in cell `tek2` start with `tek2`, so "everything in this cell" is a fast prefix range query: `WHERE geohash LIKE 'tek2u%'` or a range scan in a sorted store.

### The neighbour (boundary) problem

Two points can be **10 metres apart but on opposite sides of a cell border**, with completely different geohashes. A prefix search on the rider's cell alone would miss the driver next door.

```text
 ┌───────────┬───────────┬───────────┐
 │    NW     │     N     │    NE     │
 ├───────────┼───────────┼───────────┤
 │     W     │  rider's  │     E     │   search the rider's cell
 │           │   cell ●  │           │   AND its 8 neighbours,
 ├───────────┼───────────┼───────────┤   then filter by exact distance
 │    SW     │     S     │    SE     │
 └───────────┴───────────┴───────────┘
```

The standard fix: search the **cell plus its 8 neighbours** (libraries compute neighbour geohashes), choose a precision whose cell is at least as large as the search radius, and then **filter candidates with haversine** and sort by distance.

Other caveats: cells are not square away from the equator, and cells that are adjacent on the map can have very different prefixes at the edges of larger cells.

## Quadtree

A **quadtree** recursively divides a 2-D area into **four quadrants**, but **only where there are many points**. Each node holds up to a fixed number of points; when it overflows, it splits into four children.

```text
 Whole city (too many drivers → split)
 ┌─────────────────┬─────────────────┐
 │   NW (sparse)   │ NE (dense→split)│
 │                 │ ┌──────┬──────┐ │
 │       ●         │ │ ● ●  │  ●   │ │
 │                 │ ├──────┼──────┤ │
 ├─────────────────┤ │●●●●  │  ●   │ │
 │   SW (empty)    │ └──────┴──────┘ │
 │                 ├─────────────────┤
 │                 │   SE (sparse)   │
 └─────────────────┴─────────────────┘
```

Dense areas (city centres) get deep, small cells; empty areas (fields, sea) stay as single large cells. The structure **adapts to the data**, unlike a fixed grid.

### A working implementation

```python
from dataclasses import dataclass, field


@dataclass
class Box:
    min_lat: float
    min_lon: float
    max_lat: float
    max_lon: float

    def contains(self, lat: float, lon: float) -> bool:
        return self.min_lat <= lat <= self.max_lat and self.min_lon <= lon <= self.max_lon

    def intersects(self, other: "Box") -> bool:
        return not (other.min_lat > self.max_lat or other.max_lat < self.min_lat or
                    other.min_lon > self.max_lon or other.max_lon < self.min_lon)


@dataclass
class QuadTree:
    box: Box
    capacity: int = 8
    points: list = field(default_factory=list)          # (lat, lon, item_id)
    children: list = field(default_factory=list)

    def insert(self, lat: float, lon: float, item_id: str) -> bool:
        if not self.box.contains(lat, lon):
            return False
        if not self.children:
            if len(self.points) < self.capacity:
                self.points.append((lat, lon, item_id))
                return True
            self._split()
        return any(child.insert(lat, lon, item_id) for child in self.children)

    def _split(self) -> None:
        b = self.box
        mid_lat, mid_lon = (b.min_lat + b.max_lat) / 2, (b.min_lon + b.max_lon) / 2
        self.children = [
            QuadTree(Box(mid_lat, b.min_lon, b.max_lat, mid_lon), self.capacity),   # north-west
            QuadTree(Box(mid_lat, mid_lon, b.max_lat, b.max_lon), self.capacity),   # north-east
            QuadTree(Box(b.min_lat, b.min_lon, mid_lat, mid_lon), self.capacity),   # south-west
            QuadTree(Box(b.min_lat, mid_lon, mid_lat, b.max_lon), self.capacity),   # south-east
        ]
        for lat, lon, item_id in self.points:                                       # push points down
            any(child.insert(lat, lon, item_id) for child in self.children)
        self.points = []

    def query(self, area: Box, found: list | None = None) -> list:
        found = [] if found is None else found
        if not self.box.intersects(area):
            return found                                                            # prune whole subtree
        for lat, lon, item_id in self.points:
            if area.contains(lat, lon):
                found.append((lat, lon, item_id))
        for child in self.children:
            child.query(area, found)
        return found


def nearby(tree: QuadTree, lat: float, lon: float, radius_km: float) -> list:
    """Bounding-box query on the tree, then exact distance filtering."""
    d_lat = radius_km / 111.0
    d_lon = radius_km / (111.0 * max(0.01, cos(radians(lat))))
    candidates = tree.query(Box(lat - d_lat, lon - d_lon, lat + d_lat, lon + d_lon))
    with_distance = [(haversine_km(lat, lon, p_lat, p_lon), item_id) for p_lat, p_lon, item_id in candidates]
    return sorted(d for d in with_distance if d[0] <= radius_km)
```

(`nearby` uses `haversine_km`, `cos` and `radians` from the haversine example above.)

The query **skips entire subtrees** whose boxes do not overlap the search area, so it touches only a small part of the tree.

### Quadtree trade-offs

- ✔ Adapts to uneven density; efficient range and nearest-neighbour queries.
- ✘ An **in-memory structure**: it must be rebuilt or carefully updated as points move, and shared across servers (for example one tree per city on dedicated location servers).
- ✘ Moving points (drivers every 4 seconds) mean frequent remove-and-insert operations.
- Related structures: **R-trees** (used by PostGIS and most spatial databases; index rectangles such as delivery zones), **k-d trees** (nearest-neighbour search in k dimensions).

## Modern cell systems: S2 and H3

| System | Cells | Notes |
| --- | --- | --- |
| **Geohash** | Rectangles on a lat/lon grid | Simple strings; distorted near the poles; boundary issues |
| **Google S2** | Cells from projecting a cube onto the sphere, ordered along a Hilbert curve | Cells at 31 levels as 64-bit IDs; good locality; covers arbitrary regions with a few cells; used by Google Maps, MongoDB and others |
| **Uber H3** | Hexagons at 16 resolutions | Every neighbour is the same distance away (squares have diagonal neighbours); great for analysing supply and demand, surge pricing zones, and smoothing |

Hexagons are popular in ride-hailing because "the ring of cells around me" is uniform — useful for "how many drivers are within 2 rings of this rider" and for heat maps of demand.

## Ready-made tools

**Redis GEO** stores points in a sorted set, scored by a 52-bit geohash, and answers radius queries:

```bash
$ redis-cli GEOADD drivers:pune 73.8567 18.5204 driver:101 73.8600 18.5150 driver:102 73.9000 18.6000 driver:103
$ redis-cli GEOSEARCH drivers:pune FROMLONLAT 73.8570 18.5200 BYRADIUS 2 km ASC WITHDIST COUNT 10
```

Note the order: **longitude first, then latitude**. Redis is ideal for fast-moving points (drivers updating every few seconds) held in memory.

**PostGIS** (PostgreSQL extension) stores geometries and geographies with GiST (R-tree-like) indexes:

```sql
CREATE TABLE centres (
    id       BIGSERIAL PRIMARY KEY,
    name     TEXT NOT NULL,
    location GEOGRAPHY(POINT, 4326) NOT NULL
);
CREATE INDEX centres_location_idx ON centres USING GIST (location);

-- offline training centres within 10 km of the student, nearest first
SELECT name, ST_Distance(location, ST_MakePoint(73.8567, 18.5204)::geography) / 1000 AS km
FROM centres
WHERE ST_DWithin(location, ST_MakePoint(73.8567, 18.5204)::geography, 10000)
ORDER BY location <-> ST_MakePoint(73.8567, 18.5204)::geography
LIMIT 5;
```

PostGIS is excellent for mostly static data (centres, shops, delivery zones as polygons) and complex queries (point in polygon, routes). Elasticsearch/OpenSearch, MongoDB and DynamoDB (via geohash-based libraries) also offer geo queries.

## Designing "drivers near me" (sketch)

```text
 Driver apps ──(location every 4 s)──► Location service ──► Redis GEO per city (or H3 cell → driver sets)
                                              │                     ▲
                                              └── stream ──► Kafka ─┼─► trip history, analytics, ETA models
 Rider app ──"find drivers"──► Matching service ──GEOSEARCH 2 km────┘
                                     │ filter: available, vehicle type, rating
                                     └─► rank by ETA (road distance, not straight line) → offer ride to best driver
```

Points to discuss in an interview:

- **Write volume**: 500,000 drivers × 1 update per 4 s = 125,000 writes/s. Keep live locations **in memory** (Redis, or custom in-memory location servers), sharded by **city or cell**, with entries expiring if a driver stops sending updates.
- **Expanding search**: if no drivers are within 1 km, retry with 3 km, then 5 km.
- **Straight-line distance is only a first filter**; the final ranking uses road travel time from a routing engine.
- **Hot cells**: airports and stations at peak times concentrate drivers and riders; use finer cells or split shards.

## Common mistakes

- **Using plain lat/lon B-tree indexes** for radius search.
- **Swapping latitude and longitude** (many APIs expect longitude first: GeoJSON, PostGIS `ST_MakePoint`, Redis).
- **Searching only the user's own geohash cell** and missing neighbours across the border.
- **Euclidean distance on raw degrees.**
- **Writing every location update to a relational database**, which collapses under the write rate.
- **Choosing a cell size unrelated to the search radius.**
- **Ignoring density differences**: the same fixed cell size is too big downtown and too small in villages.

## Interview questions to practise

**1. How does a geohash work, and why is it useful?**
It interleaves bits from repeatedly halving longitude and latitude ranges and encodes them in base 32. Longer strings mean smaller cells, and points sharing a prefix lie in the same cell, so nearby search becomes an indexed prefix or range query in any database, and geohashes work as shard and cache keys.

**2. What is the boundary problem with geohashes and how do you solve it?**
Nearby points can sit on opposite sides of a cell border with different prefixes. Search the target cell and its eight neighbours at a precision matching the radius, then filter candidates by exact haversine distance.

**3. How does a quadtree differ from a fixed grid?**
A quadtree splits a region into four only when it holds too many points, so dense areas get small cells and sparse areas stay coarse; queries prune whole subtrees that do not intersect the search area. A fixed grid uses the same cell size everywhere.

**4. Design the storage for live driver locations.**
Keep current positions in memory (Redis GEO or in-memory location servers), sharded by city or cell, updated every few seconds with expiry for inactive drivers; publish updates to a stream for history and analytics; query nearby drivers with radius search and then rank by road ETA.

**5. Why do ride-hailing companies like hexagonal cells (H3)?**
All six neighbours of a hexagon are equidistant, making rings of cells uniform for counting supply and demand, smoothing, and defining pricing zones, without the diagonal-neighbour distortion of square grids.

## Key takeaways

- Two-dimensional proximity needs spatial indexes; ordinary B-trees on lat/lon are not enough.
- Geohash turns locations into sortable strings: shared prefix ≈ same cell; always search neighbours too.
- Quadtrees adapt cell size to data density and prune searches efficiently.
- S2 and H3 are modern cell systems; Redis GEO and PostGIS give ready-made geo queries.
- Use spatial indexes for candidates, then exact distance — and real road ETAs for ranking.

**Next:** securing the calls between your own services — [service-to-service security](/notes/system-design/service-to-service-security/).
