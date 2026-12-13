---
title: IP Addressing
description: How every device on a network gets an address — IPv4, IPv6, subnets and CIDR, public vs private addresses, NAT, ports, and how cloud systems use them.
---

## The idea in one sentence

**An IP address is the address of a device on a network, so that data sent to it can find its way there — exactly like a house number lets a letter reach the right home.**

Every phone, laptop, server, printer and smart TV that talks over the internet has at least one IP address. When your browser fetches a web page, the request travels across dozens of machines, and each one uses the destination IP address to decide where to send it next.

## A real-life picture: postal addresses

A postal address has layers: country, city, area, street, house number. The post office in Mumbai does not need to know every house in Delhi; it only needs to know "this letter goes to Delhi" and hands it on. The Delhi office then works out the area, and so on.

IP addresses work the same way. The first part of an address identifies a **network** (like a city and street), and the last part identifies a **device on that network** (like the house number). Routers — the post offices of the internet — only need to know which direction a network lies in, not where every single device is.

## IPv4: the classic address

An IPv4 address is a **32-bit number**. Because long binary numbers are hard for humans to read, we split the 32 bits into four groups of 8 bits (called *octets*) and write each group as a decimal number from 0 to 255, separated by dots:

```text
Dotted decimal :   192   .   168   .    1    .   25
Binary         : 11000000.10101000.00000001.00011001
```

32 bits allow 2³² ≈ **4.3 billion** addresses. That sounded enormous in the 1980s. Today there are far more devices than that, which is why IPv4 addresses ran out and two solutions appeared: **private addresses with NAT**, and **IPv6**. You will see both below.

### Network part and host part

An IPv4 address is split into two parts:

- The **network part** — shared by every device on the same network.
- The **host part** — unique to each device inside that network.

Where the split happens is described by the **subnet mask** or, more commonly today, **CIDR notation**.

## Subnets and CIDR notation

CIDR (Classless Inter-Domain Routing) writes the address followed by a slash and the number of bits that belong to the network:

```text
192.168.1.0/24
             └─ the first 24 bits are the network; the last 8 bits are for hosts
```

The number after the slash is called the **prefix length**. The rest of the bits are for devices. A few prefixes you will meet constantly:

| CIDR | Subnet mask | Host bits | Total addresses | Typical use |
| --- | --- | --- | --- | --- |
| /32 | 255.255.255.255 | 0 | 1 | A single specific machine (e.g. in a firewall rule) |
| /28 | 255.255.255.240 | 4 | 16 | A tiny subnet |
| /24 | 255.255.255.0 | 8 | 256 | A home network or one cloud subnet |
| /20 | 255.255.240.0 | 12 | 4,096 | A larger cloud subnet |
| /16 | 255.255.0.0 | 16 | 65,536 | A whole cloud VPC |
| /8 | 255.0.0.0 | 24 | 16,777,216 | A very large private network |

The formula is simple: **total addresses = 2^(32 − prefix)**.

### Worked example: what is inside 10.0.4.0/22?

1. Host bits = 32 − 22 = 10, so the block holds 2¹⁰ = **1,024 addresses**.
2. 1,024 addresses = 4 blocks of 256, so the range spans four values of the third octet: **10.0.4.0 to 10.0.7.255**.
3. On a traditional network the first address (10.0.4.0) is the *network address* and the last (10.0.7.255) is the *broadcast address*, leaving **1,022 usable host addresses**.
4. Cloud providers reserve a few more. In AWS, for example, every subnet loses 5 addresses (the network address, the VPC router, DNS, one reserved for future use, and the broadcast address), so a /24 subnet there gives 251 usable addresses, not 254.

### Is this address inside that subnet?

To check whether `10.0.6.77` is inside `10.0.4.0/22`, compare only the first 22 bits:

```text
10.0.4.0   third octet = 4 = 000001 00
10.0.6.77  third octet = 6 = 000001 10
                              ^^^^^^ first 6 bits of the 3rd octet match (8 + 8 + 6 = 22 bits)
```

The first two octets match and the first 6 bits of the third octet match, so yes — it is inside. Firewalls, security groups and routing tables make this exact comparison millions of times a second.

## Public and private addresses

Some IPv4 ranges are reserved for **private** use. They are never routed on the public internet, so every home, office and cloud network can reuse them freely:

| Private range | CIDR | Size |
| --- | --- | --- |
| 10.0.0.0 – 10.255.255.255 | 10.0.0.0/8 | about 16.8 million |
| 172.16.0.0 – 172.31.255.255 | 172.16.0.0/12 | about 1 million |
| 192.168.0.0 – 192.168.255.255 | 192.168.0.0/16 | 65,536 |

A **public** address is globally unique and reachable from the internet. Your home router has one public address from your internet provider; every device behind it has a private address such as 192.168.1.25.

