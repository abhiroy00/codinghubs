"""One-off SEO fix batch (2026-11-30): new titles/meta descriptions for 11 posts, merges the
confirmed non-it-to-IT duplicate cluster into the main guide with its unique sections carried over,
fixes internal links that pointed at the merged-away slugs, and adds a course-page link to posts
that did not already have one. Safe to run more than once."""
from django.core.management.base import BaseCommand

from apps.content import services
from apps.content.models import Blog

SEO_UPDATES = {
    'how-long-to-learn-coding': (
        'How Long Does It Take to Learn Coding? 2026 Timeline',
        'From 3 months to 1 year: realistic timelines for web, Python, Java and AI, a daily study plan, and the fastest route to your first job.',
    ),
    'coding-courses-after-12th': (
        'Coding Courses After 12th (2026): Duration, Fees, Best Pick',
        'Science, commerce or arts? Compare B.Tech, BCA and 3-6 month coding courses by duration, fees and jobs, and find the best one for you.',
    ),
    'in-demand-tech-skills': (
        'Top 10 In-Demand Tech Skills in 2026 (+ How to Learn)',
        'The tech skills companies are hiring for in 2026: AI, cloud, full stack, data and DevOps, with a roadmap and learning time for each.',
    ),
    'python-automation-scripts': (
        'Python Automation Scripts for Beginners (With Code)',
        'Rename files, build Excel reports, send emails, scrape websites: ready-to-use Python automation scripts with the code explained line by line.',
    ),
    # NOTE: the requested description mentioned "a diagram" — this post has no diagram, only a code
    # block, so that claim was dropped rather than invented. Flagged separately to the requester.
    'what-is-rag': (
        'What is RAG in AI? Simple Explanation With Example',
        'RAG (Retrieval-Augmented Generation) explained simply: how it works, a real example, and how to build your first RAG app in Python.',
    ),
    'it-courses-after-bcom-ba-bba': (
        'Best IT Courses After B.Com, BA, BBA (2026 Guide)',
        'From a non-tech degree? Compare data analytics, full stack, digital marketing and Salesforce courses: duration, difficulty and the jobs they lead to.',
    ),
    'github-profile-for-developers': (
        'How to Make a GitHub Profile That Gets Noticed (+ Examples)',
        'Step-by-step GitHub profile setup: README, pinned projects and contribution graph, plus real profile examples and a template for freshers.',
    ),
    'off-campus-placement-guide': (
        'Off-Campus Placement: Meaning, Process & 30-Day Plan',
        'What off-campus placement means, how to apply, which companies hire freshers off campus, and a 30-day preparation plan.',
    ),
    'ai-ml-courses-in-india': (
        'AI ML Courses in India 2026: Syllabus, Duration, Scope',
        'What an AI/ML course teaches, how long it takes, which course to pick after 12th or graduation, and the career scope in India.',
    ),
    'switch-career-from-non-it-to-it': (
        'Non-IT to IT Career Switch Without Experience (2026)',
        'How to get an IT job from a non-IT background: best entry roles, a 6-month roadmap, skills to learn first, and real career-switch stories.',
    ),
    'django-vs-flask': (
        'Django vs Flask vs FastAPI: Which to Choose in 2026',
        'Django, Flask or FastAPI? Compare speed, learning curve and best use cases, with a side-by-side table to help you pick the right Python framework.',
    ),
}

# slug -> (course path, link sentence). Only added when the post has no /courses/ link yet.
COURSE_LINKS = {
    'python-automation-scripts': ('/courses/python-automation/', 'Want to build these skills with a mentor? Explore our <a href="/courses/python-automation/">Python automation course</a>.'),
    'django-vs-flask': ('/courses/python-full-stack/', 'Ready to build real projects with Django or Flask? Explore our <a href="/courses/python-full-stack/">Python full stack course</a>.'),
    'what-is-rag': ('/courses/generative-ai/', 'Want to build RAG pipelines hands-on? Explore our <a href="/courses/generative-ai/">generative AI course</a>.'),
    'github-profile-for-developers': ('/courses/internship/', 'Looking for your first internship or job? Explore our <a href="/courses/internship/">internship preparation track</a>.'),
    'off-campus-placement-guide': ('/courses/internship/', 'Preparing for off-campus drives? Explore our <a href="/courses/internship/">internship preparation track</a>.'),
    'how-long-to-learn-coding': ('/courses/', 'See realistic timelines turned into a plan: browse our <a href="/courses/">full course list</a>.'),
    'coding-courses-after-12th': ('/courses/', 'Compare options in detail on our <a href="/courses/">full course list</a>.'),
    'in-demand-tech-skills': ('/courses/', 'Start building one of these skills today: browse our <a href="/courses/">full course list</a>.'),
    'it-courses-after-bcom-ba-bba': ('/courses/data-analytics/', 'Coming from a non-tech degree? Explore our <a href="/courses/data-analytics/">data analytics course</a>.'),
}

# Group 1 merge: the two confirmed duplicates fold into the main guide.
MERGE_KEEP_SLUG = 'switch-career-from-non-it-to-it'
MERGE_DUPLICATE_SLUGS = ['non-it-to-software-developer', 'career-switch-to-it']

