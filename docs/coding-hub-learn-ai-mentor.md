# Coding Hub Learn AI Mentor

Open **AI Mentor** in an accessible published lesson in the web LMS or native app. Ask one question about that lesson. The API checks current lesson access and version, ranks matching passages from published Concept, Practice and Application text, and returns up to three bounded excerpts. It excludes drafts, assessment content, personal notes and submissions. The server does not keep a conversation history.

With `LESSON_MENTOR_AI_ENABLED=False` (the default), questions return matching excerpts without calling an external service. Set it to `True` in staging to enable generated hints using the existing Gemini/Groq configuration. The selected excerpts and the question are sent to the configured provider when generation is enabled. The clients show only display text and server-selected sources. Questions without matching text skip generation. Invalid citation IDs suppress the generated answer.

The mentor uses the shared AI burst limit, success-count daily quotas and `AIUsage` provider/token/status records. These quotas are application controls and do not replace a provider billing cap. Stay within existing approved free-tier usage. This phase adds no infrastructure, paid account or database migration. Retrieval is limited to the current lesson and works best when the question uses its terminology.

For staging, publish a reviewed lesson and use an enrolled test account to verify excerpts, an unmatched question and a rejected stale lesson version. Verify access denial with an account without enrollment. If generation is enabled, check hint quality, provider usage and the source excerpts before the learner rollout.

## Master switch

AI-powered platform features are off by product decision. `AI_FEATURES_ENABLED` (default `false`) must be on before `LESSON_MENTOR_AI_ENABLED` has any effect. While it is off, learners see the tool as **Search this lesson**, which returns matching passages from the published lesson only.
