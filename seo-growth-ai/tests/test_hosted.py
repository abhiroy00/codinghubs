import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.db import test_schema as create_schema
from app.main import create_app
from app.models import Tenant, User
from app.security import PASSWORDS


def test_private_bootstrap_is_idempotent_and_only_exports_rsa_envelope(tmp_path):
    import base64
    import json
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding, rsa
    from app.db import database
    from app.hosted import initialize_owner, sealed_credentials
    settings = Settings(state_dir=tmp_path, database_url='sqlite:///' + str(tmp_path / 'owner.db'), deployment_mode='hosted',
                        public_url='https://example.com/seo', root_path='/seo', ai_enabled=False)
    engine, sessions = database(settings)
    create_schema(engine)
    with sessions.begin() as db:
        assert initialize_owner(db, settings)['created']
    with sessions.begin() as db:
        assert not initialize_owner(db, settings)['created']
    private = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    public_path = tmp_path / 'owner-public.pem'
    public_path.write_bytes(private.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo))
    sealed = sealed_credentials(settings, public_path)
    clear = private.decrypt(base64.b64decode(sealed['sealed_owner_credentials']), padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
    credentials = json.loads(clear)
    assert credentials['username'] == 'nishant'
    assert len(credentials['password']) >= 40 and credentials['password'] not in json.dumps(sealed)
    assert (tmp_path / 'hosted-initial-login.json').stat().st_mode & 0o777 == 0o600
    engine.dispose()


def test_hosted_requires_https_and_exact_prefix(tmp_path):
    with pytest.raises(ValueError):
        Settings(state_dir=tmp_path, deployment_mode='hosted', public_url='http://example.com/seo', root_path='/seo')
    with pytest.raises(ValueError):
        Settings(state_dir=tmp_path, deployment_mode='hosted', public_url='https://example.com/other', root_path='/seo')


def test_hosted_prefix_secure_cookie_and_closed_public_setup(tmp_path):
    settings = Settings(state_dir=tmp_path, database_url='sqlite:///' + str(tmp_path / 'hosted.db'),
                        deployment_mode='hosted', public_url='https://example.com/seo', root_path='/seo', ai_enabled=False)
    app = create_app(settings)
    create_schema(app.state.engine)
    with app.state.sessions.begin() as db:
        tenant = Tenant(name='Owner workspace')
        db.add(tenant)
        db.flush()
        db.add(User(tenant_id=tenant.id, username='owner', password_hash=PASSWORDS.hash('hosted-local-password')))
    with TestClient(app, base_url='https://example.com', root_path='/seo') as client:
        assert client.post('/seo/api/auth/setup', json={'username': 'intruder', 'password': 'not-the-owner-password'}).status_code == 403
        response = client.post('/seo/api/auth/login', json={'username': 'owner', 'password': 'hosted-local-password'}, headers={'Origin': 'https://example.com'})
        assert response.status_code == 200, response.text
        cookie = response.headers['set-cookie']
        assert 'Secure' in cookie and 'HttpOnly' in cookie and 'Path=/seo' in cookie and 'SameSite=strict' in cookie
        assert client.get('/seo/api/auth/session').status_code == 200
        result = client.get('/seo/api/sites')
        assert result.status_code == 200 and result.json() == []
        assert result.headers['cache-control'] == 'no-store'
        assert result.headers['x-robots-tag'] == 'noindex, nofollow, noarchive'
        assert client.get('/seo/api/health').json()['free_only']
        assert settings.google_redirect_uri == 'https://example.com/seo/api/google/callback'
        assert settings.repo_roots == []
        assert client.post('/seo/api/auth/logout', headers={'X-CSRF-Token': response.json()['csrf'], 'Origin': 'https://example.com'}).status_code == 200
        assert client.get('/seo/api/auth/session').status_code == 401


def test_uninitialized_hosted_app_never_offers_public_owner_claim(tmp_path):
    settings = Settings(state_dir=tmp_path, database_url='sqlite:///' + str(tmp_path / 'empty.db'),
                        deployment_mode='hosted', public_url='https://example.com/seo', root_path='/seo', ai_enabled=False)
    app = create_app(settings)
    create_schema(app.state.engine)
    with TestClient(app, base_url='https://example.com', root_path='/seo') as client:
        assert client.get('/seo/api/auth/setup').json()['required'] is False
        assert client.post('/seo/api/auth/setup', json={'username': 'intruder', 'password': 'not-the-owner-password'}).status_code == 403


def test_hosted_login_id_change_retires_bootstrap_record_and_keeps_secure_session(tmp_path):
    import json
    from app.hosted import initialize_owner
    settings = Settings(state_dir=tmp_path, database_url='sqlite:///' + str(tmp_path / 'rename.db'),
                        deployment_mode='hosted', public_url='https://example.com/seo', root_path='/seo', ai_enabled=False)
    app = create_app(settings)
    create_schema(app.state.engine)
    with app.state.sessions.begin() as db:
        initialize_owner(db, settings)
    initial_path = tmp_path / 'hosted-initial-login.json'
    initial = json.loads(initial_path.read_text())
    with TestClient(app, base_url='https://example.com', root_path='/seo') as client:
        login = client.post('/seo/api/auth/login', json={key: initial[key] for key in ('username', 'password')}, headers={'Origin': 'https://example.com'})
        assert login.status_code == 200
        changed = client.post('/seo/api/auth/username', json={'username': 'admin@codingnowai.in', 'current_password': initial['password']},
                              headers={'Origin': 'https://example.com', 'X-CSRF-Token': login.json()['csrf']})
        assert changed.status_code == 200, changed.text
        cookie = changed.headers['set-cookie']
        assert 'Secure' in cookie and 'Path=/seo' in cookie and 'HttpOnly' in cookie and 'SameSite=strict' in cookie
        assert not initial_path.exists()
        assert client.get('/seo/api/auth/session').json()['username'] == 'admin@codingnowai.in'
        assert client.post('/seo/api/auth/logout', headers={'Origin': 'https://example.com', 'X-CSRF-Token': changed.json()['csrf']}).status_code == 200
        assert client.post('/seo/api/auth/login', json={'username': 'admin@codingnowai.in', 'password': initial['password']}, headers={'Origin': 'https://example.com'}).status_code == 200
    with app.state.sessions.begin() as db:
        assert not initialize_owner(db, settings)['created']
    assert not initial_path.exists()
