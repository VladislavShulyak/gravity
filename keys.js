import * as T from 'three'
import {env} from './letters.js'
export const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,60),keys=[]
const glyphs='QWERTYUIOPASDFGHJKL↑ZXCVBNM,.← '
const rows=['QWERTYUIOP','ASDFGHJKL','↑ZXCVBNM,.←',' ']
let atlas,base,boardW=0,boardH=0
function makeAtlas(){
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=768
 const c=canvas.getContext('2d')
 c.fillStyle='white';c.textAlign='center'
 for(let i=0;i<glyphs.length;i++){
  const ch=glyphs[i],x=192*(i%8)+96,y=192*Math.floor(i/8)+96
  c.font='85px Black'
  if(ch==='↑'||ch==='←'){
    c.save();c.translate(x,y);if(ch==='←')c.rotate(-Math.PI/2)
    c.beginPath();c.moveTo(0,-39);c.lineTo(24,-7);c.lineTo(6,-13);c.lineTo(6,42);c.lineTo(-6,42);c.lineTo(-6,-13);c.lineTo(-24,-7);c.fill();c.restore()
  } else c.fillText(ch,x,y+30)
 }
 const t=new T.CanvasTexture(canvas);t.anisotropy=4;return t
}
const kv=`
varying vec3 N,P,U;varying vec2 tex;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz; U=position;
  N=normalize(mat3(modelMatrix)*normal);
  tex=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const kf=`
