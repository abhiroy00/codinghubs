from django.contrib import admin

from .models import LearningBanner


@admin.register(LearningBanner)
class LearningBannerAdmin(admin.ModelAdmin):
    list_display = ('headline', 'destination', 'course', 'is_published', 'display_order', 'updated_at')
    list_filter = ('is_published', 'destination')
    list_editable = ('is_published', 'display_order')
    search_fields = ('headline', 'photo_alt', 'course__title')
    readonly_fields = ('created_at', 'updated_at')
    fields = ('headline', 'photo_url', 'photo_alt', 'destination', 'course', 'display_order', 'is_published', 'created_at', 'updated_at')
