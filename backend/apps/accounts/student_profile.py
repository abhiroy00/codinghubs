"""The learner's own career profile: details, links, photo and resume. Only the owner can read or change it."""
import io
from urllib.parse import urlsplit

from django.core.files.base import ContentFile
from django.db import transaction
from django.http import FileResponse, HttpResponse
from django.utils import timezone
from PIL import Image, ImageOps, UnidentifiedImageError
from pypdf import PdfReader
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from .models import StudentProfile

MAX_PHOTO_BYTES = 3 * 1024 * 1024
PHOTO_SIZE = 512
MAX_RESUME_BYTES = 5 * 1024 * 1024
MAX_RESUME_PAGES = 10
THIS_YEAR = timezone.now().year


class UploadThrottle(UserRateThrottle):
    scope = 'profile_upload'
    rate = '20/hour'


def text(max_length, required=False):
    return serializers.CharField(max_length=max_length, required=required, allow_blank=not required, trim_whitespace=True)


def require(data, *fields):
    # A PATCH marks nested fields optional, so required entry fields are checked here as well.
    missing = {field: ['This field is required.'] for field in fields if not data.get(field)}
    if missing:
        raise serializers.ValidationError(missing)


def year(required=False):
    return serializers.IntegerField(min_value=1950, max_value=THIS_YEAR + 8, required=required, allow_null=not required)


class EducationEntry(serializers.Serializer):
    institution = text(120, required=True)
    degree = text(80)
    field = text(80)
    start_year = year()
    end_year = year()

    def validate(self, data):
        require(data, 'institution')
        if data.get('start_year') and data.get('end_year') and data['end_year'] < data['start_year']:
            raise serializers.ValidationError('The end year cannot be before the start year.')
        return data


class ExperienceEntry(serializers.Serializer):
    organization = text(120, required=True)
    title = text(80, required=True)
    start_year = year()
    end_year = year()
    current = serializers.BooleanField(default=False)
    description = text(600)

    def validate(self, data):
        require(data, 'organization', 'title')
        if data.get('current'):
            data['end_year'] = None
        if data.get('start_year') and data.get('end_year') and data['end_year'] < data['start_year']:
            raise serializers.ValidationError('The end year cannot be before the start year.')
        return data


def https_url(value, hosts=None, label='This link'):
    if not value:
        return ''
    parts = urlsplit(value)
    host = (parts.hostname or '').lower()
    if parts.scheme != 'https' or parts.username or parts.password:
        raise serializers.ValidationError(f'{label} must start with https://.')
    if hosts and host not in hosts:
        raise serializers.ValidationError(f'{label} must be on {hosts[0]}.')
    return value


def unique_terms(values, limit, max_length, label):
    seen, result = set(), []
    for value in values:
        term = ' '.join(str(value).split())
        if not term:
            continue
        if len(term) > max_length:
            raise serializers.ValidationError(f'Each {label} can have at most {max_length} characters.')
        if term.casefold() not in seen:
            seen.add(term.casefold())
            result.append(term)
    if len(result) > limit:
        raise serializers.ValidationError(f'Add at most {limit} {label}s.')
    return result


class StudentProfileSerializer(serializers.ModelSerializer):
    education = EducationEntry(many=True, required=False, max_length=10)
    experience = ExperienceEntry(many=True, required=False, max_length=15)
    skills = serializers.ListField(child=serializers.CharField(max_length=200, allow_blank=True), required=False, max_length=60)
    career_interests = serializers.ListField(child=serializers.CharField(max_length=200, allow_blank=True), required=False, max_length=20)
    has_photo = serializers.SerializerMethodField()
    resume = serializers.SerializerMethodField()

    class Meta:
        model = StudentProfile
        fields = ('headline', 'location', 'about', 'education', 'experience', 'skills', 'career_interests',
                  'github_url', 'linkedin_url', 'portfolio_url', 'weekly_goal_days', 'has_photo', 'resume', 'updated_at')
        read_only_fields = ('updated_at',)

    def get_has_photo(self, profile):
        return bool(profile.photo)

    def get_resume(self, profile):
        if not profile.resume:
            return None
        return {'name': profile.resume_name, 'size': profile.resume_size, 'uploaded_at': profile.resume_uploaded_at}

    def validate_skills(self, value):
        return unique_terms(value, 30, 40, 'skill')

    def validate_career_interests(self, value):
        return unique_terms(value, 10, 60, 'career interest')

    def validate_github_url(self, value):
        return https_url(value, ['github.com', 'www.github.com'], 'The GitHub link')

    def validate_linkedin_url(self, value):
        return https_url(value, ['linkedin.com', 'www.linkedin.com', 'in.linkedin.com'], 'The LinkedIn link')

    def validate_portfolio_url(self, value):
        return https_url(value, label='The portfolio link')


def own_profile(user, lock=False):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return StudentProfile.objects.select_for_update().get(pk=profile.pk) if lock else profile


