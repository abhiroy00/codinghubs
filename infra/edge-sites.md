# Other sites on the codinghubs server

The production host (`i-0f82e236e55565dc7`, ap-south-1) also serves **api-tools.innovativeais.com**.
The codinghubs `frontend` container owns ports 80/443, so it is the single public edge for both sites,
which keeps real client IPs for Django's IP-based throttles.

```
internet :443 ─► codinghubs frontend nginx (container)
                   ├─ codinghubs.in / www / admin  ─► backend:8000 (as before)
                   └─ api-tools.innovativeais.com  ─► host.docker.internal:8090
                                                        └─ host nginx ─► 127.0.0.1:4322 office / 4323 audit
```

Host-side pieces (not in this repo; they live only on the server):

| Path | What |
|---|---|
| `/opt/edge-sites/*.conf` | Extra nginx server blocks, mounted at `/etc/nginx/edge-sites` and included by `frontend/nginx.conf`. |
| `/etc/letsencrypt` | Host certbot (api-tools cert), mounted read-only at `/etc/edge-certs`. Renewal hook reloads the frontend container. |
| `/var/www/innovative-acme` | ACME webroot for the api-tools cert. |
| `/etc/nginx/sites-enabled/innovative-api` | Host nginx on :8090 (localhost + docker networks only): origin check, rate limit, proxy to the Node services. |
| `/opt/innovative-tools`, `innovative-{audit,office,premium}.service` | The tools Node services (systemd). |

If the directories are empty or missing, the frontend still starts: the include matches nothing.

The office service also needs the `gotenberg/gotenberg` image. A stopped container named
`gotenberg-keep` with the label `keep-on-deploy=true` holds it, so `deploy-remote.sh` does not prune it.
