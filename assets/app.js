/* ---------- Telegram ---------- */
const RELAY = "https://vocab-tests-relay.rez4ie-vocab.workers.dev";

/* ---------- Questions (B = fill the blank, D = definition, P = Persian, U = usage) ---------- */
const L = TEST.lessons;
const QS = TEST.questions;
const TYPE = Object.assign({B:"Fill in the blank",D:"Closest definition",P:"Persian meaning",U:"Correct usage",C:"Comprehension"}, TEST.types||{});
for(const k in TYPE) if(!QS.some(q=>q.t===k)) delete TYPE[k]; // only show types this test uses
const KIND = TEST.kind||"Vocabulary Test", SEC = TEST.sectionLabel??"Lesson";
function promptHTML(x){
  if(x.t==="C") return esc(x.q);
  if(x.t==="B") return esc(x.q).replace("___",'<span class="blank"></span>');
  if(x.t==="D") return `Choose the closest definition of <b>${x.w}</b>.`;
  if(x.t==="P") return `Choose the closest Persian meaning of <b>${x.w}</b>.`;
  return `Which sentence uses <b>${x.w}</b> correctly?`;
}
function plain(x){ return x.t==="B"? x.q : promptHTML(x).replace(/<[^>]+>/g,""); }
function esc(s){return s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}

/* ---------- State (localStorage) ---------- */
const KEY="vocab-"+TEST.id+"-v1";
let S = JSON.parse(localStorage.getItem(KEY)||"null");
if(!S){
  S={name:"",cur:0,ans:Array(QS.length).fill(null),order:QS.map(q=>shuffle([0,1,2,3])),done:false,sent:false,result:null,started:Date.now()};
}
function save(){localStorage.setItem(KEY,JSON.stringify(S))}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

const $=id=>document.getElementById(id);
function toast(m){const t=$("toast");t.textContent=m;t.classList.add("on");clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove("on"),1600)}

/* ---------- Name ---------- */
function setHeaderName(){ $("whoName").textContent=S.name||"Student"; $("av").textContent=(S.name||"?").trim()[0]?.toUpperCase()||"?"; }
function openName(first){
  $("nameTitle").textContent=first?"Welcome! 👋":"Change your name";
  $("nameOk").textContent=first?"Start":"Save";
  $("nameCancel").style.display=first?"none":"";
  $("nameIn").value=S.name; $("nameOv").classList.add("on"); setTimeout(()=>$("nameIn").focus(),50);
}
$("nameOk").onclick=()=>{const v=$("nameIn").value.trim(); if(!v){$("nameIn").focus();return toast("Please enter your name")} S.name=v; save(); setHeaderName(); $("nameOv").classList.remove("on"); render();};
$("nameIn").onkeydown=e=>{if(e.key==="Enter")$("nameOk").click()};
$("nameCancel").onclick=()=>$("nameOv").classList.remove("on");
$("whoBtn").onclick=()=>{ if(TEST.name) return; if(S.done) return toast("Test already submitted"); openName(false) };

/* ---------- Render question ---------- */
function render(){
  setHeaderName();
  if(S.done) return renderResult();
  const i=S.cur,x=QS[i],n=S.ans.filter(a=>a!==null).length;
  $("progBar").style.width=(n/QS.length*100)+"%";
  $("qPos").textContent=`Question ${i+1} / ${QS.length}`;
  $("answered").textContent=`${n} answered`;
  const letters="ABCD";
  $("main").innerHTML=`<div class="card">
    <span class="tag">${TYPE[x.t]}</span>
    <div class="lesson">${SEC?SEC+" "+x.l+" · ":""}${L[x.l]}</div>
    <div class="q">${promptHTML(x)}</div>
    <div class="opts">${S.order[i].map((oi,k)=>`<button class="opt ${S.ans[i]===oi?"sel":""}" data-o="${oi}">
      <span class="k">${letters[k]}</span><span class="${x.t==="P"?"fa":""}">${esc(x.o[oi])}</span></button>`).join("")}</div>
  </div><div class="hint">Tap a choice to select it — you can change it anytime. Progress is saved automatically.</div>`;
  document.querySelectorAll(".opt").forEach(b=>b.onclick=()=>{S.ans[i]=+b.dataset.o; save(); document.querySelectorAll(".opt").forEach(o=>o.classList.toggle("sel",o===b)); const n=S.ans.filter(a=>a!==null).length; $("progBar").style.width=(n/QS.length*100)+"%"; $("answered").textContent=`${n} answered`; });
  $("prev").disabled=i===0;
  $("next").textContent= i===QS.length-1 ? "Finish ✓" : "Next →";
  $("bar").style.display="";
}
$("prev").onclick=()=>{if(S.cur>0){S.cur--;save();render();scrollTo(0,0)}};
$("next").onclick=()=>{ if(S.cur<QS.length-1){S.cur++;save();render();scrollTo(0,0)} else askFinish(); };

