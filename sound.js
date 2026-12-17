import samples from './sfx.json'
import {events} from './seasons.js'
let audio,volume,compressor,paused=false
const clips={},random=(a,b)=>a+Math.random()*(b-a)
export let enabled=true
function mix(){
 if(volume)volume.gain.setTargetAtTime(enabled&&!paused?.74:0,audio.currentTime,.008)
}
export function silence(flag){paused=flag;mix()}
export function toggle(){
 enabled=!enabled;mix()
 if(enabled)play('key')
 return enabled
}
function init(){
 if(audio)return
 const Audio=window.AudioContext||window.webkitAudioContext
 audio=new Audio({latencyHint:'interactive'})
 volume=audio.createGain()
 compressor=audio.createDynamicsCompressor()
 compressor.threshold.value=-10;compressor.knee.value=11
 compressor.ratio.value=5;compressor.attack.value=.002;compressor.release.value=.13
 volume.gain.value=enabled&&!paused?.74:0
 compressor.connect(volume);volume.connect(audio.destination)
}
function sample(name){
 if(clips[name])return clips[name]
 const raw=atob(samples[name]),a=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i)
 const pcm=new Int16Array(a.buffer),clip=audio.createBuffer(1,pcm.length,24000),buf=clip.getChannelData(0)
 for(let i=0;i<pcm.length;i++)buf[i]=pcm[i]/32768
 return clips[name]=clip
}
// Render short sounds in advance. No filters or oscillators are created during a burst.
function nature(cue){
 const rate=24000,n=rate*1.35|0,clip=audio.createBuffer(1,n,rate),out=clip.getChannelData(0)
 function tone(at,duration,from,to,amp,attack=.006,decay=4,trem=0){
  let ph=0
  for(let j=0,k=at*rate|0;j<duration*rate&&k<n;j++,k++){
   const t=j/rate,f=t/duration
   ph+=6.283185*(from+(to-from)*f+trem*Math.sin(t*82))/rate
   out[k]+=amp*Math.min(1,t/attack)*Math.exp(-f*decay)*(1-f*f)*Math.sin(ph)
  }
 }
 function noise(at,duration,freq,amp,attack,air=0){
  let lp=0,slow=0
  const factor=1-Math.exp(-6.283*freq/rate)
  for(let j=0,k=at*rate|0;j<duration*rate&&k<n;j++,k++){
   const f=j/(duration*rate)
   lp+=factor*(2*Math.random()-1-lp);slow+=factor*.2*(lp-slow)
   let env=Math.min(1,f/attack)*(1-f)**1.62
   out[k]+=amp*env*(lp-slow*air)
  }
 }
 function rustle(num,dry,span=.85){
  noise(.02,span,1600,.34,.09,.75)
  for(let j=0;j<num;j++){
   const f=Math.random()**1.5
   noise(.02+span*f,random(.01,.075),random(1800,8000),random(.07,.31)*(1-f*.71)*dry,.18,1)
  }
 }
 function breeze(freq,len=1.18){
  noise(0,len,freq,.78,.22,.46)
  noise(.05,len*.7,2200,.15,.23,.95)
 }
 function ice(num,root){
  for(let j=0;j<num;j++){
   const f=root*[1,1.25,1.5,2,2.25][j%5]*random(.977,1.023)
   const d=.02+j*.042+Math.random()*.032
   tone(d,.46,f,f*.98,.18/(1+j*.21),.001)
   tone(d,.19,f*2.7,f*2.66,.054,.001)
   noise(d,.028,5300,.28,.05,.89)
  }
 }
 function drops(num,scale=1){
  for(let j=0;j<num;j++){
   const d=.028+Math.random()*.74,f=random(340,1550)*scale
   tone(d,random(.036,.103),f,2.45*f,random(.074,.21),.002,6)
   noise(d,.042,4000,.13,.14,.72)
  }
 }
 function birds(at=0){
  const k=random(.93,1.18)
  tone(at+.085,.14,2170*k,3520*k,.14,.022,1,86)
  tone(at+.23,.104,3350*k,2310*k,.116,.016,1.2,45)
  tone(at+.39,.16,2200*k,2990*k,.118,.016,1.55,53)
 }
 function marimba(root,at=0){
  for(let [i,k] of [1,1.5,2].entries()){
   const f=root*k
   tone(at+i*.086,.35,f,f*.994,.27,.005,5)
   tone(at+i*.086,.17,f*3.1,f*3.05,.08,.001)
  }
 }
 function sand(at,span,num,amplitude){
  for(let j=0;j<num;j++){
   const k=Math.random(),u=random(.0014,.009)
   const f=random(1400,9500)
   noise(at+span*k,u,f,random(.043,.31)*amplitude*(1.-k*.62),.095,.94)
  }
 }
 switch(cue){
  case 'iceTick':
   noise(.0,.032,4300,.67,.029,.71);tone(0,.14,1040,712,.17,.001,8)
   for(let j=0;j<7;j++)noise(.018+Math.random()*.1,.01,6200,.29,.04,.68)
   tone(.019,.22,random(2200,2700),2010,.094,.001,8);break
  case 'fracture':
   noise(.0,.19,2200,.89,.012,.42);tone(.0,.29,199,41,.52,.001,4)
   ice(10,1190);rustle(79,.78,.62);sand(.12,.79,363,.7);break
  case 'avalanche':
   noise(.09,1.14,270,.91,.17,.37);ice(4,1140)
   for(let j=0;j<10;j++){
    const at=.14+j*.047+Math.random()*.044
    noise(at,.13,random(640,4200),.35,.045,.58)
    tone(at,.18,random(263,610),97,.21,.002,6)
   }
   break
  case 'blizzard':
   breeze(790);tone(.047,1.21,781,366,.079,.17,1.54)
   noise(.12,.97,4100,.29,.23,.92);sand(.052,1.11,340,.49);break
  case 'aurora':
   ice(3,1190)
   for(const [i,f] of [392,587,784,987,1175].entries()){
    tone(.06*i,1.29-.062*i,f*.982,f,.16,.17,1.54,1.61)
   }
   breeze(332,.94);break
  case 'spires':
   tone(.0,.33,226,41,.48,.002,4)
   for(let j=0;j<7;j++){
    const at=.048*j
    noise(at,.073,4300,.48,.045,.74)
    tone(at,.49,582*1.14**j,633*1.14**j,.17,.002,5)
   }
   ice(7,1550);break
  case 'snowstar':
   for(const [j,f] of [1046,1318,1568,2093,2637,3136].entries()){
    tone(j*.071,.73,f,f*.996,.19,.003,4)
    tone(j*.071,.23,f*2.39,f*2.36,.047,.001,6)
   }
   breeze(355,.82);ice(4,2093);break
  case 'rustle':rustle(105,1.01,.92);breeze(420,.83);break
  case 'bloom':rustle(48,.62);marimba(660,.1);break
  case 'birds':birds();rustle(42,.42);break
  case 'springrain':drops(27,1.44);noise(0,1.1,5400,.18,.1,.76);break
  case 'blossom':marimba(784);birds(.21);break
  case 'grove':breeze(620);birds(.18);rustle(67,.79,.64);break
  case 'chip':
   noise(.0,.075,1400,.42,.04,.5);sand(.018,.28,117,.66);break
  case 'blast':
   tone(.0,.34,138,39,.63,.003,5);noise(.008,.33,780,.88,.032)
   noise(.018,.79,3200,.46,.085,.88);sand(.034,.86,825,1.3);break
  case 'seabreeze':
   breeze(1180,1.29);noise(.15,.83,2700,.35,.29,.88)
   sand(.04,1.14,495,.96);break
  case 'pour':
   noise(.06,1.14,4100,.33,.31,.89);sand(.12,.83,1140,1.56)
   for(let j=0;j<20;j++)noise(random(.2,.67),random(.037,.081),random(400,1350),.21,.06,.36)
   break
  case 'surf':
   noise(.01,1.28,1260,.93,.125,.2);noise(.08,1.18,5800,.28,.18,.95)
   noise(.31,.82,690,.49,.32,.56);drops(21,.64);sand(.08,.51,267,.66);break
  case 'vortex':
   for(let j=0;j<4;j++){
    noise(.02+j*.193,.57,420*(j+1),.81,.31,.67)
    sand(.065+j*.193,.49,159,.94)
   }
   tone(.08,1.17,121,488,.073,.27,2.1,14);break
  case 'gold':
   sand(.012,1.17,463,.86);noise(.12,1.,2100,.17,.22,.93)
   for(let j=0;j<8;j++){
    const f=[880,1320,1760,2200,2640][j%5]*random(.998,1.002)
    tone(.074+j*.086,.57,f,f*1.004,.095,.013,4)
   }
   break
  case 'leaves':rustle(127,1.19);noise(.028,.42,630,.53,.06);break
  case 'gust':breeze(420);rustle(68,.95,1.08);tone(.13,.74,296,210,.059,.17);break
  case 'acorns':rustle(35,1.04);for(let t of [.058,.17,.26,.45,.54]){tone(t,.077,random(410,870),144,.36,.001);noise(t,.051,2500,.41,.035)}break
  case 'whirl':breeze(710);rustle(108,.78);marimba(294,.08);break
  case 'fire':noise(.08,.96,350,.63,.1);rustle(24,1.22);for(let i=0;i<24;i++)noise(Math.random()*.75,.007,5600,.61,.09);break
  case 'fallrain':drops(17,.84);noise(.018,.85,3800,.29,.2,.79);tone(.012,1.26,100,42,.35,.022,2.6,6);break
 }
 let peak=.25
 for(let x of out)peak=Math.max(peak,Math.abs(x))
 for(let i=0;i<n;i++)out[i]*=.9/peak
 return clip
}
const variants={}
function getCue(cue,v){
 const k=cue+v
 if(!clips[k])clips[k]=nature(cue)
 return clips[k]
}
export function warmAudio(){
 try{
  init()
  for(let k in samples)sample(k)
  const pending=[]
  for(let v=0;v<3;v++)for(let season of events)for(let [,,cue] of season)pending.push([cue,v])
  for(let v=0;v<3;v++)pending.unshift(['chip',v],['iceTick',v])
  const defer=window.requestIdleCallback||((fn)=>setTimeout(fn,34))
  const work=()=>{
   const limit=performance.now()+3
   while(pending.length&&performance.now()<limit)getCue(...pending.shift())
   if(pending.length)defer(work)
  }
  defer(work)
 }catch{}
}
function send(buf,rate,gain,delay,cue=''){
 if(audio.state==='suspended')audio.resume().catch(()=>{})
 const src=audio.createBufferSource(),amp=audio.createGain()
 amp.gain.value=gain;src.buffer=buf;src.playbackRate.value=rate
 const start=audio.currentTime+delay
 src.connect(amp)
 if(audio.createStereoPanner&&['seabreeze','surf','vortex','avalanche','blizzard','snowstar'].includes(cue)){
  const pan=audio.createStereoPanner()
  if(cue==='vortex'||cue==='snowstar'){
   pan.pan.setValueAtTime(0,start)
   for(let i=0;i<6;i++)pan.pan.linearRampToValueAtTime(i%2?-.68:.68,start+.094+.169*i)
  }else{
   const from=cue==='surf'?.72:-.72
   pan.pan.setValueAtTime(from,start)
   pan.pan.linearRampToValueAtTime(-from,start+.58)
   pan.pan.linearRampToValueAtTime(0,start+1.16)
  }
  amp.connect(pan);pan.connect(compressor)
 }else amp.connect(compressor)
 src.start(start)
}
export function play(name,rate=1,gain=1,delay=0){
 if(!enabled)return
 try{init();send(sample(name),rate,gain,delay)}catch{}
}
export function finishSound(cue,gain=.93){
 if(!enabled)return
 try{
  init()
  const v=((variants[cue]??0)+1+Math.floor(Math.random()*2))%3
  variants[cue]=v
  send(getCue(cue,v),random(.91,1.13),gain,.077,cue)
 }catch{}
}
