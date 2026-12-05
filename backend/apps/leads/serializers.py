import hashlib
import re
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.db import connection, transaction
from django.utils import timezone
from rest_framework import serializers

from .models import Campaign, Lead


class LeadSerializer(serializers.ModelSerializer):
    demo_date = serializers.DateField(required=False, write_only=True)
    demo_time = serializers.TimeField(required=False, write_only=True, input_formats=['%H:%M'])
    DEMO_PREFERENCE_PREFIX = 'Demo preference (pending confirmation): '

    class Meta:
        model = Lead
        fields = (
            'id', 'name', 'phone', 'email', 'education', 'whatsapp_consent', 'course', 'mode', 'source_page',
            'utm_source', 'utm_medium', 'utm_campaign', 'campaign', 'created_at', 'demo_date', 'demo_time',
        )
        read_only_fields = ('id', 'created_at')

    campaign = serializers.PrimaryKeyRelatedField(queryset=Campaign.objects.all(), required=False, allow_null=True)

    def validate_phone(self, value):
        digits = re.sub(r'[\s\-().]', '', value)
        digits = re.sub(r'^\+?91(?=\d{10}$)', '', digits)
        digits = re.sub(r'^0(?=\d{10}$)', '', digits)
        if not re.fullmatch(r'[6-9][0-9]{9}', digits):
            raise serializers.ValidationError('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9.')
        return '+91' + digits

    def validate_demo_date(self, value):
        tomorrow = timezone.localdate(timezone=ZoneInfo('Asia/Kolkata')) + timedelta(days=1)
        if value < tomorrow:
            raise serializers.ValidationError('Choose tomorrow or a later date in India. Our team will confirm availability.')
        return value

    def validate(self, attrs):
        if 'demo_date' in attrs or 'demo_time' in attrs:
            if attrs.get('mode', Lead._meta.get_field('mode').get_default()) != Lead.MODE_DEMO:
                raise serializers.ValidationError({'mode': 'Demo preferences are only accepted for a demo enquiry.'})
            if 'demo_time' in attrs and 'demo_date' not in attrs:
                raise serializers.ValidationError({'demo_date': 'Choose a date along with your preferred demo time.'})
        return attrs

    def validate_campaign(self, campaign):
        """Only an offer that is live right now can be attached to a new enquiry."""
        if campaign is not None and not Campaign.objects.live().filter(pk=campaign.pk).exists():
            raise serializers.ValidationError('This offer is no longer available.')
        return campaign

    @transaction.atomic
    def create(self, validated_data):
        preferred_date = validated_data.pop('demo_date', None)
        preferred_time = validated_data.pop('demo_time', None)
        preference = ''
        if preferred_date:
            time_label = preferred_time.strftime('%H:%M') + ' IST' if preferred_time else 'time to be confirmed (IST)'
            preference = f'{self.DEMO_PREFERENCE_PREFIX}{preferred_date.isoformat()}, {time_label}\n'

        fields = (
            'name', 'phone', 'email', 'education', 'whatsapp_consent', 'course', 'mode',
            'source_page', 'utm_source', 'utm_medium', 'utm_campaign', 'campaign',
        )
        identity = {field: validated_data.get(field, Lead._meta.get_field(field).get_default()) for field in fields}
        # Lock even when no row exists yet. PostgreSQL advisory locks are shared by
        # all workers; SQLite's configured IMMEDIATE transactions serialize writers.
        if connection.vendor == 'postgresql':
            material = f'lead:{identity["phone"]}:{identity["course"]}:{identity["mode"]}'
            key = int.from_bytes(hashlib.sha256(material.encode()).digest()[:8], 'big', signed=True)
            with connection.cursor() as cursor:
                cursor.execute('SELECT pg_advisory_xact_lock(%s)', [key])
        candidates = Lead.objects.filter(**identity, created_at__gte=timezone.now() - timedelta(hours=24))
        if preference:
            candidates = candidates.filter(notes__startswith=preference)
        else:
            candidates = candidates.exclude(notes__startswith=self.DEMO_PREFERENCE_PREFIX)
        existing = candidates.first()
        self.was_duplicate = existing is not None
        if existing is not None:
            return existing
        return Lead.objects.create(**validated_data, notes=preference)


class PublicCampaignSerializer(serializers.ModelSerializer):
    """Only what a visitor needs to see; internal targeting fields are not exposed."""

    class Meta:
        model = Campaign
        fields = ('id', 'title', 'offer_text', 'offer_label', 'coupon_code', 'terms', 'cta_label', 'cta_url',
                  'presentation', 'frequency', 'ends_at', 'show_countdown', 'updated_at')
