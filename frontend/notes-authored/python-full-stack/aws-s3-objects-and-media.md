---
title: AWS S3 Objects and Media
description: S3 stores objects by bucket and key and supports policies for different access requirements. Course logos are public while assignment PDFs belong to individual learners.
---
## The idea in one sentence

**S3 stores objects by bucket and key and supports policies for different access requirements.**

## A practical example

Course logos are public while assignment PDFs belong to individual learners.

**Study focus** — AWS S3: storing and serving static/media files

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Public asset key -> assets/course-v3.webp
Private object key -> submissions/7/opaque-id.pdf
Authorised request -> short-lived access grant
```

## How it works

Use separate access policies for trusted assets and private submissions. A server verifies ownership before issuing a bounded download. Treat a signed URL as a temporary credential and avoid logging it.

### A closer look

Uploading a new object over an old key can leave cached content visible until expiry. Immutable names for public versioned assets avoid that ambiguity. A private submission may also need retention and deletion records. Record the storage key in an authorised database row and avoid using a student's name or email as a publicly visible identifier.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **AWS S3 Objects and Media** | Private files share public caching rules | Separate object access policies and retention |
| [AWS EC2 Deployment Planning](/notes/python-full-stack/aws-ec2-deployment-planning/) | A replacement loses uploads | Identify instance-local data and move persistent records |
| [AWS RDS for PostgreSQL](/notes/python-full-stack/aws-rds-for-postgresql/) | Reconnects fail after database maintenance | Review endpoint resolution and pool health handling |

## Interview question

**Does a folder-looking key protect content?**

Prefixes organise object names. Access depends on effective policies and grants.

## Practice exercise

Draft a local storage adapter with save and authorised download operations. Include retention, deletion and transfer costs in a future migration plan.

### Check your solution

A storage key should be independent of the local filesystem. Private downloads must verify the requesting learner. Storage duration, retrieval and data transfer all influence future costs.

## Key takeaways

- Separate object access policies and retention.
- S3 stores objects by bucket and key and supports policies for different access requirements.

## Module revision

From [Managed Python Deployment](/notes/python-full-stack/managed-python-deployment/)

**Why separate state from an application revision?**

Replacement instances may have empty local storage and old revisions may need to resume traffic.

**Next:** [AWS RDS for PostgreSQL](/notes/python-full-stack/aws-rds-for-postgresql/).
