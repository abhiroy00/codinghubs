import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.config import Settings
from app.db import test_schema as create_schema
from app.main import create_app
from app.models import Job, Schedule, StateToken, Tenant, User
from app.network import PublicTransport
from app.security import PASSWORDS, new_session


@pytest.fixture
def workspace_api(tmp_path, monkeypatch):
    settings = Settings(state_dir=tmp_path, database_url='sqlite:///' + str(tmp_path / 'api.db'), trusted_hosts=['testserver'])
    app = create_app(settings)
    create_schema(app.state.engine)
    monkeypatch.setattr(PublicTransport, 'validate', staticmethod(lambda url: (str(url), ['93.184.215.14'])))
    with TestClient(app) as client:
        yield client, app


def setup(client):
    result = client.post('/api/auth/setup', json={'username': 'owner', 'password': 'a-local-test-password', 'workspace': 'First workspace'})
    assert result.status_code == 201, result.text
    return {'X-CSRF-Token': result.json()['csrf']}


def test_auth_cookie_csrf_origin_and_single_setup(workspace_api):
    client, _ = workspace_api
    assert client.get('/api/sites').status_code == 401
    headers = setup(client)
    assert client.get('/api/auth/setup').json() == {'required': False}
    assert client.post('/api/auth/setup', json={'username': 'second', 'password': 'a-local-test-password'}).status_code == 409
    body = {'name': 'Example', 'base_url': 'https://example.com/'}
    assert client.post('/api/sites', json=body).status_code == 403
    assert client.post('/api/sites', json=body, headers={**headers, 'Origin': 'https://attacker.example'}).status_code == 403
    created = client.post('/api/sites', json=body, headers=headers)
    assert created.status_code == 201
    assert len(client.get('/api/sites').json()) == 1
    assert client.get('/api/metrics').status_code == 401


def test_tenant_and_job_isolation(workspace_api):
    client, app = workspace_api
    headers = setup(client)
    first = client.post('/api/sites', json={'name': 'Example', 'base_url': 'https://example.com/'}, headers=headers).json()
    with app.state.sessions.begin() as db:
        other = Tenant(name='Second workspace')
        db.add(other)
        db.flush()
        user = User(tenant_id=other.id, username='other', password_hash=PASSWORDS.hash('other-local-password'))
        db.add(user)
        db.flush()
        token, session = new_session(db, user)
        other_headers = {'X-CSRF-Token': session.csrf}
    with TestClient(app) as other_client:
        other_client.cookies.set('seo_session', token)
        assert other_client.get('/api/sites').json() == []
        for path in ['summary', 'jobs', 'documents', 'actions', 'reports', 'repositories']:
            assert other_client.get(f'/api/sites/{first["id"]}/{path}').status_code == 404
        assert other_client.post(f'/api/sites/{first["id"]}/jobs', json={'kind': 'analyze'}, headers=other_headers).status_code == 404
        assert other_client.post('/api/backup', headers=other_headers).status_code == 403


def test_login_throttling_and_validation_do_not_echo_password(workspace_api):
    client, app = workspace_api
    headers = setup(client)
    assert client.post('/api/auth/logout', headers=headers).status_code == 200
    for _ in range(5):
        assert client.post('/api/auth/login', json={'username': 'owner', 'password': 'wrong-local-password'}).status_code == 401
    with app.state.sessions() as db:
        failures = db.scalars(select(StateToken).where(StateToken.purpose == 'login_failure')).all()
        assert all(len(failure.tenant_id) <= 32 for failure in failures), 'Failure keys must fit PostgreSQL tenant_id storage'
    assert client.post('/api/auth/login', json={'username': 'owner', 'password': 'wrong-local-password'}).status_code == 429
    result = client.post('/api/auth/login', json={'username': 'owner', 'password': 'short'})
    assert result.status_code == 422
    assert 'short' not in result.text