/* ---------- Grid ---------- */
$("gridBtn").onclick=()=>{
  $("nums").innerHTML=QS.map((_,i)=>`<button class="num ${S.ans[i]!==null?"done":""} ${i===S.cur?"cur":""}" data-i="${i}">${i+1}</button>`).join("");
  document.querySelectorAll(".num").forEach(b=>b.onclick=()=>{S.cur=+b.dataset.i;save();$("gridOv").classList.remove("on");render();scrollTo(0,0)});
  $("gridOv").classList.add("on");
};
$("gridClose").onclick=()=>$("gridOv").classList.remove("on");
$("gridFinish").onclick=()=>{$("gridOv").classList.remove("on");askFinish()};
document.querySelectorAll(".overlay").forEach(o=>o.addEventListener("click",e=>{if(e.target===o&&o.id!=="nameOv")o.classList.remove("on")}));

/* ---------- Finish ---------- */
function askFinish(){
  const left=S.ans.filter(a=>a===null).length;
  $("confText").textContent = left? `You still have ${left} unanswered question${left>1?"s":""}. Unanswered questions count as wrong. You can't change answers after submitting.` : "All questions are answered. You can't change your answers after submitting.";
  $("confOv").classList.add("on");
}
$("confNo").onclick=()=>$("confOv").classList.remove("on");
$("confYes").onclick=()=>{
  $("confOv").classList.remove("on");
  const correct=S.ans.reduce((c,a,i)=>c+(a===0?1:0),0); // option index 0 is always the right answer in the data
  const byType={},byLesson={};
  QS.forEach((x,i)=>{const ok=S.ans[i]===0;(byType[x.t]=byType[x.t]||[0,0]);byType[x.t][1]++;if(ok)byType[x.t][0]++;(byLesson[x.l]=byLesson[x.l]||[0,0]);byLesson[x.l][1]++;if(ok)byLesson[x.l][0]++;});
  S.result={correct,total:QS.length,byType,byLesson,mins:Math.max(1,Math.round((Date.now()-S.started)/60000)),at:new Date().toLocaleString()};
  S.done=true; save(); render(); sendTelegram();
};

function report(){
  const r=S.result, pct=Math.round(r.correct/r.total*100);
  let m=`📝 ${KIND} —${TEST.title}\n👤 Student: ${S.name}\n🏆 Score: ${r.correct}/${r.total} (${pct}%)\n⏱ Time: ${r.mins} min\n📅 ${r.at}\n\nBy type:\n`;
  for(const t in TYPE) m+=`• ${TYPE[t]}: ${r.byType[t][0]}/${r.byType[t][1]}\n`;
  m+=`\nBy lesson:\n`;
  for(const l of Object.keys(r.byLesson)) m+=`• ${SEC?"L"+l:L[l]}: ${r.byLesson[l][0]}/${r.byLesson[l][1]}\n`;
  const wrong=S.ans.filter(a=>a!==0).length, blank=S.ans.filter(a=>a===null).length;
  m+=`\n✅ Correct: ${r.correct}   ❌ Wrong: ${wrong-blank}   ⏭ Unanswered: ${blank}`;
  return m;
}
function answersTxt(){
  const r=S.result, L4="ABCD";
  let t=`${KIND} -${TEST.title}\nStudent: ${S.name}\nScore: ${r.correct}/${r.total} (${Math.round(r.correct/r.total*100)}%)\nDate: ${r.at}\n${"=".repeat(50)}\n\n`;
  QS.forEach((x,i)=>{
    const a=S.ans[i], ok=a===0;
    t+=`${i+1}. [${TYPE[x.t]} - ${SEC||"Part"} ${x.l}] ${ok?"CORRECT":"WRONG"}\n${plain(x)}\n`;
    S.order[i].forEach((oi,k)=>{ t+=`   ${L4[k]}) ${x.o[oi]}${oi===0?"   <- correct":""}${oi===a&&!ok?"   <- student":""}\n`; });
    if(a===null) t+=`   (no answer)\n`;
    t+=`\n`;
  });
  return t;
}
async function tg(method,body){
  const res=await fetch(`${RELAY}/${method}`,{method:"POST",body});
  const j=await res.json(); if(!j.ok) throw new Error(j.description||"Telegram error");
}
async function sendTelegram(){
  setStatus("wait","Sending your result to your teacher…");
  try{
    if(!S.sentMsg){ await tg("sendMessage",new URLSearchParams({text:report()})); S.sentMsg=true; save(); }
    const fd=new FormData();
    fd.append("document",new Blob(["﻿"+answersTxt()],{type:"text/plain"}),`${S.name.replace(/[^\p{L}\p{N} _-]/gu,"").trim()||"student"} - answers.txt`);
    await tg("sendDocument",fd);
    S.sent=true; save(); setStatus("ok","✓ Result sent to your teacher.");
  }catch(e){ setStatus("bad",`Couldn't send the result (${e.message}). Check your connection and tap “Send again”.`,true) }
}
function setStatus(cls,msg,retry){ const el=$("status"); if(!el)return; el.className="status "+cls; el.innerHTML=esc(msg)+(retry?' <br><button class="btn primary" style="margin-top:8px;width:100%" onclick="sendTelegram()">Send again</button>':""); }

