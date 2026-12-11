from django.conf import settings


def course_cover_urls(course, youtube_id=None):
    """Prefer a course's own artwork, then its published brochure cover, then its video thumbnail."""
    commerce_course = getattr(course, 'commerce_course', None)
    brochure = getattr(commerce_course, 'brochure', None) if commerce_course else None
    if brochure and not brochure.is_published:
        brochure = None

    large_key = course.cover_key or (brochure.cover_key if brochure else '')
    small_key = course.cover_small_key or (brochure.cover_small_key if brochure else '') or large_key
    large = f'{settings.MEDIA_URL}{large_key}' if large_key else (f'https://i.ytimg.com/vi/{youtube_id}/hqdefault.jpg' if youtube_id else None)
    small = f'{settings.MEDIA_URL}{small_key}' if small_key else (f'https://i.ytimg.com/vi/{youtube_id}/mqdefault.jpg' if youtube_id else large)
    return large, small