def test_job_controls_require_scope_and_preserve_state(workspace_api):
    client, _ = workspace_api
    headers = setup(client)
    site = client.post('/api/sites', json={'name': 'Example', 'base_url': 'https://example.com/'}, headers=headers).json()
    prefix = f'/api/sites/{site["id"]}'
    assert client.post(prefix + '/jobs', json={'kind': 'crawl'}, headers=headers).status_code == 422
    job = client.post(prefix + '/jobs', json={'kind': 'crawl', 'limit': 500, 'concurrency': 4, 'permitted_public_research': True}, headers=headers).json()
    for operation, status in [('pause', 'paused'), ('resume', 'queued'), ('cancel', 'cancelled')]:
        response = client.post(prefix + '/jobs/' + job['id'] + '/control', json={'operation': operation}, headers=headers)
        assert response.json()['status'] == status
    assert client.post(prefix + '/jobs/' + job['id'] + '/control', json={'operation': 'resume'}, headers=headers).status_code == 409


def test_viewer_cannot_write(workspace_api):
    client, app = workspace_api
    setup(client)
    with app.state.sessions.begin() as db:
        user = db.scalar(select(User))
        user.role = 'viewer'
    result = client.get('/api/auth/session').json()
    assert client.post('/api/sites', json={'name': 'Example', 'base_url': 'https://example.com/'}, headers={'X-CSRF-Token': result['csrf']}).status_code == 403


def test_password_change_checks_current_password_and_revokes_other_sessions(workspace_api):
    client, app = workspace_api
    headers = setup(client)
    with app.state.sessions.begin() as db:
        token, _ = new_session(db, db.scalar(select(User)))
    body = {'current_password': 'incorrect-local-password', 'new_password': 'new-local-test-password'}
    assert client.post('/api/auth/password', json=body, headers=headers).status_code == 403
    body['current_password'] = 'a-local-test-password'
    changed = client.post('/api/auth/password', json=body, headers=headers)
    assert changed.status_code == 200
    assert changed.json()['csrf'] != headers['X-CSRF-Token']
    with TestClient(app) as old_session:
        old_session.cookies.set('seo_session', token)
        assert old_session.get('/api/auth/session').status_code == 401
    assert client.get('/api/auth/session').status_code == 200


def test_mobile_screenshots_and_permission_are_scoped(workspace_api):
    client, _ = workspace_api
    headers = setup(client)
    site = client.post('/api/sites', json={'name': 'Example', 'base_url': 'https://example.com/'}, headers=headers).json()
    prefix = f'/api/sites/{site["id"]}'
    assert client.post(prefix + '/jobs', json={'kind': 'mobile'}, headers=headers).status_code == 422
    job = client.post(prefix + '/jobs', json={'kind': 'mobile', 'permitted_public_research': True}, headers=headers).json()
    assert client.get(prefix + '/jobs/' + job['id'] + '/screenshot').status_code == 404


def test_email_login_id_works_for_setup_and_subsequent_login(workspace_api):
    client, _ = workspace_api
    credentials = {'username': 'admin@codingnowai.in', 'password': 'a-local-test-password'}
    created = client.post('/api/auth/setup', json=credentials)
    assert created.status_code == 201, created.text
    assert client.post('/api/auth/logout', headers={'X-CSRF-Token': created.json()['csrf']}).status_code == 200
    login = client.post('/api/auth/login', json=credentials)
    assert login.status_code == 200, login.text
    assert login.json()['username'] == credentials['username']


def test_login_id_change_requires_reauthentication_and_preserves_workspace(workspace_api):
    client, app = workspace_api
    body = {'username': 'admin@codingnowai.in', 'current_password': 'a-local-test-password'}
    assert client.post('/api/auth/username', json=body).status_code == 401
    headers = setup(client)
    site = client.post('/api/sites', json={'name': 'Example', 'base_url': 'https://example.com/'}, headers=headers).json()
    with app.state.sessions.begin() as db:
        owner = db.scalar(select(User))
        owner_id, tenant_id, original_hash = owner.id, owner.tenant_id, owner.password_hash
        old_token, _ = new_session(db, owner)
    assert client.post('/api/auth/username', json=body).status_code == 403
    assert client.post('/api/auth/username', json={**body, 'current_password': 'incorrect-local-password'}, headers=headers).status_code == 403
    changed = client.post('/api/auth/username', json=body, headers=headers)
    assert changed.status_code == 200, changed.text
    assert changed.json()['username'] == body['username']
    assert changed.json()['csrf'] != headers['X-CSRF-Token']
    assert 'HttpOnly' in changed.headers['set-cookie']
    assert client.get('/api/auth/session').json()['username'] == body['username']
    assert client.get('/api/sites').json() == [site]
    with app.state.sessions() as db:
        owner = db.get(User, owner_id)
        assert (owner.tenant_id, owner.password_hash) == (tenant_id, original_hash)
    with TestClient(app) as previous_session:
        previous_session.cookies.set('seo_session', old_token)
        assert previous_session.get('/api/auth/session').status_code == 401
    assert client.post('/api/auth/logout', headers={'X-CSRF-Token': changed.json()['csrf']}).status_code == 200
    assert client.post('/api/auth/login', json={'username': body['username'], 'password': body['current_password']}).status_code == 200


