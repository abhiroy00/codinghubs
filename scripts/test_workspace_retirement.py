import importlib.util
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('retirement', ROOT / 'infra/retire-seo-workspace.py')
RETIRE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(RETIRE)


class WorkspaceRetirementTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name).resolve()
        for name in ['seo/pgdata/private', 'seo/state/master.key', 'seo/backups/private.dump', 'main-db/retained']:
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text('fixture')
        for name in RETIRE.CONTROLS:
            (self.root / name).write_text('fixture')
        (self.root / '.env').write_text('main website retained')
        self.ids = ['dedicated-seo', 'dedicated-db']
        self.calls = []
        self.containers = [
            {'Config': {'Labels': {'com.docker.compose.project': RETIRE.PROJECT, 'com.docker.compose.service': service}},
             'Mounts': [{'Type': 'bind', 'Source': str(self.root / 'seo' / folder)}]}
            for service, folder in [('seo', 'state'), ('seo-db', 'pgdata')]
        ]

    def docker(self, *args):
        self.calls.append(args)
        if args[0] == 'ps':
            return '\n'.join(self.ids)
        if args[0] == 'inspect':
            return json.dumps(self.containers)
        if args[:2] == ('volume', 'ls'):
            return ''
        if args[0] == 'rm':
            self.ids = []
        if args[:2] == ('image', 'ls'):
            return 'codinghubs-seo:fixture\ncodinghubs-backend:keep'
        return ''

    def test_removes_dedicated_database_backups_and_archived_workspace_only(self):
        release = self.root / 'releases' / ('a' * 40)
        for name in [*RETIRE.RELEASE_FILES, 'docker-compose.prod.yml']:
            path = release / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text('fixture')
        result = RETIRE.retire(self.root, self.docker)
        self.assertFalse((self.root / 'seo').exists())
        self.assertFalse(any((self.root / name).exists() for name in RETIRE.CONTROLS))
        self.assertTrue((self.root / 'main-db/retained').exists())
        self.assertEqual((self.root / '.env').read_text(), 'main website retained')
        self.assertTrue((release / 'docker-compose.prod.yml').exists())
        self.assertFalse(any((release / name).exists() for name in RETIRE.RELEASE_FILES))
        self.assertEqual(result['containers_removed'], 2)
        self.assertIn(('image', 'rm', 'codinghubs-seo:fixture'), self.calls)
        self.assertNotIn(('image', 'rm', 'codinghubs-backend:keep'), self.calls)
        self.assertEqual(RETIRE.retire(self.root, self.docker)['containers_removed'], 0)

    def test_unexpected_project_or_shared_mount_fails_before_mutating(self):
        for change in ['project', 'shared-mount']:
            with self.subTest(change=change):
                if change == 'project':
                    self.containers[0]['Config']['Labels']['com.docker.compose.project'] = 'codinghubs'
                else:
                    self.containers[0]['Config']['Labels']['com.docker.compose.project'] = RETIRE.PROJECT
                    self.containers[0]['Mounts'][0]['Source'] = str(self.root / 'main-db')
                with self.assertRaises(ValueError):
                    RETIRE.retire(self.root, self.docker)
                self.assertTrue((self.root / 'seo/pgdata/private').exists())
                self.assertFalse(any(call[0] in {'stop', 'rm'} for call in self.calls))

    def test_symlinked_storage_cannot_delete_the_website_database(self):
        link = self.root / 'releases'
        link.symlink_to(self.root / 'main-db', target_is_directory=True)
        with self.assertRaises(ValueError):
            RETIRE.retire(self.root, self.docker)
        self.assertEqual(self.calls, [])
        self.assertTrue((self.root / 'main-db/retained').exists())

    def test_orphaned_storage_requires_ownership_evidence(self):
        self.ids = []
        with self.assertRaises(ValueError):
            RETIRE.retire(self.root, self.docker)
        (self.root / RETIRE.CONTROLS[0]).write_text('name: codinghubs-seo\n./seo/pgdata:/var/lib/postgresql/data\n./seo/state:/app/.state')
        RETIRE.retire(self.root, self.docker)
        self.assertFalse((self.root / 'seo').exists())

    def test_wrong_release_or_active_route_cannot_delete_data(self):
        expected = 'a' * 40
        for responses in [['b' * 40], [expected, '200']]:
            with (
                self.subTest(responses=responses),
                patch('sys.argv', ['retire', '--expected-release', expected]),
                patch.object(RETIRE, 'command', side_effect=responses),
                patch.object(RETIRE, 'retire') as mutation,
            ):
                with self.assertRaises(ValueError):
                    RETIRE.main()
                mutation.assert_not_called()

    def test_retired_routes_and_deployment_never_recreate_the_app(self):
        nginx = (ROOT / 'frontend/nginx.conf').read_text()
        block = nginx.split('location ^~ /seo/ {', 1)[1].split('\n    }', 1)[0]
        self.assertIn('return 410;', block)
        self.assertNotIn('proxy_pass', block)
        self.assertNotIn('SEO workspace ↗', (ROOT / 'admin-panel/src/AdminApp.tsx').read_text())
        workflow = (ROOT / '.github/workflows/ci.yml').read_text()
        self.assertNotIn('seo-growth-ai', workflow)
        self.assertNotIn('seo-platform-checks', workflow)
        self.assertNotIn('deploy-seo.sh', workflow)
        self.assertFalse((ROOT / 'seo-growth-ai').exists())


if __name__ == '__main__':
    unittest.main()