function renderResult(){
  const r=S.result,pct=Math.round(r.correct/r.total*100);
  $("bar").style.display="none";
  $("progBar").style.width="100%"; $("qPos").textContent="Test complete"; $("answered").textContent=`${r.correct}/${r.total} correct`;
  const msg=pct>=90?"Outstanding! 🌟":pct>=75?"Great job! 🎉":pct>=50?"Good effort! 💪":"Keep practicing! 📚";
  $("main").innerHTML=`<div class="card score">
    <div class="ring" style="--p:${pct}"><div>${pct}%</div></div>
    <h2 style="margin:4px 0">${msg}</h2>
    <div style="color:var(--muted)">${esc(S.name)} · ${r.correct} of ${r.total} correct · ${r.mins} min</div>
    <div class="stats">${Object.keys(TYPE).map(t=>`<div class="stat"><small>${TYPE[t]}</small><b>${r.byType[t][0]} / ${r.byType[t][1]}</b></div>`).join("")}</div>
    <div class="status" id="status"></div>
  </div>${TEST.voice?voiceHTML():""}
  <h3 style="margin:22px 4px 4px">Review</h3>
  <div class="review">${QS.map((x,i)=>{const ok=S.ans[i]===0;return `<div class="rv ${ok?"":"x"}"><b>${i+1}.</b> ${promptHTML(x)}
    <div class="a">${ok?`✓ <b class="g ${x.t==="P"?"fa":""}">${esc(x.o[0])}</b>`:`Your answer: <b class="r ${x.t==="P"?"fa":""}">${S.ans[i]===null?"—":esc(x.o[S.ans[i]])}</b><br>Correct: <b class="g ${x.t==="P"?"fa":""}">${esc(x.o[0])}</b>`}</div></div>`}).join("")}</div>`;
  setStatus(S.sent?"ok":"bad", S.sent?"✓ Result sent to your teacher.":"Result not sent yet.", !S.sent);
  if(TEST.voice) voiceInit();
}

