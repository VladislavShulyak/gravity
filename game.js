import * as T from 'three'
import {env,glyphW,makeGlyph,prepare} from './letters.js'
import * as pollen from './pollen.js'
import * as ice from './ice.js'
import * as sand from './sand.js'
import * as board from './keys.js'
const $=s=>document.getElementById(s)
let renderer
try{renderer=new T.WebGLRenderer({canvas:$('world'),alpha:true,antialias:true,powerPreference:'high-performance'})}
catch(err){$('error').hidden=false;throw err}
renderer.autoClear=false;renderer.setClearColor(0x000000,0)
const bg=$('back').getContext('2d',{alpha:false}),fx=$('front').getContext('2d')
const stage=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.05,110)
const PI=Math.PI,TAU=PI*2,clamp=x=>Math.max(0,Math.min(x,1)),rnd=(a,b)=>a+(b-a)*Math.random(),pick=a=>a[Math.floor(Math.random()*a.length)],ease=x=>1-(1-clamp(x))**3
let W,H,D,S,phone,baseline,unit,cx,cy,t=0,lastTime=0,live,hover=null,night=0,score=0,combo=0,paused=false,gravity=3
let pixelCap=2.2,slowFrames=0,lastPaint=-1,stageCache,cacheKey
function resize(){
 W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio||1,pixelCap,Math.sqrt(4.5e6/(W*H)))
 S=Math.min(W,H*1.86)
 phone=W/H<1.2
 ice.viewport(W,H,phone)
 baseline=H*(phone?.557:.568)
 unit=phone?Math.min(W*.236,H*.233):Math.min(W*.17,H*.285)
 cx=W*.5;cy=H*.5
 for(const c of [bg,fx]){c.canvas.width=Math.round(W*D);c.canvas.height=Math.round(H*D);c.setTransform(D,0,0,D,0,0)}
 renderer.setPixelRatio(D);renderer.setSize(W,H,false)
 const dist=4.55
 cam.aspect=W/H;cam.fov=Math.atan(H/(unit*dist*2))*360/PI
 cam.position.set(0,(baseline-cy)/unit,dist);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 board.layout(W,H,phone,W/H)
 for(const w of old){w.scale=scaleFor(w.str,w.width);w.group.scale.setScalar(w.scale)}
 if(preview){preview.scale=scaleFor(preview.str,preview.width);preview.group.scale.setScalar(preview.scale)}
 if(live){live.scale=scaleFor(live.str,live.width);live.group.scale.setScalar(live.scale)}
 stageCache=null;cacheKey=null;fadeCanvas=null
 $('last').style.top=board.keys.at(-1).sy+'px'
}
function scaleFor(str,width){return Math.min(str.length===3?1.11:1,Math.min(4.86,W*.899/unit)/width)}
// Keep one program reference per shader across level changes. This also warms
// materials for hidden effects without retaining any words in the scene.
const programCache=new Map()
function prepareEffects(group){
 const batch=new T.Group()
 group.traverse(object=>{
  const m=object.material
  if(!m?.isShaderMaterial||programCache.has(m.fragmentShader))return
  const {vertexShader,fragmentShader,side,transparent,depthWrite}=m
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,side,transparent,depthWrite})
  programCache.set(fragmentShader,material)
  batch.add(new object.constructor(object.geometry,material))
 })
 if(batch.children.length)renderer.compile(batch,cam,stage)
}
function newWord(str){
 const group=new T.Group(),width=[...str].reduce((n,c)=>n+glyphW(c),0)+.077*(str.length-1)
 const scale=scaleFor(str,width)
 let x=-width/2
 const letters=[...str].map(c=>{
  const w=glyphW(c),g=season===2?sand.makeGlyph(c,x+w/2,group,width):
   season===0?ice.makeGlyph(c,x+w/2,group):makeGlyph(c,x+w/2,group)
  x+=w+.077
  return g
 })
 group.scale.setScalar(scale)
 stage.add(group)
 const word={group,scale,letters,str,width,index:0}
 if(season===2){sand.create(word);word.born=t}
 if(season===1||season===3)pollen.create(word,season)
 if(season===0)ice.create(word)
 prepareEffects(group)
 return word
}
function oval(c,x,y,rx,ry,col,angle=0){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(rx,ry)
 const a=c.createRadialGradient(0,0,0,0,0,1);a.addColorStop(0,col);a.addColorStop(1,col[0]==='#'?col.slice(0,7)+'00':'transparent')
 c.fillStyle=a;c.fillRect(-1,-1,2,2);c.restore()
}
import {play,toggle,finishSound,warmAudio,silence} from './sound.js'
import {decks} from './words.js'
import {events,labels,landscapes,ink,fire,light,base,palettes,weather,spark,scatter,accent,resetFinishes,nextFinish,drawFinish,prepareSeason} from './seasons.js'
import {icons} from './icons.js'
let streakBest=0,best=0,correct=0,misses=0
let old=[],bursts=[],confetti=[],shake=0,kick=0,flash=0,hitX=0,hitY=0,blast=0,tone=0,scorePunch=0,missPulse=0
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const length=decks[0].length
let season=0,progress=[0,0,0,0],offsets=[0,0,0,0],won=false,backdrop=0,finishes=[]
let crossfade=null,fadeCanvas=null,preview=null,labOpen=false
const completed=()=>progress.every(n=>n===length)
function remaining(i){
 for(let n=1;n<=4;n++){
  let other=(i+n)%4
  if(progress[other]<length)return other
 }
 return -1
}
function upcoming(step){
 let i=season,k=progress[i]+step
 if(k>=length){
  i=remaining(i)
  if(i<0||i===season)return ''
  k=progress[i]+k-length
 }
 return decks[i][k]||''
}
function remember(){
 try{
  localStorage.setItem('gravitySeasons',JSON.stringify({season,progress,offsets,score,combo,streakBest,misses,correct,gravity}))
  if(score>best){best=score;localStorage.setItem('gravityBest',String(best))}
 }catch{}
}
function restore(){
 try{
  const state=JSON.parse(localStorage.getItem('gravitySeasons'))
  if(!state||!Array.isArray(state.progress)||state.progress.length!==4||!Array.isArray(state.offsets)||state.offsets.length!==4)return false
  if(!Number.isInteger(state.season)||!decks[state.season]||state.progress[state.season]===length)return false
  if(state.progress.some((n,i)=>!Number.isInteger(n)||n<0||n>length||!Number.isInteger(state.offsets[i])||state.offsets[i]<0||state.offsets[i]>=(decks[i][n]?.length||1)))return false
  for(const key of ['score','combo','streakBest','misses','correct','gravity'])if(!Number.isInteger(state[key])||state[key]<0)return false
  ;({season,progress,offsets,score,combo,streakBest,misses,correct,gravity}=state)
  if(gravity<1||gravity>3)gravity=3
  return true
 }catch{return false}
}
function effects(i=season){return i===0?ice:i===2?sand:null}
function setSeason(i,instant=false){
 prepareSeason(i)
 season=i
 configureLab()
 if(effects()&&pixelCap<2.2){pixelCap=2.2;slowFrames=0;resize()}
 fadeCanvas=null
 if(instant){backdrop=i;crossfade=null;cacheKey=null}
 else crossfade={from:backdrop,to:i,at:t+.12}
 $('stage').style.setProperty('--ink',ink[i])
 $('emblem').innerHTML=icons[i]
 $('seasonName').textContent=labels[i]
 $('level').textContent='0'+(i+1)
 env.tint.value.set(...[[.09,.61,1],[1,.17,.48],[.02,.76,.96],[1,.25,.016]][i])
}
function loadWord(){
 const w=newWord(decks[season][progress[season]])
 w.index=offsets[season]
 for(let j=0;j<w.index;j++){shatter(w.letters[j]);w.letters[j].hit=t-2}
 return w
}
function updateHUD(){
 $('points').textContent=String(score).padStart(5,'0')
 $('combo').textContent='x'+combo
 $('progress').textContent=progress[season]+' / '+length
 $('bar').style.width=progress[season]*100/length+'%'
 $('next').textContent=upcoming(1)
 $('later').textContent=upcoming(2)
 $('stage').setAttribute('aria-label',labels[season]+' · '+live.str+' · '+live.str.slice(live.index)+' · '+score)
}
function dispose(word){
 if(word.pollen)pollen.dispose(word)
 if(word.ice)ice.dispose(word)
 if(word.sand)sand.dispose(word)
 stage.remove(word.group)
 for(let g of word.letters)g.paint.dispose()
}
function clearBoard(){
 if(labOpen)closeLab()
 if(live)dispose(live)
 for(let w of old)dispose(w)
 old=[];bursts=[];confetti=[];finishes=[]
 kick=shake=flash=night=tone=missPulse=blast=scorePunch=0
 $('last').hidden=true
 for(const k of board.keys){k.heat=k.dip=k.red=0}
}
function reset(load=false){
 clearBoard();resetFinishes()
 score=combo=streakBest=misses=correct=0
 won=false;season=0;progress=[0,0,0,0];offsets=[0,0,0,0]
 if(load){
  restore()
  if(location.hash==='#winter'&&progress[0]<length)season=0
  if(location.hash==='#summer'&&progress[2]<length)season=2
 }
 setSeason(season,true)
 live=loadWord();prepare(live.str)
 drawGravity();updateHUD()
 if(!load)remember()
}
function selectSeason(i){
 if(labOpen)closeLab()
 if(won)return
 if(progress[i]>=length){return}
 if(season!==i){
  clearBoard();setSeason(i,true)
  live=loadWord()
  prepare(live.str);updateHUD();remember()
 }
 pause(false)
}
function setupMenu(){
 labels.forEach((name,i)=>{
  let card=document.createElement('button')
  card.style.setProperty('--tint',ink[i])
  card.innerHTML='<span>'+icons[i]+'</span><b>'+name+'</b><small></small>'
  card.prepend(landscapes[i]);card.onclick=()=>selectSeason(i)
  $('seasons').append(card)
 })
 $('meter').onclick=()=>pause(true,true)
}
function finishWord(finish){
 while(old.length){
  const last=old.shift()
  bursts=bursts.filter(b=>b.word!==last)
  dispose(last)
 }
 offsets[season]=0;progress[season]++
 if(completed()){
  won=true;live.finalAt=t;remember();return
 }
 old.push(live)
 if(progress[season]===length){
  setSeason(remaining(season))
  addFX('level',1.22,{level:season+1})
  notify(labels[season]+' · '+length+' слов')
 }
 live=loadWord();live.born=t+(effects(finish.i)?.delay[finish.id]??.156);live.group.visible=false
 remember()
}
function shatter(g){
 if(g.sand||g.ice){g.hit=t;return}
 if(g.split)return
 g.splitUp();g.hit=t
 for(const p of g.pieces){
   let a=Math.atan2(p.cen.y,p.cen.x)
   const loose=p.size.x*p.size.y<.066||p.i===0
   let f=loose?rnd(.1,.24):rnd(.03,.078)
   p.dx=f*Math.cos(a)+rnd(-.012,.012)
   p.dy=f*Math.sin(a)*.56+rnd(-.016,.016)
   p.dz=rnd(-.048,.03)
   p.turn=rnd(-1,1)*f*1.35;p.tilt=rnd(-1,1)*f
 }
}
function fracture(g,age){
 const a=clamp((age-.012)/.102),f=ease(a)*(1+.42*Math.exp(-Math.max(0,age-.117)*12))
 g.paint.uniforms.flash.value=clamp(1-(age-.012)/.065)
 g.paint.uniforms.ember.value=.37+.63*clamp(1-age*1.7)
 for(let p of g.pieces){
  const c=p.cen
  p.mesh.position.set(c.x+p.dx*f,Math.max(-.497+p.size.y*.48,c.y+p.dy*f),c.z+p.dz*f)
  p.mesh.rotation.set(p.tilt*f,p.turn*f*.63,p.turn*f)
 }
}
function explode(word,mode){
 word.pollen.mode.value=mode
 for(let g of word.letters){
  shatter(g)
  g.paint.uniforms.flash.value=0
  for(let p of g.pieces){
    let pos=p.mesh.position
    const boost=1.02-Math.min(.8,p.size.x*p.size.y*1.7)
    const dir=g.x+p.cen.x>0?1:-1
    let speed=reduced?.42:1
    p.vx=(dir*rnd(.2,2.4)*boost+pos.x*2.35+g.x*.36)*speed
    p.vy=(rnd(.25,2.38)+pos.y*1.8)*speed
    p.vz=rnd(-1.85,1.33)*speed
    p.ax=rnd(-7,7);p.ay=rnd(-6,6);p.az=rnd(-6,6)
    p.bounce=0
  }
 }
 word.dying=true;word.dead=t
}
function moveWord(w,dt){
 if(w.sand||w.ice){(w.ice?ice:sand).move(w,t,unit*D,gravity,reduced);return}
 let age=t-w.dead
 if(w.dying){
  pollen.update(w,age,unit*D,reduced)
  if(age>=.74){
   for(const g of w.letters)g.model.visible=false
   return
  }
  let k=1-clamp((age-.38)/.36)**1.5
  w.group.position.z=-ease((age-.12)/.35)*.95
  for(let g of w.letters){
   g.paint.uniforms.ember.value=clamp(.89-age*1.91)
   for(let p of g.pieces){
    let m=p.mesh,r=m.rotation,v=m.position
    p.vy-=[0,12,20,29][gravity]*dt
    v.x+=p.vx*dt;v.y+=p.vy*dt;v.z+=p.vz*dt
    r.x+=p.ax*dt;r.y+=p.ay*dt;r.z+=p.az*dt
    const lower=-.502+Math.min(.215,Math.max(.09,p.size.y*.45))*k
    if(v.y<lower&&p.vy<0){
      v.y=lower;p.vy*=-.29;p.vx*=.66;p.vz*=.67;p.ax*=.54;p.ay*=.54;p.az*=.54;p.bounce++
      if(w!==preview&&p.bounce===1&&Math.random()<.14)smoke(g.x+v.x,w.scale)
    }
    m.scale.setScalar(Math.max(.0001,k))
   }
  }
  return
 }
 const start=w.born===undefined?1:clamp((t-w.born-.09)/.235)
 w.group.visible=start>0
 const f=(1-start),enter=1-f*f
 w.group.position.set(0,.57*f*f,-2.15*f*f)
 w.group.scale.setScalar(w.scale*(.61+.39*enter))
 if(w.born!==undefined&&!w.landed&&start>=1){
   w.landed=true
   for(let g of w.letters)smoke(g.x,w.scale,.68)
   shake=Math.max(shake,.19)
 }
 for(let g of w.letters){
  if(g.split)fracture(g,t-g.hit)
 }
}
function addFX(type,life,props={}){
 const limit=type==='dust'?11:type==='shot'?5:type==='miss'?2:1
 let count=0
 for(let i=bursts.length-1;i>=0;i--){
  if(bursts[i].type!==type)continue
  if(++count>=limit&&(type!=='shot'||bursts[i].hit||!bursts[i].final)){
    if(type==='shot'&&!bursts[i].hit)shatter(bursts[i].g)
    bursts.splice(i,1)
  }
 }
 const b={type,t,life,seed:Math.random(),...props}
 bursts.push(b)
 return b
}
function smoke(x,scale,strength=1){
 const clouds=Array.from({length:6},()=>[rnd(-.16,.16),rnd(.01,.15),rnd(.026,.085)])
 addFX('dust',rnd(.28,.47),{clouds,x:x*scale,size:strength})
}
function celebrate(){
 bursts=bursts.filter(e=>e.type!=='streak')
 if(confetti.length>26)confetti=confetti.slice(-26)
 for(let i=0;i<56;i++){
  const side=Math.random()<.5?1:-1
  confetti.push({t,tile:i%3===0?null:accent(season,i),x:side*rnd(0,1.52),y:rnd(.21,.57),vx:rnd(-3,3),vy:rnd(.5,4.7),v:rnd(4,11),angle:rnd(0,6.3),col:pick(palettes[season])})
 }
 addFX('streak',.73,{count:combo})
}
function keypress(ch){
 if(paused||won||labOpen)return
 const correctKey=live.str[live.index]===ch
 let key=board.press(ch,correctKey)
 if(!key)return
 let last=$('last');last.hidden=false;last.textContent=ch
 last.style.color=correctKey?'#fff':'#ff6238'
 if(!correctKey){
  play('miss',rnd(.93,1.03),.9)
  missPulse=1
  addFX('miss',.6,{key,count:combo})
  combo=0;misses++
  updateHUD()
  return
 }
 let g=live.letters[live.index],final=live.index===live.str.length-1
 combo++;correct++;streakBest=Math.max(streakBest,combo)
 let plus=10+Math.min(combo,30)+(final?live.str.length*25:0)
 score+=plus;scorePunch=1
 const x=g.x*live.scale,y=.48*live.scale
 play(pick(['key','tap']),rnd(.97,1.09))
 if(season===0){
  if(!final)finishSound('iceTick',.57)
 }else if(season===2){
  play('punch',rnd(.74,.97),final?.13:.23,.071)
  if(!final)finishSound('chip',.56)
 }else play('punch',rnd(.93,1.06),final?.47:.87,.071)
 const finish=final?nextFinish(season):null
 if(final){
  if(!effects())play(pick(['boom','break']),[1.2,1.14,1.05,.89][season]*rnd(.94,1.06),.44,.084)
  finishSound(finish.sound)
 }
 else if(combo%10===0)play('bell',1.18,.45,.06)
 if(combo%10===0&&!effects()){celebrate();flash=.52}

 const e=addFX('shot',.78,{key,x,y,ch,g,word:live,final,plus,finish,season,hit:false,caption:pick(['SLAM','CRACK','BOOM','SMASH','BAM']),side:Math.random()>.5?1:-1})
 e.angles=Array.from({length:final?30:15},(_,i)=>[i/(final?30:15)*TAU+rnd(-.14,.14),rnd(.62,1.42),rnd(.63,1.37)])
 e.star=Array.from({length:26},(_,i)=>i%2===0?rnd(.77,1.3):rnd(.38,.62))
 e.bite=Array.from({length:8},(_,i)=>[rnd(-1,1),rnd(.13,1.12),rnd(.7,1.9)])
 live.index++;offsets[season]=live.index
 if(final){
  finishWord(finish)
 }else if(live.born!==undefined&&t-live.born<.32){
  live.born=t-.29
 }
 updateHUD()
}
function update(dt){
 t+=dt
 if(won&&t-live.finalAt>(live.sand||live.ice?1.72:1.3)){pause(true);return}
 finishes=finishes.filter(e=>t-e.at<1.65)
 const target=combo<10?0:combo<20?1:combo<30?2:combo<40?3:combo<50?4:5
 tone+=(target-tone)*(1-Math.exp(-dt*5.7))
 night=clamp((tone-1)*.84)
 env.time.value=t;env.night.value=night*.57
 shake=Math.max(0,shake-dt*4.25);kick=Math.max(0,kick-dt*5.5);flash=Math.max(0,flash-dt*4.7)
 blast=Math.max(0,blast-dt*2.3);missPulse=Math.max(0,missPulse-dt*3)
 scorePunch=Math.max(0,scorePunch-dt*5)
 $('points').style.transform='scale('+(1+.099*scorePunch**2)+')'
 $('combo').style.transform='scale('+(1+.19*scorePunch**2)+')'
 for(let b of bursts){
  if(b.type!=='shot'||b.hit||t-b.t<.083)continue
  b.hit=true
  hitX=b.x;hitY=b.y;kick=1;shake=b.final?1:.56
  env.hit.value.set(hitX,hitY,.32)
  if(b.final){
   if(b.word.sand||b.word.ice){
    effects(b.season).breakApart(b.word,t,b.finish.id)
    shake=b.finish.id===0?.71:.17;kick=.21;blast=.14
    continue
   }
   explode(b.word,b.finish.id);blast=1
   const e=scatter(b.finish,b.word.width*b.word.scale,reduced)
   e.at=t;finishes.push(e)
   if(finishes.length>3)finishes.shift()
  }
  else if(!b.word.dying){shatter(b.g);if(b.word.sand||b.word.ice){kick=.22;shake=.24}}
 }
 bursts=bursts.filter(b=>t-b.t<b.life)
 confetti=confetti.filter(b=>t-b.t<1.46)
 for(let w of old){
  moveWord(w,dt)
  if(t-w.dead>(w.ice?ice.life:w.sand?sand.life:pollen.life))dispose(w)
 }
 old=old.filter(w=>!(t-w.dead>(w.ice?ice.life:w.sand?sand.life:pollen.life)))
 moveWord(live,dt)
 env.hot.value=kick*1.32
 board.update(dt,live.str[live.index],hover)
}
function background(){
 const c=bg
 if(!stageCache){
  stageCache=document.createElement('canvas')
  stageCache.width=Math.min(1960,Math.round(W*D));stageCache.height=Math.round(stageCache.width*H/W)
 }
 const height=phone?.81:.765
 const picture=(ctx,id,w,h)=>{
  const photo=landscapes[id]
  ctx.fillStyle=['#a2b9de','#b0d8dd','#f8ddb1','#d08460'][id];ctx.fillRect(0,0,w,h)
  if(photo.naturalWidth){
   const ratio=w/h,zoom=phone?Math.max(1,.95/ratio):1
   const dest=w*zoom
   const cut=Math.round(photo.naturalHeight*.91),edge=Math.round(h*height*.91)
   ctx.drawImage(photo,0,0,photo.naturalWidth,cut,(w-dest)*.5,0,dest,edge)
   ctx.drawImage(photo,0,cut,photo.naturalWidth,photo.naturalHeight-cut,(w-dest)*.5,edge,dest,h-edge)
  }
  let g=ctx.createLinearGradient(0,0,0,h*.198)
  g.addColorStop(0,'#ffffff90');g.addColorStop(.64,'#ffffff24');g.addColorStop(1,'#ffffff00')
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h*.198)
  ctx.save()
  ctx.scale(w/W,h/H)
  const k=board.body
  ctx.shadowColor='#080c22aa';ctx.shadowBlur=.027*S*w/W;ctx.fillStyle='#191715';ctx.beginPath()
  k.forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fill();ctx.restore()
 }
 if(crossfade&&t>=crossfade.at+.56){
  backdrop=crossfade.to;crossfade=null;cacheKey=null
  if(fadeCanvas){stageCache=fadeCanvas;fadeCanvas=null;cacheKey=backdrop}
 }
 if(cacheKey!==backdrop){
  picture(stageCache.getContext('2d',{alpha:false}),backdrop,stageCache.width,stageCache.height)
  cacheKey=backdrop
 }
 c.drawImage(stageCache,0,0,W,H)
 if(crossfade&&t>crossfade.at){
  if(!fadeCanvas){
   fadeCanvas=stageCache.cloneNode()
   picture(fadeCanvas.getContext('2d',{alpha:false}),crossfade.to,fadeCanvas.width,fadeCanvas.height)
  }
  c.globalAlpha=ease((t-crossfade.at)/.56);c.drawImage(fadeCanvas,0,0,W,H);c.globalAlpha=1
 }
 if(night>.001){
  c.globalAlpha=night*.24;c.fillStyle=base[backdrop];c.fillRect(0,0,W,H);c.globalAlpha=1
 }
 weather(c,backdrop,t,W,H,unit,reduced)
 if(kick>0){
  c.globalAlpha=kick
  oval(c,cx+hitX*unit,baseline-hitY*unit,unit*2.33,unit*1.63,fire[season]+'92')
  c.globalAlpha=1
 }
 if(blast>0){
  c.globalAlpha=blast*.5
  let f=c.createRadialGradient(cx,baseline-unit*.44,unit*.33,cx,baseline-unit*.44,S*.51)
  f.addColorStop(0,base[season]+'00');f.addColorStop(1,base[season])
  c.fillStyle=f;c.fillRect(0,0,W,H);c.globalAlpha=1
 }
 drawSeasonSprites(c,false)
}
function drawSeasonSprites(c,front){
 const e=preview?.scatter
 if(e)drawFinish(c,e,t-preview.dead,cx,baseline,unit,front)
 if(!preview)for(const fx of finishes)drawFinish(c,fx,t-fx.at,cx,baseline,unit,front)
}
function shadow(w){
 const c=bg,u=unit*w.group.scale.x,y=baseline
 if(w.ice){
  if(!w.group.visible)return
  ice.floor(c,w,t,cx,baseline,unit)
  c.save()
  const a=w.dying?clamp(1-(t-w.dead)*2.3):1
  c.globalAlpha=a
  oval(c,cx+.13*u,y+.048*u,u*(w.width*.68+.2),.147*u,'#172a6577')
  for(const g of w.letters){
   const b=glyphW(g.char)*u*.5,x=cx+g.x*u
   oval(c,x+.32*u,y+.038*u,b*1.95,u*.077,'#13366b81',.071)
   oval(c,x,y+.015*u,b*1.34,u*.058,'#062357ec')
   oval(c,x,y+.034*u,b*.98,u*.034,'#78efffc7')
   oval(c,x,y+.079*u,b*.87,u*.103,'#2482c65a')
  }
  c.restore();return
 }
 if(w.sand){
  if(!w.group.visible)return
  c.save()
  const show=w.index||w.born===undefined?1:clamp((t-w.born)*5)
  c.globalAlpha=show*(w.dying?1-clamp((t-w.dead-.15)/.48):1)
  oval(c,cx+.22*u,y+.051*u,u*(w.width*.63+.36),.138*u,'#55260090')
  for(const g of w.letters){
   const b=glyphW(g.char)*u*.5,x=cx+g.x*u
   oval(c,x+.32*u,y+.022*u,b*1.83,u*.086,'#241300aa',.078)
   oval(c,x,y+.012*u,b*1.27,u*.061,'#311400df')
  }
  c.restore();return
 }
 if(w.dying){
  if(t-w.dead>.68)return
  c.save();c.globalAlpha=1-clamp((t-w.dead-.28)/.4)
  for(const g of w.letters){
   for(const p of g.pieces){
    let v=p.mesh.position
    const a=clamp(1.05-v.y*.75)
    if(a>.08)oval(c,cx+(v.x+g.x+.31*(v.y+.52))*u,y+v.z*u*.073,u*p.size.x*.97,u*.052,'rgba(24,12,8,'+.66*a+')')
   }
  }
  c.restore();return
 }
 c.save()
 c.globalAlpha=clamp(1-w.group.position.y*2)
 oval(c,cx,baseline,u*w.width*.65,.113*u,'#261e1960')
 for(let g of w.letters){
  const x=cx+g.x*u,b=glyphW(g.char)*u*.5
  c.save()
  c.translate(x,y)
  const dx=.86*u+g.x*.074*u,dy=(.084+.018*g.x)*u
  let grad=c.createLinearGradient(-b*.9,0,dx+b*.91,dy)
  grad.addColorStop(0,'#1d19196a');grad.addColorStop(.44,'#1c1817aa');grad.addColorStop(.69,'#1e181685');grad.addColorStop(1,'#24141000')
  c.fillStyle=grad;c.beginPath();c.moveTo(-b,0);c.lineTo(-b+u*.14,-u*.043);c.lineTo(b-u*.032,-u*.035)
  c.lineTo(b+dx,dy-.044*u);c.lineTo(dx+b,dy);c.lineTo(dx-b,dy+.004*u);c.closePath();c.fill()
  c.restore()
  oval(c,x+u*.22,y+.022*u,b*1.55,u*.071,'#1c151367',.081)
  oval(c,x,y-.008*u,b*1.43,.052*u,'#160f0cce')
  oval(c,x,y,b*.97,.017*u,'#100d0ae6')
 }
 c.restore()
}
function polygon(c,pts,fill,stroke,width){
 c.beginPath()
 for(let p of pts)c.lineTo(p[0],p[1])
 c.closePath()
 if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 if(fill){c.fillStyle=fill;c.fill()}
}
function wordsFX(c,str,x,y,s,fill,line,w,font='Black',angle=0,slant=0){
 c.save();c.translate(x,y);c.rotate(angle);c.transform(1,0,slant,1,0,0)
 c.font=s+'px '+font;c.textAlign='center';c.textBaseline='middle'
 c.lineJoin='round'
 if(w){c.lineWidth=w;c.strokeStyle=line;c.strokeText(str,0,0)}
 c.fillStyle=fill;c.fillText(str,0,0);c.restore()
}
function ellipse(c,x,y,w,h,stroke,lw){
 c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()
}
function star(c,b,r){
 c.save()
 c.lineJoin='miter';c.miterLimit=4
 const v=b.star.map((len,i)=>[Math.cos(i*TAU/26)*len*r,Math.sin(i*TAU/26)*len*r])
 polygon(c,v,fire[season],'#281010',.072*r)
 polygon(c,v.map(([x,y])=>[x*.62,y*.62]),'#fffaf3')
 c.restore()
}
function behind(){
 const c=bg,u=unit
 for(const b of bursts){
  const a=t-b.t,f=clamp(a/b.life)
  if(b.type==='streak'){
   c.save();c.globalAlpha=clamp((1-f)*3)
   const size=u*(.68+.54*ease(f*4)+.14*f)
   wordsFX(c,'x'+b.count,cx,baseline-.7*u,size,'#ffe9db','#1f1411',size*.234,'Heavy',-.15,-.21)
   wordsFX(c,'x'+b.count,cx,baseline-.7*u,size,fire[season],'#fff9f0',size*.107,'Heavy',-.15,-.21);c.restore()
  }
  if(b.type!=='shot'||!b.hit||effects(b.season))continue
  const p=a-.083,x=cx+b.x*u,y=baseline-b.y*u
  const r=clamp(p/.33),d=clamp(p/.178)
  if(r<1){
   c.save()
   c.globalAlpha=1-r
   let radius=(.098+ease(r)*1.61)*u
   ellipse(c,x,baseline+u*.028,radius,radius*.076,fire[season],u*(.067-.065*r))
   if(b.final){
    ellipse(c,cx,baseline+u*.015,3.8*u*ease(r),.28*u*ease(r),fire[season],u*(1-r)*.045)
    ellipse(c,cx,baseline+u*.015,4.4*u*ease(r),.32*u*ease(r),fire[season],u*.007)
   }
   c.restore()
  }
  if(d<1){
   c.save();c.translate(b.final?cx:x,b.final?baseline-.31*u:y)
   let radius=(b.final?1.06:.84)*u*(.54+.51*Math.sin(Math.pow(d,.73)*PI))
   c.globalAlpha=clamp((1-d)*2.8)
   oval(c,0,0,radius*1.49,radius*1.49,fire[season]+'cb')
   star(c,b,radius)
   c.restore()
  }
  if(b.final&&p<.243){
   let d=p/.243
   c.save();c.translate(cx,baseline-u*.37);c.globalAlpha=.72*(1-d)
   for(let i=0;i<36;i++){
    const [a,len]=b.angles[i%b.angles.length]
    c.save();c.rotate(i*TAU/36+a*.06)
    const gap=u*(1.9+len*.5+d*.91),r=.012*u*len
    polygon(c,[[gap,0],[S,r],[S,-r]],i%4?'#23150f':fire[season])
    c.restore()
   }
   c.restore()
  }
 }
}
function streaks(c,b,a){
 const u=unit
 let x=cx+b.x*u,y=baseline-b.y*u
 const final=b.final
 const key=b.key
 if(a<.254){
  const r=clamp(a/.254)
  c.save();c.globalAlpha=1-r
  ellipse(c,key.sx,key.sy,key.w*(.18+1.24*ease(r)),key.h*(.16+1.18*ease(r)),fire[season],u*(1-r)*.032)
  for(let [vx,vy,f] of b.bite){
   c.save();c.translate(key.sx+vx*u*r*.91,key.sy-vy*u*r*.83+u*r*r*.24)
   c.rotate(f*6*r);c.fillStyle=fire[season];c.fillRect(0,0,u*.027*f,u*.026*f);c.restore()
  }
  c.restore()
 }
 if(a<.094){
  let f=clamp(a/.094)
  let dx=x-key.sx,dy=y-key.sy
  let px=key.sx+dx*f,py=key.sy+dy*f-Math.sin(PI*f)*u*.14
  c.save();c.translate(px,py)
  c.rotate(Math.atan2(py-key.sy,px-key.sx))
  const length=Math.min(Math.hypot(py-key.sy,px-key.sx),1.36*u)
  let w=.108*u
  polygon(c,[[-length,0],[0,w],[0,-w]],fire[season],'#42190e',.019*u)
  polygon(c,[[-length*.97,0],[0,w*.45],[0,-w*.45]],'#fff9e9')
  c.restore()
  wordsFX(c,b.ch,px,py,u*(.45+.16*f),fire[season],'#35130c',u*.028,'Heavy',-.11)
  return
 }
 if(effects(b.season)){
  const f=clamp((a-.084)/.54)
  if(f<1&&!final){
   c.save();c.globalAlpha=.87*clamp((1-f)*1.8)
   wordsFX(c,'+'+b.plus,x,baseline-u*(b.word.scale+.055+.26*ease(f)),u*.15,b.season?'#ffecb3':'#ecfeff',b.season?'#693308':'#143a6d',u*.022)
   c.restore()
  }
  return
 }
 const p=a-.083,r=clamp(p/.305)
 if(r<1){
  c.save();c.globalAlpha=clamp((1-r)*1.8)
  for(let [angle,length,w] of b.angles){
   const sx=final?cx:x,sy=final?baseline-.362*u:y
   const v=u*(.26+.93*ease(r))*length*(final?1.59:1)
   const l=u*(.144+.083*length)*(1-r),h=.015*u*(1-r*.72)*w
   spark(c,b.season,sx+Math.cos(angle)*v,sy+Math.sin(angle)*v,angle,l,h)
  }
  c.restore()
 }
 if(final&&p<.45){
  const d=p/.45
  c.save();c.translate(key.sx+(key.sx<cx?1:-1)*d*u*.61,key.sy+u*(2.25*d*d-.72*d));c.rotate(d*1.01-.18)
  c.fillStyle=base[b.season];c.fillRect(-.151*u,-.122*u,.325*u,.286*u)
  c.fillStyle=ink[b.season];c.fillRect(-.14*u,-.14*u,.302*u,.271*u)
  wordsFX(c,b.ch,0,0,u*.224,'#fffaf6')
  c.restore()
 }

 let n=0
 for(let i=bursts.length-1;i>=0;i--){
  const other=bursts[i]
  if(other===b)break
  if(other.type!=='shot'||!other.hit)continue
  if(other.word!==b.word||++n>1||Math.abs((other.final?1.19:other.x)-(final?1.19:b.x))<.96||other.t===b.t)return
 }
 const d=clamp(p/.54)
 if(d===1)return
 c.save()
 c.globalAlpha=clamp((1-d)*2.8)
 const size=u*(final?.241:.207)*(1+.18*Math.sin(Math.min(d*7,1)*PI))
 let px=final?cx+Math.min(1.19*u,W*.31):x
 px=Math.max(W*.121,Math.min(W*.869,px))
 let ty=baseline-u*(b.word.scale+.082+.205*ease(d))
 if(Math.abs(px-cx)<.67*u&&!phone)ty+=u*.16
 wordsFX(c,'+'+b.plus,px,ty,size,fire[season],'#180e0c',size*.142)
 if(final){
  c.shadowColor=fire[b.season];c.shadowBlur=Math.min(12,u*D*.024)
  const f=(.69+.38*ease(d*7)-d*.2)
  wordsFX(c,b.caption,W*(.5+b.side*(phone?.329:.36)),baseline-u*(.34+.24*d),u*(phone?.32:.42)*f,'#fff9ef',base[b.season],.015*u,'Heavy',-.21,-.19)
 }
 c.restore()
}
function foreground(){
 const c=fx,u=unit
 for(let k of board.keys){
  let pow=k.heat*.67+(k.ch===live.str[live.index]?.45:0)
  if(pow<.001)continue
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=clamp(pow)
  oval(c,k.sx,k.sy,k.w*.89,k.h*1.18,fire[season]+'8e')
  c.restore()
 }
 for(let b of bursts){
  const a=t-b.t,f=clamp(a/b.life)
  if(b.type==='shot'){streaks(c,b,a);continue}
  c.save()
  if(b.type==='dust'){
   c.translate(cx+u*(b.x+.4*(b.seed-.5)*f),baseline-u*.09*ease(f))
   c.globalAlpha=clamp((1-f)*2)*.94
   c.beginPath()
   for(let [x,y,r] of b.clouds){
    const xx=u*x*ease(f*2),yy=-y*u*f,rr=r*u*(1-f*f)*b.size
    c.moveTo(xx+rr,yy);c.arc(xx,yy,rr,0,TAU)
   }
   c.lineWidth=.014*u;c.strokeStyle='#211817';c.stroke()
   c.fillStyle=night>.5?'#a5827f':'#e9dfd4';c.fill()
   c.translate(0,-.013*u)
   c.globalAlpha*=.57
   c.fillStyle=night>.5?'#dfbab1':'#fff9ec';c.fill()
  }else if(b.type==='miss'){
   c.globalAlpha=1-f
   ellipse(c,b.key.sx,b.key.sy,b.key.w*1.3*ease(f*2),b.key.h*1.28*ease(f*2),'#fff9f0',.016*u*(1-f))
   if(b.count>0)wordsFX(c,'x'+b.count,W*.122,baseline+u*(f*f*.38-.43),u*.38,'#73706e','#1a1514',.042*u,'Heavy',-.21-.46*f,-.2)
  }else if(b.type==='level'){
   c.globalAlpha=clamp((1-f)*3)
   wordsFX(c,'LEVEL '+String(b.level).padStart(2,'0'),cx,H*.21,u*.258,fire[season],'#170f0b',.025*u,'Heavy',-.048,-.13)
  }
  c.restore()
 }
 drawSeasonSprites(c,true)
 for(let p of confetti){
  const a=t-p.t
  c.save();c.translate(cx+(p.x+p.vx*a)*u,baseline-(p.y+p.vy*a-3.84*a*a)*u)
  c.rotate(p.angle+p.v*a);c.globalAlpha=clamp(2.4-1.6*a)
  if(p.tile){
   c.scale(.68+.32*Math.cos(a*p.v*2),1)
   c.drawImage(p.tile,-u*.057,-u*.057,u*.114,u*.114)
  }else{
   c.fillStyle=p.col;c.fillRect(-u*.019,-u*.038,u*.048*Math.cos(a*p.v*2),u*.074)
  }
  c.restore()
 }
 if(flash>0||missPulse>0){
  c.save();c.globalAlpha=(reduced?.12:.51)*Math.max(flash,missPulse)
  c.fillStyle=flash>missPulse?fire[season]:'#ffddd9';c.fillRect(0,0,W,H);c.restore()
 }
}
function render(){
 fx.clearRect(0,0,W,H)
 background()
 if(preview){
  live.group.visible=false;for(let w of old)w.group.visible=false
  shadow(preview)
 }else{
  for(let w of old)shadow(w)
  shadow(live)
 }
 behind()
 renderer.clear();renderer.render(stage,cam);renderer.clearDepth();renderer.render(board.scene,board.camera)
 foreground()
 let sh=reduced?0:shake*shake,x=sh*Math.sin(t*173)*unit*.036,y=sh*Math.cos(t*149)*unit*.035
 for(let el of [bg.canvas,fx.canvas,renderer.domElement])el.style.transform=sh>0?'translate('+x+'px,'+y+'px) scale('+(1+.037*sh)+')':''
}
function loop(ms){
 requestAnimationFrame(loop)
 const elapsed=ms-lastTime
 lastTime=ms
 if(paused||document.hidden)return
 const busy=preview||(live.sand&&t-live.born<.4)||finishes.length||bursts.length||confetti.length||old.length||Math.abs(tone-Math.min(5,Math.floor(combo/10)))>.002
 if(!busy&&ms-lastPaint<32)return
 if(busy&&elapsed>30&&elapsed<140)slowFrames++
 else if(busy&&elapsed>0)slowFrames=Math.max(0,slowFrames-.59)
 if(!effects()&&slowFrames>23&&D>1.14&&!old.length&&kick===0){
   pixelCap=Math.max(1,D*.78)
   slowFrames=0;resize()
 }
 let dt=Math.max(0,Math.min(.083,(ms-lastPaint)*.001))
 lastPaint=ms
 update(dt)
 if(preview){
  moveWord(preview,dt)
  countFrames(ms)
  if(t-preview.dead>=(effects()?.life??pollen.life))stopPreview()
 }
 render()
}
let hintTimeout
function notify(msg){
 clearTimeout(hintTimeout)
 $('toast').textContent=msg
 $('toast').style.opacity='1'
 hintTimeout=setTimeout(()=>$('toast').style.opacity='0',1150)
}
function drawGravity(){
 for(const [i,square] of [...$('blocks').children].entries())square.className=i>=gravity?'off':''
 $('help').textContent='Сила тяжести · '+gravity+' / 3'
}
function changeGravity(){
 gravity=gravity%3+1
 drawGravity()
 if(!paused)notify('Гравитация  '+gravity+' / 3')
 play('key',.75+gravity*.12,.58)
}
function pause(value,choose=false){
 if(won&&!value)return
 paused=value;silence(value||document.hidden)
 $('panel').hidden=!value
 $('hud').inert=value
 if(value){
  remember()
  $('heading').textContent=won?'ЧЕТЫРЕ СЕЗОНА':choose?'ВЫБОР СЕЗОНА':'ПАУЗА'
  $('panel').setAttribute('aria-label',$('heading').textContent)
  $('resume').hidden=won
  $('showEffects').hidden=won
  $('reset').textContent=won?'Сыграть ещё':'Начать заново'
  $('tip').textContent=won?'Все 452 слова собраны. Год пройден!':'Печатай большое слово слева направо. Для смены сезона нажми 1–4.'
  const done=progress.reduce((a,b)=>a+b,0)
  ;[...$('seasons').children].forEach((el,i)=>{
   el.disabled=progress[i]===length
   el.setAttribute('aria-pressed',String(season===i&&!won))
   el.querySelector('small').textContent=el.disabled?'✓ Пройдено':progress[i]+' / '+length
  })
  $('stats').innerHTML=score+' '+pointsWord(score)+' &nbsp;·&nbsp; Слов '+done+' &nbsp;·&nbsp; Лучшая серия '+streakBest+'<br>Точность '+Math.round(correct/Math.max(1,correct+misses)*100)+'% &nbsp;·&nbsp; Рекорд '+Math.max(score,best)
 }else{
   hover=null;lastPaint=lastTime=performance.now()
   document.activeElement?.blur()
 }
}
function pointsWord(s){
 if(s%100>10&&s%100<15)return 'очков'
 return s%10===1?'очко':s%10>=2&&s%10<=4?'очка':'очков'
}
function stopPreview(){
 if(preview){
  dispose(preview);preview=null
  live.group.visible=true
  for(const w of old)w.group.visible=true
 }
 for(const button of $('demos').children)button.setAttribute('aria-pressed','false')
}
function closeLab(){
 labOpen=false;stopPreview()
 $('lab').hidden=true;$('hud').inert=false
 document.activeElement?.blur()
}
function countFrames(now){
 const v=preview
 if(v.startMS===undefined){v.startMS=now;v.frames=0;return}
 const ms=now-v.startMS
 if(ms>0&&ms<=1240){
  v.frames++
  if(v.frames%9===0||ms>1190)$('readout').textContent=effectNames()[v.effectId]+' · '+Math.round(v.frames*1000/ms)+' FPS'
 }
}
function demo(i){
 stopPreview()
 preview=newWord(live.str)
 preview.effectId=i
 if(effects())effects().breakApart(preview,t,i)
 else{
  const [move,kinds]=events[season][i]
  explode(preview,i)
  preview.scatter=scatter({move,kinds:kinds.split(' ')},preview.width*preview.scale,reduced)
 }
 $('readout').textContent=effectNames()[i]
 $('demos').children[i].setAttribute('aria-pressed','true')
 finishSound(events[season][i][2])
}
function effectNames(){
 return effects()?.names??pollen.names[season]
}
function setupLab(){
 $('showEffects').onclick=()=>{
  if(won)return
  pause(false)
  $('lab').hidden=false;labOpen=true;$('hud').inert=true
  $('readout').textContent=''
  $('demos').firstElementChild.focus({preventScroll:true})
 }
 $('labClose').onclick=closeLab
}
function configureLab(){
 $('labTitle').querySelector('strong').textContent=labels[season]
 $('demos').replaceChildren()
 for(const [i,name] of effectNames().entries()){
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>demo(i)
  $('demos').append(b)
 }
}
function bind(){
 setupLab()
 $('pause').onclick=()=>pause(true)
 $('resume').onclick=()=>pause(false)
 $('reset').onclick=()=>{reset();pause(false)}
 $('sound').onclick=()=>{
  const on=toggle()
  $('waves').style.display=on?'':'none'
  $('muted').style.display=on?'none':''
  $('sound').title=on?'Выключить звук':'Включить звук'
  $('sound').setAttribute('aria-pressed',String(on))
 }
 $('gravity').onclick=changeGravity
 $('help').onclick=changeGravity
 $('screen').hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled)
 $('screen').onclick=async()=>{
  try{
   if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
   else await (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen).call(document.documentElement)
  }catch{notify('Открой игру в отдельном окне браузера')}
 }
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
  if(labOpen){
   if(e.code==='Escape'){e.preventDefault();closeLab()}
   if(e.code==='Tab'){
    const buttons=[...$('lab').querySelectorAll('button')]
    const k=buttons.indexOf(document.activeElement)
    e.preventDefault();buttons[k<0?0:(k+buttons.length+(e.shiftKey?-1:1))%buttons.length].focus()
   }
   return
  }
  if(/^Digit[1-4]$/.test(e.code)){selectSeason(+e.code.slice(-1)-1);return}
  if(e.code==='Escape'||e.code==='Space'||(paused&&e.code==='Enter'&&document.activeElement?.tagName!=='BUTTON')){
   e.preventDefault();pause(!paused);return
  }
  if(paused)return
  const code=/^Key[A-Z]$/.test(e.code)?e.code.slice(3):/^[A-Za-z]$/.test(e.key)?e.key.toUpperCase():''
  if(code){e.preventDefault();keypress(code)}
 })
 const layer=$('front')
 layer.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||paused||labOpen)return
  hover=board.keyAt(e.clientX,e.clientY)
  layer.style.cursor=hover?'pointer':'default'
 })
 layer.addEventListener('pointerleave',()=>{hover=null})
 layer.addEventListener('pointerdown',e=>{
  if(labOpen){closeLab();return}
  if(paused||e.button!==0)return
  e.preventDefault()
  const k=board.keyAt(e.clientX,e.clientY)
  if(!k)return
  if(k.ch===' '){pause(true);return}
  if(k.ch==='↑'){changeGravity();return}
  if(k.ch==='←'){pause(true);return}
  keypress(k.ch)
 })
 document.addEventListener('visibilitychange',()=>{
   silence(document.hidden||paused)
   if(document.hidden)remember()
   if(!document.hidden){lastPaint=lastTime=performance.now();if(preview)preview.startMS=undefined}
 })
 window.addEventListener('pagehide',remember)
}

async function start(){
 await Promise.all(['Black','Heavy'].map(f=>document.fonts.load('36px '+f)))
 await Promise.all(landscapes.map(p=>p.decode()))
 warmAudio()
 board.init();resize();setupMenu()
 try{best=Number(localStorage.getItem('gravityBest'))||0}catch{}
 reset(true)
 window.addEventListener('resize',()=>{resize();render()})
 bind()
 update(0);render()
 document.body.dataset.ready='true'
 const warmup=()=>{
  const pending=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
  function next(){
   if(!pending.length)return
   const ch=pending.shift();prepare(ch);ice.prepare(ch);sand.prepare(ch)
   if(window.requestIdleCallback)requestIdleCallback(next);else setTimeout(next,24)
  }
  next()
 }
 if('requestIdleCallback' in window)window.requestIdleCallback(warmup);else setTimeout(warmup,450)
 requestAnimationFrame(loop)
}
start()
