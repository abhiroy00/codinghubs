from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase


class VideoResumeMigrationTests(TransactionTestCase):
    def test_previous_resume_is_preserved_and_new_progress_starts_at_zero(self):
        executor = MigrationExecutor(connection)
        latest = executor.loader.graph.leaf_nodes()
        before = [node for node in latest if node[0] != 'learning'] + [('learning', '0009_learning_banner')]
        after = [node for node in latest if node[0] != 'learning'] + [('learning', '0010_video_last_position')]
        try:
            executor.migrate(before)
            old = executor.loader.project_state(before).apps
            user = old.get_model('accounts', 'User').objects.create(username='resume-migration')
            course = old.get_model('learning', 'LearningCourse').objects.create(slug='resume-migration', title='Resume', category='Coding', summary='Resume')
            video = old.get_model('learning', 'VideoLesson').objects.create(course=course, position=1, title='Intro', youtube_id='abcdefghijk', duration_seconds=100)
            progress = old.get_model('learning', 'VideoProgress').objects.create(user=user, video=video, watched_seconds=73)
            executor = MigrationExecutor(connection)
            executor.migrate(after)
            current = executor.loader.project_state(after).apps
            migrated = current.get_model('learning', 'VideoProgress').objects.get(pk=progress.pk)
            self.assertEqual(migrated.last_position, 73)
            self.assertEqual(migrated.watched_seconds, 73)
            other_video = current.get_model('learning', 'VideoLesson').objects.create(course_id=course.pk, position=2, title='Next', youtube_id='zyxwvutsrqp', duration_seconds=100)
            fresh = current.get_model('learning', 'VideoProgress').objects.create(user_id=user.pk, video=other_video)
            self.assertEqual(fresh.last_position, 0)
        finally:
            MigrationExecutor(connection).migrate(latest)