MERGE_SECTION_MARKER = 'Is it too late to switch after 30?'
MERGE_SECTION_HTML = '''<h2>Is it too late to switch after 30? Common worries, answered</h2>
<p>Many career switchers start thinking about this move in their late twenties or thirties, and age is not a barrier in tech. Thousands of developers, analysts and testers started their careers after 30. Companies hire for skills, and many value the maturity, communication and domain knowledge that career changers bring. A former accountant who learns data analysis understands finance data better than most freshers. A former teacher who becomes a developer often explains technical ideas clearly. Your past experience is an advantage if you position it well; the difference is that you have less free time than a 21-year-old student, so you need a focused plan rather than trying to learn everything.</p>
<p>Two more entry roles are worth considering alongside the ones above: an <strong>AI/automation specialist</strong> role (Python, LLM APIs and prompt engineering) for those who want to apply AI to business processes, and a <strong>cloud/DevOps</strong> role (Linux, networking, cloud platforms and Docker) for those who enjoy systems and reliability work.</p>
<h3>Common worries, answered</h3>
<ul>
<li><strong>"I will be competing with younger people."</strong> You will also bring professionalism and experience that many freshers lack.</li>
<li><strong>"I might have to accept a lower salary at first."</strong> This can happen, so plan your finances. Growth in tech roles can be quick once you have experience.</li>
<li><strong>"I am not good at maths."</strong> Most development and testing roles need logic, not advanced maths.</li>
</ul>
<h3>Your first 30 days</h3>
<ul>
<li>Week 1: Research roles and choose one target.</li>
<li>Week 2: Set up your tools and learn the first fundamentals.</li>
<li>Week 3: Build your first tiny project.</li>
<li>Week 4: Create a GitHub profile, update LinkedIn and join one community.</li>
</ul>
'''
MERGE_INSERT_BEFORE = '<h2>Start your switch with the right first step</h2>'

# Internal links that pointed at the slugs being merged away.
INTERNAL_LINK_FIXES = {
    'it-courses-after-bcom-ba-bba': {
        '/blog/non-it-to-software-developer': f'/blog/{MERGE_KEEP_SLUG}',
    },
    'job-oriented-computer-courses-delhi': {
        '/blog/non-it-to-software-developer': f'/blog/{MERGE_KEEP_SLUG}',
        '/blog/career-switch-to-it': f'/blog/{MERGE_KEEP_SLUG}',
    },
}


class Command(BaseCommand):
    help = 'Apply the 2026-11-30 SEO fix batch (titles/meta, duplicate merge, internal links, course links).'

    def handle(self, *args, **options):
        self.update_titles()
        self.add_course_links()
        self.merge_duplicates()
        self.fix_internal_links()

    def update_titles(self):
        for slug, (title, desc) in SEO_UPDATES.items():
            try:
                blog = Blog.objects.get(slug=slug)
            except Blog.DoesNotExist:
                self.stderr.write(f'SKIP (not found): {slug}')
                continue
            blog.seo_title = title
            blog.meta_description = desc
            if blog.og_title:
                blog.og_title = title
            if blog.og_description:
                blog.og_description = desc
            blog.save()
            self.stdout.write(f'Updated SEO title/description: {slug}')

    def add_course_links(self):
        for slug, (path, sentence) in COURSE_LINKS.items():
            try:
                blog = Blog.objects.get(slug=slug)
            except Blog.DoesNotExist:
                self.stderr.write(f'SKIP (not found): {slug}')
                continue
            if path in blog.content:
                continue
            blog.content = blog.content.rstrip() + f'\n<p>{sentence}</p>\n'
            blog.save()
            self.stdout.write(f'Added course link ({path}): {slug}')

    def merge_duplicates(self):
        try:
            keep = Blog.objects.get(slug=MERGE_KEEP_SLUG)
        except Blog.DoesNotExist:
            self.stderr.write(f'SKIP merge (main post not found): {MERGE_KEEP_SLUG}')
            return
        if MERGE_SECTION_MARKER not in keep.content and MERGE_INSERT_BEFORE in keep.content:
            keep.content = keep.content.replace(MERGE_INSERT_BEFORE, MERGE_SECTION_HTML + '\n' + MERGE_INSERT_BEFORE)
            keep.save()
            self.stdout.write(f'Merged unique sections into: {MERGE_KEEP_SLUG}')
        for dup_slug in MERGE_DUPLICATE_SLUGS:
            try:
                dup = Blog.objects.get(slug=dup_slug)
            except Blog.DoesNotExist:
                self.stderr.write(f'SKIP (not found): {dup_slug}')
                continue
            services.merge_into(dup, MERGE_KEEP_SLUG)
            self.stdout.write(f'Merged and redirected: {dup_slug} -> {MERGE_KEEP_SLUG}')

    def fix_internal_links(self):
        for slug, replacements in INTERNAL_LINK_FIXES.items():
            try:
                blog = Blog.objects.get(slug=slug)
            except Blog.DoesNotExist:
                self.stderr.write(f'SKIP (not found): {slug}')
                continue
            changed = False
            for old, new in replacements.items():
                if old in blog.content:
                    blog.content = blog.content.replace(old, new)
                    changed = True
            if changed:
                blog.save()
                self.stdout.write(f'Fixed internal links in: {slug}')
