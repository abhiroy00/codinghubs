"""Generate only the dedicated SEO service configuration on its existing host."""
import os
import re
import secrets
import sys
from pathlib import Path
from urllib.parse import quote


def configure(directory, release, namespace, registry):
    if not re.fullmatch(r'[a-f0-9]{40}', release) or not re.fullmatch(r'[a-f0-9]{64}', namespace):
        raise ValueError('Expected an exact release and frontend container ID')
    if not re.fullmatch(r'[0-9]{12}\.dkr\.ecr\.[a-z0-9-]+\.amazonaws\.com', registry):
        raise ValueError('Use the existing application registry')
    directory = Path(directory)
    database = directory / '.seo-db.env'
    application = directory / '.seo.env'
    for path in [database, application]:
        if path.is_symlink():
            raise ValueError('Refusing a symlinked environment file')
    if database.exists():
        values = dict(line.split('=', 1) for line in database.read_text().splitlines() if '=' in line)
        password = values['PG_APP_PASSWORD']
        if not re.fullmatch(r'[A-Za-z0-9_-]{40,128}', password):
            raise ValueError('Invalid retained database credential')
    else:
        if application.exists():
            raise ValueError('Database configuration missing; do not reset an existing installation')
        password = secrets.token_urlsafe(32)
        with os.fdopen(os.open(database, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), 'w') as stream:
            stream.write('POSTGRES_USER=postgres\nPOSTGRES_DB=postgres\nPOSTGRES_PASSWORD=' + secrets.token_urlsafe(32) + '\nPG_APP_PASSWORD=' + password + '\n')
    env = {
        'SEO_PROXY_CONTAINER': namespace, 'SEO_IMAGE': registry + '/codinghubs-backend:seo-' + release,
        'SEO_RELEASE_SHA': release, 'SEO_DEPLOYMENT_MODE': 'hosted', 'SEO_PUBLIC_URL': 'https://codinghubs.in/seo',
        'SEO_ROOT_PATH': '/seo', 'SEO_STATE_DIR': '/app/.state', 'SEO_PROFILE': 'lightweight',
        'SEO_DATABASE_URL': 'postgresql+psycopg://seo_app:' + quote(password, safe='') + '@127.0.0.1:55432/local_seo',
        'SEO_AI_ENABLED': 'false', 'SEO_BROWSER_ENABLED': 'false', 'SEO_EMBEDDED_WORKER': 'true',
        'FREE_ONLY_MODE': 'true', 'ALLOW_PAID_APIS': 'false', 'MONTHLY_EXTERNAL_API_BUDGET_INR': '0',
        'ALLOW_CLOUD_PROVISIONING': 'false', 'ALLOW_AUTOMATIC_PAID_UPGRADE': 'false',
        'OPENBLAS_NUM_THREADS': '1', 'OMP_NUM_THREADS': '1', 'LANGSMITH_TRACING': 'false', 'LANGCHAIN_TRACING_V2': 'false',
        'PYTHONDONTWRITEBYTECODE': '1',
    }
    temporary = application.with_name('.seo.env.next')
    with os.fdopen(os.open(temporary, os.O_CREAT | os.O_TRUNC | os.O_WRONLY | os.O_NOFOLLOW, 0o600), 'w') as stream:
        stream.write(''.join(f'{key}={value}\n' for key, value in env.items()))
    os.replace(temporary, application)
    application.chmod(0o600)
    database.chmod(0o600)
    return {'configured': True, 'database_credentials': 'preserved privately', 'ai': 'deterministic fallback; no model download', 'memory_limits_mib': {'app': 384, 'database': 96}}


if __name__ == '__main__':
    import json
    print(json.dumps(configure(*sys.argv[1:])))
