# Coding Hub platform — database schema (Phase 0)

PostgreSQL 16. Existing tables stay; new tables are added through additive Django migrations. Diagrams mark proposed entities with `NEW`; everything else exists today.

## Conventions

- Every new table has `created_at` and `updated_at`. Foreign keys are indexed. Filter and sort fields get composite indexes.
- Uniqueness is enforced in the database (for example one attempt number per user and test, one XP award per source).
- Records referenced by grades, payments or certificates use `PROTECT` and soft deletion (`is_active` or `archived_at`) instead of hard deletes.
- Multi-step changes (submit attempt, issue certificate, grade, enroll in bulk) run in transactions with row locks where counts or versions matter.
- Migrations are additive first. A column or table is dropped only in a later release after the code no longer uses it, with a backup taken by the deploy pipeline.

## 1. Identity, roles and organizations

```mermaid
erDiagram
  User ||--o| StudentProfile : has
  User }o--o{ Group : "role groups"
  User ||--o{ LoginSession : signs_in
  Organization ||--o{ OrganizationMember : has
  User ||--o{ OrganizationMember : belongs
  Organization ||--o{ Batch : runs
  User ||--o{ AuditLog : acts

  User { int id string username string email string phone bool is_staff bool is_superuser }
  StudentProfile { int id "NEW" int user_id string headline json education json experience json skills string github_url string linkedin_url string portfolio_url file photo file resume json career_interests }
  Organization { int id "NEW" string name string kind "college or corporate" string slug bool is_active }
  OrganizationMember { int id "NEW" int organization_id int user_id string role "admin or learner" }
  AuditLog { int id "NEW" int actor_id string action string target_type string target_id json changes datetime at }
```

`AuditLog` and `StudentProfile` live in the `accounts` app; `Organization` and `OrganizationMember` live in the new `organizations` app; `Batch.organization` links a batch to a partner (all built in Phase 1). Profile photos and resumes are stored in private storage under random names and deleted with the profile. Roles: Super Admin is `is_superuser`. Admin, Instructor (existing `Educators` group), Mentor, Placement Officer are groups. Organization Admin is `OrganizationMember.role = admin`.

## 2. Courses, enrollment and learning

```mermaid
erDiagram
  CourseCategory ||--o{ Course : groups
  Course ||--o| LearningCourse : "commerce mapping"
  Course ||--o{ Enrollment : has
  User ||--o{ Enrollment : holds
  Order |o--o| Enrollment : pays
  LearningCourse ||--o{ Module : has
  Module ||--o{ Chapter : has
  Chapter ||--o{ Concept : "lessons"
  Concept ||--o{ LessonResource : files
  Concept ||--o{ Progress : tracks
  LearningCourse ||--o{ VideoLesson : series
  VideoLesson ||--o{ VideoProgress : tracks
  LearningCourse ||--o{ CourseInstructor : taught_by
  LearningCourse ||--o{ CourseReview : reviewed

  Course { int id string slug string name int price bool is_active }
  Enrollment { int id int user_id int course_id int order_id datetime revoked_at datetime expires_at "NEW field" }
  LearningCourse { int id string slug bool requires_enrollment bool is_active json completion_rule "NEW field" }
  Concept { int id string slug json content json published int version string status }
  Progress { int id int user_id int concept_id json parts bool bookmark text notes int best_score }
  LessonResource { int id "NEW" int concept_id string title file file string url string kind bool downloadable }
  CourseInstructor { int id "NEW" int course_id int user_id string role }
  CourseReview { int id "NEW" int course_id int user_id int rating text body string status }
```

`VideoLesson` gains `is_preview` (NEW field): a preview video is public, published on YouTube as Public, marked up with `VideoObject` and listed in the video sitemap. Indexable content types gain SEO fields (title, description, Open Graph image, canonical override, `noindex`) where they do not have them yet, following the existing `SeoMixin` in `apps/content`.

## 3. Batches, live classes and attendance

