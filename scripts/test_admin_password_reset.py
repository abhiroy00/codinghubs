import base64
import importlib.util
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SOURCE = Path(__file__).resolve().parents[1] / 'infra/reset-admin-password.py'
SPEC = importlib.util.spec_from_file_location('admin_reset', SOURCE)
RESET = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(RESET)


class AdminPasswordResetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory()
        cls.private = Path(cls.folder.name) / 'recipient.pem'
        subprocess.run(['openssl', 'genpkey', '-algorithm', 'RSA', '-pkeyopt', 'rsa_keygen_bits:2048',
                        '-out', str(cls.private)], capture_output=True, check=True)
        cls.public = subprocess.run(['openssl', 'pkey', '-in', str(cls.private), '-pubout'],
                                    capture_output=True, check=True).stdout

    @classmethod
    def tearDownClass(cls):
        cls.folder.cleanup()

    def owner(self):
        return {'id': 1, 'email': 'owner@example.com', 'release': 'a' * 40, 'password_hash': 'test-hash'}

    def decrypt(self, value):
        result = subprocess.run(['openssl', 'pkeyutl', '-decrypt', '-inkey', str(self.private),
                                 '-pkeyopt', 'rsa_padding_mode:oaep', '-pkeyopt', 'rsa_oaep_md:sha256',
                                 '-pkeyopt', 'rsa_mgf1_md:sha256'], input=base64.b64decode(value),
                                capture_output=True, check=True)
        return json.loads(result.stdout)

    def test_success_returns_only_recipient_encrypted_credentials(self):
        success = {'reset': True, 'authenticated': True, 'refresh_tokens_revoked': 2}
        with patch.object(RESET, 'django', side_effect=[self.owner(), success]) as operation:
            result = RESET.reset_admin(self.public, 'a' * 40)
        credentials = self.decrypt(result['sealed_admin_credentials'])
        self.assertEqual(credentials['email'], 'owner@example.com')
        self.assertGreaterEqual(len(credentials['password']), 32)
        self.assertNotIn(credentials['password'], json.dumps(result))
        self.assertNotIn('owner@example.com', json.dumps(result))
        payload = operation.call_args_list[1].args[1]
        self.assertEqual(payload['password'], credentials['password'])
        self.assertEqual(payload['expected_password_hash'], 'test-hash')

    def test_bad_recipient_cannot_change_the_password(self):
        with patch.object(RESET, 'django', return_value=self.owner()) as operation:
            with self.assertRaisesRegex(RuntimeError, 'encryption failed'):
                RESET.reset_admin(b'invalid-public-key', 'a' * 40)
        self.assertEqual(operation.call_count, 1)

    def test_wrong_release_cannot_change_the_password(self):
        with patch.object(RESET, 'django', return_value=self.owner()) as operation:
            with self.assertRaisesRegex(RuntimeError, 'differs'):
                RESET.reset_admin(self.public, 'b' * 40)
        self.assertEqual(operation.call_count, 1)

    def test_unconfirmed_backend_operation_is_not_reported_as_success(self):
        with patch.object(RESET, 'django', side_effect=[self.owner(), {'reset': False}]):
            with self.assertRaisesRegex(RuntimeError, 'did not confirm'):
                RESET.reset_admin(self.public, 'a' * 40)

    def test_password_travels_in_stdin_and_subprocess_errors_do_not_leak(self):
        fake = subprocess.CompletedProcess([], 1, b'', b'sensitive-subprocess-error')
        with patch.object(RESET.subprocess, 'run', return_value=fake) as run:
            with self.assertRaisesRegex(RuntimeError, 'private backend diagnostics') as error:
                RESET.django(RESET.ROTATE, {'password': 'synthetic-test-password'})
        self.assertNotIn('sensitive-subprocess-error', str(error.exception))
        self.assertNotIn('synthetic-test-password', repr(run.call_args.args))
        self.assertIn(b'synthetic-test-password', run.call_args.kwargs['input'])

    def test_workflow_transport_delivers_decoded_python_to_the_host(self):
        workflow = (SOURCE.parents[1] / '.github/workflows/deployment-status.yml').read_text()
        transport = next(line.strip() for line in workflow.splitlines()
                         if line.strip().startswith('COMMAND="printf') and "'$RESET_SCRIPT'" in line)
        # Exercise the actual workflow pipeline with harmless code and inspect its received arguments.
        script = 'import json,sys; print(json.dumps({"received":sys.argv[1:]}))'
        import os
        environment = {**os.environ, 'RESET_SCRIPT': base64.b64encode(script.encode()).decode(),
                       'ADMIN_RESET_PUBLIC_KEY': 'synthetic-public-key', 'RELEASE_SHA': 'a' * 40}
        result = subprocess.run(['bash', '-euc', transport + '\neval "$COMMAND"'],
                                env=environment, capture_output=True, text=True, check=True)
        self.assertEqual(json.loads(result.stdout)['received'],
                         ['--public-key-base64', 'synthetic-public-key', '--expected-release', 'a' * 40])

    def test_repair_transport_delivers_decoded_shell_and_release_argument(self):
        workflow = (SOURCE.parents[1] / '.github/workflows/deployment-status.yml').read_text()
        transport = next(line.strip() for line in workflow.splitlines()
                         if line.strip().startswith('COMMAND="printf') and "'$REPAIR_SCRIPT'" in line)
        import os
        script = 'printf "%s\\n" "$1"'
        environment = {**os.environ, 'REPAIR_SCRIPT': base64.b64encode(script.encode()).decode(),
                       'RELEASE_SHA': 'a' * 40}
        result = subprocess.run(['bash', '-euc', transport + '\neval "$COMMAND"'],
                                env=environment, capture_output=True, text=True, check=True)
        self.assertEqual(result.stdout.strip(), 'a' * 40)


if __name__ == '__main__':
    unittest.main()
