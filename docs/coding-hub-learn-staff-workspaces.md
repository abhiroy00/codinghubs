# Coding Hub Learn admin and educator workspaces

## Admin operations

Sign in at `/admin-panel/` using a staff account. The existing Dashboard, Users, Courses, Enrollments and Assignment reviews remain the entry points for operations. Open **Batches & attendance** for separate online and offline totals, upcoming sessions, timetables, and per-session attendance reports. The totals in an attendance report cover the entire roster.

Use the batch management links for existing Django admin forms that create and edit courses, classrooms, sessions and student allocations. These forms require a Django admin browser session and the corresponding model permissions. Open **Educators** to review active and inactive educator accounts. Django admin manages the `Educators` group and account edits. The directory requires staff access and permission to view user accounts.

## Educator operations

Sign in with a username and password at `/admin-panel/educator/`. The account must be active and in the `Educators` group. The workspace checks the current identity with the API before showing controls. Educators can open assigned batches, inspect the timetable, mark eligible session attendance, and review assignments. Staff accounts that also belong to the educator group can switch workspaces.

The assignment queue matches the submission's learning course to its commerce course and checks whether the learner belonged to a batch assigned to the educator when the work was submitted. The server applies that check to both review reads and grade writes. Reviews reuse the existing rubric snapshots, revision history, score validation and stale-write protection. Existing staff assignment review permissions continue to apply separately.

## Verify in staging

Sign in as an operator, an assigned educator, an educator from another batch, and a student. Verify that operators see the operational reports permitted by their account, students cannot enter the educator workspace, and educators cannot read or grade assignments or mark attendance for another educator's batch. Save attendance and refresh the roster to verify both the row and report totals. Reopen a saved grade to verify the review history.
