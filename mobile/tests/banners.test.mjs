import assert from 'node:assert/strict'
import test from 'node:test'
import { bannerTarget, safeBannerPhoto } from '../src/banners.ts'

test('banner destinations resolve only approved app screens',()=>{
 for(const [destination,route] of [['catalog','/catalog'],['practice','/practice'],['my_learning','/courses'],['projects','/projects'],['certificates','/certificates']])assert.equal(bannerTarget({destination,course_slug:null}),route)
 assert.deepEqual(bannerTarget({destination:'course',course_slug:'python-basics'}),{pathname:'/course/[course]',params:{course:'python-basics'}})
 for(const destination of ['https://example.com','javascript:alert(1)','login','admin'])assert.equal(bannerTarget({destination,course_slug:null}),null)
 for(const course_slug of ['../admin','?x=1','https://example.com','',null])assert.equal(bannerTarget({destination:'course',course_slug}),null)
})
test('banner photographs cannot use scripts, insecure URLs or embedded credentials',()=>{
 assert.equal(safeBannerPhoto('https://images.pexels.com/photos/177598/pexels-photo-177598.jpeg'),'https://images.pexels.com/photos/177598/pexels-photo-177598.jpeg')
 for(const url of ['http://example.com/image.jpg','javascript:alert(1)','file:///tmp/x','https://user:password@example.com/x.jpg','invalid'])assert.equal(safeBannerPhoto(url),null)
})
