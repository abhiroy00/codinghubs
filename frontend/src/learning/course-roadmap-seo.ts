import { COURSE_ROADMAPS,courseLevelPath } from './course-roadmap-content'
import { SITE_URL } from '../locations/registry'
import { LOGO_URL,ORG_ID,organizationNode } from '../seo/site'
import type { Seo } from '../content-pages/api'
import { getRobotsDirective } from '../seo/robots'
const truncate=(text:string,max:number)=>text.length<=max?text:text.slice(0,max-1).replace(/\s+\S*$/,'')+'…'
/** Article title with its course as a suffix when it fits; otherwise the article title alone, never cut mid-suffix. */
const fitTitle=(article:string,course:string)=>`${article} | ${course}`.length<=60?`${article} | ${course}`:truncate(article,60)
/**
 * A day's title names its topic first and always keeps its day and course, so every study brief title is unique. Topics
 * often end "for <the course's subject>" (e.g. "Vector search for agentic AI systems" in Agentic AI); the title already
 * names the course, so that phrase is dropped. It aims for 60 characters and never exceeds 70.
 */
const dayTitle=(topic:string,day:number,course:string)=>{
 const courseWords=new Set(course.toLowerCase().match(/[a-z0-9]{3,}/g)??[])
 const tail=topic.match(/^(.{6,}?) for (.+)$/i)
 const core=tail&&(tail[2].toLowerCase().match(/[a-z0-9]{3,}/g)??[]).some(word=>courseWords.has(word))?tail[1]:topic
 const name=core.charAt(0).toUpperCase()+core.slice(1)
 const short=course.replace(/\s*\([^)]*\)\s*$/,'')
 const fitting=[`${name} – Day ${day} | ${course} Interview Prep | Coding Hubs`,`${name} – Day ${day} | ${course} Interview Prep`,`${name} – Day ${day} | ${course}`].find(t=>t.length<=60)
  ??[`${name} – Day ${day} | ${course}`,`${name} – Day ${day} | ${short}`].find(t=>t.length<=70)
 if(fitting)return fitting
 const suffix=` – Day ${day} | ${short}`
 return `${truncate(name,Math.max(12,70-suffix.length))}${suffix}`.slice(0,70)
}
export function courseRoadmapMeta(slug:string,number:number,article?:string,day?:number):Seo {
 const course=COURSE_ROADMAPS[slug],level=course?.levels.find(l=>l.level===number)
 const reading=level?.articles.find(a=>a.slug===article),daily=level?.days.find(d=>d.day===day)
 const valid=!!level&&(!article||!!reading)&&(day===undefined||!!daily)
 const primary=course?.primary??slug
 const path=courseLevelPath(primary,number)+(article?`articles/${article}/`:day!==undefined?`days/${day}/`:'')
 // A day whose lesson is published is the same content as its article: the article is the one URL (days/<n>/ 301s there).
 const canonical=SITE_URL+(daily?.article?courseLevelPath(primary,number)+`articles/${daily.article}/`:path)
 const name=reading?.title??daily?.title??`${course?.name??'Course'}: ${level?.title??'Page unavailable'}`
 const title=reading?fitTitle(reading.title,course.name):daily?dayTitle(daily.title,day!,course.name):truncate(`${course?.name??'Course'}: Level ${number} Interview | Coding Hubs`,60)
 const description=truncate(reading?.description??(daily
  ? `Day ${day} of the ${course.name} interview plan: ${daily.title} — learning objectives, a hands-on case study, implementation steps and a revision checklist.`
  : `${course?.name??'Course'} ${level?.title.toLowerCase()??'study plan'}: ${level?.articleCount??0} available lessons, ${level?.questionCount??0} questions and a daily plan. Read freely and save practice progress.`),155)
 // Publication and content labels are independent of indexing. Every existing public route may be indexed.
 const robots=getRobotsDirective({kind:'content',status:valid?'COMPLETE':'PLACEHOLDER'})
 const indexable=robots.startsWith('index')
 const trail=[['Home','/'],['Interview','/interview/'],[course?.name??'Course',`/interview/${primary}/`],[`Level ${number}`,courseLevelPath(primary,number)],...(article||day!==undefined?[[name,path]]:[])]
 const graph:Record<string,unknown>[]=[organizationNode(),{'@type':'WebPage','@id':canonical+'#webpage',url:canonical,name:title,description,inLanguage:'en-IN',about:{'@id':ORG_ID}},{'@type':'BreadcrumbList',itemListElement:trail.map(([name,url],i)=>({'@type':'ListItem',position:i+1,name,item:SITE_URL+url}))}]
 if(indexable)graph.push({'@type':'LearningResource','@id':canonical+'#learning-resource',name,url:canonical,description,inLanguage:'en-IN',isAccessibleForFree:true,publisher:{'@id':ORG_ID},learningResourceType:reading?'Concept lesson':daily?'Daily lesson and practice':'Interview preparation guide',isPartOf:{'@type':'LearningResource',name:course.name,url:SITE_URL+`/interview/${primary}/`}})
 return {title,description,canonical,robots,og:{type:'website',title,description,url:canonical,image:LOGO_URL,alt:'Coding Hubs School of AI'},json_ld:{'@context':'https://schema.org','@graph':graph}}
}
