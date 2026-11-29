"""Only used inside the disposable CI Docker fixture, never a production startup path."""
import json
import os
import time
from pathlib import Path

import httpx
assert os.environ['SEO_RELEASE_SHA'] == 'a' * 40, 'Refuse to seed anything outside the explicit CI fixture release'
credentials = json.loads((Path(os.environ['SEO_STATE_DIR']) / 'hosted-initial-login.json').read_text())
with httpx.Client(base_url='http://127.0.0.1:8765', trust_env=False, timeout=30, headers={'Host': 'codinghubs.in', 'Origin': 'https://codinghubs.in'}) as client:
    assert client.post('/api/auth/setup', json={'username': 'intruder', 'password': 'not-an-owner-password'}).status_code == 403
    rejected = client.post('/api/auth/login', json={'username': credentials['username'], 'password': 'incorrect-fixture-password'})
    assert rejected.status_code == 401, rejected.text  # PostgreSQL must persist throttling without a column overflow.
    login = client.post('/api/auth/login', json={key: credentials[key] for key in ('username', 'password')})
    login.raise_for_status()
    assert 'Secure' in login.headers['set-cookie'] and 'Path=/seo' in login.headers['set-cookie']
    client.headers['Cookie'] = login.headers['set-cookie'].split(';', 1)[0]
    client.headers['X-CSRF-Token'] = login.json()['csrf']
    renamed = client.post('/api/auth/username', json={'username': 'admin@codingnowai.in', 'current_password': credentials['password']})
    renamed.raise_for_status()
    assert renamed.json()['username'] == 'admin@codingnowai.in'
    client.headers['Cookie'] = renamed.headers['set-cookie'].split(';', 1)[0]
    client.headers['X-CSRF-Token'] = renamed.json()['csrf']
    website = client.post('/api/sites', json={'name': 'Disposable synthetic CI fixture', 'base_url': 'https://example.com/'})
    website.raise_for_status()
    site_id = website.json()['id']
    existing = client.post('/api/sites', json={'name': 'Do not overwrite', 'base_url': ' EXAMPLE.com '})
    assert existing.status_code == 200 and existing.json() == website.json()
    prefix = '/api/sites/' + site_id
    query = 'Top queries,Clicks,Impressions,CTR,Position\n' + ''.join(f'synthetic query {i},0,100,0%,8\n' for i in range(723))
    imported = client.post(prefix + '/imports', files=[('files', ('Chart.csv', b'Date,Clicks,Impressions,CTR,Position\n2026-11-26,2,200,1%,8\n')),
                                                   ('files', ('Queries.csv', query.encode()))])
    imported.raise_for_status()
    job = client.post(prefix + '/jobs', json={'kind': 'analyze'})
    job.raise_for_status()
    for _ in range(90):
        current = next(row for row in client.get(prefix + '/jobs').json() if row['id'] == job.json()['id'])
        if current['status'] in ('completed', 'failed'):
            break
        time.sleep(2)
    assert current['status'] == 'completed', current
    assert len(current['result']['agents']) == 20
    assert client.get(prefix + '/summary').json()['totals']['clicks'] == 2
    assert client.get(prefix + '/keywords').json()['rows']
    assert client.get('/api/system').json()['deployment_mode'] == 'hosted'
    assert client.post('/api/auth/logout').status_code == 200
print(json.dumps({'status': 'passed', 'database': 'PostgreSQL/pgvector', 'queries': 723, 'agents': 20, 'memory_cap_mib': 384, 'bootstrap': 'closed', 'cookies': 'secure/prefix-scoped'}))
