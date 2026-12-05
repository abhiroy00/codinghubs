"""Validate the actual twenty-article deliverable and execute its self-contained examples.

Run: python3 scripts/validate_blog_editorial.py
Provider-dependent RAG and agent examples are parsed, not sent to a paid API.
"""
import ast
import hashlib
import html
import json
import re
import sqlite3
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / 'backend/apps/content/seed_data/editorial_20261129'


class Inspect(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.code = []
        self.text = []
        self.tags = []
        self.current = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append(tag)
        if tag == 'a':
            self.links.append(attrs.get('href', ''))
        if tag == 'code' and attrs.get('class', '').startswith('language-'):
            self.current = [attrs['class'].removeprefix('language-'), '']

    def handle_data(self, data):
        self.text.append(data)
        if self.current is not None:
            self.current[1] += data

    def handle_endtag(self, tag):
        if tag == 'code' and self.current is not None:
            self.code.append(self.current)
            self.current = None


def main():
    manifest = json.loads((PACK / 'manifest.json').read_text())
    entries = manifest['entries']
    assert [row['topic_number'] for row in entries] == list(range(1, 21))
    assert len({row['slug'] for row in entries}) == 20
    assert len({row['seo_title'] for row in entries}) == 20
    assert len({row['meta_description'] for row in entries}) == 20
    brief = (PACK / 'brief.txt').read_text()
    requirements = {}
    for line in brief.splitlines():
        match = re.match(r'(\d+)\. Topic: .*?\| Main keyword: (.*?) \| Secondary: (.*?) \| Internal links: (.*?)(?: \| Extra:.*)?$', line)
        if match:
            number, focus, secondary, links = match.groups()
            requirements[int(number)] = (focus, secondary.split(', '), links.split(', '))
    assert len(requirements) == 20, 'The original brief must cover all twenty articles.'
    stats = []
    parsed = {}
    for row in entries:
        number = row['topic_number']
        focus, secondary, requested = requirements[number]
        assert (row['focus_keyword'], row['secondary_keywords'], row['requested_internal_links']) == (focus, secondary, requested), number
        assert len(row['seo_title']) <= 60, number
        assert 100 <= len(row['meta_description']) <= 155, number
        assert row['canonical_url'] == 'https://codinghubs.in/blog/' + row['slug'], number
        assert row['status'] == 'draft' and row['published_at'] is None, number
        assert row['author_name'] == 'Coding Hubs Team', number
        assert len(row['sources']) >= 2 and len(row['faq']) >= 3, number
        assert Path(row['content_file']).name == row['content_file']
        content = (PACK / row['content_file']).read_text().strip()
        assert hashlib.sha256(content.encode()).hexdigest() == row['content_sha256'], number
        page = Inspect()
        page.feed(content)
        parsed[number] = (row, content, page)
        assert content.startswith('<p>'), number
        assert 'h1' not in page.tags, 'The CMS supplies the page H1.'
        assert not set(page.tags) & {'script', 'iframe', 'style', 'form'}, number
        assert page.tags.count('h2') >= 5, number
        resolved = {manifest['internal_link_aliases'].get(slug, slug) for slug in requested}
        assert set(row['internal_links']) == resolved, number
        assert {'/blog/' + slug for slug in resolved}.issubset(page.links), number
        assert {source['url'] for source in row['sources']}.issubset(page.links), number
        assert all(url.startswith(('https://', '/blog/')) for url in page.links), number
        assert row['word_count'] >= 550, number  # editorial coverage check, not a search-engine rule
        stats.append({'topic': number, 'slug': row['slug'], 'words': row['word_count'], 'title_characters': len(row['seo_title']), 'description_characters': len(row['meta_description'])})

    mcq = parsed[16][1]
    assert re.findall(r'<h3>(\d+)\.', mcq) == [str(n) for n in range(1, 51)]
    blocks = re.findall(r'<ol type="A">(.*?)</ol>', mcq, re.S)
    assert len(blocks) == 50 and all(block.count('<li>') == 4 for block in blocks)
    assert len(re.findall(r'<strong>Answer: [ABCD]\.</strong>', mcq)) == 50
    assert re.findall(r'<h3>(\d+)\.', parsed[17][1]) == [str(n) for n in range(1, 51)]
    git_commands = [text for language, text in parsed[19][2].code if language == 'bash']
    assert len(git_commands) == 25 and all(text.startswith('git ') for text in git_commands)
    assert 'https://codinghubs.in/courses/' in parsed[14][2].links
    assert 'Netaji Subhash Place' in parsed[14][1] and 'Pitampura' in parsed[14][1]
    assert parsed[9][0]['action'] == parsed[18][0]['action'] == 'update_existing'
    assert all(row['action'] == 'new_draft' for row in entries if row['topic_number'] not in (9, 18))

    python_parsed = python_executed = 0
    for number, (_, _, page) in parsed.items():
        for language, example in page.code:
            if language == 'python':
                ast.parse(example)
                python_parsed += 1
                if number in (10, 11):
                    result = subprocess.run([sys.executable, '-I', '-c', example], capture_output=True, text=True, timeout=10)
                    assert result.returncode == 0, (number, result.stderr)
                    python_executed += 1

    sql_examples = [text for language, text in parsed[17][2].code if language == 'sql']
    database = sqlite3.connect(':memory:')
    database.execute('PRAGMA foreign_keys = ON')
    database.executescript(sql_examples[0])
    expected = [ast.literal_eval(html.unescape(value)) for value in re.findall(r'Expected rows: <code>(.*?)</code>', parsed[17][1], re.S)]
    assert len(expected) == len(sql_examples[1:]) == 10
    for query, rows in zip(sql_examples[1:], expected):
        assert database.execute(query).fetchall() == rows, query
    database.close()

    spec = next(text for language, text in parsed[20][2].code if language == 'typescript')
    check = subprocess.run(['node', '--input-type=module', '--check'], input=spec, capture_output=True, text=True, timeout=10)
    assert check.returncode == 0, check.stderr
    preview = ROOT / 'artifacts/blog-editorial-20261129/index.html'
    rendered = preview.read_text()
    assert rendered.count('<article id="article-') == 20 and rendered.count('<h1>') == 21
    assert 'name="robots" content="noindex, nofollow"' in rendered
    assert rendered.count('<h2>Frequently asked questions</h2>') == 20

    sitemap_file = Path('/tmp/codinghubs-content-sitemap.xml')
    internal_link_check = 'not run; supply the fresh live content sitemap at /tmp/codinghubs-content-sitemap.xml'
    if sitemap_file.exists():
        tree = ElementTree.fromstring(sitemap_file.read_text())
        live = {element.text for element in tree.iter() if element.tag.endswith('loc')}
        for row in entries:
            assert all('https://codinghubs.in/blog/' + slug in live for slug in row['internal_links']), row['slug']
        internal_link_check = 'all resolved target URLs present in the fetched live content sitemap'

    report = {'articles': len(entries), 'body_words': sum(row['word_count'] for row in entries), 'faqs': sum(len(row['faq']) for row in entries), 'ml_mcqs': 50, 'sql_interview_questions': 50, 'sql_queries_executed': 10, 'git_commands': 25, 'python_examples_syntax_checked': python_parsed, 'python_examples_executed': python_executed, 'playwright_spec_syntax': 'passed', 'hosted_model_examples': 'syntax checked only; no provider credentials used or API calls made', 'internal_links': internal_link_check, 'metadata_and_brief_mapping': 'passed', 'articles_checked': stats}
    target = ROOT / 'artifacts/blog-editorial-20261129/validation.json'
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({key: value for key, value in report.items() if key != 'articles_checked'}, indent=2))


if __name__ == '__main__':
    main()
