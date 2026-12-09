import assert from 'node:assert/strict'
import test from 'node:test'
import { acceptedCertificateRequest, certificateRequest, certificateRequestBlock, indiaToday } from '../src/certificate-application.ts'

const input = {full_name:'  Demo   Learner ',course_name:' Python ',completed_on:'2026-12-08',batch:' Weekend ',phone:'+91 9876543210',note:''}
const today='2026-12-09'

test('certificate application validates actual calendar dates, limits and Indian local day',()=>{
  assert.equal(certificateRequest(input,today).full_name,'Demo Learner')
  assert.equal(certificateRequest(input,today).course_name,'Python')
  assert.equal(indiaToday(new Date('2026-12-08T20:00:00Z')),'2026-12-09')
  for(const completed_on of ['2026-02-30','2026-12-10','2010-01-01','2026-1-01','wrong'])assert.throws(()=>certificateRequest({...input,completed_on},today))
  assert.throws(()=>certificateRequest({...input,full_name:'A'},today))
  assert.throws(()=>certificateRequest({...input,phone:'123'},today))
  assert.doesNotThrow(()=>certificateRequest({...input,phone:''},today))
})

test('existing pending requests and valid certificates block duplicates without granting eligibility',()=>{
  assert.match(certificateRequestBlock({applications:[{course_name:'PYTHON',status:'pending'}],certificates:[]},' python '),/under review/)
  assert.match(certificateRequestBlock({applications:[],certificates:[{course_name:'Python',status:'valid'}]},'Python'),/already in/)
  assert.equal(certificateRequestBlock({applications:[{course_name:'Python',status:'rejected'}],certificates:[{course_name:'Python',status:'revoked'}]},'Python'),'')
})

test('uncertain requests reconcile new matching records and ignore older or different applications',()=>{
  const request=certificateRequest(input,today)
  const old={id:1,full_name:'Demo Learner',course_name:'Python',completed_on:'2026-12-08',status:'rejected'}
  assert.equal(acceptedCertificateRequest({applications:[old],certificates:[]},request,[1]),undefined)
  assert.equal(acceptedCertificateRequest({applications:[{...old,id:2,status:'pending'}],certificates:[]},request,[1]).id,2)
  assert.equal(acceptedCertificateRequest({applications:[{...old,id:2,completed_on:'2026-12-07'}],certificates:[]},request,[1]),undefined)
  assert.equal(acceptedCertificateRequest({applications:[{...old,id:2,full_name:'Another Learner'}],certificates:[]},request,[1]),undefined)
})
