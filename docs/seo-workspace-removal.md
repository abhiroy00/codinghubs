# Permanent SEO Workspace removal

The owner requested permanent removal on 30 November 2026, including its frontend, backend and database.

The separate workspace application, its dependencies, Compose configuration, build/release jobs, setup documentation and admin navigation link are removed. `/seo` and all `/seo/` paths return HTTP 410. The website's own SEO metadata, sitemaps, CMS editing tools and production database are retained.

The production deployment runs `infra/retire-seo-workspace.py` after the new website release is healthy and the retired URLs return 410. It verifies Docker project/service ownership and private bind mounts before stopping the two dedicated services. It permanently removes the workspace database, application state, credentials, backups, dedicated volumes/images and workspace files in old deployment bundles. It does not create another workspace backup. Repeat deployments do not recreate the app.

Removal tests cover isolation from the website database, symlink rejection, wrong-project/shared-mount rejection, orphan-storage ownership evidence, idempotence and refusal to delete before the retirement release is live. The existing main database backup and record-preservation checks remain part of deployment.

Dedicated public SEO runtime releases/tags and the desktop workspace directory are removed separately after server verification. Normal historical Git commits are not rewritten; they contain source history, not the private workspace database.
