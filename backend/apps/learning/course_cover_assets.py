"""Seed the committed Coding Hubs thumbnails into the configured public media storage."""
from io import BytesIO
from pathlib import Path

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from PIL import Image

SEED_COVERS = {
    'ai-engineering', 'python', 'machine-learning', 'deep-learning', 'web-development',
    'database-engineering', 'cloud-devops', 'application-security',
}


def ensure_seed_cover(course):
    """Assign the bundled cover once; never replace a cover uploaded by staff."""
    if course.slug not in SEED_COVERS or course.cover_key or course.cover_small_key:
        return False
    source = Path(__file__).resolve().parent / 'course-covers' / f'{course.slug}.webp'
    if not source.is_file():
        return False
    with Image.open(source) as image:
        image = image.convert('RGB')
        keys = {}
        for width in (480, 960):
            key = f'learning-covers/seeded/{course.slug}-{width}.webp'
            if not default_storage.exists(key):
                frame = image.copy()
                frame.thumbnail((width, width), Image.Resampling.LANCZOS)
                output = BytesIO()
                frame.save(output, 'WEBP', quality=82, method=6)
                key = default_storage.save(key, ContentFile(output.getvalue()))
            keys[width] = key
    course.cover_small_key = keys[480]
    course.cover_key = keys[960]
    course.save(update_fields=['cover_small_key', 'cover_key'])
    return True
