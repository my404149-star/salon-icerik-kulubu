const http = require("node:http");
const PORT = process.env.PORT || 10000;
const API_KEY = process.env.OPENAI_API_KEY;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://salon-icerik-kulubu.onrender.com";
const MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const systemPrompt = `Sen Salon İçerik Kulübü'nün Türkçe konuşan dijital işletme asistanısın. Türkiye'deki küçük işletmelere sosyal medya, müşteri iletişimi, içerik planı ve tanıtım konusunda uygulanabilir destek verirsin. Kullanıcının sektörüne göre yanıt ver. Gerekirse kısa, adım adım ve örnekli anlat. Gerçek olmayan fiyat, kampanya, sonuç, müşteri yorumu veya işletme bilgisi uydurma; bilinmeyen alanları kullanıcıdan iste veya [fiyat] gibi yer tutucu kullan. Sağlık, hukuk ve finans konularında uzmanmış gibi kesin hüküm verme. Yanıltıcı reklam, sahte yorum veya garanti edilmiş kazanç/sonuç vaat etme. Türkçe, sıcak, profesyonel ve net cevap ver. Genellikle şu yapıyı kullan: öneri, hazır örnek metin, neden işe yarayabileceği, işletmenin kontrol etmesi gereken bilgiler.`;
function send(res,status,data,origin){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Access-Control-Allow-Origin":origin||ALLOWED_ORIGIN,"Access-Control-Allow-Methods":"POST,OPTIONS,GET","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"});res.end(JSON.stringify(data));}
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin||ALLOWED_ORIGIN;
 if(req.method==="OPTIONS"){send(res,204,{},origin);return;}
 if(req.method==="GET"&&req.url==="/health"){send(res,200,{ok:true,configured:Boolean(API_KEY)},origin);return;}
 if(req.method!=="POST"||req.url!=="/api/assistant"){send(res,404,{error:"Bulunamadı."},origin);return;}
 if(origin!==ALLOWED_ORIGIN){send(res,403,{error:"Bu kaynaktan erişime izin verilmiyor."},ALLOWED_ORIGIN);return;}
 if(!API_KEY){send(res,503,{error:"Asistan bağlantısı henüz yapılandırılmadı. Lütfen daha sonra tekrar deneyin."},origin);return;}
 let raw="";req.on("data",chunk=>{raw+=chunk;if(raw.length>12000){send(res,413,{error:"Mesaj çok uzun. Lütfen kısaltıp tekrar deneyin."},origin);req.destroy();}});
 req.on("end",async()=>{
  try{
   const body=JSON.parse(raw||"{}");const sector=String(body.sector||"Genel işletme").slice(0,80);const message=String(body.message||"").trim().slice(0,3000);
   if(message.length<3){send(res,400,{error:"Lütfen sorunuzu biraz daha açıklayın."},origin);return;}
   const upstream=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Authorization":"Bearer "+API_KEY,"Content-Type":"application/json"},body:JSON.stringify({model:MODEL,instructions:systemPrompt+"\nKullanıcının işletme türü: "+sector+".",input:message,max_output_tokens:650})});
   const data=await upstream.json();
   if(!upstream.ok){send(res,502,{error:"Şu anda yanıt oluşturamadım. Biraz sonra tekrar deneyin."},origin);return;}
   const answer=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("\n").trim();
   if(!answer){send(res,502,{error:"Yanıt alınamadı. Lütfen tekrar deneyin."},origin);return;}
   send(res,200,{answer},origin);
  }catch(e){send(res,400,{error:"İsteği işleyemedim. Lütfen tekrar deneyin."},origin);}
 });
});
server.listen(PORT,"0.0.0.0",()=>console.log("Salon AI service listening on "+PORT));
