import assert from 'node:assert/strict'
import test from 'node:test'
import { createDemoSession } from '../src/demo-session.ts'
const slug='demo-first-program'
const key='11111111-1111-4111-8111-111111111111'
const nextKey='22222222-2222-4222-8222-222222222222'
function session(email='learner@example.com') {const value=createDemoSession();value.login('email',email,'password','demo1234');return value}

test('demo project submissions are idempotent, ungraded and isolated per session',()=>{
 const first=session(),other=session('other@example.com')
 const endpoint=`/learning/concepts/${slug}/submissions/`
 const input={request_key:key,version:1,response:'print("Hello, Coding Hubs!") with an explanation.',repository_url:''}
 const submission=first.request(endpoint,'POST',input)
 assert.equal(submission.status,'submitted');assert.equal(submission.score,null)
 assert.deepEqual(first.request(endpoint,'POST',input),submission)
 assert.equal(first.request(endpoint).count,1)
 assert.equal(first.request(endpoint).pending_current,true)
 assert.equal(other.request(endpoint).count,0)
 assert.throws(()=>first.request(endpoint,'POST',{...input,response:'Different implementation with explanation.'}))
 assert.throws(()=>first.request(endpoint,'POST',{...input,request_key:nextKey}))
 first.clear();first.login('email','learner@example.com','password','demo1234')
 assert.equal(first.request(endpoint).count,0)
})

test('demo doubts preserve learner ownership, retry identity and version boundaries',()=>{
 const first=session(),other=session('other@example.com')
 const endpoint=`/learning/concepts/${slug}/doubts/`
 const input={request_key:key,version:1,question:'Why does print use parentheses?'}
 const doubt=first.request(endpoint,'POST',input)
 assert.equal(doubt.answer,'');assert.equal(doubt.reply_version,0)
 assert.deepEqual(first.request(endpoint,'POST',input),doubt)
 assert.equal(first.request(endpoint).count,1)
 assert.equal(other.request(endpoint).count,0)
 assert.throws(()=>first.request(endpoint,'POST',{...input,question:'A different question with the same key?'}))
 assert.throws(()=>first.request(endpoint,'POST',{...input,request_key:nextKey,version:2}))
 assert.throws(()=>first.request(endpoint,'POST',{...input,request_key:nextKey,question:'short'}))
 assert.throws(()=>first.request('/learning/doubts/review/'))
})

test('sample project and its assignment are reachable through the same demo course and lesson',()=>{
 const sample=session()
 const course=sample.request('/learning/courses/?student=1')[0]
 const lesson=sample.request(`/learning/concepts/${course.first_lesson_slug}/`)
 assert.equal(course.projects[0].name,lesson.content.assessment.assignment.title)
 assert.ok(course.projects[0].deliverables.length>0)
})

test('demo certificate applications remain pending and cannot duplicate a course or cross sessions',()=>{
 const first=session(),other=session('other@example.com')
 const input={full_name:'Demo Learner',course_name:'Python Foundations',completed_on:'2026-12-01',batch:'Demo',phone:'9876543210',note:'Local preview only'}
 const created=first.request('/certificates/applications/','POST',input)
 assert.equal(created.status,'pending')
 assert.equal(first.request('/certificates/mine/').applications[0].id,created.id)
 assert.equal(first.request('/certificates/mine/').certificates.length,0)
 assert.equal(other.request('/certificates/mine/').applications.length,0)
 assert.throws(()=>first.request('/certificates/applications/','POST',{...input,course_name:'python foundations'}))
})

test('demo note sync refuses a stale expected snapshot and advertises safe sync capability',()=>{
 const sample=session(),path=`/learning/concepts/${slug}/progress/`
 assert.equal(sample.request('/learning/release/').notes_compare_and_set,true)
 sample.request(path,'PATCH',{version:1,notes:'New account note'})
 assert.throws(()=>sample.request(path,'PATCH',{version:1,notes:'Stale draft',expected_notes:''}))
 assert.equal(sample.request('/learning/progress/')[0].notes,'New account note')
 sample.request(path,'PATCH',{version:1,notes:'Fresh draft',expected_notes:'New account note'})
 assert.equal(sample.request('/learning/progress/')[0].notes,'Fresh draft')
})
