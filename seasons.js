import winter from './art/winter.jpg'
import spring from './art/spring.jpg'
import summer from './art/summer.jpg'
import autumn from './art/autumn.jpg'

const pictures=[winter,spring,summer,autumn]
export const landscapes=pictures.map(src=>{let img=new Image();img.src=src;return img})
export const labels=['Зима','Весна','Лето','Осень']
export const ink=['#146bec','#e22d7a','#007fa9','#d24407']
export const fire=['#159fff','#ff428b','#04c4e7','#ff5808']
export const light=['#cbfaff','#ffdfef','#c6ffff','#ffe18d']
export const base=['#263d6e','#5b3048','#0f4054','#59291b']
export const palettes=[
 ['#ebffff','#bcedff','#6ecafe','#3c88ed'],
 ['#fff0f8','#ffb9cf','#fa7aa2','#a5d048'],
 ['#fff9ab','#1dcaec','#ddffff','#ffad25'],
 ['#ffcc2b','#ef4d0d','#fd8b16','#bd240e']
]
// Motion, particles, and audio cue for each finishing strike.
export const events=[
 [
 ['shatter','','fracture'],['avalanche','','avalanche'],
 ['blizzard','','blizzard'],['aurora','','aurora'],
 ['spires','','spires'],['snowstar','','snowstar']
 ],
 [
 ['wind','green petal green bud','rustle'],['spiral','petal bloom petal','bloom'],
 ['rise','butterfly petal bud','birds'],['fan','rain green bloom','springrain'],
 ['halo','bloom petal twinkle','blossom'],['plume','bud green butterfly petal','grove']
 ],
 [
 ['blast','','blast'],['wind','','seabreeze'],['pour','','pour'],
 ['wave','','surf'],['vortex','','vortex'],['gold','','gold']
 ],
 [
 ['fan','maple amber maple red','leaves'],['wind','gold red amber','gust'],
 ['plume','acorn amber maple','acorns'],['spiral','red maple gold','whirl'],
 ['rise','ember amber gold twinkle','fire'],['halo','rain maple red','fallrain']
 ]
]
const TAU=Math.PI*2, rand=(a,b)=>a+(b-a)*Math.random(),choose=a=>a[Math.floor(Math.random()*a.length)]
const sprites=new Map()
const radials={powder:['#faffffdd','#c5e0ffa8','#8cc3ff00'],spray:['#ffffff','#affbff98','#78e7ff00'],snow:['#ffffff','#f9ffffee','#f5ffff00'],ember:['#ffffff','#ffad17ea','#ff650000'],bud:['#fffde6','#ffdc5d','#ff981d00']}
function sprite(name){
 if(sprites.has(name))return sprites.get(name)
 let el=document.createElement('canvas');el.width=el.height=128
 let c=el.getContext('2d')
 c.translate(64,64);c.lineJoin='round';c.lineCap='round'
 function path(d,col,edge='',width=2){
  let p=new Path2D(d)
  if(col){c.fillStyle=col;c.fill(p)}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p)}
 }
 function circle(x,y,r,col,edge='',width=1.6){
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill()
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
 }
 const grad=(...cols)=>{let g=c.createLinearGradient(-24,-48,32,49);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
 if(radials[name]){
  let g=c.createRadialGradient(0,0,0,0,0,64)
  radials[name].forEach((v,i)=>g.addColorStop(i*.5,v));circle(0,0,64,g)
 }else if(name==='flake'){
  for(let i=0;i<6;i++){
   let d='M0 0 L0 -53 M0 -22 L-17 -35 M0 -22 L17 -35 M0 -37 L-10 -46 M0 -37 L10 -46'
   path(d,null,'#75b9edaa',8);path(d,null,'#ffffff',4.6);c.rotate(TAU/6)
  }
  circle(0,0,7,'white')
 }else if(name==='ice'){
  path('M-34 -8 L-10 -56 L35 -22 L9 55 L-25 34 Z',grad('#efffff','#5ac4ff','#397cc8'),'#ffffff',4)
  path('M-34 -8 L-10 -56 L4 14 Z M35 -22 L4 14 L9 55 Z','#ebffff')
  path('M-25 34 L4 14 L9 55 Z','#2179bd')
 }else if(name==='green'||name==='gold'){
  path('M-30 37 Q-61 -17 42 -50 Q51 28 -30 37',name==='green'?grad('#ddff88','#97d745','#20824f'):grad('#fff278','#fcb515','#e55206'),'#6936004d')
  path('M-37 47 Q-21 7 28 -33 M-12 8 L-16 -9 M4 -9 L22 -6',null,'#feffab',2.4)
 }else if(['maple','red','amber'].includes(name)){
  const colors=name==='red'?['#ff9743','#ec330b','#97121a']:name==='amber'?['#fff17a','#ffad03','#de5407']:['#ffc23d','#ff6a0a','#b11c04']
  path('M-1 35 L-34 40 L-31 29 L-56 12 L-47 7 L-50 -7 L-28 -4 L-34 -31 L-17 -19 L-15 -39 L-9 -34 L0 -58 L12 -32 L19 -37 L18 -14 L36 -28 L30 -3 L51 -10 L48 6 L57 13 L30 28 L34 39 L3 35 Z',grad(...colors),'#97300e92',2)
  path('M0 35 L0 -51 L-10 -8 L-39 9 L-13 12 Z','#9e21052e')
  path('M5 57 Q-1 40 0 -43 M1 26 L-37 6 M2 23 L39 4 M0 11 L24 -14 M0 9 L-23 -13',null,'#ffd56d',2.3)
 }else if(name==='acorn'){
  path('M-28 -6 Q-37 31 0 49 Q37 31 28 -6',grad('#ffed96','#d78022','#964013'),'#823219')
  path('M-37 -7 Q-36 -43 0 -38 Q36 -43 37 -7 Q10 8 -37 -7','#793a13','#512615',3)
  path('M0 -34 Q2 -51 13 -54',null,'#60341d',6)
  path('M-19 6 Q-20 19 -12 23',null,'#ffe19a',4)
 }else if(name==='bubble'){
  circle(0,0,48,grad('#efffff98','#79f3ff18','#43d4ffba'),'#faffffd9',3.2)
  path('M-36 -10 Q-34 -28 -15 -33 M8 38 Q23 34 31 24',null,'white',5)
  circle(6,-33,4,'white')
 }else if(name==='rain'||name==='drop'){
  path('M0 -53 C-10 -28 -37 1 -33 17 C-22 60 33 46 32 11 Q25 -9 0 -53',grad('#bafaff','#4ad5ff','#097bbb'),'#fff',3)
  path('M-17 1 Q-26 14 -16 22',null,'white',6)
 }else if(name==='bloom'||name==='petal'){
  const single=name==='petal'
  if(single){c.translate(-15,42);c.rotate(.35);c.scale(1.85,1.9)}
  for(let i=0;i<(single?1:5);i++){
   path('M0 3 C-32 -19 -23 -59 -5 -52 L0 -45 L7 -52 C29 -48 27 -12 0 3',grad('#fff6fe','#ff91b6','#ee4075'),'#e9508575',1.7)
   path('M-2 -6 L-8 -25 M3 -5 L8 -28',null,'#fff6',1.6)
   c.rotate(TAU/5)
  }
  if(!single)circle(0,0,10,'#ffc347','#fff',3)
 }else if(name==='butterfly'){
  for(let s=0;s<2;s++){
   c.scale(-1,1)
   path('M0 0 C19 -50 61 -58 51 -13 Q46 6 26 7 C52 47 10 54 0 17 Z',grad('#8038cf','#ff74bc','#ffd87d'),'#492450',4)
   circle(35,-21,6,'#ffe8ae');circle(22,21,4,'#fff')
  }
  path('M0 -14 L0 21 M0 -11 L8 -25 M0 -11 L-8 -25',null,'#3b1a3a',5)
 }else if(name==='shell'){
  path('M-10 42 Q-82 -12 -36 -32 Q-26 -45 -11 -41 Q0 -53 15 -40 Q37 -45 43 -28 Q72 -6 9 42 Z',grad('#fff7ab','#ffb180','#ff7048'),'#f9ffff',3)
  for(let x=-32;x<40;x+=16)path('M0 36 L'+x+' -28',null,'#fffae0',3)
 }else if(name==='starfish'||name==='star'||name==='twinkle'||name==='sun'){
  let count=name==='twinkle'?4:name==='sun'?10:5
  c.beginPath()
  for(let i=0;i<count*2;i++){let a=TAU*i/(count*2)-Math.PI/2,r=i%2?(count===4?10:count===10?29:22):52;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
  c.closePath();c.fillStyle=name==='twinkle'?'white':grad('#fff8a5','#ffbd0b',name==='starfish'?'#f13304':'#ff7519');c.fill();c.strokeStyle='#fffcde';c.lineWidth=3;c.stroke()
  if(name==='sun')circle(0,0,27,'#ffe869')
  if(name==='starfish')for(let i=0;i<5;i++){circle(0,-29,3,'#fff');circle(0,-15,3,'#fff');c.rotate(TAU/5)}
 }
 sprites.set(name,el);return el
}
const counts=[67,31,24,30]
const floaters=[['snow','flake','snow','snow'],['petal','petal','green','bud'],['twinkle','bubble','spray'],['red','gold','amber','maple']]
const clouds=['powder','spray','bud','ember','snow']
const cacheSpark=[]
function sparks(i){
 // Bake the glow once per palette. Canvas shadowBlur per spark stalls the GPU.
 const tile=document.createElement('canvas');tile.width=192;tile.height=96
 const c=tile.getContext('2d');c.translate(88,48)
 const p=new Path2D('M-62 0 L-26 7 L79 0 L-26 -7 Z')
 c.shadowColor=fire[i];c.shadowBlur=15;c.lineWidth=4;c.strokeStyle=fire[i];c.stroke(p)
 c.fillStyle='#fffef6';c.fill(p)
 return tile
}
export function prepareSeason(i){
 if(!cacheSpark[i])cacheSpark[i]=sparks(i)
 for(const name of floaters[i])sprite(name)
 for(const [,names] of events[i])if(names)for(const name of names.split(' '))sprite(name)
}
export function spark(c,i,x,y,angle,l,h){
 c.save();c.translate(x,y);c.rotate(angle)
 c.drawImage(cacheSpark[i],-.74*l,-3.3*h,l*1.63,h*6.6);c.restore()
}
const wrap=x=>x-Math.floor(x)
export function weather(c,i,time,w,h,u,reduce){
 if(reduce)return
 c.save()
 const t=time*.105
 for(let j=1;j<=counts[i];j++){
  const seed=Math.sin(j*16.442)*249,delta=wrap(seed*11.47),r=wrap(seed)
  const name=floaters[i][j%floaters[i].length]
  let f=wrap(seed*8.46+t*(.4+delta*.72))
  let x=w*wrap(seed*.17+t*.124+.032*Math.sin(t*7+seed)),y=h*(.66*f-.022)
  let size=u*(.035+r*.095)
  if(i===2){
   if(name==='twinkle'){y=h*(.47+.125*r);size*=.76}
   else y=h*(.6-.42*f)
  }else if(i===0&&name==='snow')size*=.39
  c.save()
  c.globalAlpha=Math.min(1,f*9,(1-f)*9)*(.46+.48*r)*(i===2?.52+.46*Math.cos(t*22+seed):1)
  c.translate(x,y);c.rotate(t*(delta+.57)*4+seed)
  if(i%2)c.scale(.75+.25*Math.sin(t*22+seed),1)
  c.drawImage(sprite(name),-size/2,-size/2,size,size)
  c.restore()
 }
 c.restore()
}
const bags=events.map(()=>[]),last=events.map(()=>-1)
export function resetFinishes(){
 for(let i=0;i<events.length;i++){bags[i].length=0;last[i]=-1}
}
const accents=[['flake','ice'],['green','bloom'],['starfish','bubble'],['maple','amber']]
export function accent(i,j){return sprite(accents[i][j%2])}
export function nextFinish(i){
 const pool=bags[i]
 if(!pool.length){
  for(let j=0;j<events[i].length;j++)pool.push(j)
  for(let j=pool.length-1;j>0;j--){
   const k=Math.floor(Math.random()*(j+1));[pool[j],pool[k]]=[pool[k],pool[j]]
  }
  if(last[i]===-1)pool.push(...pool.splice(pool.indexOf(0),1))
  else if(last[i]===pool.at(-1))pool.push(pool.shift())
 }
 const id=pool.pop();last[i]=id
 const [move,kinds,sound]=events[i][id]
 return {id,move,kinds:kinds.split(' '),sound,i}
}
export function scatter(effect,width,reduce){
 const {move,kinds}=effect
 const out=[]
 const count=reduce?14:move==='plume'?85:54
 for(let j=0;j<count;j++){
  const name=choose(kinds),fine=clouds.includes(name),a=TAU*j/count+rand(-.16,.16)
  const side=Math.cos(a)<0?-1:1,depth=Math.random()
  const speed=rand(1.3,4.2),spin=rand(1.8,7.3)*side
  const p={name,a,spin,depth,speed,side,x:rand(-.42,.42)*width,y:rand(.06,.68),vx:Math.cos(a)*speed,vy:rand(.7,3.8),g:rand(4,8),delay:rand(0,.098),life:rand(.66,1.37),size:(.072+depth*.168)*(fine?1.7:1)}
  if(name==='powder'||name==='spray'){p.size*=1.83;p.life*=.72}
  if(name==='snow'||name==='ember')p.size*=.32
  if(name==='bud')p.size*=.43
  if(move==='plume'){p.y=.04;p.vx*=1.28;p.vy*=1.16}
  if(move==='rise'){p.vy=rand(.8,2.25);p.g=.32;p.vx*=.67;p.delay*=2.6}
  if(move==='wind'){p.vx=rand(1.45,4.92);p.x-=.8;p.g=3;p.vy*=.65}
  if(move==='fan'){p.vx=rand(1.4,4.95)*side;p.vy*=1.06}
  if(name==='rain'){p.g=10;p.vy*=.84}
  if(reduce){p.size*=.77;p.life*=.65;p.vx*=.63;p.vy*=.55}
  out.push(p)
 }
 effect.particles=out
 return effect
}
export function drawFinish(c,e,a,x,y,u,front){
 const {move,particles}=e
 if(a<0||a>1.65)return
 c.save()
 if(move==='cracks'&&!front&&a<.62){
  c.save();c.translate(x,y);c.scale(1,.17)
  c.globalAlpha=1-a/.62;c.strokeStyle='#fafcff';c.lineWidth=.016*u
  for(let j=0;j<13;j++){
   c.beginPath();c.moveTo(0,0)
   let r=Math.min(a*6,1)*u*(1.9+.74*Math.cos(j*2.7))
   for(let z=1;z<=9;z++)c.lineTo(r*z/9,r*.046*Math.sin(z*1.8+j))
   c.stroke();c.rotate(TAU/13)
  }c.restore()
 }
 for(let p of particles){
  if((p.depth>.51)!==front)continue
  let s=a-p.delay,f=s/p.life
  if(f<0||f>=1)continue
  const scale=p.size*(.74+.45*f),d=u*scale
  let px=p.x+p.vx*s,py=p.y+p.vy*s-p.g*s*s*.5
  if(move==='spiral'||move==='halo'){
   let radius=(.16+1.85*(1-Math.exp(-s*5)))*(.61+.56*p.depth)
   let angle=p.a+(move==='spiral'?s*3.7:0)
   px=radius*Math.cos(angle)*1.44
   py=.32+radius*Math.sin(angle)*.64+(move==='spiral'?.69*s:-.58*s*s)
  }
  if(move==='rise'||move==='wind')px+=Math.sin(s*9+p.a)*s*.36
  const opacity=Math.min(1,16*f,2.5*(1-f))
  c.save()
  c.translate(x+px*u,y-py*u)
  c.rotate(p.a+p.spin*s)
  c.globalAlpha=opacity*(p.name==='powder'||p.name==='spray'?.68:1)
  if(!clouds.includes(p.name))c.scale(Math.max(.12,Math.abs(Math.cos(s*p.spin*1.44+p.a))),1)
  c.drawImage(sprite(p.name),-d/2,-d/2,d,d)
  c.restore()
 }
 c.restore()
}
