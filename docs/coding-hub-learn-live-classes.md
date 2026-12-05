# Coding Hub Learn live classes and notifications

## Schedule and join

Create or edit a session in Django admin under Batches. For an online session, paste the HTTPS attendee link from the school's meeting provider. The timetable identifies Google Meet, Zoom, Microsoft Teams and Jitsi links and accepts other HTTPS providers. An offline session displays its classroom and address. The integration uses provider-created meeting links. Meeting creation, moderation and access controls run in the chosen provider. Confirm its host, lobby and recording settings before scheduling a real class.

Students open **Classes** in the web LMS or **Classes & notifications** on mobile. The join request rechecks eligible enrollment, membership at the scheduled start, batch status and cancellation. The attendee link is available from 15 minutes before the session until it ends. Staff and assigned trainers can open a valid meeting link earlier. A copied external URL is governed by the meeting provider's own access settings.

## Notification delivery

- Scheduling, updates and cancellations in Django admin create inbox notices for the eligible batch members. The reminder runner adds one inbox notice per eligible student when an uncancelled class is within 15 minutes of its start.
- Class email is opt-in and uses the existing Django mail backend. Set `CLASS_EMAIL_ENABLED=True` after verifying SMTP and the sender in staging. Email directs students to their timetable.
- Mobile push is opt-in per device and uses Expo Push Service. Configure an EAS project ID through `EXPO_PUBLIC_EAS_PROJECT_ID` or the app configuration, plus FCM and APNs credentials for a development or release app. Set `CLASS_PUSH_ENABLED=True` on the server. If enhanced Expo push security is enabled, configure `CLASS_EXPO_ACCESS_TOKEN` server-side. Check the push ticket and receipt before confirming delivery. [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) and [Expo delivery receipts](https://docs.expo.dev/push-notifications/sending-notifications/).
- Local reminders continue to work independently on mobile. They use device scheduling, so timing depends on the OS. A local reminder already set on a device does not reschedule itself if the timetable changes.

Apply Django migrations first. Run `python manage.py run_class_notifications` once for a staging check. In production, start the worker with `docker compose -f docker-compose.prod.yml --profile class-notifications up -d class-notifications-worker` from the deployed environment. The worker checks once per minute. The inbox and join authorization work independently of external transport flags. Delivery rows deduplicate event/channel combinations and retry failures up to five times. Provider acknowledgement and local database writes are separate operations, so a process interruption can cause a repeated delivery.

For a pilot, schedule a staging class for a test batch, open the site before and during the join window, then cancel while the meeting is still on the timetable. Verify the inbox uses the current account and the old link is unavailable through the student API. Use a test mailbox and test Android/iOS development builds to verify actual external delivery before enabling it for learners. Existing meeting-provider accounts avoid new infrastructure. A self-hosted Jitsi deployment or a different paid provider can supply the same HTTPS attendee link if approved later.