```mermaid
erDiagram
  Batch ||--o{ BatchMembership : enrolls
  Batch ||--o{ Session : schedules
  Session ||--o{ AttendanceRecord : records
  BatchMembership ||--o{ AttendanceRecord : for
  Session ||--o{ SessionResource : shares
  Session ||--o{ SessionFeedback : receives
  Classroom ||--o{ Batch : hosts

  Batch { int id string name int course_id string mode int trainer_id int organization_id "NEW field" }
  Session { int id int batch_id datetime starts_at datetime ends_at string join_url string recording_url "NEW field" bool cancelled }
  AttendanceRecord { int id int session_id int membership_id string status int marked_by_id }
  SessionResource { int id "NEW" int session_id string title file file string url }
  SessionFeedback { int id "NEW" int session_id int user_id int rating text comment }
```

## 4. Assessments and assignments

```mermaid
erDiagram
  QuestionBank ||--o{ Question : contains
  Question ||--o{ QuestionOption : has
  Test ||--o{ TestSection : has
  TestSection ||--o{ TestQuestion : includes
  Question ||--o{ TestQuestion : used_in
  Test ||--o{ TestAttempt : taken
  TestAttempt ||--o{ TestResponse : answers
  TestAttempt ||--o{ AttemptEvent : logs
  Assignment ||--o{ AssignmentTarget : assigned_to
  Assignment ||--o{ CourseworkSubmission : receives
  CourseworkSubmission ||--o{ Grade : graded

  QuestionBank { int id "NEW" string title int course_id int owner_id }
  Question { int id "NEW" string type text prompt decimal marks decimal negative_marks string difficulty string topic text explanation }
  QuestionOption { int id "NEW" int question_id text body bool is_correct int position }
  Test { int id "NEW" string title int course_id int batch_id int duration_minutes datetime opens_at datetime closes_at int max_attempts bool shuffle_questions bool shuffle_options string result_release }
  TestAttempt { int id "NEW" int test_id int user_id int number json layout datetime started_at datetime deadline datetime submitted_at decimal score string status }
  TestResponse { int id "NEW" int attempt_id int question_id json answer decimal awarded int graded_by_id }
  AttemptEvent { int id "NEW" int attempt_id string kind datetime at }
  Assignment { int id "NEW" string title text instructions int course_id datetime due_at bool group_work int max_marks }
  AssignmentTarget { int id "NEW" int assignment_id int batch_id int user_id }
  CourseworkSubmission { int id "NEW" int assignment_id int user_id int group_id file file string repository_url text body int version string status }
  Grade { int id "NEW" int submission_id int grader_id decimal marks text feedback bool resubmission_requested }
```

Existing lesson quizzes (`learning.QuizAttempt`) and lesson assignments (`AssignmentSubmission`, `AssignmentReview`) remain unchanged.

## 5. Coding practice

```mermaid
erDiagram
  Problem ||--o{ ProblemTestCase : tests
  Problem ||--o{ PracticeSubmission : receives
  PracticeSubmission ||--o{ TestRunResult : results
  Contest ||--o{ ContestProblem : includes
  Problem ||--o{ ContestProblem : in
  Contest ||--o{ ContestEntry : joined
  ProblemList ||--o{ ProblemListItem : contains
  User ||--o{ SavedProblem : saves

  Problem { int id string slug string title string difficulty json topics json companies text description text editorial "NEW field" bool is_practice "NEW field" }
  ProblemTestCase { int id "NEW" int problem_id text input text expected_output bool is_sample int weight }
  PracticeSubmission { int id "NEW" int problem_id int user_id string language text code string status string verdict int runtime_ms int memory_kb datetime created_at }
  TestRunResult { int id "NEW" int submission_id int test_case_id string verdict int runtime_ms int memory_kb }
  Contest { int id "NEW" string title datetime starts_at datetime ends_at string kind "daily weekly" }
  ContestEntry { int id "NEW" int contest_id int user_id decimal score int penalty }
  ProblemList { int id "NEW" string title string kind "company or topic" }
```

