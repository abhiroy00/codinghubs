"""Permanently retire only the dedicated SEO Compose project and its private storage."""
import argparse
import json
import re
import shutil
import subprocess
from pathlib import Path

PROJECT = 'codinghubs-seo'
ROOT = Path('/opt/codinghubs')
CONTROLS = ('docker-compose.seo.prod.yml', '.seo.env', '.seo-db.env', '.seo.env.next')
RELEASE_FILES = ('docker-compose.seo.prod.yml', 'infra/deploy-seo.sh', 'infra/seo-env.py', 'seo-growth-ai')


def command(arguments):
    result = subprocess.run(arguments, check=False, capture_output=True, text=True, timeout=90)
    if result.returncode:
        raise RuntimeError('Retirement operation failed; inspect private host diagnostics')
    return result.stdout.strip()


def docker(*arguments):
    return command(['docker', *arguments])


def checked_path(root, relative):
    path = root / relative
    if path == root or root not in path.parents:
        raise ValueError('Deletion target must be inside the dedicated installation')
    for item in [path, *path.parents]:
        if item == root:
            break
        if item.is_symlink():
            raise ValueError('Refusing a symlinked retirement target')
    return path


def retire(root, operation=docker):
    root = Path(root).absolute()
    if root.resolve() != root:
        raise ValueError('Refusing a symlinked installation root')
    data = checked_path(root, 'seo')
    controls = [checked_path(root, name) for name in CONTROLS]
    targets = [data, *controls]
    releases = checked_path(root, 'releases')
    if releases.exists():
        for release in releases.iterdir():
            if re.fullmatch('[a-f0-9]{40}', release.name):
                for name in RELEASE_FILES:
                    targets.append(checked_path(root, f'releases/{release.name}/{name}'))

    ids = operation('ps', '-aq', '--filter', f'label=com.docker.compose.project={PROJECT}').split()
    containers = json.loads(operation('inspect', *ids)) if ids else []
    volumes = operation('volume', 'ls', '-q', '--filter', f'label=com.docker.compose.project={PROJECT}').split()
    for volume in volumes:
        info = json.loads(operation('volume', 'inspect', volume))[0]
        if (info.get('Labels') or {}).get('com.docker.compose.project') != PROJECT:
            raise ValueError('Volume ownership does not match the retired project')
    for container in containers:
        labels = container.get('Config', {}).get('Labels') or {}
        if labels.get('com.docker.compose.project') != PROJECT or labels.get('com.docker.compose.service') not in {'seo', 'seo-db'}:
            raise ValueError('Container ownership does not match the retired services')
        for mount in container.get('Mounts', []):
            if mount['Type'] == 'bind':
                source = Path(mount['Source'])
                if source.resolve() != source or (source != data and data not in source.parents):
                    raise ValueError('Retired service has an unexpected shared bind mount')
            elif mount['Type'] == 'volume' and mount['Name'] not in volumes:
                raise ValueError('Retired service has an unowned volume')

    manifest = controls[0]
    if data.exists() and not containers:
        text = manifest.read_text() if manifest.is_file() else ''
        if not all(proof in text for proof in ['name: codinghubs-seo', './seo/pgdata:/var/lib/postgresql/data', './seo/state:/app/.state']):
            raise ValueError('Private storage ownership could not be verified')

    # All ownership and path checks finish before the first mutation.
    if ids:
        operation('stop', '--time', '30', *ids)
        operation('rm', '--volumes', *ids)
    if volumes:
        operation('volume', 'rm', *volumes)
    for target in targets:
        if target.is_dir():
            shutil.rmtree(target)
        elif target.exists():
            target.unlink()
    images = operation('image', 'ls', '--format', '{{.Repository}}:{{.Tag}}', PROJECT).splitlines()
    for image in images:
        if re.fullmatch(r'codinghubs-seo:[A-Za-z0-9_.-]+', image):
            operation('image', 'rm', image)
    if operation('ps', '-aq', '--filter', f'label=com.docker.compose.project={PROJECT}') or data.exists():
        raise RuntimeError('Retirement verification failed')
    return {'retired_project': PROJECT, 'containers_removed': len(ids), 'volumes_removed': len(volumes),
            'private_database_and_backups_present': False, 'workspace_configuration_present': any(path.exists() for path in controls)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--expected-release', required=True)
    args = parser.parse_args()
    if not re.fullmatch('[a-f0-9]{40}', args.expected_release):
        raise ValueError('An exact deployed release is required')
    actual = command(['docker', 'compose', '-f', str(ROOT / 'docker-compose.prod.yml'), '--env-file', str(ROOT / '.env'),
                      'exec', '-T', 'backend', 'python', '-c', 'import os; print(os.environ["RELEASE_SHA"])'])
    if actual != args.expected_release:
        raise ValueError('The production website is not on the expected retirement release')
    for path in ['/seo', '/seo/', '/seo/api/health']:
        status = command(['curl', '--connect-timeout', '5', '--max-time', '15', '--resolve', 'codinghubs.in:443:127.0.0.1',
                          '-sS', '-o', '/dev/null', '-w', '%{http_code}', 'https://codinghubs.in' + path])
        if status != '410':
            raise ValueError('Public workspace routes must be retired before deleting their data')
    print(json.dumps(retire(ROOT)))


if __name__ == '__main__':
    main()
