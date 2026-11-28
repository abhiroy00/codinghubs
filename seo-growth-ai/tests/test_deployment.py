import asyncio
import importlib.util
from pathlib import Path

import pytest

from app.boundaries import BodyLimitMiddleware


def test_chunked_body_is_limited_before_the_application():
    called, sent = [], []
    async def app(scope, receive, send):
        called.append(True)
    chunks = iter([{'type': 'http.request', 'body': b'123456', 'more_body': True},
                   {'type': 'http.request', 'body': b'123456', 'more_body': False}])
    async def receive():
        return next(chunks)
    async def send(message):
        sent.append(message)
    asyncio.run(BodyLimitMiddleware(app, maximum=10)({'type': 'http', 'method': 'POST'}, receive, send))
    assert not called
    assert sent[0]['status'] == 413


def test_host_configuration_keeps_credentials_across_releases(tmp_path):
    spec = importlib.util.spec_from_file_location('seo_env', Path(__file__).resolve().parents[2] / 'infra' / 'seo-env.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    registry = '123456789012.dkr.ecr.ap-southeast-2.amazonaws.com'
    module.configure(tmp_path, 'a' * 40, 'b' * 64, registry)
    before = (tmp_path / '.seo-db.env').read_bytes()
    module.configure(tmp_path, 'c' * 40, 'd' * 64, registry)
    assert (tmp_path / '.seo-db.env').read_bytes() == before
    assert (tmp_path / '.seo.env').stat().st_mode & 0o777 == 0o600
    values = (tmp_path / '.seo.env').read_text()
    assert 'SEO_AI_ENABLED=false' in values and 'SEO_EMBEDDED_WORKER=true' in values
    assert 'POSTGRES_PASSWORD=' not in values
    with pytest.raises(ValueError):
        module.configure(tmp_path, 'shell;input', 'd' * 64, registry)


def test_postgres_bootstrap_uses_the_private_port_too():
    import yaml
    root = Path(__file__).resolve().parents[2]
    production = yaml.safe_load((root / 'docker-compose.seo.prod.yml').read_text())
    optional = yaml.safe_load((root / 'seo-growth-ai/compose.yaml').read_text())
    assert production['services']['seo-db']['environment']['PGPORT'] == '55432'
    assert optional['services']['postgres']['environment']['PGPORT'] == '55432'
    for service in [*production['services'].values(), *optional['services'].values()]:
        assert all(mount.startswith('/') for mount in service.get('tmpfs', [])), 'Each tmpfs mount must remain one absolute-path string'