`Problem` is the existing `studio.Problem`. Its JSON `tests` field is migrated into `ProblemTestCase` rows.

## 6. Projects, community and engagement

```mermaid
erDiagram
  Project ||--o{ ProjectAssignment : assigned
  Project ||--o{ ProjectMilestone : has
  ProjectAssignment ||--o{ ProjectSubmission : submits
  ProjectSubmission ||--o{ ProjectReview : reviewed
  Board ||--o{ Thread : has
  Thread ||--o{ Post : has
  Post ||--o{ Vote : receives
  Post ||--o{ ContentReport : reported
  StudyGroup ||--o{ StudyGroupMember : has
  XPRule ||--o{ XPTransaction : awards
  Badge ||--o{ UserBadge : earned

  Project { int id string slug string title string level }
  ProjectAssignment { int id "NEW" int project_id int user_id int batch_id datetime due_at }
  ProjectSubmission { int id "NEW" int assignment_id string repository_url string demo_url json screenshots text notes bool public }
  ProjectReview { int id "NEW" int submission_id int reviewer_id decimal grade text feedback }
  Board { int id "NEW" string scope "course batch topic" int course_id int batch_id }
  Thread { int id "NEW" int board_id int author_id string title int accepted_post_id string status }
  Post { int id "NEW" int thread_id int author_id text body bool is_staff_answer datetime hidden_at }
  XPRule { int id "NEW" string event int points int daily_cap bool is_active }
  XPTransaction { int id "NEW" int user_id string event string source int points }
  Badge { int id "NEW" string slug string title json criteria }
```

## 7. Certificates, careers and placement

```mermaid
erDiagram
  CertificateTemplate ||--o{ Certificate : renders
  Certificate ||--o{ CertificateEvent : history
  User ||--o{ ResumeDocument : writes
  ResumeDocument ||--o{ ResumeVersion : versions
  Company ||--o{ Job : posts
  Job ||--o{ JobApplication : receives
  JobApplication ||--o{ InterviewRound : goes_through
  JobApplication ||--o| Offer : results
  Tutor ||--o{ MockSlot : offers
  MockSlot ||--o| MockInterview : booked
  MockInterview ||--o| MockEvaluation : evaluated

  Certificate { int id string code string kind "NEW field" int template_id "NEW field" string status }
  CertificateTemplate { int id "NEW" string kind string title json layout bool is_active }
  ResumeDocument { int id "NEW" int user_id string template string title }
  ResumeVersion { int id "NEW" int document_id int number json content file pdf }
  Company { int id "NEW" string name string website text about }
  Job { int id string slug string title string company_name int company_id "NEW field" date application_deadline }
  JobApplication { int id "NEW" int job_id int user_id string status int resume_version_id }
  InterviewRound { int id "NEW" int application_id string name datetime scheduled_at string result }
  Offer { int id "NEW" int application_id file letter string joining_status date joining_date }
  MockSlot { int id "NEW" int tutor_id datetime starts_at string kind "technical or HR" }
  MockEvaluation { int id "NEW" int interview_id json scores text feedback }
```

## 8. Payments and notifications

```mermaid
erDiagram
  Order ||--o| Invoice : billed
  Coupon ||--o{ Order : discounts
  Order ||--o{ Refund : refunded
  User ||--o{ Notification : receives
  User ||--o| NotificationPreference : sets

  Order { int id int user_id int course_id string razorpay_order_id int amount string status int coupon_id "NEW field" }
  Invoice { int id "NEW" int order_id string number date issued_on json lines file pdf }
  Coupon { int id "NEW" string code string kind int value datetime starts_at datetime ends_at int max_uses }
  Refund { int id "NEW" int order_id int amount string reason int recorded_by_id }
  Notification { int id "NEW" int user_id string kind string title text body string link datetime read_at }
  NotificationPreference { int id "NEW" int user_id json channels }
```

`leads.Campaign` keeps its marketing role; its `coupon_code` text links to a `Coupon` when one is applied at checkout. Existing `batches.ClassNotification` rows remain readable while new notices use `Notification`.