### Other special addresses

| Address | Meaning |
| --- | --- |
| 127.0.0.1 (127.0.0.0/8) | Loopback — "this machine itself". Used to talk to a service running locally. |
| 0.0.0.0 | "All addresses on this machine" when a server listens; "no address yet" in other contexts. |
| 169.254.0.0/16 | Link-local — a device gives itself one of these when it cannot get an address from DHCP. Cloud providers also use 169.254.169.254 for instance metadata. |
| 255.255.255.255 | Broadcast to every device on the local network. |

A practical tip: a server that listens on `127.0.0.1:8000` can only be reached from the same machine. To accept connections from other machines it must listen on `0.0.0.0:8000` (or a specific network address). This exact mistake — "it works on my laptop but not in Docker" — trips up many beginners.

## NAT: many private devices, one public address

**Network Address Translation (NAT)** lets many devices with private addresses share one public address.

```text
Laptop 192.168.1.25:51000 ──┐
                            ├──► Router (public 203.0.113.7) ──► Internet server 93.184.216.34:443
Phone  192.168.1.30:51000 ──┘
```

When your laptop sends a request, the router replaces the private source address and port with its own public address and a port of its choice, and remembers the mapping. When the reply comes back, it uses that memory to forward the reply to the right device. To the outside world, the whole household looks like one machine.

In the cloud, the same idea appears as a **NAT gateway**: servers in a private subnet (no public addresses, so nobody can connect *to* them) can still reach out to the internet to download updates or call external APIs.

NAT saved IPv4 from running out years ago, but it has costs: devices behind NAT cannot easily accept incoming connections, which complicates peer-to-peer apps, video calls and gaming.

## IPv6: the long-term answer

IPv6 addresses are **128 bits** long, giving 2¹²⁸ ≈ 3.4 × 10³⁸ addresses — enough to give every device its own public address with room to spare for centuries.

They are written as eight groups of four hexadecimal digits, separated by colons:

```text
2001:0db8:0000:0000:0000:ff00:0042:8329
```

Two rules make them shorter:

1. Leading zeros in each group can be dropped: `0db8` → `db8`, `0042` → `42`.
2. One run of consecutive all-zero groups can be replaced by `::` (only once per address).

```text
2001:0db8:0000:0000:0000:ff00:0042:8329
2001:db8::ff00:42:8329
```

Useful IPv6 addresses: `::1` is loopback (the same as 127.0.0.1), and addresses starting with `fe80::` are link-local. A typical IPv6 subnet is a /64, which contains 2⁶⁴ addresses — so large that subnet sizing stops being a worry.

| | IPv4 | IPv6 |
| --- | --- | --- |
| Length | 32 bits | 128 bits |
| Notation | 192.168.1.25 | 2001:db8::25 |
| Addresses | about 4.3 billion | about 3.4 × 10³⁸ |
| NAT needed? | Usually, because of scarcity | Rarely |
| Header | Variable length, has a checksum | Fixed 40 bytes, simpler for routers |
| Address setup | DHCP or manual | Can configure itself (SLAAC), or DHCPv6 |

Today most networks run **dual-stack** — both IPv4 and IPv6 at once. When designing public systems, make sure load balancers and DNS publish both an `A` record (IPv4) and an `AAAA` record (IPv6) where your provider supports it, so mobile networks that are IPv6-first reach you without translation.

## Ports: which program on the machine?

An IP address gets data to the right **machine**. A **port** gets it to the right **program** on that machine. A port is a 16-bit number from 0 to 65,535. Together, the address and port identify an endpoint, written like `93.184.216.34:443`.

| Port | Common use |
| --- | --- |
| 22 | SSH (remote login) |
| 53 | DNS |
| 80 | HTTP |
| 443 | HTTPS |
| 5432 | PostgreSQL |
| 3306 | MySQL |
| 6379 | Redis |
| 27017 | MongoDB |
| 9092 | Kafka |

Ports below 1024 are "well-known" ports. When your browser connects to a server, your side uses a random temporary port (an *ephemeral* port — by default between 32768 and 60999 on Linux, and 49152–65535 on Windows and macOS).

A single TCP connection is uniquely identified by **four values**: source IP, source port, destination IP and destination port. This is why one server can hold hundreds of thousands of connections on the same port 443 — each one differs in the client's address or port.

## How devices get their addresses

- **Static** — typed in by an administrator. Used for things whose address must never change, such as DNS servers or a database that other systems connect to by address.
- **Dynamic (DHCP)** — when a device joins a network, it asks a DHCP server "please give me an address", and receives one on a lease (for example, for 24 hours). Your phone gets a new address this way every time it joins a Wi-Fi network.

