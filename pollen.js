import * as T from 'three'
import {glyphCount,samples} from './fields.js'

// Wind-borne pollen and leaf fragments accompany the larger animated sprites.
export const life=1.42
export const names={
 1:['Листва','Цветение','Бабочки','Дождь','Лепестки','Роща'],
 3:['Листопад','Ветер','Жёлуди','Вихрь','Искры','Гроза']
}
const vertexShader=`
uniform float clock,axis,px,autumn,mode,motion;
varying vec4 color;
varying float facing;
vec3 hash(vec3 p){
 p=fract(p*vec3(.1031,.103,.0973));
 p+=dot(p,p.yxz+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
void main(){
 vec3 p=position+vec3(axis,0.,0.);
 vec3 a=hash(81.34*p+.58),b=hash(97.1*a+12.6);
 float t=max(0.,clock-.105*b.x);
 float s=t*(.72+.54*a.x);
 float lift=1.-exp(-3.65*s);
 float angle=6.283185*a.y;
 bool fall=autumn>.5;
 bool drizzle=fall?mode==5.:mode==3.;
 bool fire=fall&&mode==4.;
 bool spiral=fall?mode==3.:mode==1.;
 bool wind=fall?mode==1.:mode==0.;
 bool ring=fall?mode==5.:mode==4.;
 float fold=sin(7.*p.y+axis-4.*s);
 vec3 dir=vec3(cos(angle),sin(angle),b.z-.46);
 vec3 flow=vec3(.0);
 if(wind){
  flow.x=s*(1.9+3.1*b.y)+lift*(.41*fold-.34);
  flow.y=lift*(.54*fold+.91*(a.z-.37))+.18*sin(5.*p.x-8.*s)*lift;
 }else if(spiral||ring){
  float phi=angle+(spiral?s*4.05:.0);
  float r=lift*(.88+.77*a.z);
  vec2 goal=vec2(1.59*cos(phi)*r,.47+.63*r*sin(phi));
  flow.xy=(goal-p.xy)*smoothstep(.0,.32,s);
  flow.y+=spiral?.66*s:-.54*s*s;
 }else if(fire||(!fall&&mode==2.)){
  flow.x=lift*(dir.x*b.x+.24*sin(9.*s+6.*p.x));
  flow.y=s*(.87+1.75*b.y);
 }else{
  flow.xy=dir.xy*lift*(.48+1.49*b.y);
  flow.y+=lift*.75-2.49*s*s;
 }
 if(drizzle&&b.x>.38){
  flow.x+=.51*s;
  flow.y+=.36*lift-3.1*s*s;
 }
 flow.z=lift*(1.16*b.z-.31);
 p+=flow*motion;
 if(p.y<0.)p.y=.015+.055*abs(sin(p.y*8.6))*exp(-s);
 vec3 tint;
 if(fall){
  tint=mix(vec3(.81,.133,.035),vec3(1.,.75,.163),a.z);
  if(fire)tint=mix(vec3(1.,.32,.018),vec3(1.,.96,.68),a.z);
 }else{
  tint=mix(vec3(.99,.31,.60),vec3(1.,.953,.875),a.z);
  if(a.x<(wind?.48:.12))tint=mix(vec3(.37,.72,.084),vec3(.87,.982,.46),b.y);
 }
 if(drizzle&&b.x>.38)tint=mix(vec3(.67,.89,1.),vec3(1.),a.z);
 float f=smoothstep(.0,.065,t)*(1.-smoothstep(.39,1.31,t+.35*b.z));
 if(motion<.5)f*=1.-smoothstep(.12,.45,t);
 float rare=step(.987,a.x);
 facing=abs(cos(angle+s*6.57));
 color=vec4(tint,f*(.18+.28*facing+.47*rare));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 gl_PointSize=clamp(px*(.004+.005*b.y+.011*rare)*4.55/gl_Position.w,1.,15.);
}`
const fragmentShader=`
varying vec4 color;
varying float facing;
void main(){
 vec2 uv=gl_PointCoord*2.-1.;
 uv.x*=1.43-.43*facing;
 gl_FragColor=vec4(color.rgb,color.a*(1.-smoothstep(.23,1.,dot(uv,uv))));
}`

export function create(word,season){
 const u={clock:{value:0},px:{value:1},mode:{value:0},motion:{value:1},autumn:{value:+(season===3)}}
 word.pollen=u
 for(const [i,g] of word.letters.entries()){
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{...u,axis:{value:g.x}},
   transparent:true,depthWrite:false})
  const points=new T.Points(samples(g.char,glyphCount(word.letters.length,i)),mat)
  points.frustumCulled=false;points.visible=false
  word.group.add(points)
  g.motes=points
 }
}
export function update(word,age,unit,reduced){
 const u=word.pollen
 u.clock.value=age
 u.px.value=unit*word.scale
 u.motion.value=reduced?.31:1
 for(const g of word.letters)g.motes.visible=age<life
}
export function dispose(word){
 for(const g of word.letters)g.motes.material.dispose()
}