/* ---------- Voice note (optional final task: TEST.voice = {prompt, maxSec}) ---------- */
let rec=null, vParts=[], vSentN=0, vStop=null, vTimer=null, vStart=0;
function voiceHTML(){
  return `<div class="card" style="margin-top:16px"><span class="tag">Final task</span>
    <div class="q">🎙️ ${esc(TEST.voice.prompt)}</div>
    <div style="color:var(--muted);font-size:14px;margin:-4px 0 12px">Up to ${Math.round((TEST.voice.maxSec||180)/60)} minutes. You can listen and record again before sending.</div>
    <div id="vBody"></div><div class="status" id="vStatus" style="display:none"></div></div>`;
}
function voiceInit(){
  const b=$("vBody"); if(!b) return;
  if(S.voiceSent){ b.innerHTML=""; return vSet("ok","✓ Voice note sent to your teacher."); }
  if(rec){ b.innerHTML=`<button class="btn primary" id="vStop" style="width:100%">■ Stop · <span id="vT">0:00</span></button>`; $("vStop").onclick=()=>vStop&&vStop(); return; }
  if(vParts.length){
    b.innerHTML=vParts.map((p,i)=>`${vParts.length>1?`<div style="font-size:13px;color:var(--muted)">Part ${i+1} of ${vParts.length}</div>`:""}<audio controls src="${URL.createObjectURL(p)}" style="width:100%;margin-bottom:10px"></audio>`).join("")+`
      <div style="display:flex;gap:8px"><button class="btn" id="vRedo" style="flex:1">↺ Record again</button><button class="btn primary" id="vSend" style="flex:1">Send ➤</button></div>`;
    $("vRedo").onclick=()=>{vParts=[];vSentN=0;voiceInit()}; $("vSend").onclick=vSend; return;
  }
  b.innerHTML=`<button class="btn primary" id="vRec" style="width:100%">● Start recording</button>`;
  $("vRec").onclick=vRecord;
}
async function vRecord(){
  let stream;
  try{ stream=await navigator.mediaDevices.getUserMedia({audio:true}); }
  catch(e){ return vSet("bad","Couldn't use the microphone. Allow microphone access for this site and try again."); }
  const type=["audio/ogg;codecs=opus","audio/webm;codecs=opus","audio/mp4"].find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported(t));
  const opt={audioBitsPerSecond:32000}; if(type) opt.mimeType=type;
  // The relay accepts up to 1 MB per request, so a long recording is cut into separate, individually playable parts:
  // when the current part nears the limit, that recorder stops and a new one starts on the same microphone stream.
  const LIMIT=TEST.voice.partBytes||900000;
  vParts=[]; vSentN=0;
  let finishing=false;
  const startPart=()=>{
    const r=new MediaRecorder(stream,opt); let ch=[], bytes=0;
    r.ondataavailable=e=>{ if(!e.data.size) return; ch.push(e.data); bytes+=e.data.size; if(bytes>=LIMIT&&r.state==="recording") r.stop(); };
    r.onstop=()=>{
      if(ch.length) vParts.push(new Blob(ch,{type:r.mimeType}));
      if(!finishing){ startPart(); return; }              // rolled over: keep recording into a new part
      clearInterval(vTimer); stream.getTracks().forEach(t=>t.stop()); rec=null; vSet("",""); voiceInit();
    };
    rec=r; r.start(1000);
  };
  const finish=()=>{ finishing=true; if(rec&&rec.state==="recording") rec.stop(); };
  vStop=finish;
  startPart(); vStart=Date.now(); vSet("",""); voiceInit();
  const max=TEST.voice.maxSec||180;
  vTimer=setInterval(()=>{ const s=Math.floor((Date.now()-vStart)/1000); const el=$("vT"); if(el) el.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}${vParts.length?` · part ${vParts.length+1}`:""}`; if(s>=max&&!finishing) finish(); },250);
}
async function vSend(){
  vSet("wait","Sending your voice note…"); $("vSend").disabled=true;
  try{
    const base=`${S.name.replace(/[^\p{L}\p{N} _-]/gu,"").trim()||"student"} - ${TEST.id} summary`;
    for(; vSentN<vParts.length; vSentN++){   // resumes from the first unsent part on retry
      const p=vParts[vSentN], ext=/ogg/.test(p.type)?"ogg":/mp4/.test(p.type)?"m4a":"webm";
      if(vParts.length>1) vSet("wait",`Sending part ${vSentN+1} of ${vParts.length}…`);
      const fd=new FormData();
      fd.append("document",p,`${base}${vParts.length>1?` (part ${vSentN+1} of ${vParts.length})`:""}.${ext}`);
      await tg("sendDocument",fd);
    }
    S.voiceSent=true; save(); voiceInit();
  }catch(e){ vSet("bad",`Couldn't send the voice note (${e.message}). Tap Send to try again.`); $("vSend").disabled=false; }
}
function vSet(cls,msg){ const el=$("vStatus"); if(!el)return; el.className="status "+cls; el.textContent=msg; el.style.display=msg?"":"none"; }

/* ---------- Boot ---------- */
document.title=KIND+" · "+TEST.title;
if(TEST.name){ $("whoBtn").title=""; $("whoBtn").style.pointerEvents="none"; }
document.querySelector('.title').textContent=TEST.short||TEST.title;
if(TEST.name) S.name=TEST.name;
if(!S.name) S.name=localStorage.getItem("vocab-name")||"";
save(); render();
if(!S.name) openName(true);
