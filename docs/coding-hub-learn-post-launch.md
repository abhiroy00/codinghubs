# Coding Hub Learn post-launch operations

In Django admin, open **Learning → Learning courses**. The list shows the commerce mapping, including an inactive mapped course, and the number of published lessons. Open a candidate course to see **Enrolled pilot readiness**. It checks course visibility, an active commerce mapping, enrollment restrictions, lesson coverage across all modules, and the presence of an active learner with eligible access.

Readiness is a read-only check. It helps staff choose the next action without changing the course, enrollment or payment records. A fully published lesson count can still leave an empty module. Review that module in the course outline before publishing the course.

When the course is ready for a smoke test, use an authorized test learner to verify resume, assessment submission, grade review and access revocation. Confirm an unenrolled account cannot access private lesson content. See the [launch guide](coding-hub-learn-launch.md) for external integration and native release checks.

The existing **Cosine Similarity** draft is a candidate to rehearse the workflow. Run `python manage.py test apps.learning.test_enrolled_pilot` from `backend/`. The test uses that lesson material, a temporary course mapping and test accounts. It exercises the real publication action, mentor excerpts, quiz, progress, assignment review and revocation. The fixture's review and mapping have no effect on production. Before a real pilot, staff must approve the learner course, confirm its commerce mapping and review its lesson material and claims.
