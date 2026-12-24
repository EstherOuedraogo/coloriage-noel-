'use strict';
/* 10 musiques : 7 chants de Noël traditionnels (domaine public), joués par synthétiseur, + 3 ambiances originales. */
window.Music=(function(){
  const M={touched:false};
  let ctx,master,fx,on=false,timer=null,tr=0,pos=0,t0=0,nextT=0,bar=0,st=0;
  const mtof=m=>440*Math.pow(2,(m-69)/12);
  const PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  function parse(s){
    return s.replace(/\|/g,' ').trim().split(/\s+/).map(tok=>{
      const [n,b]=tok.split(':');const beats=parseFloat(b);
      if(n==='r')return{m:null,b:beats};
      const mm=/^([A-G])([#b]?)(\d)$/.exec(n);
      return{m:12*(+mm[3]+1)+PC[mm[1]]+(mm[2]==='#'?1:mm[2]==='b'?-1:0),b:beats};
    });
  }
  /* ---------- chants ---------- */
  const SONGS=[
   {name:'Douce nuit',emoji:'🌙',bpm:58,bar:3,pick:0,tonic:0,kind:'box',
    mel:`G4:1.5 A4:.5 G4:1 | E4:3 | G4:1.5 A4:.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:2 r:1 |
         A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:2 r:1 | A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |
         D5:2 D5:1 | F5:1.5 D5:.5 B4:1 | C5:3 | E5:3 | C5:1 G4:1 E4:1 | G4:1.5 F4:.5 D4:1 | C4:3`},
   {name:'Les anges dans nos campagnes (Gloria)',emoji:'👼',bpm:100,bar:4,pick:0,tonic:2,kind:'bell',
    mel:`F#4:1 F#4:1 F#4:1 A4:1 | A4:1.5 G4:.5 F#4:2 | F#4:1 E4:1 F#4:1 A4:1 | F#4:1.5 E4:.5 D4:2 |
         F#4:1 F#4:1 F#4:1 A4:1 | A4:1.5 G4:.5 F#4:2 | F#4:1 E4:1 F#4:1 A4:1 | F#4:1.5 E4:.5 D4:2 |
         A4:2 B4:.5 A4:.5 G4:.5 F#4:.5 | G4:2 A4:.5 G4:.5 F#4:.5 E4:.5 | F#4:2 G4:.5 F#4:.5 E4:.5 D4:.5 | E4:1.5 A3:.5 A3:2 | D4:1 E4:1 F#4:1 G4:1 | F#4:2 E4:1 r:1 |
         A4:2 B4:.5 A4:.5 G4:.5 F#4:.5 | G4:2 A4:.5 G4:.5 F#4:.5 E4:.5 | F#4:2 G4:.5 F#4:.5 E4:.5 D4:.5 | E4:1.5 A3:.5 A3:2 | D4:1 E4:1 F#4:1 G4:1 | F#4:2 E4:2 | D4:4`},
   {name:'Joy to the World',emoji:'🎶',bpm:112,bar:2,pick:0,tonic:2,kind:'bell',
    mel:`D5:1 C#5:.75 B4:.25 | A4:1.5 G4:.5 | F#4:1 E4:1 | D4:1.5 A4:.5 | B4:1.5 B4:.5 | C#5:1.5 C#5:.5 | D5:2 | D5:1.5 D5:.5 |
         D5:.5 C#5:.5 B4:.5 A4:.5 | A4:.75 G4:.25 F#4:.5 D5:.5 | D5:.5 C#5:.5 B4:.5 A4:.5 | A4:.75 G4:.25 F#4:1 |
         F#4:.5 F#4:.5 F#4:.5 F#4:.25 G4:.25 | A4:1.5 G4:.25 F#4:.25 | E4:.5 E4:.5 E4:.5 E4:.25 F#4:.25 | G4:1.5 F#4:.25 E4:.25 |
         D4:.5 D5:1 B4:.5 | A4:.75 G4:.25 F#4:.5 G4:.5 | F#4:1 E4:1 | D4:2`},
   {name:'Venez divin Messie',emoji:'✨',bpm:88,bar:4,pick:1,tonic:5,kind:'warm',
    mel:`F4:1 | F4:2 C4:1 F4:1 | G4:2 C4:2 | A4:1 G4:1 A4:1 Bb4:1 | A4:2 G4:1 F4:1 | F4:2 E4:1 D4:1 | E4:1 F4:1 G4:1 A4:1 | E4:2 D4:1.5 C4:.5 | C4:3 r:1 |
         C5:2 Bb4:1 A4:1 | Bb4:2 A4:2 | G4:1 A4:1 F4:1 G4:1 | E4:1.5 D4:.5 C4:1 F4:1 | F4:1 E4:1 F4:1 G4:1 | F4:2 C4:1 A4:1 | A4:1 G4:1 A4:1 Bb4:1 | A4:2 G4:1 A4:1 | Bb4:1 A4:1 G4:1 F4:1 | E4:2 F4:1 Bb4:1 | A4:2 G4:1.5 F4:.5 | F4:3 r:1`},
   {name:'Jingle Bells',emoji:'🛷',bpm:126,bar:4,pick:0,tonic:0,kind:'box',
    mel:`E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:.5 | E4:4 | F4:1 F4:1 F4:1 F4:1 | F4:1 E4:1 E4:1 E4:1 | E4:1 D4:1 D4:1 E4:1 | D4:2 G4:2 |
         E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:.5 | E4:4 | F4:1 F4:1 F4:1 F4:1 | F4:1 E4:1 E4:1 E4:1 | E4:1 G4:1 G4:1 F4:1 | D4:1 C4:3`},
   {name:'Mon beau sapin',emoji:'🎄',bpm:100,bar:3,pick:1,tonic:7,kind:'warm',
    mel:`D4:1 | G4:.75 G4:.25 G4:1 A4:1 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5:1 F#4:1 | A4:1 G4:1 r:.5 D5:.5 | D5:.5 B4:.5 E5:1.5 D5:.5 | D5:.5 C5:.5 C5:1.5 C5:.5 | C5:.5 A4:.5 D5:1.5 C5:.5 | C5:.5 B4:.5 B4:1 D4:1 |
         G4:.75 G4:.25 G4:1 A4:1 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5:1 F#4:1 | A4:1 G4:2`},
   {name:'Deck the Halls',emoji:'🔔',bpm:112,bar:4,pick:0,tonic:7,kind:'bell',
    mel:`D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4:1 F#4:1 G4:2 |
         A4:1.5 B4:.5 C5:1 A4:1 | B4:1.5 C5:.5 D5:1 A4:1 | B4:.5 C#5:.5 D5:1 E5:.5 F#5:.5 G5:1 | F#5:1 E5:1 D5:2 |
         D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | E5:.5 E5:.5 E5:.5 E5:.5 D5:1.5 C5:.5 | B4:1 A4:1 G4:2`}
  ];
  const TRI=[[0,4,7],[5,9,0],[7,11,2],[9,0,4],[2,5,9]]; /* I IV V vi ii */
  function compile(sg){
    const notes=parse(sg.mel),ev=[];let t=0;
    notes.forEach(n=>{if(n.m!==null)ev.push({t,m:n.m,d:Math.min(n.b*1.15,n.b+.9),v:.15,k:'mel'});t+=n.b});
    const total=t;
    /* accompagnement automatique : on choisit l'accord qui colle le mieux à la mélodie de chaque mesure */
    const nb=Math.ceil((total-sg.pick)/sg.bar)+1;
    let tt=0;const bars=[];
    notes.forEach(n=>{let b=tt<sg.pick?-1:Math.floor((tt-sg.pick)/sg.bar);(bars[b+1]=bars[b+1]||[]).push({pc:n.m===null?null:((n.m-sg.tonic)%12+12)%12,b:n.b,first:!bars[b+1]||!bars[b+1].length});tt+=n.b});
    const out=[];
    bars.forEach((nts,bi)=>{
      if(!nts)return;
      const start=bi===0?0:sg.pick+(bi-1)*sg.bar,len=bi===0&&sg.pick?sg.pick:sg.bar;
      let best=0,bs=-9;
      TRI.forEach((ch,ci)=>{
        let s=0;nts.forEach((n,i)=>{if(n.pc===null)return;const w=n.b*(i===0?1.6:1);if(ch.includes(n.pc))s+=w;else s-=w*.4});
        if(ci===0)s+=.4;if(ci===2)s+=.2;
        if(bi===bars.length-1&&ci===0)s+=9;
        if(s>bs){bs=s;best=ci}
      });
      const ch=TRI[best],root=sg.tonic+ch[0];
      let bm=36+((root%12)+12)%12;if(bm<38)bm+=12;
      if(bi===0&&sg.pick){return}
      ev.push({t:start,m:bm-12+12,d:len*.95,v:.12,k:'bass'});
      const step=sg.bar%3===0?1:1;
      for(let b=0;b<len;b+=step){const tone=ch[[0,1,2,1][b%4]];let m=60+((sg.tonic+tone)%12);if(m>71)m-=12;ev.push({t:start+b+.5,m,d:.9,v:.05,k:'arp'})}
    });
    ev.sort((a,b)=>a.t-b.t);
    return{ev,total:total+2};
  }
  SONGS.forEach(s=>Object.assign(s,compile(s)));
  /* ---------- ambiances originales (générées) ---------- */
  const AMB=[
   {name:'Boîte à musique',emoji:'🎁',bpm:76,type:'sine',mel:.45,prog:[[60,64,67],[57,60,64],[53,57,60],[55,59,62]],scale:[72,74,76,79,81,84]},
   {name:'Neige douce',emoji:'❄️',bpm:58,type:'triangle',mel:.3,prog:[[57,60,64],[53,57,60],[60,64,67],[55,59,62]],scale:[69,72,74,76,79,81]},
   {name:'Traîneau joyeux',emoji:'🛷',bpm:106,type:'triangle',mel:.55,prog:[[55,59,62],[60,64,67],[62,66,69],[52,55,59]],scale:[67,69,71,74,76,79,83]}
  ];
  const TRACKS=[...SONGS.map(s=>({name:s.name,emoji:s.emoji,song:s})),...AMB.map(a=>({name:a.name+' (ambiance)',emoji:a.emoji,amb:a}))];
  M.tracks=TRACKS;
  /* ---------- son ---------- */
  function init(){
    if(ctx)return true;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    ctx=new AC();master=ctx.createGain();master.gain.value=.36;master.connect(ctx.destination);
    fx=ctx.createGain();fx.connect(master);
    const dl=ctx.createDelay(1);dl.delayTime.value=.37;const fb=ctx.createGain();fb.gain.value=.36;const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;
    const wet=ctx.createGain();wet.gain.value=.4;fx.connect(dl);dl.connect(lp);lp.connect(fb);fb.connect(dl);lp.connect(wet);wet.connect(master);
    return true;
  }
  function osc(t,f,v,d,type,att){
    const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=f;
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+(att||.012));g.gain.exponentialRampToValueAtTime(.0001,t+d);
    o.connect(g);g.connect(fx);o.start(t);o.stop(t+d+.05);
  }
  function note(t,f,v,d,kind){
    if(kind==='bell'){osc(t,f,v,d*1.1,'sine');osc(t,f*2.76,v*.18,d*.3,'sine');osc(t,f*2,v*.25,d*.6,'sine')}
    else if(kind==='warm'){osc(t,f,v*.9,d,'triangle',.03);osc(t,f*2,v*.2,d*.7,'sine',.03)}
    else{osc(t,f,v,d,'sine');osc(t,f*3,v*.22,d*.35,'sine')}
  }
  function schedSong(){
    const k=TRACKS[tr].song,spb=60/k.bpm;
    while(true){
      const e=k.ev[pos];
      if(!e){t0+=k.total*spb;pos=0;continue}
      const at=t0+e.t*spb;if(at>ctx.currentTime+.4)break;
      if(e.k==='mel')note(at,mtof(e.m),e.v,e.d*spb+.5,k.kind);
      else if(e.k==='bass')note(at,mtof(e.m),e.v,e.d*spb,'warm');
      else note(at,mtof(e.m),e.v,e.d*spb+.3,'box');
      pos++;
    }
  }
  const ARP=[0,1,2,1,0,2,1,2];
  function schedAmb(){
    const k=TRACKS[tr].amb,eighth=60/k.bpm/2;
    while(nextT<ctx.currentTime+.4){
      const ch=k.prog[bar%k.prog.length];
      if(st===0)osc(nextT,mtof(ch[0]-12),.16,2.4,'sine');
      if(st%2===0||k.bpm>90)osc(nextT,mtof(ch[ARP[st]]+12),.085,1.3,k.type);
      if(st%2===0&&Math.random()<k.mel)osc(nextT+.02,mtof(k.scale[Math.floor(Math.random()*k.scale.length)]),.075,1.7,'sine');
      nextT+=eighth;if(++st===8){st=0;bar++}
    }
  }
  function sched(){TRACKS[tr].song?schedSong():schedAmb()}
  function reset(){pos=0;bar=0;st=0;if(ctx){t0=ctx.currentTime+.15;nextT=ctx.currentTime+.15}}
  M.start=()=>{if(!init())return;M.touched=true;ctx.resume();if(on)return;on=true;reset();timer=setInterval(sched,100);ui()};
  M.stop=()=>{on=false;clearInterval(timer);ui()};
  M.toggle=()=>on?M.stop():M.start();
  M.autoStart=()=>{M.touched=true;M.start()};
  M.setTrack=i=>{tr=i;reset();ui()};
  M.setVol=v=>{if(init())master.gain.value=v*v*.6};
  M.on=()=>on;
  document.addEventListener('visibilitychange',()=>{if(!ctx||!on)return;if(document.hidden)ctx.suspend();else ctx.resume()});
  function ui(){
    const q=s=>document.querySelector(s);if(!q('#musicBtn'))return;
    q('#musicBtn').setAttribute('aria-pressed',String(on));q('#musicBtn').textContent=on?'🎵 Musique : oui':'🎵 Musique';
    q('#musicToggle').textContent=on?'⏸️ Mettre en pause':'▶️ Lancer la musique';
    document.querySelectorAll('.trk[data-t]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.t===tr)));
  }
  M.ui=ui;
  return M;
})();
