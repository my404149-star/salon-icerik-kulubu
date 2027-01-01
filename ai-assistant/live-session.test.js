'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {LIVE_MODEL,MAX_SDP_LENGTH,validateSdpOffer,createLiveSession}=require('./live-session');
test('validates SDP offers and enforces the size limit',()=>{assert.equal(validateSdpOffer('v=0\r\n'),true);assert.equal(validateSdpOffer(''),false);assert.equal(validateSdpOffer('x'.repeat(MAX_SDP_LENGTH+1)),false);});
test('creates a GPT-Live client-delegated WebRTC session',async()=>{
 let request;
 const result=await createLiveSession({sdp:'v=0\r\n',apiKey:'server-secret',fetchImpl:async(url,options)=>{request={url,options};return new Response(JSON.stringify({session:{id:'live_test'},transport:{type:'webrtc',sdp:'v=0\\r\\nanswer'}}),{status:201});}});
 assert.equal(request.url,'https://api.openai.com/v1/live/sessions');assert.equal(request.options.headers.Authorization,'Bearer server-secret');
 const body=JSON.parse(request.options.body);assert.equal(body.session.model,LIVE_MODEL);assert.equal(body.session.audio.output.voice,'yaz');assert.deepEqual(body.session.delegation,{type:'client',acknowledgement_delay_ms:800});assert.equal(body.transport.sdp,'v=0\r\n');assert.equal(result.session.id,'live_test');
});
test('rejects invalid SDP without network access',async()=>{let called=false;await assert.rejects(createLiveSession({sdp:'',apiKey:'secret',fetchImpl:async()=>{called=true;}}),e=>e.status===400);assert.equal(called,false);});
test('rejects missing API key without network access',async()=>{let called=false;await assert.rejects(createLiveSession({sdp:'v=0',apiKey:'',fetchImpl:async()=>{called=true;}}),e=>e.status===503);assert.equal(called,false);});
test('maps upstream failures to safe errors',async()=>{await assert.rejects(createLiveSession({sdp:'v=0',apiKey:'secret',fetchImpl:async()=>new Response('{}',{status:429})}),e=>e.status===429&&e.message==='OPENAI_LIVE_SESSION_FAILED');});