In the cloud, every virtual machine receives a private address from its subnet automatically. If you need a public address that stays fixed even when the machine is replaced, you reserve one (AWS calls it an *Elastic IP*), or — far better — you put a load balancer in front and point DNS at the load balancer.

## Why IP addressing matters in system design

You rarely calculate binary by hand at work, but IP addressing shows up in every real architecture:

- **Network layout in the cloud.** A VPC (virtual private cloud) is given a private range, say `10.0.0.0/16`, and split into subnets: public subnets for load balancers, private subnets for app servers, and isolated subnets for databases. Choosing ranges that do not overlap matters when networks are later connected to each other or to an office.
- **Security rules.** Security groups and firewalls allow traffic by address and port: "the database accepts port 5432 only from the app servers' subnet `10.0.2.0/24`."
- **Clients do not hard-code server IPs.** Servers come and go as you scale. Clients use names (DNS) and talk to load balancers, whose addresses stay stable.
- **Rate limiting and abuse protection** often work per client IP — but with NAT, thousands of users of a college or mobile network can share one public IP, so a per-IP limit that is too strict will block innocent people.
- **Real client IPs behind proxies.** Behind a load balancer, your app sees the load balancer's address as the source. The real client address is passed in a header such as `X-Forwarded-For`. You will meet this again in [Proxies](/notes/system-design/proxies/).
- **Anycast.** Large DNS providers and CDNs announce the *same* IP address from many locations around the world; the internet's routing delivers each user to the nearest one. That is how one address can be served from 300 cities.

## Try it yourself

On Linux or macOS:

```bash
$ ip addr          # your machine's addresses (use `ifconfig` on older systems)
$ ping -c 3 example.com
$ dig +short example.com A        # the IPv4 address of a name
$ dig +short example.com AAAA     # its IPv6 address
```

On Windows, use `ipconfig` and `nslookup example.com`. Look for your private address (often `192.168.x.x` or `10.x.x.x`) and notice that it differs from the public address websites see.

## Common mistakes

- **Overlapping private ranges.** Two VPCs both using `10.0.0.0/16` cannot be peered or connected to the same VPN cleanly. Plan address ranges early.
- **Subnets that are too small.** Auto-scaling groups, containers and serverless functions can each consume an address. A /28 subnet (16 addresses, 11 usable in AWS) fills up fast.
- **Hard-coding IP addresses** in application config. Servers are replaced; use DNS names and service discovery instead.
- **Listening on 127.0.0.1 inside a container** and wondering why nothing outside can connect.
- **Trusting `X-Forwarded-For` blindly.** Anyone can send that header. Only trust the value added by your own load balancer.

## Interview questions to practise

**1. How many usable host addresses are in a /26 network?**
Host bits = 32 − 26 = 6, so there are 2⁶ = 64 addresses. Removing the network and broadcast addresses leaves 62 usable addresses on a traditional network (fewer in clouds that reserve extra addresses — 59 in AWS).

**2. What is the difference between a public and a private IP address?**
A public address is globally unique and routable on the internet. A private address comes from the reserved ranges 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16; it is reusable in every private network and is not routed on the internet, so devices using it reach the internet through NAT.

**3. Why was IPv6 created, and what changes for a system designer?**
IPv4's 32-bit space (about 4.3 billion addresses) ran out. IPv6 uses 128 bits, removing scarcity and most of the need for NAT. For designers, it mainly means publishing AAAA records, making sure load balancers and firewalls handle IPv6, and storing client IP addresses in fields wide enough for IPv6 (not a 15-character string).

**4. How can a server handle 100,000 connections on port 443?**
A TCP connection is identified by the four values source IP, source port, destination IP and destination port. All connections share the same destination address and port, but each comes from a different client address or port, so each is unique. The practical limits are memory, file descriptors and CPU, not the port number.

**5. Your app behind a load balancer logs every request as coming from 10.0.1.12. Why, and how do you fix it?**
The load balancer opens its own connection to the app, so the app sees the load balancer's private address as the source. The load balancer adds the original client address in a header such as `X-Forwarded-For` (or uses the PROXY protocol); configure the app or web server to read it — but only trust it when the request really came from your own load balancer.

## Key takeaways

- An IP address identifies a device on a network; a port identifies a program on that device.
- IPv4 is 32 bits (about 4.3 billion addresses); IPv6 is 128 bits and practically unlimited.
- CIDR notation `/n` says how many leading bits are the network; a block holds 2^(32 − n) addresses.
- Private ranges (10/8, 172.16/12, 192.168/16) are reused everywhere and reach the internet through NAT.
- In system design, addresses shape VPC and subnet layout, firewall rules, rate limiting and client-IP logging — but clients should reach servers by **name**, not by hard-coded address.

**Next:** an address tells data *where* to go. The [OSI model](/notes/system-design/osi-model/) explains *how* it travels there, layer by layer.
