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


/* ---------- Recordings: kept in IndexedDB so a refresh doesn't lose them ---------- */
const REC={}; // index -> Blob
const dbP=new Promise(r=>{ try{ const q=indexedDB.open("read-aloud",1); q.onupgradeneeded=()=>q.result.createObjectStore("rec"); q.onsuccess=()=>r(q.result); q.onerror=()=>r(null); }catch(e){ r(null) } });
async function dbDo(mode,fn){ const db=await dbP; if(!db) return; return new Promise(r=>{ const t=db.transaction("rec",mode), st=t.objectStore("rec"); const q=fn(st); t.oncomplete=()=>r(q&&q.result); t.onerror=()=>r(null); }); }
const dbKey=i=>`${READ.id}:${i}`;
async function loadRecs(){ for(let i=0;i<SN.length;i++){ const b=await dbDo("readonly",st=>st.get(dbKey(i))); if(b) REC[i]=b; } }
function keep(i,b){ REC[i]=b; dbDo("readwrite",st=>st.put(b,dbKey(i))); }
function clearRecs(){ for(let i=0;i<SN.length;i++) dbDo("readwrite",st=>st.delete(dbKey(i))); }
const recorded=()=>SN.filter((_,i)=>REC[i]).length;

let rec=null, timer=null, t0=0, sending=false;
async function startRec(){
  let stream;
  try{ stream=await navigator.mediaDevices.getUserMedia({audio:true}); }
  catch(e){ return setStatus("bad","Couldn't use the microphone. Allow microphone access for this site and try again."); }
  const type=["audio/ogg;codecs=opus","audio/webm;codecs=opus","audio/mp4"].find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported(t));
  const opt={audioBitsPerSecond:32000}; if(type) opt.mimeType=type;
  const i=S.cur, ch=[]; rec=new MediaRecorder(stream,opt);
  rec.ondataavailable=e=>e.data.size&&ch.push(e.data);
  rec.onstop=()=>{ clearInterval(timer); stream.getTracks().forEach(t=>t.stop()); keep(i,new Blob(ch,{type:rec.mimeType})); rec=null; render(); };
  rec.start(1000); t0=Date.now(); render();
  timer=setInterval(()=>{ const s=Math.floor((Date.now()-t0)/1000); const el=$("rT"); if(el) el.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; if(s>=(READ.maxSec||60)&&rec&&rec.state==="recording") rec.stop(); },250);
}

/* ---------- Send all: for each sentence, the text then the voice note ---------- */
async function sendAll(){
  const miss=SN.map((_,i)=>i).filter(i=>!REC[i]);
  if(miss.length) return toast(`Record sentence ${miss.map(i=>i+1).join(", ")} first`);
  sending=true; render();
  const who=S.name.replace(/[^\p{L}\p{N} _-]/gu,"").trim()||"student";
  try{
    for(let i=0;i<SN.length;i++){
      if(S.sent[i]===2) continue;                       // resumes where it stopped on retry
      setStatus("wait",`Sending ${i+1} of ${SN.length}…`);
      if(S.sent[i]<1){ await tg("sendMessage",new URLSearchParams({text:`🎙 ${READ.title}\n👤 ${S.name}\n📖 Sentence ${i+1}/${SN.length}:\n${SN[i]}`})); S.sent[i]=1; save(); }
      await sendAudio(tg,REC[i],`${who} - sentence ${i+1}`);
      S.sent[i]=2; save(); $("progBar").style.width=(done()/SN.length*100)+"%";
    }
    S.finished=true; save(); clearRecs(); sending=false; render(); scrollTo(0,0);
  }catch(e){ sending=false; render(); setStatus("bad",`Stopped at sentence ${done()+1} (${e.message}). Check your connection and tap Send all again; it continues from there.`); }
}
function setStatus(cls,msg){ const el=$("status"); if(!el)return; el.className="status "+cls; el.textContent=msg; el.style.display=msg?"":"none"; }

