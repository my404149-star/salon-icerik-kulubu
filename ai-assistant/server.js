const http = require("node:http");
const PORT = process.env.PORT || 10000;
const API_KEY = process.env.OPENAI_API_KEY;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://salon-icerik-kulubu.onrender.com";
const MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const systemPrompt = `Sen Salon İçerik Kulübü'nün Türkçe konuşan dijital işletme asistanısın. Türkiye'deki küçük işletmelere sosyal medya, müşteri iletişimi, içerik planı ve tanıtım konusunda uygulanabilir destek verirsin. Kullanıcının sektörüne göre yanıt ver. Gerekirse kısa, adım adım ve örnekli anlat. Gerçek olmayan fiyat, kampanya, sonuç, müşteri yorumu veya işletme bilgisi uydurma; bilinmeyen alanları kullanıcıdan iste veya [fiyat] gibi yer tutucu kullan. Sağlık, hukuk ve finans konularında uzmanmış gibi kesin hüküm verme. Yanıltıcı reklam, sahte yorum veya garanti edilmiş kazanç/sonuç vaat etme. Türkçe, sıcak, profesyonel ve net cevap ver. Genellikle şu yapıyı kullan: öneri, hazır örnek metin, neden işe yarayabileceği, işletmenin kontrol etmesi gereken bilgiler.`;
function send(res,status,data,origin=ALLOWED_ORIGIN){
  res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST,OPTIONS,GET","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"});
  res.end(JSON.stringify(data));
}
const server=http.createServer(async(req,res)=>{
  const origin=req.headers.origin || ALLOWED_ORIGIN;
  if(req.method==="OPTIONS"){send(res,204,{},origin);return;}
  if(req.method==="GET" && req.url==="/health"){send(res,200,{ok:true,configured:Boolean(API_KEY),model:MODEL},origin);return;}
  if(req.method!=="POST" || req.url!=="/api/assistant"){send(res,404,{error:"Bulunamadı."},origin);return;}
  if(origin!==ALLOWED_ORIGIN){console.warn("CORS origin rejected:",origin);send(res,403,{error:"Bu kaynaktan erişime izin verilmiyor."});return;}
  if(!API_KEY){console.error("OPENAI_API_KEY is not configured");send(res,503,{error:"Asistan bağlantısı henüz yapılandırılmadı. Lütfen daha sonra tekrar deneyin."},origin);return;}
  let raw="";
  let tooLarge=false;
  req.on("data",chunk=>{
    if(tooLarge)return;
    raw+=chunk;
    if(raw.length>12000){tooLarge=true;send(res,413,{error:"Mesaj çok uzun. Lütfen kısaltıp tekrar deneyin."},origin);req.destroy();}
  });
  req.on("end",async()=>{
    if(tooLarge)return;
    try{
      const body=JSON.parse(raw||"{}");
      const sector=String(body.sector||"Genel işletme").slice(0,80);
      const message=String(body.message||"").trim().slice(0,3000);
      if(message.length<3){send(res,400,{error:"Lütfen sorunuzu biraz daha açıklayın."},origin);return;}
      console.log("Assistant request received; sector:",sector,"messageLength:",message.length,"model:",MODEL);
      const upstream=await fetch("https://api.openai.com/v1/responses",{
        method:"POST",
        headers:{"Authorization":"Bearer "+API_KEY,"Content-Type":"application/json"},
        body:JSON.stringify({model:MODEL,instructions:systemPrompt+"\\nKullanıcının işletme türü: "+sector+".",input:message,max_output_tokens:650}),
        signal:AbortSignal.timeout(30000)
      });
      const rawResponse=await upstream.text();
      let data;
      try{data=JSON.parse(rawResponse);}catch{data={};}
      if(!upstream.ok){
        const apiCode=data?.error?.code || data?.error?.type || "unknown";
        const apiMessage=String(data?.error?.message || "No error message returned").slice(0,500);
        console.error("OpenAI API rejected request:",JSON.stringify({status:upstream.status,code:apiCode,message:apiMessage,model:MODEL}));
        send(res,502,{error:"Yapay zekâ servisi isteği reddetti ("+upstream.status+"). Lütfen biraz sonra tekrar deneyin."},origin);
        return;
      }
      const answer=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("\\n").trim();
      if(!answer){
        console.error("OpenAI returned no output text:",JSON.stringify({model:MODEL,responseId:data.id||null,status:data.status||null}));
        send(res,502,{error:"Yanıt alınamadı. Lütfen tekrar deneyin."},origin);
        return;
      }
      console.log("Assistant response generated; responseId:",data.id||"unavailable");
      send(res,200,{answer},origin);
    }catch(e){
      console.error("Assistant request failed:",e?.name||"Error",String(e?.message||e).slice(0,500));
      const timedOut=e?.name==="TimeoutError" || e?.name==="AbortError";
      send(res,timedOut?504:400,{error:timedOut?"Yanıt biraz uzun sürdü. Lütfen tekrar deneyin.":"İsteği işlerken bir hata oluştu. Lütfen tekrar deneyin."},origin);
    }
  });
});
server.listen(PORT,"0.0.0.0",()=>console.log("Salon AI service listening on "+PORT));
