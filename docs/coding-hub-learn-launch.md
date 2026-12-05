# Coding Hub Learn deployment and launch

The web and API rollout uses the existing `main` deployment backed by PostgreSQL, ECR and SSM. CI checks the three clients. The deployment backs up the database, applies migrations, checks the deployed release SHA, and verifies the homepage portal link and unauthenticated access boundaries. See [Deployment](../DEPLOY.md) for the infrastructure and access procedures.

The first learner pilot needs a reviewed published lesson, a confirmed mapping between the academy and commerce course, and a test enrollment. Verify the enrolled account can resume the lesson, see its timetable, submit assessments, and read payment and certificate data. A second, unenrolled account should be denied protected course content. Curriculum publication and enrollment remain explicit staff operations.

External AI generation, class email and Expo push default to off. Enable each after its test-mode or staging verification. The class reminder worker is opt-in through the Compose profile documented in the [live classes guide](coding-hub-learn-live-classes.md). Mobile CI generates bundles for verification. Signed native distribution and app-store release require the school's release credentials and device checks. Keep payments in the existing provider mode until the business verifies course prices and capture with a test transaction.

If a rollout fails, check the Actions deploy job and its remote log. If the new application is serving and needs rollback, revert the release changes through the normal deploy workflow while retaining the additive database schema. Use the pre-migration backup for a separately approved database recovery only. Restoring that backup replaces newer records.
