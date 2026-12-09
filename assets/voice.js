/* Turn a MediaRecorder recording into something Telegram's sendVoice plays inline.
   - Firefox records OGG/Opus and Safari records M4A: both are accepted as they are.
   - Chrome/Edge/Android record WebM/Opus: the Opus packets are copied, without re-encoding, into an OGG file.
   toVoice(blob) -> Promise<{blob, ext, voice}>  (voice=false means it couldn't convert; send it as a file instead) */
(function(){
  const CRC=new Uint32Array(256);
  for(let i=0;i<256;i++){let r=i<<24;for(let j=0;j<8;j++)r=(r&0x80000000)?((r<<1)^0x04c11db7):(r<<1);CRC[i]=r>>>0}
  function crc(b){let c=0;for(let i=0;i<b.length;i++)c=((c<<8)^CRC[((c>>>24)^b[i])&255])>>>0;return c}

  // Samples (48 kHz) in one Opus packet, from its TOC byte.
  function samples(p){
    const toc=p[0], cfg=toc>>3;
    const ms= cfg<12 ? [10,20,40,60][cfg&3] : cfg<16 ? [10,20][cfg&1] : [2.5,5,10,20][cfg&3];
    const n=(toc&3)===0?1:(toc&3)===3?(p[1]&63):2;
    return ms*48*n;
  }

  // Read the Opus packets (and the OpusHead codec header) out of a WebM file.
  function readWebm(u){
    let pos=0, head=null; const pk=[];
    const vint=(keep)=>{ const b=u[pos]; let len=1,m=0x80; while(len<=8&&!(b&m)){m>>=1;len++} if(len>8)throw 0;
      let v=keep?b:(b&(m-1)), unknown=(b&(m-1))===m-1; for(let i=1;i<len;i++){v=v*256+u[pos+i]; if(u[pos+i]!==255)unknown=false}
      pos+=len; return {v,unknown}; };
    const CONTAINERS=new Set([0x18538067,0x1F43B675,0xA0,0x1654AE6B,0xAE]); // Segment, Cluster, BlockGroup, Tracks, TrackEntry
    while(pos<u.length-2){
      const id=vint(true).v, sz=vint(false);
      if(CONTAINERS.has(id)) continue;                      // step inside
      const end=sz.unknown?u.length:pos+sz.v;
      if(id===0x63A2) head=u.slice(pos,end);                // CodecPrivate = OpusHead
      else if(id===0xA3||id===0xA1){                        // SimpleBlock / Block
        const s=pos; vint(false); const flags=u[pos+2]; pos+=3;
        if(flags&6) throw new Error("laced");               // MediaRecorder never laces; bail out if it does
        pk.push(u.slice(pos,end)); pos=s;
      }
      pos=end;
    }
    return {head,pk};
  }

  function page(packets,granule,serial,seq,flag){
    const segs=[]; for(const p of packets){let n=p.length; while(n>=255){segs.push(255);n-=255} segs.push(n)}
    const len=27+segs.length+packets.reduce((a,p)=>a+p.length,0), b=new Uint8Array(len), dv=new DataView(b.buffer);
    b.set([79,103,103,83],0); b[5]=flag;
    dv.setUint32(6,granule%4294967296,true); dv.setUint32(10,Math.floor(granule/4294967296),true);
    dv.setUint32(14,serial,true); dv.setUint32(18,seq,true); b[26]=segs.length; b.set(segs,27);
    let o=27+segs.length; for(const p of packets){b.set(p,o);o+=p.length}
    dv.setUint32(22,crc(b),true); return b;
  }

  function toOgg(head,pk){
    if(!head||head.length<19){ head=new Uint8Array(19); head.set([79,112,117,115,72,101,97,100,1,1,56,1,128,187,0,0,0,0,0]); }
    const preskip=head[10]|(head[11]<<8);
    const tags=new Uint8Array([79,112,117,115,84,97,103,115, 8,0,0,0, 118,111,99,97,98,45,114,101, 0,0,0,0]); // "OpusTags", vendor "vocab-re", 0 comments
    const serial=(Math.random()*4294967295)>>>0, out=[page([head],0,serial,0,2),page([tags],0,serial,1,0)];
    let seq=2, gran=preskip, batch=[], lace=0;
    pk.forEach((p,i)=>{
      batch.push(p); gran+=samples(p); lace+=Math.floor(p.length/255)+1;
      const last=i===pk.length-1;
      if(lace>200||last){ out.push(page(batch,gran,serial,seq++,last?4:0)); batch=[]; lace=0; }
    });
    return new Blob(out,{type:"audio/ogg"});
  }

  window.toVoice=async function(blob){
    const t=blob.type||"";
    if(/ogg/.test(t)) return {blob,ext:"ogg",voice:true};
    if(/mp4|aac|m4a/.test(t)) return {blob,ext:"m4a",voice:true};
    try{
      const {head,pk}=readWebm(new Uint8Array(await blob.arrayBuffer()));
      if(!pk.length) throw new Error("no audio");
      return {blob:toOgg(head,pk),ext:"ogg",voice:true};
    }catch(e){ return {blob,ext:"webm",voice:false}; }
  };

  // Send a recording as a Telegram voice message; if that's refused (old relay, format rejected), send it as a file.
  // tg(method, FormData) is the page's relay call. name: file name without extension.
  window.sendAudio=async function(tg,blob,name){
    const v=await toVoice(blob); let why="couldn't convert "+(blob.type||"unknown type");
    if(v.voice){
      const fd=new FormData(); fd.append("voice",v.blob,`${name}.${v.ext}`);
      try{ return await tg("sendVoice",fd); }
      catch(e){ if(e instanceof TypeError) throw e; why="voice refused: "+e.message; }  // network error: let the page show "try again"
    }
    try{ await tg("sendMessage",new URLSearchParams({text:`ℹ️ Sent as a file (${why}) · ${navigator.userAgent.slice(0,120)}`})); }catch(e){}
    const fd=new FormData(); fd.append("document",blob,`${name}.${/ogg/.test(blob.type)?"ogg":/mp4/.test(blob.type)?"m4a":"webm"}`);
    return tg("sendDocument",fd);
  };
})();
