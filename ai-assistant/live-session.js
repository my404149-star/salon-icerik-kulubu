'use strict';
const LIVE_MODEL='gpt-live-1.2';
const MAX_SDP_LENGTH=64*1024;
function validateSdpOffer(sdp){return typeof sdp==='string'&&sdp.trim().length>0&&sdp.length<=MAX_SDP_LENGTH;}
async function createLiveSession({sdp,apiKey,fetchImpl=fetch}){
 if(!validateSdpOffer(sdp)){const e=new Error('INVALID_SDP_OFFER');e.status=400;throw e;}
 if(!apiKey){const e=new Error('LIVE_API_NOT_CONFIGURED');e.status=503;throw e;}
 const response=await fetchImpl('https://api.openai.com/v1/live/sessions',{
  method:'POST',
  headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
  body:JSON.stringify({session:{
   model:LIVE_MODEL,
   audio:{output:{voice:'yaz'}},
   instructions:[
    'You are the warm, natural Turkish-speaking voice of Salon İçerik Kulübü.',
    'Speak in fluent everyday Turkish with a warm, feminine-presenting, calm and clear voice.',
    'Sound like a thoughtful conversation partner, not a narrator or call-center agent.',
    'Use natural rhythm, varied intonation, short conversational phrases and comfortable pauses.',
    'Avoid robotic pacing, exaggerated emotion, repeated filler words and unnecessary introductions.',
    'For substantive questions about the user’s business, salon content, campaigns or account-specific information, delegate to the application backend.',
    'Do not invent business facts, prices, appointments, account details or completed actions.',
    'When the backend result arrives, explain it naturally and concisely in Turkish.'
   ].join(' '),
   delegation:{type:'client',acknowledgement_delay_ms:800}
  },transport:{type:'webrtc',sdp}}),
  signal:AbortSignal.timeout(30000)
 });
 const payload=await response.json().catch(()=>({}));
 if(!response.ok){const e=new Error('OPENAI_LIVE_SESSION_FAILED');e.status=response.status>=400&&response.status<500?response.status:502;e.upstreamStatus=response.status;throw e;}
 if(typeof payload?.transport?.sdp!=='string'||!payload.transport.sdp.trim()){const e=new Error('OPENAI_LIVE_INVALID_RESPONSE');e.status=502;throw e;}
 return payload;
}
module.exports={LIVE_MODEL,MAX_SDP_LENGTH,validateSdpOffer,createLiveSession};