def private(response):
    response['Cache-Control'] = 'private, no-store'
    return response


class StudentProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return private(Response(StudentProfileSerializer(own_profile(request.user)).data))

    def patch(self, request):
        serializer = StudentProfileSerializer(own_profile(request.user), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return private(Response(serializer.data))


def replace_file(profile, field, content, **extra):
    """Save the new file, then remove the old one once the database points at the new name."""
    old = getattr(profile, field).name
    getattr(profile, field).save(f'{field}.bin', content, save=False)
    for key, value in extra.items():
        setattr(profile, key, value)
    profile.save()
    if old:
        transaction.on_commit(lambda: profile._meta.get_field(field).storage.delete(old))


def remove_file(profile, field, **extra):
    old = getattr(profile, field).name
    if old:
        setattr(profile, field, '')
        for key, value in extra.items():
            setattr(profile, key, value)
        profile.save()
        transaction.on_commit(lambda: profile._meta.get_field(field).storage.delete(old))


def bad_upload(message):
    return Response({'file': [message]}, status=status.HTTP_400_BAD_REQUEST)


class ProfilePhotoView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_throttles(self):
        return [UploadThrottle()] if self.request.method == 'POST' else super().get_throttles()

    def get(self, request):
        profile = own_profile(request.user)
        if not profile.photo:
            return Response({'detail': 'No profile photo.'}, status=status.HTTP_404_NOT_FOUND)
        return private(FileResponse(profile.photo.open('rb'), content_type='image/jpeg'))

    def post(self, request):
        upload = request.FILES.get('file')
        if not upload:
            return bad_upload('Choose a photo to upload.')
        if upload.size > MAX_PHOTO_BYTES:
            return bad_upload('The photo must be 3 MB or smaller.')
        try:
            with Image.open(upload) as image:
                if image.format not in ('JPEG', 'PNG', 'WEBP'):
                    return bad_upload('Upload a JPG, PNG or WebP image.')
                if image.width * image.height > 40_000_000:
                    return bad_upload('The image dimensions are too large.')
                # Re-encoding drops metadata such as camera location and anything appended to the file.
                image = ImageOps.fit(ImageOps.exif_transpose(image).convert('RGB'), (PHOTO_SIZE, PHOTO_SIZE))
                output = io.BytesIO()
                image.save(output, 'JPEG', quality=85, optimize=True)
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
            return bad_upload('This file is not a readable image.')
        with transaction.atomic():
            profile = own_profile(request.user, lock=True)
            replace_file(profile, 'photo', ContentFile(output.getvalue()))
        return private(Response(StudentProfileSerializer(profile).data))

    def delete(self, request):
        with transaction.atomic():
            remove_file(own_profile(request.user, lock=True), 'photo')
        return HttpResponse(status=status.HTTP_204_NO_CONTENT)


class ProfileResumeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_throttles(self):
        return [UploadThrottle()] if self.request.method == 'POST' else super().get_throttles()

    def get(self, request):
        profile = own_profile(request.user)
        if not profile.resume:
            return Response({'detail': 'No resume uploaded.'}, status=status.HTTP_404_NOT_FOUND)
        response = FileResponse(profile.resume.open('rb'), content_type='application/pdf', as_attachment=True,
                                filename=profile.resume_name or 'resume.pdf')
        response['X-Content-Type-Options'] = 'nosniff'
        response['Content-Security-Policy'] = "default-src 'none'; sandbox"
        return private(response)

    def post(self, request):
        upload = request.FILES.get('file')
        if not upload:
            return bad_upload('Choose a PDF to upload.')
        name = (upload.name or '').strip()
        if not name.lower().endswith('.pdf'):
            return bad_upload('Upload your resume as a PDF file.')
        if not 0 < upload.size <= MAX_RESUME_BYTES:
            return bad_upload('The PDF must be between 1 byte and 5 MB.')
        if not upload.read(5).startswith(b'%PDF-'):
            return bad_upload('This file is not a real PDF.')
        upload.seek(0)
        try:
            reader = PdfReader(upload, strict=False)
            if reader.is_encrypted:
                return bad_upload('Remove the password from the PDF and upload it again.')
            if len(reader.pages) > MAX_RESUME_PAGES:
                return bad_upload(f'A resume can have at most {MAX_RESUME_PAGES} pages.')
        except Exception:  # pypdf raises many error types for damaged or hostile files
            return bad_upload('This PDF could not be read. Export it again and retry.')
        upload.seek(0)
        with transaction.atomic():
            profile = own_profile(request.user, lock=True)
            replace_file(profile, 'resume', upload, resume_name=name[-120:], resume_size=upload.size,
                         resume_uploaded_at=timezone.now())
        return private(Response(StudentProfileSerializer(profile).data))

    def delete(self, request):
        with transaction.atomic():
            remove_file(own_profile(request.user, lock=True), 'resume', resume_name='', resume_size=0, resume_uploaded_at=None)
        return HttpResponse(status=status.HTTP_204_NO_CONTENT)
