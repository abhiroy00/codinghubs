---
title: Docker, AWS and CI/CD for Python
description: Trace a Python release from Git to Docker, Nginx and AWS. Plan database migrations, React hosting, health checks, backups and rollback drills.
---
A release succeeds in CI but users see a blank page on refreshing /jobs/12. The home page still works. Before restarting the database, inspect the request. A static host may be looking for a file named 12 instead of serving the React entry document.

## Map each request to its owner

A typical deployment routes the browser through DNS and a TLS endpoint. Nginx serves static assets or proxies API traffic to Gunicorn. A WSGI worker calls Django or Flask. PostgreSQL stores durable records and Redis may hold disposable cached data. A separate worker handles queued tasks. Plan a compatible ASGI path for WebSockets.

On Linux use `pwd`, `ls -la`, `id` and `ls -ld /srv/app` to compare the working directory and file permissions with the service user. A process needs search permission on parent directories. Use SSH keys for approved hosts, protect the private key with a passphrase and verify host fingerprints before connecting. `ssh-keygen -t ed25519` creates a key pair. Keep the private half off the server.

## Turn a commit into an image

Use git init for a new repository. Stage selected files with git add and record a commit. Branch for the change, review the GitHub pull request and merge once checks pass. Rebase only when rewriting that branch's history is acceptable. Tag the resulting build with its commit so rollback identifies exactly what ran.

```dockerfile
FROM python:3.12-slim
WORKDIR /srv/app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN useradd --create-home appuser
COPY . .
USER appuser
EXPOSE 8000
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000"]
```

This teaching image assumes a Django project with Gunicorn in its requirements and dependencies available as wheels. Copying requirements first allows a code-only change to reuse the installation layer. Add .env, .git, virtual environments and local data to .dockerignore. Pin and maintain the base image for a real release. Inject configuration at runtime.

A Docker image is the packaged filesystem and configuration. A container is a running instance. In Compose name services web, db and redis. The database hostname inside web is db. Localhost refers to web itself. Persist database data in a volume and use readiness checks with bounded retries. A volume alone cannot restore yesterday's records.

## Rehearse a deployment

1. Run lint, unit tests and a disposable database migration in GitHub Actions.
2. Build the image once and test startup with production-like settings and synthetic data.
3. Back up the database and apply a compatible migration once. Add a nullable field before switching readers or removing old fields.
4. Start the new revision and check readiness. Route a small share through the Nginx upstream pool.
5. Compare error rate, response latency and a real read path. Shift traffic back if checks fail.

Rolling back application code may fail after a destructive schema change. Practise restoring a backup into an isolated database. Compare row counts, a recent known record and elapsed recovery time. Recovery point measures acceptable data loss. Recovery time measures acceptable downtime.

## Translate the local design to AWS

EC2 supplies compute. Security groups restrict traffic and an Elastic IP can provide a stable address. Use an IAM role with narrow policies for the workload. Keep RDS PostgreSQL private and connect Django with verified TLS. Separate public static assets from private uploads in S3. CloudFront can distribute a React build. Cache fingerprinted assets longer than the entry HTML.

Compare an Elastic Beanstalk environment or an App Runner service where available with managing instances yourself. Check account eligibility and recurring charges before choosing. DNS records at Route 53 or Namecheap must be edited at the authoritative provider. For self-managed EC2, Certbot can automate Let's Encrypt renewal. Monitor expiry and review CloudWatch logs without credentials.

**Microservices lab** Keep the exercise local to avoid cloud charges. Run two Compose services behind Nginx. Stop one, verify the other still responds and correlate a failed request with logs. Check a direct React deep link, a missing asset and an unknown API URL separately. Only the first should receive the React entry page.

## Lessons in this module

1. [Linux Files and Permissions](/notes/python-full-stack/linux-files-and-permissions/)
2. [Git Commits and Branches](/notes/python-full-stack/git-commits-and-branches/)
3. [GitHub Pull Requests](/notes/python-full-stack/github-pull-requests/)
4. [SSH Keys and Remote Access](/notes/python-full-stack/ssh-keys-and-remote-access/)
5. [Docker Images and Containers](/notes/python-full-stack/docker-images-and-containers/)
6. [Docker Compose Networking](/notes/python-full-stack/docker-compose-networking/)
7. [Gunicorn WSGI Workers](/notes/python-full-stack/gunicorn-wsgi-workers/)
8. [Nginx Reverse Proxy](/notes/python-full-stack/nginx-reverse-proxy/)
9. [Environment Configuration](/notes/python-full-stack/environment-configuration/)
10. [AWS EC2 Deployment Planning](/notes/python-full-stack/aws-ec2-deployment-planning/)
11. [AWS S3 Objects and Media](/notes/python-full-stack/aws-s3-objects-and-media/)
12. [AWS RDS for PostgreSQL](/notes/python-full-stack/aws-rds-for-postgresql/)
13. [AWS IAM Least Privilege](/notes/python-full-stack/aws-iam-least-privilege/)
14. [Managed Python Deployment](/notes/python-full-stack/managed-python-deployment/)
15. [GitHub Actions CI and CD](/notes/python-full-stack/github-actions-ci-and-cd/)
16. [DNS and Domain Routing](/notes/python-full-stack/dns-and-domain-routing/)
17. [Certbot and HTTPS Renewal](/notes/python-full-stack/certbot-and-https-renewal/)
18. [CloudWatch and Application Logs](/notes/python-full-stack/cloudwatch-and-application-logs/)
19. [Database Backups and Recovery](/notes/python-full-stack/database-backups-and-recovery/)
20. [React on S3 and CloudFront](/notes/python-full-stack/react-on-s3-and-cloudfront/)

**Next:** [Linux Files and Permissions](/notes/python-full-stack/linux-files-and-permissions/).
