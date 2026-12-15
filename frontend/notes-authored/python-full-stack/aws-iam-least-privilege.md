---
title: AWS IAM Least Privilege
description: IAM policies define allowed actions on resources and roles supply workload identities. An upload service may write assignment objects but should never administer the entire account.
---
## The idea in one sentence

**IAM policies define allowed actions on resources and roles supply workload identities.**

## A practical example

An upload service may write assignment objects but should never administer the entire account.

**Study focus** — AWS IAM: users, roles, policies, least privilege principle

Plan with local resources and placeholders. Provisioning cloud services can incur charges.

```text
Principal -> application workload role
Action -> s3:PutObject
Resource -> approved bucket and submission prefix
Conditions -> required transport and organisational constraints
```

## How it works

Prefer temporary workload credentials through roles. Review the combined effect of identity policies, resource policies and explicit denials. Human administration and runtime access should have separate identities.

### A closer look

Separate a deployment identity from the identity used while serving normal requests. Uploading a release may need permission to publish a named build. The running application often needs only read access to a smaller set of objects. Review inactive permissions regularly and describe exactly which feature fails if a proposed permission is removed.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **AWS IAM Least Privilege** | A service has deployment privileges | Separate runtime and release roles |
| [AWS RDS for PostgreSQL](/notes/python-full-stack/aws-rds-for-postgresql/) | Reconnects fail after database maintenance | Review endpoint resolution and pool health handling |
| [Managed Python Deployment](/notes/python-full-stack/managed-python-deployment/) | A rollout constantly restarts healthy workers | Distinguish readiness checks from process liveness |

## Interview question

**Why can a permitted upload still fail?**

A bucket policy, encryption key policy or organisational restriction may deny a required action.

## Practice exercise

Draft an access matrix for an uploader, a reader and a backup job. Explain why deleting objects is unnecessary for two of them.

### Check your solution

The uploader may create approved objects and the reader may fetch allowed objects. Neither needs general deletion power. Backup access should follow a separate retention policy.

## Key takeaways

- Separate runtime and release roles.
- IAM policies define allowed actions on resources and roles supply workload identities.

## Module revision

From [DNS and Domain Routing](/notes/python-full-stack/dns-and-domain-routing/)

**Why can visitors see different targets temporarily?**

Resolvers cache prior answers for their remaining TTL. A new value cannot instantly clear every cache.

**Next:** [Managed Python Deployment](/notes/python-full-stack/managed-python-deployment/).