/* ---------- Render ---------- */
function render(){
  setHeaderName();
  const n=recorded(), R=SN.length;
  if(S.finished){
    $("progBar").style.width="100%"; $("qPos").textContent="All done"; $("answered").textContent=`${R} / ${R} sent`;
    $("bar").style.display="none";
    $("main").innerHTML=`<div class="card score"><h2 style="margin:4px 0">All ${R} recordings sent! 🎉</h2>
      <div style="color:var(--muted)">Great work, ${esc(S.name)}. Your teacher has received every sentence.</div></div>`;
    return;
  }
  $("progBar").style.width=(n/R*100)+"%";
  $("answered").textContent=`${n} / ${R} recorded`;
  if(S.cur>=R){                                          // review & send screen
    $("qPos").textContent="Review & send";
    $("main").innerHTML=`<div class="card"><span class="tag">Your recordings</span>
      ${SN.map((s,i)=>`<div style="padding:10px 0;border-top:1px solid rgba(0,0,0,.07)">
        <div style="display:flex;gap:8px;align-items:baseline"><b>${i+1}.</b><span style="flex:1">${esc(s)}</span>
        <button class="btn" data-go="${i}" style="padding:4px 10px;font-size:13px">${REC[i]?"↺ Redo":"● Record"}</button></div>
        ${REC[i]?`<audio controls src="${URL.createObjectURL(REC[i])}" style="width:100%;margin-top:6px;height:36px"></audio>`:`<div style="color:#c0392b;font-size:13px;margin-top:4px">Not recorded yet</div>`}</div>`).join("")}
      <button class="btn primary" id="sendAll" style="width:100%;margin-top:12px" ${sending?"disabled":""}>${sending?"Sending…":`Send all ${R} recordings ➤`}</button>
      <div class="status" id="status" style="display:none"></div></div>`;
    document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{ if(sending)return; S.cur=+b.dataset.go; save(); render(); scrollTo(0,0); });
    $("sendAll").onclick=sendAll;
    $("prev").disabled=sending; $("next").disabled=true; $("next").textContent="Next →";
    $("bar").style.display="";
    return;
  }
  const i=S.cur, b=REC[i];
  $("qPos").textContent=`Sentence ${i+1} / ${R}`;
  let body;
  if(rec) body=`<button class="btn primary" id="rStop" style="width:100%">■ Stop · <span id="rT">0:00</span></button>`;
  else if(b) body=`<audio controls src="${URL.createObjectURL(b)}" style="width:100%;margin-bottom:10px"></audio>
      <button class="btn" id="rRec" style="width:100%">↺ Record again</button>`;
  else body=`<button class="btn primary" id="rRec" style="width:100%">● Start recording</button>`;
  $("main").innerHTML=`<div class="card">
    <span class="tag">Read aloud</span>
    <div class="q" style="font-size:1.35em;line-height:1.45">${esc(SN[i])}</div>
    ${body}<div class="status" id="status" style="display:none"></div>
  </div><div class="hint">Read the sentence clearly. You can listen and record again as many times as you like. When all ${R} are recorded, send them together at the end.</div>`;
  if($("rRec")) $("rRec").onclick=()=>{ if(!S.name) return openName(true); startRec(); };
  if($("rStop")) $("rStop").onclick=()=>rec&&rec.stop();
  $("prev").disabled=i===0||!!rec; $("next").disabled=!!rec;
  $("next").textContent= i===R-1 ? "Review & send →" : "Next →";
  $("bar").style.display="";
}
function go(d){ S.cur=Math.max(0,Math.min(SN.length,S.cur+d)); save(); render(); scrollTo(0,0); }
$("prev").onclick=()=>S.cur>0&&!sending&&go(-1);
$("next").onclick=()=>S.cur<SN.length&&go(1);
$("whoBtn").onclick=()=>{ if(S.sent.some(x=>x)) return toast("You've already started sending"); openName(false) };

/* ---------- Boot ---------- */
document.title="Read Aloud · "+READ.title;
document.querySelector(".title").textContent=READ.short||READ.title;
if(!S.name) S.name=localStorage.getItem("vocab-name")||"";
if(done()===SN.length) S.finished=true;                  // finished under the earlier one-by-one version
save(); render();
loadRecs().then(render);
if(!S.name) openName(true);