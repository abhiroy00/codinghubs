"""Run on the existing production host via SSM; return only encrypted credentials.

The caller supplies a one-time RSA public key. No password enters shell arguments,
source control, files, workflow inputs or plaintext command output.
"""
import argparse
import base64
import json
import os
import secrets
import subprocess
import tempfile
from pathlib import Path

COMPOSE = ['docker', 'compose', '-f', '/opt/codinghubs/docker-compose.prod.yml',
           '--env-file', '/opt/codinghubs/.env', 'exec', '-T', 'backend',
           'python', 'manage.py', 'shell', '-v', '0', '-c']

IDENTIFY = '''
import json, os
from django.contrib.auth import get_user_model
email = os.environ.get('ADMIN_EMAIL', '').strip().lower()
owners = list(get_user_model().objects.filter(email__iexact=email, is_staff=True, is_superuser=True, is_active=True)[:2])
if not email or len(owners) != 1:
    raise RuntimeError('Exactly one existing configured active administrator is required.')
print(json.dumps({'id': owners[0].pk, 'email': owners[0].email, 'release': os.environ.get('RELEASE_SHA', ''), 'password_hash': owners[0].password}))
'''

ROTATE = '''
import json, sys
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from apps.accounts.tokens import revoke_all_tokens
data = json.load(sys.stdin)
with transaction.atomic():
    user = get_user_model().objects.select_for_update().get(pk=data['id'], email=data['email'], is_staff=True, is_superuser=True, is_active=True)
    if user.password != data['expected_password_hash']:
        raise RuntimeError('The account password changed during reset; refusing to overwrite it.')
    validate_password(data['password'], user)
    user.set_password(data['password'])
    user.save(update_fields=['password'])
    revoked = revoke_all_tokens(user)
    verified = authenticate(username=user.get_username(), password=data['password'])
    if verified is None or verified.pk != user.pk:
        raise RuntimeError('New password verification failed; reset rolled back.')
print(json.dumps({'reset': True, 'authenticated': True, 'refresh_tokens_revoked': revoked}))
'''

def django(script, payload=None):
    result = subprocess.run(COMPOSE + [script], input=json.dumps(payload).encode() if payload is not None else None,
                            capture_output=True, timeout=45, check=False)
    if result.returncode:
        # Do not echo arbitrary subprocess output: error diagnostics must never disclose credentials.
        raise RuntimeError('Administrator operation failed; private backend diagnostics require operator review.')
    return json.loads(result.stdout)


def seal_credentials(public_key, credentials):
    with tempfile.TemporaryDirectory(prefix='codinghubs-admin-reset-') as folder:
        key = Path(folder) / 'recipient.pem'
        key.write_bytes(public_key)
        key.chmod(0o600)
        encrypted = subprocess.run([
            'openssl', 'pkeyutl', '-encrypt', '-pubin', '-inkey', str(key),
            '-pkeyopt', 'rsa_padding_mode:oaep', '-pkeyopt', 'rsa_oaep_md:sha256',
            '-pkeyopt', 'rsa_mgf1_md:sha256',
        ], input=json.dumps(credentials).encode(), capture_output=True, check=False, timeout=10)
        if encrypted.returncode:
            raise RuntimeError('Recipient encryption failed; the password has not been changed.')
        return base64.b64encode(encrypted.stdout).decode('ascii')


def reset_admin(public_key, expected_release):
    owner = django(IDENTIFY)
    if owner['release'] != expected_release:
        raise RuntimeError('Running release differs from the requested reset target; no change made.')
    password = secrets.token_urlsafe(24) + '!a9A'
    # Encrypt successfully before touching the account, so an invalid recipient cannot cause lockout.
    sealed = seal_credentials(public_key, {
        'email': owner['email'], 'password': password, 'url': 'https://codinghubs.in/admin-panel/',
    })
    result = django(ROTATE, {'id': owner['id'], 'email': owner['email'], 'password': password,
                             'expected_password_hash': owner['password_hash']})
    if result.get('reset') is not True or result.get('authenticated') is not True:
        raise RuntimeError('Backend did not confirm the reset.')
    return {**result, 'sealed_admin_credentials': sealed, 'algorithm': 'RSA-OAEP-SHA256'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--public-key-base64', required=True)
    parser.add_argument('--expected-release', required=True)
    args = parser.parse_args()
    os.chdir('/opt/codinghubs')
    try:
        public_key = base64.b64decode(args.public_key_base64, validate=True)
        print(json.dumps(reset_admin(public_key, args.expected_release)))
    except Exception as error:
        raise SystemExit(str(error)) from None


if __name__ == '__main__':
    main()
