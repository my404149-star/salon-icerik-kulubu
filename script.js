import { createAuthClient } from 'https://esm.sh/@neon/auth@0.10.1';
import { BetterAuthVanillaAdapter } from 'https://esm.sh/@neon/auth@0.10.1/vanilla/adapters';

const NEON_AUTH_URL = 'https://ep-orange-band-bhwhfvva.neonauth.c-10.eu-central-1.aws.neon.tech/salon_ai/auth';
const authClient = createAuthClient(NEON_AUTH_URL, { adapter: BetterAuthVanillaAdapter({ fetchOptions: { credentials: 'include' } }) });
const authForm = document.querySelector('#authForm');
const verifyForm = document.querySelector('#verifyForm');
const authMessage = document.querySelector('#authMessage');
const authState = document.querySelector('#authState');
const authName = document.querySelector('#authName');
const authNameLabel = document.querySelector('#authNameLabel');
const authEmail = document.querySelector('#authEmail');
const authPassword = document.querySelector('#authPassword');
const authOtp = document.querySelector('#authOtp');
const authSubmit = document.querySelector('#authSubmit');
const authUser = document.querySelector('#authUser');
const authUserEmail = document.querySelector('#authUserEmail');
const authMembership = document.querySelector('#authMembership');
let authMode = 'signin';
let pendingVerificationEmail = '';

function setAuthMessage(message, isError = false) {
  if (!authMessage) return;
  authMessage.textContent = message;
  authMessage.dataset.state = isError ? 'error' : 'info';
}
function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll('[data-auth-mode]').forEach(button => button.classList.toggle('active', button.dataset.authMode === mode));
  authName.hidden = mode !== 'signup';
  authNameLabel.hidden = mode !== 'signup';
  authPassword.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
  authSubmit.textContent = mode === 'signup' ? 'Ücretsiz hesap oluştur' : 'Giriş yap';
  setAuthMessage(mode === 'signup' ? 'Kayıt sonrası e-posta doğrulama kodu gönderilir.' : 'E-posta ve şifrenizle giriş yapın.');
}
async function getCurrentSession() {
  const result = await authClient.getSession();
  return result?.data?.session || null;
}
async function loadAccount(session) {
  if (!session?.token) throw new Error('Oturum anahtarı alınamadı. Lütfen yeniden giriş yapın.');
  const response = await fetch('https://salon-icerik-kulubu-ai.onrender.com/api/account', { headers: { Authorization: 'Bearer ' + session.token } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 503) throw new Error(data.error || 'Üyelik bilgisi alınamadı.');
  const sessionResult = await authClient.getSession();
  authUserEmail.textContent = 'Hesap: ' + (sessionResult?.data?.user?.email || 'aktif');
  authMembership.textContent = response.ok
    ? (data.membership?.tier === 'vip' ? 'VIP Üyelik' : 'Ücretsiz Üyelik')
    : 'Üyelik bilgisi şu anda alınamıyor';
  authForm.hidden = true;
  verifyForm.hidden = true;
  authUser.hidden = false;
  authState.textContent = 'Oturum açık';
  setAuthMessage(response.ok
    ? 'Giriş başarılı. Salon AI kullanıma hazır.'
    : 'Oturum açıldı; üyelik ve asistan bağlantısı şu anda kullanılamıyor. Lütfen biraz sonra tekrar deneyin.');
}
async function refreshAuth() {
  try {
    const session = await getCurrentSession();
    if (session?.token) await loadAccount(session);
    else {
      authForm.hidden = false;
      authUser.hidden = true;
      authState.textContent = 'Giriş yaparak asistanı kullanın.';
      setAuthMessage('Giriş yapın veya ücretsiz hesap oluşturun.');
    }
  } catch (error) {
    authForm.hidden = false;
    authUser.hidden = true;
    authState.textContent = 'Oturum kontrolü gerekli';
    setAuthMessage(error.message || 'Oturum kontrol edilemedi.', true);
  }
}
document.querySelectorAll('[data-auth-mode]').forEach(button => button.addEventListener('click', () => setAuthMode(button.dataset.authMode)));
if (authForm) authForm.addEventListener('submit', async event => {
  event.preventDefault();
  authSubmit.disabled = true;
  try {
    const email = authEmail.value.trim();
    const password = authPassword.value;
    if (authMode === 'signup') {
      await authClient.signUp.email({ name: authName.value.trim() || email.split('@')[0], email, password });
      pendingVerificationEmail = email;
      authForm.hidden = true;
      verifyForm.hidden = false;
      setAuthMessage('Doğrulama kodu e-posta adresinize gönderildi. Gelen kutunuzu ve spam klasörünü kontrol edin.');
    } else {
      await authClient.signIn.email({ email, password });
      await refreshAuth();
    }
  } catch (error) {
    setAuthMessage(error.message || 'İşlem tamamlanamadı. Bilgilerinizi kontrol edip tekrar deneyin.', true);
  } finally {
    authSubmit.disabled = false;
  }
});
if (verifyForm) verifyForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = verifyForm.querySelector('button');
  button.disabled = true;
  try {
    await authClient.emailOtp.verifyEmail({ email: pendingVerificationEmail || authEmail.value.trim(), otp: authOtp.value.trim() });
    const session = await getCurrentSession();
    if (session?.token) await loadAccount(session);
    else {
      verifyForm.hidden = true;
      authForm.hidden = false;
      setAuthMode('signin');
      setAuthMessage('E-posta doğrulandı. Şimdi giriş yapabilirsiniz.');
    }
  } catch (error) {
    setAuthMessage(error.message || 'Kod doğrulanamadı. Kodu kontrol edip tekrar deneyin.', true);
  } finally {
    button.disabled = false;
  }
});
document.querySelector('#authSignOut')?.addEventListener('click', async () => {
  try {
    await authClient.signOut();
    authUser.hidden = true;
    authForm.hidden = false;
    setAuthMode('signin');
    setAuthMessage('Güvenli şekilde çıkış yapıldı.');
  } catch (error) {
    setAuthMessage(error.message || 'Çıkış yapılamadı.', true);
  }
});
refreshAuth();

