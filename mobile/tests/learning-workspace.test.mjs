import assert from 'node:assert/strict'
import test from 'node:test'
import { nextPractice, publishedLessons, revisionAttempt, workspaceTab } from '../src/learning-workspace.ts'

const outline = [{number:1,title:'Foundations',chapters:[{title:'Start',concepts:[
  {slug:'draft',title:'Draft',available:false},
  {slug:'first',title:'First program',available:true},
  {slug:'second',title:'Variables',available:true},
]}]}]

test('practice follows published curriculum order without suggesting a draft',()=>{
  assert.deepEqual(publishedLessons(outline).map(lesson=>lesson.slug),['first','second'])
  assert.equal(nextPractice(outline,[]).slug,'first')
  assert.equal(nextPractice(outline,[{slug:'first',completed:true}]).slug,'second')
  assert.equal(nextPractice(outline,[{slug:'first',completed:true},{slug:'second',completed:true}]).slug,'first')
  assert.equal(nextPractice([],[]),undefined)
})

test('revision uses latest current-version result, including a zero score',()=>{
  const attempt=(id,score,current=true)=>({id,score,is_current_version:current})
  assert.equal(revisionAttempt([attempt(3,0)]).id,3)
  assert.equal(revisionAttempt([attempt(4,100),attempt(3,40)]),undefined)
  assert.equal(revisionAttempt([attempt(5,0,false),attempt(4,60)]).id,4)
  assert.equal(revisionAttempt([attempt(5,0,false)]),undefined)
  assert.equal(revisionAttempt([]),undefined)
})

test('lesson deep links open the requested workspace and reject unknown tabs',()=>{
  for(const value of ['learn','notes','resources','doubts'])assert.equal(workspaceTab(value),value)
  assert.equal(workspaceTab('admin'),'learn')
  assert.equal(workspaceTab(undefined),'learn')
})
