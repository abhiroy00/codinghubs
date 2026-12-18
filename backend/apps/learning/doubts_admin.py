"""A compact staff inbox reusing the same validated, audited answer write path."""
from django import forms
from django.contrib import admin
from django.core.exceptions import ValidationError

from .admin import ReadOnlyEvidenceAdmin
from .doubts import answer_doubt, staff_can_review
from .models import DoubtReply, LessonDoubt


class DoubtAnswerForm(forms.ModelForm):
    expected_reply_version = forms.IntegerField(min_value=0, widget=forms.HiddenInput)
    answer = forms.CharField(min_length=10, max_length=4000, required=False, widget=forms.Textarea)

    class Meta:
        model = LessonDoubt
        fields = ['answer']

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance.pk:
            self.fields['expected_reply_version'].initial = self.instance.reply_version

    def clean(self):
        data = super().clean()
        if self.instance.pk:
            current = LessonDoubt.objects.select_for_update().get(pk=self.instance.pk)
            if data.get('expected_reply_version') != current.reply_version:
                raise ValidationError('This answer was changed by another reviewer. Reload before replying.')
            if current.answer and not data.get('answer'):
                raise ValidationError('An existing answer cannot be erased. Submit an updated explanation instead.')
            self.original_answer = current.answer
        return data


@admin.register(LessonDoubt)
class LessonDoubtAdmin(admin.ModelAdmin):
    form = DoubtAnswerForm
    list_display = ('lesson_title', 'user', 'created_at', 'answered_at', 'answered_by')
    list_filter = ('concept', 'answered_at')
    search_fields = ('lesson_title', 'question', 'user__username')
    readonly_fields = ('user', 'concept', 'concept_version', 'lesson_title', 'request_key', 'question', 'created_at', 'answered_at', 'answered_by', 'reply_version')
    fields = (*readonly_fields, 'answer', 'expected_reply_version')

    def has_add_permission(self, request):
        return False

    def get_queryset(self, request):
        return super().get_queryset(request).filter(deleted_at__isnull=True)

    def has_delete_permission(self, request, obj=None):
        return False

    def has_view_permission(self, request, obj=None):
        return staff_can_review(request.user)

    def has_change_permission(self, request, obj=None):
        return staff_can_review(request.user, write=True) and (obj is None or obj.user_id != request.user.pk)

    def save_model(self, request, obj, form, change):
        answer = form.cleaned_data['answer']
        if answer and answer != form.original_answer:
            saved = answer_doubt(request.user, obj.pk, answer=answer, expected_version=form.cleaned_data['expected_reply_version'])
            if saved is None:
                raise ValidationError('This answer changed. Reload before replying.')
            obj.reply_version = saved.reply_version
            obj.answered_at = saved.answered_at
            obj.answered_by = saved.answered_by


@admin.register(DoubtReply)
class DoubtReplyAdmin(ReadOnlyEvidenceAdmin):
    list_display = ('doubt', 'version', 'reviewer', 'created_at')