def test_login_id_change_rejects_another_users_existing_id(workspace_api):
    client, app = workspace_api
    headers = setup(client)
    with app.state.sessions.begin() as db:
        tenant = Tenant(name='Another workspace')
        db.add(tenant)
        db.flush()
        db.add(User(tenant_id=tenant.id, username='admin@codingnowai.in', password_hash=PASSWORDS.hash('other-local-password')))
    changed = client.post('/api/auth/username', json={'username': 'admin@codingnowai.in', 'current_password': 'a-local-test-password'}, headers=headers)
    assert changed.status_code == 409, changed.text
    assert client.get('/api/auth/session').json()['username'] == 'owner'
    with app.state.sessions() as db:
        assert db.scalar(select(func.count()).select_from(User)) == 2


def test_adding_existing_normalized_site_selects_it_without_resetting_data(workspace_api):
    client, app = workspace_api
    headers = setup(client)
    created = client.post('/api/sites', json={'name': 'Original site name', 'base_url': 'https://example.com/'}, headers=headers)
    assert created.status_code == 201
    with app.state.sessions() as db:
        schedule_count = db.scalar(select(func.count()).select_from(Schedule))
    repeated = client.post('/api/sites', json={'name': 'Replacement name', 'base_url': '  EXAMPLE.com  ', 'kind': 'competitor'}, headers=headers)
    assert repeated.status_code == 200, repeated.text
    assert repeated.json() == created.json()
    assert client.get('/api/sites').json() == [created.json()]
    with app.state.sessions() as db:
        assert db.scalar(select(func.count()).select_from(Schedule)) == schedule_count
        assert db.scalar(select(func.count()).select_from(Job)) == 0


def test_first_site_crawl_needs_consent_and_is_not_duplicated(workspace_api):
    client, app = workspace_api
    headers = setup(client)
    no_consent = client.post('/api/sites', json={'name': 'No automatic crawl', 'base_url': 'https://example.com/'}, headers=headers)
    assert no_consent.status_code == 201
    with app.state.sessions() as db:
        assert db.scalar(select(func.count()).select_from(Job)) == 0
    body = {'name': 'Permitted site', 'base_url': 'https://public.example/', 'permitted_public_research': True}
    created = client.post('/api/sites', json=body, headers=headers)
    assert created.status_code == 201, created.text
    jobs = client.get('/api/sites/' + created.json()['id'] + '/jobs').json()
    assert len(jobs) == 1
    assert jobs[0]['kind'] == 'crawl' and jobs[0]['status'] == 'queued'
    with app.state.sessions() as db:
        job = db.scalar(select(Job))
        assert job.params['permitted_public_research'] is True
        assert 1 <= job.params['limit'] <= app.state.settings.limits['crawl_limit']
    assert client.post('/api/sites', json=body, headers=headers).status_code == 200
    assert len(client.get('/api/sites/' + created.json()['id'] + '/jobs').json()) == 1


def test_add_site_rejects_page_paths(workspace_api):
    client, _ = workspace_api
    headers = setup(client)
    result = client.post('/api/sites', json={'name': 'Page instead of origin', 'base_url': 'https://example.com/private-page'}, headers=headers)
    assert result.status_code == 422
    assert client.get('/api/sites').json() == []
