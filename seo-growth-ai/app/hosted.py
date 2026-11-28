"""OS-owner bootstrap. Credentials are never returned in plaintext to deployment logs."""
import argparse
import base64
import json
import os
import secrets
from pathlib import Path

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from sqlalchemy import func, select

from .config import Settings
from .db import database
from .models import StateToken, Tenant, User
from .security import PASSWORDS, audit, digest


def initialize_owner(db, settings, username='nishant'):
    if settings.deployment_mode != 'hosted':
        raise ValueError('Use the ordinary first-owner setup for a local installation')
    if db.scalar(select(func.count()).select_from(User)):
        return {'created': False, 'credentials': 'Existing owner preserved'}
    credential = settings.state_dir / 'hosted-initial-login.json'
    if credential.is_symlink():
        raise ValueError('Unexpected bootstrap credential path; review the server state')
    if credential.exists():
        if credential.stat().st_size > 300 or credential.stat().st_mode & 0o077:
            raise ValueError('Unsafe bootstrap record; review the server state')
        previous = json.loads(credential.read_text())
        if previous.get('username') != username or previous.get('url') != settings.public_url + '/' or not 40 <= len(previous.get('password', '')) <= 128:
            raise ValueError('Bootstrap record does not match this installation')
        password = previous['password']  # Recover a transaction interrupted after private-file creation.
    else:
        password = secrets.token_urlsafe(32)
        with os.fdopen(os.open(credential, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as stream:
            json.dump({'username': username, 'password': password, 'url': settings.public_url + '/'}, stream)
    db.add(StateToken(tenant_id='bootstrap', purpose='first_owner', digest=digest('first-owner-once'), expires_at=4102444800))
    tenant = Tenant(name='CodingHubs SEO workspace')
    db.add(tenant)
    db.flush()
    user = User(tenant_id=tenant.id, username=username, password_hash=PASSWORDS.hash(password))
    db.add(user)
    db.flush()
    audit(db, tenant.id, 'owner_setup', user=user.id)
    return {'created': True, 'credentials': 'Stored privately on the server; public signup remains disabled'}


def sealed_credentials(settings, public_key_path):
    key = serialization.load_pem_public_key(Path(public_key_path).read_bytes())
    if not isinstance(key, rsa.RSAPublicKey) or key.key_size < 3072:
        raise ValueError('A deployment-owner RSA public key of at least 3072 bits is required')
    path = settings.state_dir / 'hosted-initial-login.json'
    if not path.is_file() or path.is_symlink():
        return {'credentials': 'No initial credential file; preserve the current owner password'}
    content = path.read_bytes()
    if len(content) > 300:
        raise ValueError('Unexpected bootstrap record')
    envelope = key.encrypt(content, padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
    return {'sealed_owner_credentials': base64.b64encode(envelope).decode(), 'algorithm': 'RSA-OAEP-SHA256'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('initialize')
    seal = commands.add_parser('seal-credentials')
    seal.add_argument('--public-key', required=True)
    args = parser.parse_args()
    settings = Settings()
    if args.command == 'seal-credentials':
        print(json.dumps(sealed_credentials(settings, args.public_key)))
        return
    engine, sessions = database(settings)
    try:
        with sessions.begin() as db:
            result = initialize_owner(db, settings)
        print(json.dumps(result))
    finally:
        engine.dispose()


if __name__ == '__main__':
    main()
