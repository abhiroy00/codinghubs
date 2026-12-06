from django.contrib import admin

from .models import Organization, OrganizationMember


class MemberInline(admin.TabularInline):
    model = OrganizationMember
    extra = 0
    autocomplete_fields = ('user',)
    readonly_fields = ('added_by', 'created_at')
    fk_name = 'organization'


@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    list_display = ('name', 'kind', 'city', 'is_active')
    list_filter = ('kind', 'is_active')
    search_fields = ('name', 'slug', 'city')
    prepopulated_fields = {'slug': ('name',)}
    inlines = [MemberInline]