const menuButton=document.querySelector('.nav-toggle');const nav=document.querySelector('.nav');if(menuButton&&nav){menuButton.addEventListener('click',()=>{const opened=nav.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(opened));});nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');menuButton.setAttribute('aria-expanded','false');}));}
const sectorSamples={
beauty:{title:"Güzellik salonu içerikleri",intro:"Bakım hizmetlerinizi güven veren, temiz ve zarif bir görsel dille anlatın.",post:"Cilt bakımında size uygun bakım adımları",story:"Bugünün randevu saatleri ve hizmet hatırlatması",campaign:"Yeni müşterilere özel tanışma fırsatı"},
barber:{title:"Erkek berberi içerikleri",intro:"Siyah, füme ve altın tonlarıyla kesim, sakal ve bakım hizmetlerinizi öne çıkarın.",post:"Tarzınıza uygun saç ve sakal kesimi",story:"Bugün için boş randevu saatleri",campaign:"Saç kesimi + sakal bakım paketi"},
cafe:{title:"Kafe ve restoran içerikleri",intro:"Ürünlerinizi, menünüzü ve mekânınızın atmosferini iştah açıcı bir dille tanıtın.",post:"Günün favorisi: ürün veya menü tanıtımı",story:"Günün menüsü ve çalışma saatleri",campaign:"Hafta içi kahve ve tatlı eşleşmesi"},
fitness:{title:"Fitness ve spor içerikleri",intro:"Dersleri, salon olanaklarını ve üyelik seçeneklerini enerjik bir dille anlatın.",post:"Yeni başlayanlar için salon tanıtımı",story:"Bugünkü grup dersleri programı",campaign:"İlk görüşme ve salon tanıtım daveti"},
spa:{title:"SPA ve masaj merkezi içerikleri",intro:"Hizmetlerinizi sakin, ferah ve özenli bir görsel dille sunun.",post:"Bakım ve masaj hizmetleri tanıtımı",story:"Randevu hatırlatması ve hizmet menüsü",campaign:"Birlikte bakım zamanı paket tanıtımı"},
hair:{title:"Kadın kuaförü içerikleri",intro:"Saç kesimi, renklendirme ve bakım hizmetlerini modern ve zarif tasarımlarla sergileyin.",post:"Saç renginizi yenilemeden önce danışın",story:"Haftanın saç ilhamı",campaign:"Bakım uygulaması ve fön paketi"},
nails:{title:"Nail stüdyosu içerikleri",intro:"Tırnak tasarımlarınızı, uygulama seçeneklerinizi ve randevu düzeninizi öne çıkarın.",post:"Sezonun tırnak tasarımı fikirleri",story:"Renk seçimi anketi ve randevu saatleri",campaign:"Manikür ve nail art paket tanıtımı"},
bridal:{title:"Gelin ve etkinlik içerikleri",intro:"Özel gün hizmetlerinizi zarif, güven veren ve detay odaklı bir anlatımla tanıtın.",post:"Özel gün hazırlığında hizmetlerimiz",story:"Takvimde kalan uygun tarihler",campaign:"Gelin hazırlık paketi tanıtımı"}
};
const detail=document.querySelector('#sectorDetail');
document.querySelectorAll('.sector[data-sector]').forEach(card=>card.addEventListener('click',()=>{
 const item=sectorSamples[card.dataset.sector];if(!item||!detail)return;
 document.querySelector('#detailTitle').textContent=item.title;
 document.querySelector('#detailIntro').textContent=item.intro;
 document.querySelector('#detailPost').textContent=item.post;
 document.querySelector('#detailStory').textContent=item.story;
 document.querySelector('#detailCampaign').textContent=item.campaign;
 detail.hidden=false;detail.scrollIntoView({behavior:'smooth',block:'start'});
}));
document.querySelector('.detail-close')?.addEventListener('click',()=>{detail.hidden=true;});

