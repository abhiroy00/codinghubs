# Coding Hub Learn hybrid batches

## Operate batches in Django admin

1. Apply migrations. Put active trainer accounts in the existing `Educators` group. Give operations staff the relevant `batches` model permissions.
2. Create a **Classroom** with an address for in-person delivery. Create the online and offline **Batches** under the same or different commerce courses. Select a trainer for each batch and a classroom for the offline batch.
3. Create **Batch memberships** for students with eligible enrollments in the same course. Students can have one open allocation per enrollment. To transfer a student, set an end time on the old membership and begin the new membership at or after that boundary. Attendance already recorded stays associated with the original batch and session.
4. Add **Sessions** with a start and end time. Online sessions can include an HTTPS meeting link. Offline sessions use the batch classroom. Overlapping reservations for a batch, trainer or classroom are rejected. Adjacent sessions are allowed. The admin form uses Django's configured Asia/Kolkata time zone.
5. Mark **Attendance records** after the session starts using present, absent, late or excused. Marks are tied to the session and membership. The session times and cancellation are locked once attendance exists. Attendance changes record the actor and time.

## API for student and educator clients

The endpoints require JWT authentication. Use the list and timetable as a student's own view or as an assigned trainer's management view. A staff operator needs the relevant view permissions to browse other batches. An operator needs both add and change attendance permissions to use the attendance upsert. Lists return 25 rows per page.

| Endpoint | Scope |
| --- | --- |
| `GET /api/lms/v1/batches/` | Batches connected to the current learner or trainer, or visible to a staff operator |
| `GET /api/lms/v1/batches/{batch_id}/sessions/` | Timetable and own attendance. Learner visibility follows membership dates and enrollment access. Learner meeting links are omitted after a session ends or is cancelled. |
| `GET /api/lms/v1/sessions/{session_id}/roster/` | Learners allocated at the session time and their attendance. Available to the assigned trainer or authorized staff. |
| `PUT /api/lms/v1/sessions/{session_id}/attendance/{membership_id}/` | Mark or correct attendance using `{"status":"present"}`. Sending the same status again leaves the existing mark and timestamp intact. |

Use seeded test accounts in development or staging to verify independent online and offline scheduling, cross-batch denial, a transfer with prior attendance, and revocation of student access. PostgreSQL row locks serialize the Django admin scheduling forms and attendance writes. PostgreSQL concurrent-request verification is a staging check. React staff and educator dashboards and automatic meeting-provider integration follow in later phases.
