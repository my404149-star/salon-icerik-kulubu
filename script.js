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

const aiForm=document.querySelector('#aiForm');
const aiQuestion=document.querySelector('#aiQuestion');
const aiStatus=document.querySelector('#aiStatus');
const aiAnswer=document.querySelector('#aiAnswer');
document.querySelectorAll('[data-prompt]').forEach(button=>button.addEventListener('click',()=>{aiQuestion.value=button.dataset.prompt;aiQuestion.focus();}));
if(aiForm){aiForm.addEventListener('submit',async event=>{
 event.preventDefault();const submit=aiForm.querySelector('.ai-submit');const message=aiQuestion.value.trim();if(!message)return;
 submit.disabled=true;submit.textContent='Yanıt hazırlanıyor…';aiStatus.textContent='İşletmenize uygun yanıt hazırlanıyor.';aiAnswer.hidden=true;
 try{
  const response=await fetch('https://salon-icerik-kulubu-ai.onrender.com/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sector:document.querySelector('#aiSector').value,message})});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Şu anda yanıt alınamadı.');
  aiAnswer.textContent=data.answer;aiAnswer.hidden=false;aiStatus.textContent='Yanıtınız hazır. İşletmenizin bilgilerine göre son kontrolü yapın.';
 }catch(error){aiStatus.textContent=error.message||'Bağlantı kurulamadı. Lütfen daha sonra tekrar deneyin.';}
 finally{submit.disabled=false;submit.innerHTML='<span>✦</span> Asistana sor';}
});}