function escapeAiHtml(value) {
 return String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function renderAiInline(value) {
 let out=escapeAiHtml(value);
 out=out.replace(/`([^`]+)`/g,'<code>$1</code>');
 out=out.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/__(.+?)__/g,'<strong>$1</strong>');
 out=out.replace(/(^|[^\*])\*([^*\n]+)\*/g,'$1<em>$2</em>');
 out=out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
 return out;
}
function renderAiMarkdown(raw) {
 const source=String(raw||'').replace(/<br\s*\/?>/gi,'\n').replace(/\r\n?/g,'\n');
 const lines=source.split('\n'); const html=[]; let i=0;
 const isTableRule=line=>/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
 const cells=line=>line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(x=>x.trim());
 while(i<lines.length){
  const line=lines[i].trim();
  if(!line){i++;continue;}
  if(i+1<lines.length && line.includes('|') && isTableRule(lines[i+1])){
   const headers=cells(line); i+=2; const rows=[];
   while(i<lines.length && lines[i].includes('|') && lines[i].trim()){rows.push(cells(lines[i]));i++;}
   html.push('<div class="ai-table-wrap"><table class="ai-table"><thead><tr>'+headers.map(x=>'<th>'+renderAiInline(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+headers.map((_,n)=>'<td>'+renderAiInline(row[n]||'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>');
   continue;
  }
  const heading=line.match(/^(#{1,3})\s+(.+)$/);
  if(heading){const level=heading[1].length;html.push('<h'+level+'>'+renderAiInline(heading[2])+'</h'+level+'>');i++;continue;}
  if(/^[-*•]\s+/.test(line)){
   const items=[];while(i<lines.length && /^\s*[-*•]\s+/.test(lines[i])){items.push('<li>'+renderAiInline(lines[i].replace(/^\s*[-*•]\s+/,''))+'</li>');i++;}
   html.push('<ul>'+items.join('')+'</ul>');continue;
  }
  if(/^\d+[.)]\s+/.test(line)){
   const items=[];while(i<lines.length && /^\s*\d+[.)]\s+/.test(lines[i])){items.push('<li>'+renderAiInline(lines[i].replace(/^\s*\d+[.)]\s+/,''))+'</li>');i++;}
   html.push('<ol>'+items.join('')+'</ol>');continue;
  }
  if(/^>\s?/.test(line)){html.push('<blockquote>'+renderAiInline(line.replace(/^>\s?/,''))+'</blockquote>');i++;continue;}
  const paragraph=[line];i++;
  while(i<lines.length && lines[i].trim() && !/^(#{1,3})\s+/.test(lines[i].trim()) && !/^[-*•]\s+/.test(lines[i].trim()) && !/^\d+[.)]\s+/.test(lines[i].trim()) && !(i+1<lines.length && lines[i].includes('|') && isTableRule(lines[i+1]))){paragraph.push(lines[i].trim());i++;}
  html.push('<p>'+paragraph.map(renderAiInline).join(' ')+'</p>');
 }
 return html.join('');
}

const aiForm=document.querySelector('#aiForm');
const aiQuestion=document.querySelector('#aiQuestion');
const aiStatus=document.querySelector('#aiStatus');
const aiAnswer=document.querySelector('#aiAnswer');
const aiReset=document.querySelector('#aiReset');
const aiMic=document.querySelector('#aiMic');
const aiSpeak=document.querySelector('#aiSpeak');
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let recognition=null;
let aiConversation=[];
let pendingVoiceSubmit=false;
function unlockAiSpeech(){
 if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined')return false;
 try{
  const unlock=new SpeechSynthesisUtterance('');
  unlock.lang='tr-TR';
  window.speechSynthesis.speak(unlock);
  window.speechSynthesis.cancel();
  return true;
 }catch{return false;}
}
function refreshAiVoiceOptions(utterance=null){
 const picker=document.querySelector('#aiVoice');
 if(!picker||!('speechSynthesis' in window))return [];
 const voices=window.speechSynthesis.getVoices();
 const turkishVoices=voices.filter(voice=>/^tr([-_]|$)/i.test(voice.lang));
 const current=picker.value;
 picker.innerHTML='';
 if(!turkishVoices.length){
  const option=document.createElement('option');
  option.value='';
  option.textContent=voices.length?'Bu cihazda Türkçe ses bulunamadı':'Sesler yükleniyor…';
  picker.appendChild(option);
  return [];
 }
 turkishVoices.forEach(voice=>{
  const option=document.createElement('option');
  option.value=voice.voiceURI;
  option.textContent=voice.name+(voice.localService?' · cihaz':' · çevrimiçi');
  picker.appendChild(option);
 });
 const selected=turkishVoices.find(voice=>voice.voiceURI===current)
  ||turkishVoices.find(voice=>/google/i.test(voice.name))
  ||turkishVoices.find(voice=>/natural|enhanced|premium/i.test(voice.name))
  ||turkishVoices.find(voice=>voice.localService)
  ||turkishVoices[0];
 if(selected)picker.value=selected.voiceURI;
 if(utterance&&selected)utterance.voice=selected;
 return turkishVoices;
}
async function speakAiAnswer(text, accessToken=''){
 if(!aiSpeak?.checked||!text)return;
 try{
  if(accessToken){
   const response=await fetch('https://salon-icerik-kulubu-ai.onrender.com/api/tts',{
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+accessToken},
    body:JSON.stringify({text:String(text).slice(0,1800)})
   });
   if(response.ok){
    const audioBlob=await response.blob();
    const audioUrl=URL.createObjectURL(audioBlob);
    const audio=new Audio(audioUrl);
    audio.onended=()=>URL.revokeObjectURL(audioUrl);
    audio.onerror=()=>{URL.revokeObjectURL(audioUrl);};
    await audio.play();
    aiStatus.textContent='Yanıtımı doğal Türkçe kadın sesiyle anlatıyorum.';
    return;
   }
  }
 }catch(error){
  console.warn('Natural TTS unavailable; using device voice.',error);
 }
 if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined'){
  aiStatus.textContent='Doğal ses şu anda kullanılamıyor ve cihaz seslendirmeyi desteklemiyor.';
  return;
 }
 try{
  window.speechSynthesis.cancel();
  const spokenText=String(text).replace(/\x60{3}[\s\S]*?\x60{3}/g,' ').replace(/[*#_\x60]/g,' ').replace(/\s*([.!?])\s*/g,'$1 ').replace(/\n+/g,' ').replace(/\s{2,}/g,' ').trim();
  const utterance=new SpeechSynthesisUtterance(spokenText);
  utterance.lang='tr-TR';utterance.rate=0.92;utterance.pitch=1.08;utterance.volume=1;
  const voices=window.speechSynthesis.getVoices();
  const selectedVoice=document.querySelector('#aiVoice')?.value;
  const chosen=voices.find(voice=>voice.voiceURI===selectedVoice)||voices.find(voice=>/^tr([-_]|$)/i.test(voice.lang));
  if(chosen)utterance.voice=chosen;
  utterance.onerror=event=>{aiStatus.textContent='Sesli yanıt başlatılamadı ('+(event.error||'bilinmeyen hata')+').';};
  utterance.onstart=()=>{aiStatus.textContent='Yanıtımı sesli olarak anlatıyorum.';};
  window.speechSynthesis.speak(utterance);
 }catch(error){aiStatus.textContent='Sesli yanıt başlatılamadı. Cihaz ses ayarlarını kontrol edin.';}
}
document.querySelector('#aiVoice')?.addEventListener('change',()=>{
 const picker=document.querySelector('#aiVoice');
 if(!picker?.value)return;
 aiStatus.textContent='Ses tercihin kaydedildi. Bir sonraki yanıt bu sesle okunacak.';
});
aiSpeak?.addEventListener('change',()=>{
 if(aiSpeak.checked){
  if(unlockAiSpeech())aiStatus.textContent='Sesli yanıt açık. Bir sonraki cevabımı sesli okuyacağım.';
 }else{
  window.speechSynthesis?.cancel();
  aiStatus.textContent='Sesli yanıt kapatıldı.';
 }
});
if(aiMic){
 if(SpeechRecognition){
  recognition=new SpeechRecognition();
  recognition.lang='tr-TR';
  recognition.continuous=false;
  recognition.interimResults=false;
  recognition.maxAlternatives=1;
  recognition.onstart=()=>{aiMic.textContent='⏹ Dinlemeyi bitir';aiMic.setAttribute('aria-pressed','true');aiStatus.textContent='Seni dinliyorum. Konuşmanı bitirdiğinde mesajın gönderilecek.';};
  recognition.onresult=event=>{
   const transcript=event.results?.[0]?.[0]?.transcript?.trim()||'';
   if(transcript){aiQuestion.value=transcript;pendingVoiceSubmit=true;}
  };
  recognition.onerror=event=>{
   pendingVoiceSubmit=false;
   aiStatus.textContent=event.error==='not-allowed'?'Mikrofon izni verilmedi. Tarayıcı ayarlarından mikrofona izin ver.':'Ses algılanamadı. Tekrar deneyebilir veya yazarak sorabilirsin.';
  };
  recognition.onend=()=>{
   aiMic.textContent='🎙️ Konuşarak sor';
   aiMic.setAttribute('aria-pressed','false');
   if(pendingVoiceSubmit&&aiQuestion.value.trim()){
    pendingVoiceSubmit=false;
    aiForm.requestSubmit();
   }
  };
  aiMic.addEventListener('click',()=>{
   if(aiMic.getAttribute('aria-pressed')==='true'){recognition.stop();return;}
   try{pendingVoiceSubmit=false;recognition.start();}
   catch{aiStatus.textContent='Mikrofon şu anda meşgul. Birkaç saniye sonra tekrar dene.';}
  });
 }else{
  aiMic.addEventListener('click',()=>{aiStatus.textContent='Bu tarayıcı mikrofonla konuşmayı desteklemiyor. Android Chrome ile tekrar deneyebilirsin.';});
 }
}
function renderAiConversation(){
 aiAnswer.innerHTML=aiConversation.map(item=>{
  const isUser=item.role==='user';
  return '<section class="ai-turn '+(isUser?'ai-turn-user':'ai-turn-assistant')+'"><span class="ai-turn-label">'+(isUser?'Siz':'İşletme Asistanım')+'</span><div class="ai-turn-content">'+renderAiMarkdown(item.content)+'</div></section>';
 }).join('');
 aiAnswer.hidden=aiConversation.length===0;
 if(aiReset)aiReset.hidden=aiConversation.length===0;
}
function resetAiConversation(){
 aiConversation=[];
 renderAiConversation();
 aiStatus.textContent='Yeni sohbet başladı. Size nasıl yardımcı olabilirim?';
 aiQuestion.focus();
}
aiReset?.addEventListener('click',resetAiConversation);
document.querySelectorAll('[data-prompt]').forEach(button=>button.addEventListener('click',()=>{aiQuestion.value=button.dataset.prompt;aiQuestion.focus();}));
if(aiForm){aiForm.addEventListener('submit',async event=>{
 event.preventDefault();const submit=aiForm.querySelector('.ai-submit');const message=aiQuestion.value.trim();if(!message)return;
 if(aiSpeak?.checked)unlockAiSpeech();
 submit.disabled=true;submit.textContent='Sizi dinliyorum…';aiStatus.textContent='Mesajınız ve önceki konuşmamız birlikte değerlendiriliyor.';
 try{
  const session=await getCurrentSession();if(!session?.token)throw new Error('Asistanla konuşmak için önce giriş yapın.');
  const response=await fetch('https://salon-icerik-kulubu-ai.onrender.com/api/assistant',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.token},body:JSON.stringify({sector:document.querySelector('#aiSector').value,message,history:aiConversation})});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Şu anda yanıt alınamadı.');
  aiConversation.push({role:'user',content:message},{role:'assistant',content:data.answer});
  if(aiConversation.length>10)aiConversation=aiConversation.slice(-10);
  renderAiConversation();aiQuestion.value='';aiStatus.textContent='Sohbet devam ediyor. İsterseniz cevabımla ilgili yeni bir soru sorabilirsiniz.';speakAiAnswer(data.answer,session.token);
 }catch(error){aiStatus.textContent=error.message||'Bağlantı kurulamadı. Lütfen daha sonra tekrar deneyin.';}
 finally{submit.disabled=false;submit.innerHTML='<span>✦</span> Gönder';}
});}
