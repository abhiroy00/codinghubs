import io
import shutil
import tempfile

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from pypdf import PdfWriter
from rest_framework.test import APIClient

from .models import StudentProfile

User = get_user_model()
URL = '/api/auth/profile/student/'


def image_file(fmt='PNG', size=(800, 600), name='me.png', exif=False):
    buffer = io.BytesIO()
    image = Image.new('RGB', size, (21, 59, 115))
    if exif:
        data = image.getexif()
        data[0x010E] = 'secret note'  # ImageDescription
        image.save(buffer, fmt, exif=data)
    else:
        image.save(buffer, fmt)
    return SimpleUploadedFile(name, buffer.getvalue())


def pdf_file(pages=1, name='Asha Resume.pdf', password=None):
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=200, height=200)
    if password:
        writer.encrypt(password)
    buffer = io.BytesIO()
    writer.write(buffer)
    return SimpleUploadedFile(name, buffer.getvalue(), content_type='application/pdf')


class StudentProfileTests(TestCase):
    def setUp(self):
        cache.clear()
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        override = override_settings(PRIVATE_MEDIA_ROOT=self.media)
        override.enable()
        self.addCleanup(override.disable)
        self.user = User.objects.create_user('asha', password='S3cure-pass!')
        self.other = User.objects.create_user('ravi', password='S3cure-pass!')
        self.api = APIClient()
        self.api.force_authenticate(self.user)

    def test_requires_sign_in_and_starts_empty(self):
        self.assertEqual(APIClient().get(URL).status_code, 401)
        response = self.api.get(URL)
        self.assertEqual(response['Cache-Control'], 'private, no-store')
        self.assertEqual((response.data['skills'], response.data['has_photo'], response.data['resume']), ([], False, None))

    def test_owner_saves_validated_details(self):
        response = self.api.patch(URL, {
            'headline': 'Python developer', 'location': 'Delhi',
            'skills': ['Python', ' python ', 'SQL', ''], 'career_interests': ['Data engineering'],
            'github_url': 'https://github.com/asha', 'linkedin_url': 'https://www.linkedin.com/in/asha',
            'education': [{'institution': 'Delhi University', 'degree': 'B.Sc.', 'field': 'Computer Science', 'start_year': 2021, 'end_year': 2024}],
            'experience': [{'organization': 'Acme', 'title': 'Intern', 'start_year': 2024, 'end_year': 2023, 'current': True}],
        }, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['skills'], ['Python', 'SQL'])
        self.assertEqual(response.data['experience'][0]['end_year'], None)
        self.assertEqual(self.api.get(URL).data['education'][0]['institution'], 'Delhi University')
        other = APIClient()
        other.force_authenticate(self.other)
        self.assertEqual(other.get(URL).data['headline'], '')

    def test_rejects_invalid_details(self):
        cases = [
            {'github_url': 'https://gitlab.com/asha'},
            {'linkedin_url': 'http://linkedin.com/in/asha'},
            {'portfolio_url': 'javascript:alert(1)'},
            {'skills': ['x' * 41]},
            {'skills': [f'skill {n}' for n in range(31)]},
            {'education': [{'institution': 'DU', 'start_year': 2024, 'end_year': 2020}]},
            {'education': [{'degree': 'B.Sc.'}]},
            {'education': [{'institution': 'DU'}] * 11},
        ]
        for payload in cases:
            self.assertEqual(self.api.patch(URL, payload, format='json').status_code, 400, payload)

    def test_photo_is_reencoded_square_without_metadata(self):
        response = self.api.post(URL + 'photo/', {'file': image_file('JPEG', name='me.jpg', exif=True)}, format='multipart')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(response.data['has_photo'])
        photo = self.api.get(URL + 'photo/')
        self.assertEqual((photo.status_code, photo['Content-Type'], photo['Cache-Control']), (200, 'image/jpeg', 'private, no-store'))
        with Image.open(io.BytesIO(b''.join(photo.streaming_content))) as stored:
            self.assertEqual((stored.format, stored.size), ('JPEG', (512, 512)))
            self.assertNotIn(0x010E, stored.getexif())
        other = APIClient()
        other.force_authenticate(self.other)
        self.assertEqual(other.get(URL + 'photo/').status_code, 404)

    def test_photo_rejects_non_images_and_large_files(self):
        for upload in (SimpleUploadedFile('me.png', b'not an image'), image_file('GIF', name='me.gif'),
                       SimpleUploadedFile('big.png', b'0' * (3 * 1024 * 1024 + 1))):
            self.assertEqual(self.api.post(URL + 'photo/', {'file': upload}, format='multipart').status_code, 400)
        self.assertEqual(self.api.post(URL + 'photo/', {}, format='multipart').status_code, 400)

    def test_resume_upload_replace_download_and_delete(self):
        storage = StudentProfile._meta.get_field('resume').storage
        with self.captureOnCommitCallbacks(execute=True):
            response = self.api.post(URL + 'resume/', {'file': pdf_file()}, format='multipart')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['resume']['name'], 'Asha Resume.pdf')
        first = StudentProfile.objects.get(user=self.user).resume.name
        self.assertTrue(first.startswith(f'profiles/{self.user.pk}/resume-'))

        with self.captureOnCommitCallbacks(execute=True):
            self.api.post(URL + 'resume/', {'file': pdf_file(name='new.pdf')}, format='multipart')
        second = StudentProfile.objects.get(user=self.user).resume.name
        self.assertFalse(storage.exists(first))
        self.assertTrue(storage.exists(second))

        download = self.api.get(URL + 'resume/')
        self.assertEqual((download.status_code, download['Content-Type']), (200, 'application/pdf'))
        self.assertIn('attachment', download['Content-Disposition'])
        self.assertIn('sandbox', download['Content-Security-Policy'])
        self.assertTrue(b''.join(download.streaming_content).startswith(b'%PDF-'))

        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.api.delete(URL + 'resume/').status_code, 204)
        self.assertFalse(storage.exists(second))
        self.assertIsNone(self.api.get(URL).data['resume'])
        self.assertEqual(self.api.get(URL + 'resume/').status_code, 404)

    def test_resume_must_be_a_readable_pdf(self):
        for upload in (SimpleUploadedFile('cv.docx', b'%PDF-1.7'), SimpleUploadedFile('cv.pdf', b'<html>fake</html>'),
                       pdf_file(pages=11), pdf_file(password='secret')):
            self.assertEqual(self.api.post(URL + 'resume/', {'file': upload}, format='multipart').status_code, 400, upload.name)
        self.assertFalse(StudentProfile.objects.filter(user=self.user).exclude(resume='').exists())

    def test_deleting_the_account_removes_profile_files(self):
        self.api.post(URL + 'photo/', {'file': image_file()}, format='multipart')
        self.api.post(URL + 'resume/', {'file': pdf_file()}, format='multipart')
        profile = StudentProfile.objects.get(user=self.user)
        names = [profile.photo.name, profile.resume.name]
        storage = profile.resume.storage
        with self.captureOnCommitCallbacks(execute=True):
            self.user.delete()
        self.assertFalse(any(storage.exists(name) for name in names))
