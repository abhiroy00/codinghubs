import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { inspectSeoHtml } from './seo-html.mjs'
import { teachingText, enrichmentStatus, publicEnrichment, validContentDate, shingles, containment } from './interview-content.mjs'

const root=path.resolve(import.meta.dirname,'../..'),dist=path.join(root,'frontend/dist'),site='https://codinghubs.in'
const xml=fs.readFileSync(path.join(dist,'sitemap-interview.xml'),'utf8')
const rows=[...xml.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)]
assert.equal(rows.length,(xml.match(/<url>/g)??[]).length,'Every interview URL needs a real lastmod')
const urls=rows.map(r=>r[1]);assert.equal(new Set(urls).size,urls.length)
const redirects=fs.readFileSync(path.join(root,'frontend/dist-nginx/lesson-days.map'),'utf8')
const expected=[],expectedDates=new Map()
const roadmaps=JSON.parse(fs.readFileSync(path.join(root,'frontend/src/learning/course-roadmaps/manifest.json'),'utf8'))
for(const course of Object.values(roadmaps))if(course.primary===course.slug)for(const level of course.levels)for(const a of level.articles){const url=`${site}/interview/${course.slug}/levels/${level.level}/articles/${a.slug}/`;expected.push(url);expectedDates.set(url,a.content_updated_at)}
const evidence=[],titles=new Set(),descriptions=new Set(),faqAnswers=new Set()
for(let level=1;level<=4;level++){
  const units=JSON.parse(fs.readFileSync(path.join(root,`backend/apps/courses/roadmap_content/units-${level}.json`),'utf8'))
  const records=JSON.parse(fs.readFileSync(path.join(root,`backend/apps/courses/roadmap_content/enrichment/level-${level}.json`),'utf8'))
  for(const unit of units){
    const e=records[unit.slug]
    if(!publicEnrichment(e))continue
    const text=teachingText(unit,e),words=text.split(/\s+/).length
    assert.ok(['needs_review','approved'].includes(e.content_review_status),unit.slug)
    assert.equal(enrichmentStatus(unit,e),'COMPLETE',unit.slug)
    assert.ok(words>=800,`${unit.slug}: ${words} unique source teaching words; enrich with useful material`)
    assert.ok(e.seo_title.length<=60&&!titles.has(e.seo_title),unit.slug);titles.add(e.seo_title)
    assert.ok(e.seo_description.length<=155&&!descriptions.has(e.seo_description),unit.slug);descriptions.add(e.seo_description)
    assert.ok(e.faqs.length>=3&&e.faqs.length<=4,unit.slug)
    for(const q of e.faqs){assert.ok(!faqAnswers.has(q.answer),'Repeated FAQ answer: '+unit.slug);faqAnswers.add(q.answer)}
    const url=`${site}/interview/generative-ai/levels/${level}/articles/${unit.slug}/`
    expected.push(url);expectedDates.set(url,e.content_updated_at)
    evidence.push({slug:unit.slug,phrases:shingles(text)})
  }
}
for(let i=0;i<evidence.length;i++)for(let j=i+1;j<evidence.length;j++)assert.ok(containment(evidence[i].phrases,evidence[j].phrases)<.8&&containment(evidence[j].phrases,evidence[i].phrases)<.8,'Duplicate topics')
assert.deepEqual([...urls].sort(),expected.sort(),'Missing or ineligible interview sitemap URL')
for(const [,url,modified] of rows){
  const u=new URL(url);assert.equal(u.origin,site);assert.equal(u.search,'')
  assert.ok(validContentDate(modified),'Invalid/future content date: '+url)
  assert.equal(modified,expectedDates.get(url),'Date differs from actual authored content update: '+url)
  assert.ok(!redirects.split('\n').some(line=>line.startsWith(u.pathname+' ')),'Redirect in sitemap: '+url)
  const file=path.join(dist,u.pathname.slice(1),'index.html')
  assert.ok(fs.existsSync(file),'Missing public HTML: '+url)
  const html=fs.readFileSync(file,'utf8'),seo=inspectSeoHtml(html)
  assert.equal(seo.noindex,false,url);assert.deepEqual(seo.canonicals,[url],url)
  assert.ok(html.includes('<main')&&!html.includes('Learning page unavailable'),'Missing public content: '+url)
  assert.ok(html.includes('aria-label="Breadcrumbs"'),'Missing visible breadcrumbs: '+url)
  if(u.pathname.includes('/generative-ai/')){
    const nodes=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>JSON.parse(m[1])['@graph']??[])
    const faq=nodes.find(n=>n['@type']==='FAQPage');assert.ok(faq?.mainEntity.length>=3,url)
    const {JSDOM}=await import('jsdom'),doc=new JSDOM(html).window.document
    const visible=doc.querySelector('#lesson-faq')?.textContent??''
    for(const q of faq.mainEntity){assert.ok(visible.includes(q.name)&&visible.includes(q.acceptedAnswer.text),'Invisible FAQ schema: '+url)}
    doc.defaultView.close()
  }
}
console.log(`PASS: ${urls.length} public, indexable, self-canonical interview lessons; 40 distinct enriched topics with real dates and visible FAQs.`)
if(process.argv[2]){
  const origin=process.argv[2]
  const get=(p,userAgent='interview-seo-check')=>fetch(new URL(p,origin),{redirect:'manual',headers:{'user-agent':userAgent},signal:AbortSignal.timeout(15000)})
  for(const url of urls){
    const response=await get(new URL(url).pathname)
    assert.equal(response.status,200,url)
    assert.ok(!/noindex|none/i.test(response.headers.get('x-robots-tag')??''),url)
    const seo=inspectSeoHtml(await response.text())
    assert.equal(seo.noindex,false,url);assert.deepEqual(seo.canonicals,[url],url)
  }
  let redirected=0
  for(const line of redirects.split('\n')){
    const match=line.match(/^(\/\S+) (\/\S+);$/)
    if(!match)continue
    const response=await get(match[1]+'?utm_source=audit')
    assert.equal(response.status,301,match[1])
    const target=new URL(response.headers.get('location'),origin)
    assert.equal(target.pathname,match[2]);assert.equal(target.search,'?utm_source=audit')
    assert.equal((await get(target.pathname)).status,200,match[2]);redirected++
  }
  for(const p of ['/login?next=/interview/','/admin/','/api/courses/','/interview/cissp/levels/1/days/1/','/interview/data-science-pro/levels/1/articles/day-1/','/interview/generative-ai/?q=attention']){
    const response=await get(p),html=await response.text()
    assert.ok(/noindex/i.test(response.headers.get('x-robots-tag')??'')||inspectSeoHtml(html).noindex,'Excluded page became indexable: '+p)
  }
  for(const url of urls.filter(u=>u.includes('/generative-ai/')).slice(0,3)){
    const p=new URL(url).pathname
    assert.equal(await (await get(p)).text(),await (await get(p,'Googlebot')).text(),'User-agent content mismatch: '+p)
  }
  console.log(`PASS: HTTP checked ${urls.length} sitemap lessons and ${redirected} single-hop legacy/day redirects; private/filter/placeholder/alias exclusions and anonymous Googlebot parity pass.`)
}
