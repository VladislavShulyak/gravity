import * as T from 'three'
import {env,makeGlyph as glyph,geometry} from './letters.js'
import {distanceTexture,grit,samples,bank,glyphCount} from './fields.js'
import {landscapes} from './seasons.js'

export const names=['Раскол','Ледопад','Метель','Сияние','Пики','Снежинка']
export const delay=[.43,.56,.52,.59,.56,.65]
export const life=1.58
function rng(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
const atlas={value:null},mountains={value:null},frame={value:new T.Vector2(1,.765)}
export function viewport(w,h,phone){
 aspect.value=w/h
 frame.value.set(phone?Math.max(1,.95*h/w):1,phone?.81:.765)
}
function texture(el){
 const map=new T.Texture(el)
 map.needsUpdate=true
 return map
}
// Three masks in one texture. The air bubbles, internal fissures and impact
// cracks are projected through the ice at different optical depths.
function buildAtlas(){
 const canvas=document.createElement('canvas'),N=1024
 canvas.width=canvas.height=N
 const c=canvas.getContext('2d'),r=rng(426)
 c.fillStyle='#000';c.fillRect(0,0,N,N)
 c.globalCompositeOperation='lighter'
 c.lineJoin='round';c.lineCap='round'
 function fissure(x,y,dir,len,weight,gen,col){
  const count=Math.ceil(len/(gen===0?13:8)),step=len/count
  let a=dir
  c.strokeStyle=col
  for(let i=0;i<count;i++){
   const k=i/count,f=weight*(1-k*.87)
   a=.71*a+.29*dir+(r()-.5)*.8
   const nx=x+Math.cos(a)*step,ny=y+Math.sin(a)*step
   c.beginPath();c.moveTo(x,y);c.lineTo((x+nx)*.5+(r()-.5)*3,(y+ny)*.5+(r()-.5)*3);c.lineTo(nx,ny)
   c.globalAlpha=.22+r()*.56;c.lineWidth=Math.max(.56,f)*(.5+1.3*r());c.stroke()
   if(r()<.33){
    const shift=(.4+3.3*r())*f
    c.globalAlpha=.16*r();c.beginPath();c.moveTo(x,y);c.lineTo(nx,ny)
    c.lineTo(nx+shift*Math.sin(a),ny-shift*Math.cos(a));c.fillStyle=col;c.fill()
   }
   if(gen<2&&k<.84&&r()<.136)
    fissure(nx,ny,a+(r()<.5?1:-1)*(.51+.84*r()),len*(.12+.31*r()),f*.65,gen+1,col)
   x=nx;y=ny
  }
 }
 for(let i=0;i<30;i++){
  const x=N*r(),y=N*r(),ang=r()*6.283
  fissure(x,y,ang,55+r()*316,1.3+r()*3.5,0,'#ff0000')
  fissure(x,y,ang+3.1,45+r()*130,1.65,0,'#ff0000')
 }
 for(let i=0;i<17;i++)fissure(512,512,(i+.47*r())*6.283/17,265+r()*480,2.1+r()*6.2,0,'#0000ff')
 for(let j=0;j<125;j++){
  const x=N*r(),y=N*r(),size=4+55*r()
  for(let k=0;k<34;k++){
   const px=x+size*(r()-.5),py=y+size*(r()-.5)*1.62,rad=.53+r()**4*3.1
   c.globalAlpha=.29+r()*.7;c.strokeStyle='#00ff00';c.fillStyle='#00ff00';c.lineWidth=.85
   c.beginPath();c.arc(px,py,rad,0,Math.PI*2);c.stroke()
   c.fillRect(px-.5,py+rad-1,rad,1.4)
  }
 }
 const map=texture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
const solidVert=`
 attribute vec3 localIce;
 attribute float fracture;
 varying vec3 vLocal,vP,vN;
 varying vec4 vClip;
 varying float vCut;
 void main(){
  vLocal=localIce;
  vP=(modelMatrix*vec4(position,1.)).xyz;
  vN=normalize(mat3(modelMatrix)*normal);
  vCut=fracture;
  vClip=projectionMatrix*viewMatrix*vec4(vP,1.);
  gl_Position=vClip;
 }`
const solidFrag=`
 uniform sampler2D field,scenery,marks,grainMap;
 uniform vec2 crop,focus;
 uniform float time,seed,hitAge,freeze,mode;
 varying vec3 vLocal,vP,vN;
 varying vec4 vClip;
 varying float vCut;
 float sat(float x){return clamp(x,0.,1.);}
 float noise2(vec2 uv){return texture2D(grainMap,uv/256.).r;}
 float band(float a,float b,float w){return 1.-smoothstep(.0,w,abs(a-b));}
 vec3 sky(vec2 uv){
  vec2 q=vec2((uv.x-.5)/crop.x+.5,1.-(1.-uv.y)/crop.y);
  return texture2D(scenery,clamp(q,vec2(.002),vec2(.998))).rgb;
 }
 void main(){
  vec3 p=vLocal;
  vec3 V=normalize(cameraPosition-vP);
  vec3 N=normalize(vN);
  vec2 pos=p.xy+vec2(.0,.5);
  vec2 uv=pos+seed+vec2(.69*p.z,.94*p.z);
  vec2 screen=.5+.5*vClip.xy/vClip.w;
  vec2 dc=(pos*256.+vec2(168.,12.))/vec2(336.,280.);
  vec2 delta=vec2(.008,0.);
  float d=texture2D(field,dc).r*.332;
  vec2 grad=vec2(texture2D(field,dc-delta).r-texture2D(field,dc+delta).r,
                  texture2D(field,dc-delta.yx).r-texture2D(field,dc+delta.yx).r);
  float large=noise2(uv*5.2);
  float cloud=.56*large+.29*noise2(uv*12.7)+.15*noise2(uv*29.1);
  float fine=noise2(uv*96.);
  float depth=max(.0,d+.014*(cloud-.5)+.0035*(fine-.5));
  float rim=1.-smoothstep(0.,.042,depth);
  float body=smoothstep(.001,.12,depth);
  float front=smoothstep(.84,.998,abs(N.z))*(1.-vCut);
  N=normalize(N+vec3(grad*rim*40.*front,0.));
  vec2 wobble=vec2(cloud-.5,noise2(uv*7.7)-.5);
  N.xy+=wobble*.125;
  N=normalize(N);
  vec3 reflected=reflect(-V,N);
  vec3 ray=refract(-V,N,.762);
  float fres=pow(1.-sat(dot(V,N)),3.);
  vec2 bend=vec2(.105,.072)*ray.xy+.04*wobble+.098*(1.-body)*grad*13.;
  vec3 scene=sky(screen+bend+vec2(.0,.026));
  vec3 reverse=sky(vec2(.5,.55)+vec2(-.84,-.9)*(screen-vec2(.5,.55))-.9*bend);
  vec3 refl=sky(.5+.47*reflected.xy+.05*wobble);
  vec2 plane=uv+ray.xy*.16;
  vec4 nearLines=texture2D(marks,plane*.68);
  vec4 farLines=texture2D(marks,vec2(.53-uv.y,.82+uv.x)*.83+ray.yx*.37);
  float veins=nearLines.r+.54*farLines.r;
  float bubbles=nearLines.g+.66*farLines.g;
  float backlight=pow(sat(pos.y),1.32);
  float clarity=.39*body+.065*(1.-body);
  vec3 base=mix(vec3(.019,.14,.36),vec3(.11,.61,.88),.12+.77*backlight);
  base+=vec3(.1,.30,.32)*(cloud-.38);
  base=mix(base,scene*vec3(.58,.93,1.),clarity);
  base+=reverse*vec3(.053,.133,.182)*(.4+.58*body);
  vec3 ridge=sky(vec2(.48+vP.x*.27,.326+pos.y*.34)+.56*bend);
  base+=.61*(ridge-vec3(.78,.78,.85))*body;
  float caustic=sin(pos.y*14.+cloud*4.4+.22*sin(uv.x*13.));
  base+=vec3(.025,.083,.11)*caustic;
  base*=.69+.31*body;
  base+=vec3(.07,.24,.31)*band(depth,.035,.017)*(.4+.72*cloud);
  base+=vec3(.08,.27,.39)*band(depth,.013,.008);
  base*=.85+.17*smoothstep(.025,.079,pos.y);
  vec3 side=vec3(.035,.12,.255)+refl*vec3(.055,.4,.7)*(.41+.53*abs(N.y)+.65*fres);
  side+=vec3(.09,.24,.3)*noise2(uv*14.);
  side+=vec3(.41,.6,.72)*pow(abs(dot(N,normalize(vec3(.24,.91,.32)))),8.);
  float slab=band(p.z,-.381,.018)+.57*band(p.z,-.052,.014);
  side+=vec3(.36,.6,.72)*slab;
  base=mix(side,base,front);
  base+=vec3(.08,.13,.15)*fres;
  base+=vec3(.028,.073,.098)*(1.-body);
  vec3 polar=vec3(.03,1.,.72);
  if(mode==3.)base=mix(base,polar,.31+.19*sin(4.*pos.x+time*8.));
  float veinLight=smoothstep(.0,.91,veins);
  base=mix(base,vec3(.83,.988,1.),sat(.83*veinLight+.66*bubbles));
  base+=vec3(.14,.28,.31)*texture2D(marks,plane*.68+vec2(.002,.003)).r;
  float shine=pow(sat(dot(normalize(vec3(-.57,.79,.64)),N)),13.)+
              pow(sat(dot(normalize(vec3(.84,.37,.45)),N)),24.);
  float upper=pow(sat(N.y),5.);
  base+=vec3(.94,1.,1.)*(shine*.9+.49*upper+.33*band(depth,.008,.004)*front);
  float sheen=pos.x+.73*pos.y+.09*sin(time*.78+seed*3.)+.029*cloud;
  base+=vec3(.67,.91,1.)*(.17*band(sheen,.47,.11)+.24*band(sheen,.618,.024)+.275*band(sheen,.671,.008))*front;
  float frost=pow(sat(pos.y),13.)*(.42+.75*fine)+.12*rim;
  base=mix(base,vec3(.896,.978,1.),sat(frost*.82));
  float sparkle=texture2D(grainMap,uv*.84).g;
  base+=smoothstep(.91,.995,sparkle)*(.66+.26*sin(2.4*time+uv.x*210.))*(.18+frost+rim);
  if(hitAge>=0.){
   vec2 v=pos-focus;
   float len=length(v);
   float spread=1.-smoothstep(hitAge*4.1-.045,hitAge*4.1+.043,len);
   float turn=seed*3.48;
   mat2 rot=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
   vec2 crack=.5+rot*(v+ray.xy*.019)*(.74+.12*sin(seed*4.2));
   float r=texture2D(marks,crack).b;
   float groove=texture2D(marks,crack+vec2(.003,-.002)).b;
   base*=1.-.78*spread*groove;
   base=mix(base,vec3(.91,.995,1.),sat(r*1.6*spread));
   base+=vec3(.25,.68,.89)*spread*(.057+exp(-len*10.)*.56+.47*veins);
   base+=vec3(.62,.85,1.)*exp(-hitAge*12.);
  }
  if(vCut>.3)base=mix(base,vec3(.075,.52,.77),.24)+.33*vec3(.42,.91,1.)*cloud;
  gl_FragColor=vec4(mix(vec3(.95,1.,1.),base,freeze),1.);
 }`
function originalPosition(c,split){
 for(const {geom,cen} of geometry(c,split)){
  if(geom.hasAttribute('localIce'))continue
  const p=geom.getAttribute('position').clone()
  for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+cen.x,p.getY(i)+cen.y,p.getZ(i)+cen.z)
  geom.setAttribute('localIce',p)
 }
}
export function makeGlyph(char,x,group){
 if(!atlas.value)atlas.value=buildAtlas()
 if(!mountains.value)mountains.value=texture(landscapes[0])
 const sdf=distanceTexture(char)
 const field=sdf.image.data
 // Start a hit in solid ice, even for hollow letters such as O and C.
 let best=-1,focus=new T.Vector2()
 for(let y=84;y<=196;y+=4)for(let k=43;k<293;k+=4){
  const val=field[y*336+k]-.42*Math.abs(k-168)-.36*Math.abs(y-140)
  if(val>best){best=val;focus.set((k-168)/256,(y-12)/256)}
 }
 const u={field:{value:sdf},scenery:mountains,marks:atlas,grainMap:{value:grit()},crop:frame,focus:{value:focus},
  time:env.time,seed:{value:.22*char.charCodeAt(0)+x*.19},hitAge:{value:-1},freeze:{value:1},mode:{value:-1}}
 const mat=new T.ShaderMaterial({vertexShader:solidVert,fragmentShader:solidFrag,uniforms:u})
 originalPosition(char,false)
 const g=glyph(char,x,group,mat)
 g.ice=u
 return g
}

// Short, rippled reflections on the frozen lake.
const quad=new T.PlaneGeometry(1,1)
const planeVert=`
 varying vec2 vUV;
 void main(){
  vUV=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const reflectionFrag=`
 varying vec2 vUV;
 uniform sampler2D field,grainMap;
 uniform float time,opacity,x;
 void main(){
  float y=1.-vUV.y;
  vec2 seed=vec2(vUV.x+x+time*.026,y*28.);
  vec2 ripple=texture2D(grainMap,seed*vec2(.018,.012)).ra-.5;
  vec2 uv=vec2(vUV.x,(y*256.+12.)/280.)+vec2(.039,.042)*ripple*(.45+y);
  float d=texture2D(field,uv).r;
  vec3 col=mix(vec3(.33,.84,1.),vec3(.039,.26,.56),smoothstep(.0,.13,d));
  col+=ripple.x*.19;
  gl_FragColor=vec4(col,(1.-smoothstep(.0,.98,y))*opacity*smoothstep(.0,.022,d)*.78);
 }`
function reflection(g){
 const mat=new T.ShaderMaterial({vertexShader:planeVert,fragmentShader:reflectionFrag,uniforms:{
  field:g.ice.field,grainMap:g.ice.grainMap,time:env.time,x:{value:g.x},opacity:{value:1}},
  transparent:true,depthWrite:false})
 const plane=new T.Mesh(quad,mat)
 plane.scale.set(336/256,.265,1)
 plane.position.set(g.x,-.132,-.016)
 plane.renderOrder=-2
 return plane
}

// The same displacement field drives both the ice powder and faceted slivers.
// Original positions for the powder are sampled from the solid glyph volume.
const travel=`
uniform float px,width,age,mode,weight,motion,axis,hitTime;
uniform vec2 focus;
varying vec4 tint;
vec3 hash33(vec3 p){
 p=fract(p*vec3(.1031,.103,.0973));
 p+=dot(p,p.yxz+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
float sat(float v){return clamp(v,0.,1.);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 travel(vec3 origin,vec3 r,vec3 h,out float fade,out float scale){
 vec3 p=origin;
 float v=p.x/width+.5;
 float b=mode==1.?.22*v:mode==2.?.29*v:mode==4.?.095*abs(2.*v-1.):.0;
 float a=max(0.,age-b-.032*h.x);
 float s=a*(.8+.41*r.y);
 float drag=1.-exp(-4.3*s);
 float angle=6.283185*r.x;
 float g=5.64*weight;
 float heft=.41+1.65*h.z*h.z;
 float side=sign(p.x+.27*(r.x-.5));
 scale=1.;
 fade=smoothstep(.0,.033,a);
 if(mode<0.){
  // Splinters from a single keystroke.
  a=max(0.,hitTime-.053*r.x);
  p=vec3(axis+focus.x,focus.y,.03);
  p.xy+=vec2(cos(angle),sin(angle))*(.15+.77*h.x)*(1.-exp(-5.*a));
  p.z+=a*(.2+.65*h.z);
  p.y-=3.9*a*a;
  fade=(1.-smoothstep(.15,.55,a))*smoothstep(.0,.028,a);
  scale=1.27;
 }else if(mode<.5){
  vec2 dir=normalize(vec2(cos(angle)+.85*p.x,sin(angle)+.84*(p.y-.35))+.001);
  p.xy+=drag*(dir*heft+vec2(0.,.29));
  p.z+=drag*(1.9*r.z-.69);
  p.y-=g*s*s*.67;
  fade*=1.-smoothstep(.49,1.18,a+.24*h.x);
 }else if(mode<1.5){
  // Successive slab impacts send a shallow spray across the lake.
  float fall=sqrt(max(.0,p.y)/9.);
  float t=max(.0,s-fall);
  p.y=max(.012,p.y-9.*s*s)+t*(.33+2.7*h.z)-6.*t*t;
  p.x+=.12*side*s+(r.z-.5)*t*(2.+5.*h.y);
  p.z+=(h.x-.35)*(1.-exp(-7.*t));
  fade*=1.-smoothstep(.54,1.05,a+.16*r.z);
 }else if(mode<2.5){
  float lane=sin(p.y*8.+p.x*1.94-a*4.2);
  p.x+=s*(2.88+4.55*h.z)+.37*drag*lane;
  p.y+=(.69*lane+.94*(r.z-.41))*drag+.17*sin(p.x*4.+lane)*drag;
  p.z+=(2.3*h.x-.83)*drag;
  fade*=1.-smoothstep(.44,1.12,s);
  scale=1.24;
 }else if(mode<3.5){
  float k=sin(p.x*4.1+s*5.+r.z*.74);
  p.x+=drag*(.36*k+1.22*(r.x-.5));
  p.y+=s*(.53+1.73*h.y)+drag*(.152*k+.41*(r.z-.5));
  p.z+=drag*(1.26*r.z-.43);
  fade*=1.-smoothstep(.62,1.34,a+.19*r.x);
 }else if(mode<4.5){
  float spike=floor(v*9.);
  float tilt=(spike-4.)*.121+.19*sin(spike*5.);
  p.x+=tilt*drag*(.48+heft)+drag*(r.z-.5)*.49;
  p.y+=drag*(heft+.25)-g*s*s;
  p.z+=(h.y-.35)*drag;
  fade*=1.-smoothstep(.56,1.15,a+.14*r.z);
 }else{
  // Each of the six branches forks twice. Their common crystal lattice
  // holds for a moment, then blows apart into a rotating snow star.
  float branch=floor(6.*r.x);
  float along=r.y,signY=sign(h.y-.5);
  float stem=r.z<.47?along:mix(.34,.62,step(.74,r.z))+.22*along;
  float fork=r.z<.47?.0:.26*along*signY;
  vec2 line=vec2(stem,fork)+.058*(h.xz-.5);
  float release=smoothstep(.59,1.34,a);
  float phi=branch*1.04719755+.11+.53*a+release*.91;
  vec2 goal=turn(phi)*line*(.72+release*1.58);
  goal+=vec2(.0,.602)+release*(h.yz-.5)*2.;
  p.xy=mix(p.xy,goal,smoothstep(.0,.4,a));
  p.z+=drag*(.17+.24*h.y)+release*(r.z-.5);
  scale=.9;fade*=1.-smoothstep(.81,1.39,a+.12*h.z);
 }
 if(p.y<.0&&mode<4.5){
  float k=mod(-p.y,.53);
  p.y=.009+1.87*k*(.53-k)*exp(-a*2.7);
 }
 if(motion<.9){p=mix(origin,p,.4);fade*=1.-smoothstep(.19,.44,a);}
 return p;
}
vec3 glowColor(vec3 r){
 vec3 c=mix(vec3(.15,.53,.92),vec3(.92,1.,1.),.4+.6*r.y);
 if(mode==3.)c=mix(vec3(.54,.42,1.),vec3(.23,1.,.81),r.x);
 if(mode==5.)c=mix(vec3(.3,.82,1.),vec3(1.),r.z);
 return c;
}`
const powderVert=travel+`
 varying float kind;
 void main(){
  vec3 origin=position+vec3(axis,0.,0.);
  vec3 r=hash33(position*317.+axis),h=hash33(r*195.+axis+.07);
  float fade,scale;
  vec3 p=travel(origin,r,h,fade,scale);
  if(fade<.001){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;return;}
  kind=0.;
  float size=(.0044+.011*h.y*h.y);
  vec3 color=glowColor(r);
  if(h.z>.987&&mode>=0.){
   kind=1.;size=(.096+.133*r.y);fade*=.12;
  }else if(r.z>.994){
   kind=2.;size=.031+.096*pow(.5+.5*sin(age*12.+421.*r.x),4.);
   color=vec3(.93,1.,1.);
  }
  tint=vec4(color,fade);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize=clamp(size*scale*px*.72*4.55/gl_Position.w,1.08,94.);
 }`
const powderFrag=`
 varying float kind;
 varying vec4 tint;
 void main(){
  vec2 p=abs(gl_PointCoord*2.-1.);
  float q=dot(p,p);
  vec4 c=tint;
  if(kind<.5)c.a*=1.-smoothstep(.22,1.,q);
  else if(kind<1.5)c.a*=pow(max(0.,1.-q),3.);
  else c.a*=min(1.,exp(-q*6.)+max(0.,1.-min(p.x,p.y)*19.)*(1.-max(p.x,p.y)));
  gl_FragColor=c;
 }`

const shardVert=travel+`
 varying vec3 vNormal;
 varying vec3 vEdge;
 attribute vec3 edge;
 void main(){
  vec3 r=hash33(vec3(float(gl_InstanceID),87.,125.)*.713);
  vec3 h=hash33(r*103.+7.1);
  vec3 origin=vec3((h.x-.5)*width,r.y,r.z*-.33);
  float fade,scale;
  vec3 center=travel(origin,r,h,fade,scale);
  vec3 pos=position,nor=normal;
  mat2 spin=turn(7.7*r.x+age*(r.z-.48)*17.);
  mat2 tilt=turn(6.6*r.z+age*(h.x-.48)*13.);
  pos.xz*=.46+.87*r.z;
  pos.xy=spin*pos.xy;pos.yz=tilt*pos.yz;
  nor.xy=spin*nor.xy;nor.yz=tilt*nor.yz;
  float size=(.018+.099*h.y*h.y)*.9272*fade;
  if(mode==5.)size*=.66;
  vNormal=nor;vEdge=edge;
  tint=vec4(glowColor(r),fade);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(center+pos*size,1.);
 }`
const crystalFrag=`
 varying vec3 vNormal;
 varying vec3 vEdge;
 varying vec4 tint;
 void main(){
  vec3 N=normalize(vNormal);
  float up=.5+.5*dot(N,normalize(vec3(-.6,.68,.33)));
  float glint=pow(abs(dot(N,normalize(vec3(.23,.82,.39)))),16.);
  float d=min(vEdge.x,min(vEdge.y,vEdge.z));
  float border=1.-smoothstep(.0,.072,d);
  vec3 c=mix(vec3(.027,.27,.54),tint.rgb,up*up+.21);
  c+=vec3(.54,.88,1.)*border*.42+vec3(glint+.2*pow(up,7.));
  gl_FragColor=vec4(c,tint.a);
 }`


// Instancing keeps the number of draw calls independent of the shard count.
const meshes=new Map()
function shards(count,spire=false){
 const key=count+(spire?'p':'s')
 if(meshes.has(key))return meshes.get(key)
 const geo=new T.InstancedBufferGeometry()
 const pos=[],edges=[]
 const sides=spire?6:4,ring=[]
 for(let i=0;i<sides;i++){
  const a=6.2831853*i/sides
  ring.push([.33*Math.cos(a),spire?.68:(i%2?.13:-.13),.27*Math.sin(a)])
 }
 function tri(a,b,c){pos.push(...a,...b,...c);edges.push(1,0,0,0,1,0,0,0,1)}
 for(let i=0;i<sides;i++){
  const p=ring[i],q=ring[(i+1)%sides]
  tri(p,[.064,spire?1.:.76,-.07],q)
  if(spire){
   const pa=[p[0],0,p[2]],qa=[q[0],0,q[2]]
   tri(p,q,pa);tri(q,qa,pa)
  }else tri(q,[-.17,-.55,.09],p)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('edge',new T.Float32BufferAttribute(edges,3))
 geo.computeVertexNormals()
 geo.instanceCount=count
 meshes.set(key,geo)
 return geo
}
const slivers=720
export function prepare(char){originalPosition(char,true);distanceTexture(char);bank(char)}
export function create(w){
 const u={age:{value:0},mode:{value:-1},weight:{value:1},width:{value:w.width},
  px:{value:216},motion:{value:1}}
 const glass=new T.Mesh(shards(slivers),new T.ShaderMaterial({
  uniforms:u,vertexShader:shardVert,fragmentShader:crystalFrag,side:T.DoubleSide
 }))
 glass.frustumCulled=false;glass.visible=false
 w.group.add(glass)
 for(const g of w.letters){
  const pu={...u,axis:{value:g.x},focus:g.ice.focus,hitTime:g.ice.hitAge}
  const mist=new T.Points(samples(g.char,1),new T.ShaderMaterial({
   vertexShader:powderVert,fragmentShader:powderFrag,uniforms:pu,transparent:true,depthWrite:false
  }))
  mist.frustumCulled=false;mist.renderOrder=4;mist.visible=false
  g.frost=mist;g.mirror=reflection(g)
  w.group.add(mist,g.mirror)
 }
 w.ice={mode:-1,u,glass,...special(w,u)}
}
export function dispose(w){
 for(const m of [w.ice.glass,w.ice.sky,w.ice.spires])m.material.dispose()
 for(const g of w.letters){g.mirror.material.dispose();g.frost.material.dispose()}
}
export function breakApart(w,t,id){
 w.dead=t;w.dying=true;w.group.visible=true
 w.ice.mode=id
 for(const g of w.letters){
  if(g.hit===-99)g.hit=t-.018
  originalPosition(g.char,true)
  g.splitUp()
  const rand=rng(3321+g.char.charCodeAt(0)*377+Math.round(g.x*145)+id*51)
  for(const p of g.pieces){
   const x=g.x+p.cen.x,y=p.cen.y+.5
   const side=Math.sign(x)||1
   const a=Math.atan2(y-.28+.29*(rand()-.5),x+.19*(rand()-.5))
   const speed=1.28+rand()*2.5
   const along=x/w.width+.5
   p.delay=.038+.066*rand()+[0,.21*along,.29*along,rand()*.082,.118*Math.abs(x)/w.width,0][id]
   p.vx=Math.cos(a)*speed+.93*(rand()-.5)
   p.vy=Math.sin(a)*speed+.42+rand()
   p.vz=(rand()-.38)*2.09
   if(id===1){p.vx=.8*(rand()-.5);p.vy=-.91-1.6*rand()}
   if(id===2){p.vx=2.3+4.4*rand();p.vy=(rand()-.44)*2.8}
   if(id===3){p.vx=1.91*(rand()-.5);p.vy=.62+rand()*1.97}
   if(id===4){p.vx=side*speed*.67;p.vy=2.9+3.46*rand()}
   if(id===5){p.vx=side*speed;p.vy=1.3+rand()*2.57}
   p.rates=[rand()*13.-6.5,rand()*13.-6.5,rand()*13.-6.5]
   p.spin=rand()*6.28;p.step=0;p.bounce=0
  }
 }
}
function chunks(w,g,mode,t,weight,motion){
 for(const p of g.pieces){
  const a=t-p.delay
  if(a<=0||!p.mesh.visible)continue
  const mesh=p.mesh,v=mesh.position
  const k=1-T.MathUtils.smoothstep(a,.09,[.77,.82,.59,.79,.64,.41][mode])
  mesh.visible=k>.005
  if(!mesh.visible)continue
  mesh.scale.setScalar(k)
  // Substep the floor interaction so an irregular frame does not tunnel.
  const floor=-.505+Math.min(.185,p.size.y*.41)*k
  while(p.step<a){
   const dt=Math.min(.01667,a-p.step)
   p.step+=dt
   p.vy-=[12.1,17.1,1.31,1.02,17.2,6.41][mode]*dt*weight
   v.x+=p.vx*dt*motion;v.y+=p.vy*dt*motion;v.z+=p.vz*dt*motion
   if(mode===2)v.y+=2.74*Math.cos(p.spin+8.*p.step)*dt*motion
   if(mode===3)v.x+=.99*Math.cos(p.spin+6.*p.step)*dt*motion
   if(v.y<floor&&p.vy<0){
    v.y=floor
    if(!p.bounce&&mode===1)p.vx+=Math.sin(p.spin)*2.76
    p.bounce++;p.vx*=.78;p.vy*=-.39;p.vz*=.71
    for(let i=0;i<3;i++)p.rates[i]*=.65
   }
   const r=mesh.rotation
   r.x+=p.rates[0]*dt*motion;r.y+=p.rates[1]*dt*motion;r.z+=p.rates[2]*dt*motion
  }
 }
}

export function move(w,t,pixels,gravity,reduced){
 const {mode,glass,u,sky,spires}=w.ice
 const age=w.dying?t-w.dead:0
 const entry=w.dying||w.index||reduced||w.born===undefined?1:(t-w.born)/.295
 w.group.visible=entry>=0&&age<life
 if(!w.group.visible)return
 const rise=T.MathUtils.smoothstep(entry,0,1)
 w.group.scale.setScalar(w.scale*(.83+.17*rise))
 w.group.position.y=.23*(1.-rise)
 u.px.value=pixels*w.scale;u.mode.value=mode;u.age.value=age
 u.weight.value=[1,.59,.79,1][gravity]
 u.motion.value=reduced?.32:1
 spires.visible=mode===4&&age<1.05
 sky.visible=(mode===2||mode===3||mode===5)&&age<1.32
 glass.visible=mode>=0&&age<1.53
 for(const [i,g] of w.letters.entries()){
  g.ice.hitAge.value=g.hit===-99?-1:t-g.hit
  g.ice.mode.value=mode
  g.ice.freeze.value=rise
  g.mirror.material.uniforms.opacity.value=rise*(1.-T.MathUtils.smoothstep(age,.03,.38))
  g.frost.visible=w.dying||(g.hit!==-99&&t-g.hit<.621)
  if(g.frost.visible){
   const n=glyphCount(w.letters.length,i)
   g.frost.geometry=samples(g.char,w.dying?n:Math.min(690,Math.round(n*.047)))
  }
  if(w.dying)chunks(w,g,mode,age,u.weight.value,u.motion.value)
 }
}


// Instanced hexagonal columns rupture the surface from below.
const pillarVert=`
 attribute vec3 edge;
 varying vec3 vNormal,vEdge;
 varying vec2 vUV;
 uniform float age,width;
 void main(){
  float i=float(gl_InstanceID),u=i/16.-.5;
  float noise=fract(sin(i*42.61+.825)*1436.184);
  float k=age-.064-abs(u)*.21-.11*noise;
  float f=smoothstep(.0,.215,k)*(1.-smoothstep(.234,.71,k));
  vec3 p=position;
  vUV=vec2(i,p.y);vEdge=edge;
  float h=(.67+.61*abs(cos(i*2.88))+.28*noise)*f;
  p.y*=h;
  p.xz*=.73*(.43+.64*noise)*f;
  float angle=u*1.52+.22*sin(i*12.138);
  mat2 tilt=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
  p.xy=tilt*p.xy;
  vNormal=normal;
  vNormal.xy=tilt*vNormal.xy;
  p+=vec3(u*(width+.41),-.046,.08+.27*cos(5.2*i));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`
const pillarFrag=`
 varying vec3 vNormal,vEdge;
 varying vec2 vUV;
 uniform sampler2D marks;
 void main(){
  vec3 N=normalize(vNormal);
  float shine=dot(N,normalize(vec3(-.72,.49,.43)));
  float high=vUV.y;
  vec3 col=mix(vec3(.015,.13,.43),vec3(.39,.91,1.),high);
  col+=vec3(.23,.41,.42)*shine;
  float streak=.5+.5*cos(high*14.+vUV.x*3.);
  vec2 spot=vec2(gl_FragCoord.x*.002+vUV.x,high*.52);
  vec4 fissure=texture2D(marks,spot);
  col+=(fissure.r+.59*fissure.g)*vec3(.36,.57,.67);
  col+=texture2D(marks,spot.yx*.72+vec2(.094,.16)).r*.43;
  col+=vec3(.04,.12,.19)*sin(113.*spot.x+33.*spot.y)*.45;
  col+=vec3(.04,.19,.22)*streak;
  col+=pow(high,5.)*.41;
  float bevel=1.-smoothstep(0.,.037,min(vEdge.x,vEdge.z));
  col+=vec3(.33,.51,.51)*bevel;
  gl_FragColor=vec4(col,1.);
 }`
const skyVert=`
 varying vec2 vUV;
 varying vec2 center;
 void main(){
  vUV=uv;
  vec4 c=projectionMatrix*modelViewMatrix*vec4(0.,.64,0.,1.);
  center=.5+.5*c.xy/c.w;
  gl_Position=vec4(position.xy*2.,.99999,1.);
 }`
const skyFrag=`
 varying vec2 vUV,center;
 uniform float age,mode,motion,aspect;
 uniform sampler2D grainMap;
 float n(vec2 p){return texture2D(grainMap,p/256.).r;}
 void main(){
  vec2 p=vUV;
  float fade=smoothstep(.0,.18,age)*(1.-smoothstep(.61,1.31,age));
  float k=motion*fade*smoothstep(.26,.41,p.y)*(1.-smoothstep(.84,1.,p.y));
  vec2 v=(p-center)*vec2(aspect,1.);
  vec3 color=vec3(.021,.051,.157);
  if(mode==3.){
   float glow=0.;
   for(int i=0;i<3;i++){
    float s=float(i);
    float x=5.*p.x-.42*age+s;
    float wave=.53+.09*sin(2.5*x-age*2.6)+.072*sin(x*3.94+age*2.1)+.08*s;
    float gap=p.y-wave;
    float fold=sin(x*14.+age*3.86+sin(x*4.74)*5.);
    float streak=n(vec2(x*56.-age*8.+gap*7.,13.+s));
    float rays=exp(-abs(gap)*7.)*(.46+.45*streak+.26*fold);
    float shroud=smoothstep(-.046,.028,gap);
    vec3 band=mix(vec3(.03,1.,.72),vec3(.31,.22,.93),smoothstep(.03,.24,gap));
    color+=band*rays*shroud*.847;
    glow+=rays*shroud;
   }
   color+=vec3(.12,.33,.41)*glow;
   float stars=texture2D(grainMap,p*2.2).g;
   color+=smoothstep(.955,.996,stars);
   k*=.84;
  }else if(mode==2.){
   vec2 st=vec2(p.x*4.-age*11.,(p.y-.18*p.x)*433.);
   float streak=n(st)+n(st*2.28);
   color=mix(vec3(.34,.62,.86),vec3(.91,.99,1.),.5+.32*streak);
   k*=.17+.42*smoothstep(1.06,1.94,streak);
  }else{
   float r=length(v);
   color+=vec3(.03,.37,.69)*exp(-r*3.6);
   color+=vec3(.13,.46,.91)*pow(.5+.5*cos(6.*atan(v.y,v.x)-3.18*age-.66),6.)*exp(-r*4.65);
   k*=.81*(1.-smoothstep(.17,.8,r));
  }
  gl_FragColor=vec4(color,k);
 }`
function special(w,u){
 const spires=new T.Mesh(shards(17,true),new T.ShaderMaterial({
  uniforms:{...u,marks:atlas},vertexShader:pillarVert,fragmentShader:pillarFrag,side:T.DoubleSide
 }))
 const sky=new T.Mesh(quad,new T.ShaderMaterial({
  uniforms:{...u,grainMap:{value:grit()},aspect},vertexShader:skyVert,fragmentShader:skyFrag,
  transparent:true,depthWrite:false
 }))
 sky.frustumCulled=spires.frustumCulled=false
 sky.renderOrder=-5
 sky.visible=spires.visible=false
 w.group.add(sky,spires)
 return {sky,spires}
}
const aspect={value:1}
const floorLines=[]
function fractures(){
 const r=rng(97)
 for(let i=0;i<24;i++){
  const theta=(i+r()*.45)*Math.PI/12
  const path=[]
  let x=0,y=0
  for(let j=0;j<13;j++){
   const a=theta+(r()-.5)*.81
   x+=Math.cos(a)*(.09+r()*.18)
   y+=Math.sin(a)*(.14+r()*.11)
   path.push([x,y])
  }
  floorLines.push(path)
 }
}
export function floor(c,w,t,cx,baseline,unit){
 const a=t-w.dead
 if(!w.dying||a>.93)return
 if(!floorLines.length)fractures()
 const u=unit*w.scale
 const count=Math.floor(13*Math.min(1,a*3.7))
 c.save()
 c.globalAlpha=(1.-T.MathUtils.smoothstep(a,.26,.88))*(w.ice.mode===1||w.ice.mode===4?.93:.4)
 c.translate(cx,baseline)
 c.lineJoin='round'
 c.beginPath()
 for(const path of floorLines){
  c.moveTo(0,0)
  for(let i=0;i<count;i++)c.lineTo(u*path[i][0],u*.096*path[i][1])
 }
 c.lineWidth=unit*.012;c.strokeStyle='#1439728a';c.stroke()
 c.translate(0,-.004*unit)
 c.lineWidth=unit*.006;c.strokeStyle='#efffff';c.stroke();c.restore()
}

