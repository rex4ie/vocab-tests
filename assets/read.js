/* Read-aloud engine. Data: window.READ = {id, title, short, maxSec, sentences:[...]}.
   Per sentence, the teacher receives: 1) a text message with the sentence, 2) the voice note. */
const RELAY = "https://vocab-tests-relay.rez4ie-vocab.workers.dev";
const SN = READ.sentences;
const $ = id => document.getElementById(id);
function esc(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function toast(m){const t=$("toast");t.textContent=m;t.classList.add("on");clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove("on"),1600)}

/* ---------- State ---------- */
const KEY="read-"+READ.id+"-v1";
let S=JSON.parse(localStorage.getItem(KEY)||"null")||{name:"",cur:0,sent:Array(SN.length).fill(0)}; // sent: 0 none, 1 text sent, 2 both sent
function save(){localStorage.setItem(KEY,JSON.stringify(S))}
const done=()=>S.sent.filter(x=>x===2).length;

/* ---------- Telegram ---------- */
async function tg(method,body){
  const res=await fetch(`${RELAY}/${method}`,{method:"POST",body});
  const j=await res.json(); if(!j.ok) throw new Error(j.description||"Telegram error");
}

/* ---------- Name ---------- */
function setHeaderName(){ $("whoName").textContent=S.name||"Student"; $("av").textContent=(S.name||"?").trim()[0]?.toUpperCase()||"?"; }
function openName(first){
  $("nameTitle").textContent=first?"Welcome! 👋":"Change your name";
  $("nameOk").textContent=first?"Start":"Save";
  $("nameCancel").style.display=first?"none":"";
  $("nameIn").value=S.name; $("nameOv").classList.add("on"); setTimeout(()=>$("nameIn").focus(),50);
}
$("nameOk").onclick=()=>{const v=$("nameIn").value.trim(); if(!v){$("nameIn").focus();return toast("Please enter your name")} S.name=v; localStorage.setItem("vocab-name",v); save(); setHeaderName(); $("nameOv").classList.remove("on"); render();};
$("nameIn").onkeydown=e=>{if(e.key==="Enter")$("nameOk").click()};
$("nameCancel").onclick=()=>$("nameOv").classList.remove("on");
$("whoBtn").onclick=()=>{ if(S.sent.some(x=>x)) return toast("You've already started sending"); openName(false) };

/* ---------- Recording ---------- */
let rec=null, blob=null, timer=null, t0=0;
async function startRec(){
  let stream;
  try{ stream=await navigator.mediaDevices.getUserMedia({audio:true}); }
  catch(e){ return setStatus("bad","Couldn't use the microphone. Allow microphone access for this site and try again."); }
  const type=["audio/ogg;codecs=opus","audio/webm;codecs=opus","audio/mp4"].find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported(t));
  const opt={audioBitsPerSecond:32000}; if(type) opt.mimeType=type;
  const ch=[]; rec=new MediaRecorder(stream,opt);
  rec.ondataavailable=e=>e.data.size&&ch.push(e.data);
  rec.onstop=()=>{ clearInterval(timer); stream.getTracks().forEach(t=>t.stop()); blob=new Blob(ch,{type:rec.mimeType}); rec=null; render(); };
  rec.start(1000); t0=Date.now(); render();
  timer=setInterval(()=>{ const s=Math.floor((Date.now()-t0)/1000); const el=$("rT"); if(el) el.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; if(s>=(READ.maxSec||60)&&rec&&rec.state==="recording") rec.stop(); },250);
}

async function send(){
  const i=S.cur, b=$("rSend"); if(b) b.disabled=true;
  setStatus("wait","Sending…");
  try{
    if(S.sent[i]<1){ await tg("sendMessage",new URLSearchParams({text:`🎙 ${READ.title}\n👤 ${S.name}\n📖 Sentence ${i+1}/${SN.length}:\n${SN[i]}`})); S.sent[i]=1; save(); }
    const ext=/ogg/.test(blob.type)?"ogg":/mp4/.test(blob.type)?"m4a":"webm";
    const fd=new FormData();
    fd.append("document",blob,`${S.name.replace(/[^\p{L}\p{N} _-]/gu,"").trim()||"student"} - sentence ${i+1}.${ext}`);
    await tg("sendDocument",fd);
    S.sent[i]=2; blob=null;
    const next=S.sent.findIndex(x=>x<2); if(next>=0) S.cur=next;
    save(); render(); toast("Sent ✓"); scrollTo(0,0);
  }catch(e){ setStatus("bad",`Couldn't send (${e.message}). Check your connection and tap Send again.`); if(b) b.disabled=false; }
}
function setStatus(cls,msg){ const el=$("status"); if(!el)return; el.className="status "+cls; el.textContent=msg; el.style.display=msg?"":"none"; }

/* ---------- Render ---------- */
function render(){
  setHeaderName();
  const n=done();
  $("progBar").style.width=(n/SN.length*100)+"%";
  $("answered").textContent=`${n} / ${SN.length} sent`;
  if(n===SN.length){
    $("qPos").textContent="All done";
    $("bar").style.display="none";
    $("main").innerHTML=`<div class="card score"><h2 style="margin:4px 0">All ${SN.length} recordings sent! 🎉</h2>
      <div style="color:var(--muted)">Great work, ${esc(S.name)}. Your teacher has received every sentence.</div></div>`;
    return;
  }
  const i=S.cur, sent=S.sent[i]===2;
  $("qPos").textContent=`Sentence ${i+1} / ${SN.length}`;
  let body;
  if(sent) body=`<div class="status ok">✓ Sent to your teacher.</div>`;
  else if(rec) body=`<button class="btn primary" id="rStop" style="width:100%">■ Stop · <span id="rT">0:00</span></button>`;
  else if(blob) body=`<audio controls src="${URL.createObjectURL(blob)}" style="width:100%;margin-bottom:10px"></audio>
      <div style="display:flex;gap:8px"><button class="btn" id="rRedo" style="flex:1">↺ Record again</button><button class="btn primary" id="rSend" style="flex:1">Send ➤</button></div>`;
  else body=`<button class="btn primary" id="rRec" style="width:100%">● Start recording</button>`;
  $("main").innerHTML=`<div class="card">
    <span class="tag">Read aloud</span>
    <div class="q" style="font-size:1.35em;line-height:1.45">${esc(SN[i])}</div>
    ${body}<div class="status" id="status" style="display:none"></div>
  </div><div class="hint">Read the sentence clearly, then listen to your recording and tap Send. You can record again before sending.</div>`;
  if($("rRec")) $("rRec").onclick=()=>{ if(!S.name) return openName(true); startRec(); };
  if($("rStop")) $("rStop").onclick=()=>rec&&rec.stop();
  if($("rRedo")) $("rRedo").onclick=()=>{blob=null;render()};
  if($("rSend")) $("rSend").onclick=send;
  $("prev").disabled=i===0||!!rec; $("next").disabled=i===SN.length-1||!!rec;
  $("bar").style.display="";
}
function go(d){ if(blob&&!confirm("Your recording for this sentence hasn't been sent. Leave it?")) return; blob=null; S.cur+=d; save(); render(); scrollTo(0,0); }
$("prev").onclick=()=>S.cur>0&&go(-1);
$("next").onclick=()=>S.cur<SN.length-1&&go(1);

/* ---------- Boot ---------- */
document.title="Read Aloud · "+READ.title;
document.querySelector(".title").textContent=READ.short||READ.title;
if(!S.name) S.name=localStorage.getItem("vocab-name")||"";
save(); render();
if(!S.name) openName(true);
