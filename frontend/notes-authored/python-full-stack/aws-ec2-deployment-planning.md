---
title: AWS EC2 Deployment Planning
description: EC2 provides virtual machines whose operating system and application runtime need explicit management. A team compares hosting a single Django instance with running a managed platform.
---
## The idea in one sentence

**EC2 provides virtual machines whose operating system and application runtime need explicit management.**

## A practical example

A team compares hosting a single Django instance with running a managed platform.

**Study focus** — AWS EC2: launching instances, security groups, Elastic IP

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Public DNS -> HTTPS endpoint -> reverse proxy
Proxy -> loopback WSGI service -> private database
Maintenance -> approved administrative channel
```

## How it works

Choose an image, region and instance size based on measured demand. Security groups restrict permitted network traffic. An Elastic IP can provide a stable public address where justified. Compute, storage and addresses may incur charges.

### A closer look

An instance restart, a stop and a replacement have different implications for network addresses and local state. Plan for replacement as the worst ordinary case. Describe how a new machine obtains its image, service configuration and authorised workload role. Verify that restoring service does not depend on someone remembering manual edits from a previous shell session.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **AWS EC2 Deployment Planning** | A replacement loses uploads | Identify instance-local data and move persistent records |
| [Environment Configuration](/notes/python-full-stack/environment-configuration/) | The string false enables debugging | Parse and validate the configuration explicitly |
| [AWS S3 Objects and Media](/notes/python-full-stack/aws-s3-objects-and-media/) | Private files share public caching rules | Separate object access policies and retention |

## Interview question

**What survives replacing an instance?**

Data survives only under the configured storage and retention policy. Keep deployments reproducible and persistent state separate.

## Practice exercise

Design the topology on paper. Identify public ports, private dependencies, backup ownership and the approval needed before provisioning.

### Check your solution

The diagram should place application and database traffic on controlled paths. Persistent data needs an independent recovery plan and any paid infrastructure requires prior budget approval.

## Key takeaways

- Identify instance-local data and move persistent records.
- EC2 provides virtual machines whose operating system and application runtime need explicit management.

## Module revision

From [AWS IAM Least Privilege](/notes/python-full-stack/aws-iam-least-privilege/)

**Why can a permitted upload still fail?**

A bucket policy, encryption key policy or organisational restriction may deny a required action.

**Next:** [AWS S3 Objects and Media](/notes/python-full-stack/aws-s3-objects-and-media/).