varying vec3 N,P,U;varying vec2 tex;
uniform sampler2D atlas;
uniform vec2 cell;
uniform vec3 tint;
uniform float time,night,hint,fire,hover,wide,miss,steel;
uniform vec3 focus;
uniform float aspect;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
 vec3 n=normalize(N);
 vec3 view=normalize(cameraPosition-P);
 float top=smoothstep(.87,.999,n.y);
 float pulse=.85+.15*sin(time*5.0);
 float lit=hint*pulse;
 float v=.111+.027*max(0.,n.y)+.043*max(0.,n.z)+.018*max(0.,n.x);
 float h=clamp(.83+U.y*1.74,.12,1.);
 vec3 col=vec3(1.,.945,.969)*v*h;
 float spec=pow(max(0.,dot(n,normalize(vec3(-.06,.74,.66)))),22.);
 float edge=pow(max(0.,dot(n,normalize(vec3(-.78,.53,.2)))),14.)+pow(max(0.,dot(n,normalize(vec3(.86,.6,.1)))),20.);
 float e=pow(1.-clamp(dot(view,n),0.,1.),4.);
 float glow=exp(-length((P-focus)*vec3(1.7,1.,1.4)));
 if(steel>.5){
   col=vec3(.225,.207,.21)*(.68+.32*n.y);
   col+=vec3(.72,.67,.64)*(spec+edge+.2*e);
 }else{
   col+=(spec*.42+edge*.385+.064*e)*vec3(1.,.98,.97)*h;
   col+=vec3(.045,.037,.033)*exp(-length((P-vec3(-2.,0.,-.7))*.55));
 }
 col*=1.-night*.37;
 col+=tint*glow*.19;
 float rad=length(U.xz);
 col+=(tint*.95+.06)*lit*(.24+.32*exp(-rad*4.5));
 col+=tint*fire*(.55+.33*exp(-rad*2.7));
 col+=vec3(.22,.193,.162)*hover+vec3(.8,.026,.008)*miss;
 if(steel<.5){
   vec2 tc=clamp((tex-.5)*vec2(1.,aspect)+.5,vec2(.02),vec2(.98));
   float label=texture2D(atlas,(cell+tc)/vec2(8.,4.)).a;
   if(wide>.5){
     label=(1.-smoothstep(.007,.017,abs(abs(U.z-.115)-.026)))*(1.-smoothstep(.46,.51,abs(U.x)))*.38;
   }
   col=mix(col,vec3(1.,.986,.951)*(.985-.235*night+lit*.37+fire),label*smoothstep(.93,.99,n.y));
 }
 col+=(hash(gl_FragCoord.xy)-.5)*.014;
 gl_FragColor=vec4(col,1.);
}`
const aspect={value:1},focus={value:new T.Vector3(-3,0,1)}
function keyGeo(w,d,deck=false){
 const rings=deck?[[.015,-.446],[0,-.415],[0,-.293],[.014,-.268],[.032,-.259],[.05,-.256]]:
 [[.02,-.305],[.003,-.288],[0,-.265],[.044,-.066],[.051,-.041],[.064,-.02],[.079,-.008],[.10,0],[.14,.001],[.205,.001],[.275,.001],[.35,.001],[.412,.001]]
 const v=[],idx=[],uv=[],segments=7,per=(segments+1)*4
 for(let j=0;j<rings.length;j++){
  const [offset,h]=rings[j]
  const xw=w/2-offset,zw=d/2-offset,r=Math.min(deck?.055:.087,xw*.87,zw*.87)
  for(let corner=0;corner<4;corner++){
   const sx=corner===0||corner===3?1:-1,sz=corner<2?1:-1
   for(let i=0;i<=segments;i++){
    let a=(corner+i/segments)*Math.PI/2
    let x=sx*(xw-r)+r*Math.cos(a),z=sz*(zw-r)+r*Math.sin(a)
    const dish=deck?0:(x*x/(w*w)*.238+z*z*.033-.043)
    const k=v.length/3,first=j*per,f=first+(k-first+1)%per
    v.push(x,h+dish,z);uv.push(x/.92+.5,.5-z/.96)
    if(j>0)idx.push(k-per,k,f, k-per,f,f-per)
   }
  }
 }
 const cen=v.length/3
 v.push(0,deck?-.256:-.023,0);uv.push(.5,.5)
 for(let i=0;i<per;i++)idx.push(cen,cen-per+(i+1)%per,cen-per+i)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
function make(g,ch,x,z,steel=false){
 const index=glyphs.indexOf(ch)
 const u={tint:env.tint,aspect,atlas:{value:atlas},cell:{value:new T.Vector2(index%8,3-Math.floor(index/8))},time:env.time,night:env.night,focus,
  hint:{value:0},fire:{value:0},miss:{value:0},hover:{value:0},wide:{value:ch===' '?1:0},steel:{value:steel?1:0}}
 const mesh=new T.Mesh(g,new T.ShaderMaterial({vertexShader:kv,fragmentShader:kf,uniforms:u,side:T.DoubleSide}))
 scene.add(mesh);mesh.position.set(x,0,z)
 if(!steel)keys.push({mesh,ch,x,z,u,heat:0,dip:0,red:0,sx:0,sy:0})
 return mesh
}
export function init(){
 atlas=makeAtlas()
 const g=keyGeo(.975,.97)
 rows.forEach((row,i)=>{
  for(let j=0;j<row.length;j++){
   const ch=row[j]
   make(ch===' '?keyGeo(5.48,1.08):g,ch,j-(row.length-1)/2,i-1+(i===3?.091:0))
  }
 })
 base=make(keyGeo(11.21,4.48,true),' ',0,.58,true)
}
function project(x,y,z){
 const p=new T.Vector3(x,y,z).project(camera)
 return [(p.x+1)*boardW/2,(1-p.y)*boardH/2]
}
export let body=[]
export function layout(w,h,phone,ratio){
 boardW=w;boardH=h
 const dist=phone?17:10.75,s=phone?.72:.467
 const magn=phone?.085:.0775
 const mid=phone?.743:.703
 const yScale=phone?.081*h/(magn*w*s):.067*h/(s*magn*w)
 aspect.value=phone?Math.max(.96,.081*h/(magn*w)*.84):Math.max(.73,Math.min(1.37,1.71*h/w))
 const f=dist*magn*w
 camera.position.set(0,dist*s,dist*Math.sqrt(1-s*s))
 camera.lookAt(0,0,0)
 camera.fov=Math.atan(h/(2*f))*360/Math.PI;camera.aspect=w/h
 camera.updateProjectionMatrix()
 camera.projectionMatrix.elements[5]*=yScale
 camera.projectionMatrix.elements[9]=mid*2-1
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 camera.updateMatrixWorld()
 for(const k of keys){
  ;[k.sx,k.sy]=project(k.x,0,k.z)
  const [xa,ya]=project(k.x-(k.ch===' '?2.7:.5),0,k.z-.51)
  const [xb,yb]=project(k.x+(k.ch===' '?2.7:.5),-.11,k.z+.52)
  k.w=(project(k.x+.5,0,k.z)[0]-project(k.x-.5,0,k.z)[0])
  k.h=yb-ya
  k.box=[xa,ya,xb,yb]
 }
 body=[project(-5.56,-.26,-1.63),project(5.56,-.26,-1.63),project(5.56,-.26,2.79),project(-5.56,-.26,2.79)]
}
export function keyAt(x,y){
 let chosen=null,d0=2.1
 for(const k of keys){
  let dx= Math.abs((x-k.sx)/k.w),dy=(y-k.sy)/k.h
  if(k.ch===' ')dx/=5.4
  const d=dx*dx+dy*dy
  if(dx<.59&&dy>-.47&&dy<.68&&d<d0){chosen=k;d0=d}
 }
 return chosen
}
export function press(ch,ok){
 const key=keys.find(k=>k.ch===ch)
 if(key){key.dip=1;if(ok)key.heat=1;else key.red=1}
 return key
}
export function update(dt,letter,hover){
 for(const k of keys){
  const active=k.ch===letter
  if(active)focus.value.copy(k.mesh.position)
  k.u.hint.value=+active
  k.heat=Math.max(0,k.heat-dt*1.43)
  k.u.fire.value=Math.sqrt(k.heat)
  k.red=Math.max(0,k.red-dt*3)
  k.u.miss.value=k.red
  k.dip=Math.max(0,k.dip-dt*6.4)
  k.mesh.position.y=-.157*k.dip*k.dip
  k.u.hover.value+=(+(hover===k)*.4-k.u.hover.value)*Math.min(1,dt*22)
 }
}
