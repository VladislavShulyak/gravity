import * as T from 'three'
import data from './glyphs.json'

import {distanceTexture,grit,samples,bank,glyphCount} from './fields.js'

// Sunlit strand (#f6d1b4) and damp sand (#e0c9c1), sampled from art/summer.jpg.
const beachPalette=`
const vec3 beach=vec3(246.,209.,180.)/255.;
const vec3 damp=vec3(224.,201.,193.)/255.;
const vec3 shadeSand=vec3(.385,.299,.264);
`
const sandNoise=`
${beachPalette}
uniform sampler2D grit;
float n(vec2 p){return texture2D(grit,(p+.5)/256.).r;}
float dune(vec2 p){return .56*n(p)+.28*n(p*2.04+19.)+.16*n(p*4.34+8.);}
float grain(vec2 p){return texture2D(grit,(floor(p)+.5)/256.).g;}
`
const timing=`
uniform float effect,age,span,offset,stroke,assemble;
float releaseAt(vec3 p){
 float x=(p.x+offset)/span+.5, y=p.y;
 float w=.48+.22*sin(p.x*19.+y*14.)+.17*cos(p.z*54.+y*35.-p.x*25.)+.13*sin(y*76.+p.x*51.);
 if(effect<.5)return .018+.043*w+.022*abs(x-.5);
 if(effect<1.5)return .48*x+.057*w-.032*y;
 if(effect<2.5)return .154*(1.-y)+.082*w;
 if(effect<3.5)return .41*(1.-x)+.065*y+.038*w;
 if(effect<4.5)return .13*(1.-abs(x-.5)*2.)+.105*w+.051*(1.-y);
 return .245*(1.-y)+.14*w;
}
float riseAt(vec3 p){return .12+.205*p.y+.024*sin(p.x*21.+p.y*16.)+.012*sin(47.*p.x);}
`
const solidVert=`
varying vec3 vPos,vNormal;
uniform vec3 center;
void main(){
 vPos=position+center;vNormal=normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const solidFrag=`
varying vec3 vPos,vNormal;
uniform sampler2D field;
${sandNoise}
${timing}
void main(){
 vec3 p=vPos;
 vec3 N=normalize(vNormal);
 vec2 q=p.xy+vec2(offset,0.);
 vec2 uv=q+vec2(p.z*.93,p.z*.86);
 if(N.z<.5)uv=vec2(p.z,p.y+.87*p.x+offset);
 vec2 dUV=(p.xy*256.+vec2(168.,12.))/vec2(336.,280.);
 float deep=texture2D(field,dUV).r*.33203;
 vec4 seed=texture2D(grit,uv*.817);
 float rough=dune(uv*17.);
 float sand=n(uv*96.);
 float grit1=seed.b;
 float chip=.007*(1.-grit1)+.027*max(0.,rough-.51)+.006*sand;
 float d=deep-chip;

 if(assemble<.39 && assemble<riseAt(p)+(grit1-.5)*.043)discard;
 float corrosion=effect<0.?-1.:age-releaseAt(p)+.028*(rough-.5)+.018*(grit1-.5);
 if(corrosion>0.)discard;
 // Branching fissures follow bent Voronoi ridges.
 float crack=0.;
 if(stroke>=0.){
   vec2 v=p.xy*3.6+vec2(.65,2.1)+.38*vec2(dune(uv*18.),dune(uv*11.+32.))+.065*(sand-.5);
   vec2 id=floor(v);vec2 f=fract(v);vec2 best=vec2(8.);
   for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){
    vec2 k=vec2(float(a),float(b));
    vec2 delta=k+.13+.74*texture2D(grit,(id+k+vec2(42.+offset*13.,27.))/256.).gb-f;
    float dd=dot(delta,delta);
    if(dd<best.x)best=vec2(dd,best.x);else best.y=min(best.y,dd);
   }
   float diff=sqrt(best.y)-sqrt(best.x);
   float spread=smoothstep(.0,.13,stroke)*(.42+rough);
   crack=(1.-smoothstep(.007,.062,diff))*spread;
   crack+=.41*(1.-smoothstep(.0,.02,d))*spread;
   crack=min(1.,crack);
 }
 float rim=1.-smoothstep(.002,.052,d);
 if(N.z>.94){
  vec2 du=vec2(.0076,0.),dv=vec2(0.,.0091);
  vec2 grad=vec2(texture2D(field,dUV-du).r-texture2D(field,dUV+du).r,
                  texture2D(field,dUV-dv).r-texture2D(field,dUV+dv).r);
  N=normalize(N+vec3(grad*rim*44.,0.));
 }
 vec3 l=normalize(vec3(-.75,1.,.51));
 vec3 bump=normalize(N+vec3(seed.rg-.5,sand-.5)*.64);
 float lit=dot(N,l)*.62+dot(bump,l)*.38;
 float ao=smoothstep(.0,.27,p.y);
 float layers=sin((p.y+.052*sin(q.x*4.1)+.052*dune(q*7.))*73.);
 float fleck=grain(uv*137.);
 // Diffuse sand with finely shaded grains and cool, wet recesses.
 float relief=.27*(rough-.5)+.22*(dune(uv*4.)-.5)+.018*layers;
 float light=clamp(.825+.45*lit+relief,.10,1.055);
 vec3 grains=vec3(1.,.964,.928)*(.255*(grit1-.5)+.203*(sand-.5)+.14*(fleck-.5));
 vec3 base=mix(shadeSand,mix(damp,beach,.37+.63*ao),light)+grains;
 if(N.z<.5){
  float sideLight=.62+.066*N.y+.23*rough+.049*lit;
  base=mix(base,(mix(damp,beach,.45)+grains)*sideLight,.91);
 }
 base*=.69+.31*ao;
 base*=1.-.65*crack;
 base+=vec3(.97,.93,.88)*.035*rim;
 if(corrosion>-.044)base*=.82+.18*smoothstep(.0,.04,-corrosion);
 if(stroke>=0.)base+=vec3(1.,.94,.88)*(.014+.134*exp(-stroke*13.));
 gl_FragColor=vec4(base,1.);
}`
const sandShapes=new Map()
function sandShape(char){
 if(sandShapes.has(char))return sandShapes.get(char)
 let key=char.charCodeAt(0)
 const r=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296)-.5
 function roughen(path){
  const out=[]
  for(let i=0;i<path.length;i+=2){
   const x=path[i]/1e4,y=path[i+1]/1e4
   const j=(i+2)%path.length,dx=path[j]/1e4-x,dy=path[j+1]/1e4-y
   const len=Math.hypot(dx,dy),count=Math.max(1,Math.floor(len*140))
   for(let m=0;m<count;m++){
    const s=m/count,h=m===0?0:.008*r()+.0019*Math.sin(m*1.16)
    out.push(new T.Vector2(x+dx*s+dy*h/len,y+dy*s-dx*h/len))
   }
  }
  return out
 }
 const [edge,...holes]=data[char][1]
 const shape=new T.Shape(roughen(edge))
 for(const hole of holes)shape.holes.push(new T.Path(roughen(hole)))
 const geo=new T.ExtrudeGeometry(shape,{depth:.38,bevelEnabled:false})
 geo.translate(0,-.5,-.38)
 geo.clearGroups();sandShapes.set(char,geo)
 return geo
}
export function makeGlyph(char,x,group,width){
 const model=new T.Group()
 model.position.set(x,.508,0);group.add(model)
 const g={char,x,model,hit:-99}
 const shared={
   field:{value:distanceTexture(g.char)},grit:{value:grit()},center:{value:new T.Vector3(0,.5,0)},
   span:{value:width},offset:{value:g.x},stroke:{value:-1},effect:{value:-1},age:{value:0},assemble:{value:1}
 }
 const mat=new T.ShaderMaterial({uniforms:shared,vertexShader:solidVert,fragmentShader:solidFrag})
 g.sand=shared
 g.paint=mat;model.add(new T.Mesh(sandShape(char),mat))
 return g
}


// A low, uneven ridge with damp sand at the waterline and a cast shadow.
const ridgeGeom=new T.PlaneGeometry(1,1)
const ridgeVert=`
 varying vec2 vUV;
 void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`
const ridgeFrag=`
 varying vec2 vUV;
 uniform float wide,opacity;
 ${sandNoise}
 void main(){
  vec2 p=(vUV-.5)*vec2(wide,.39)+vec2(0.,-.011);
  float x=p.x;
  vec2 q=p*vec2(1.,2.8);
  float pile=dune(vec2(x*6.,p.y*4.));
  float rim=1.-smoothstep(wide*.5-.69,wide*.5-.025,abs(x));
  float amp=rim*(.021+.075*pow(pile,2.)+.011*sin(x*11.));
  float top=amp+.021*(dune(q*19.)-.5)+.011*(n(q*80.)-.5);
  float bottom=-.014-amp*1.52+.046*(dune(q*13.)-.5);
  float pix=grain(p*vec2(170.,250.));
  float d=min(top-p.y,p.y-bottom);
  float mask=smoothstep(-.004,.003,d+.012*(pix-.5))*smoothstep(.0,.32,rim);
  float beds=dune(q*24.);
  float lit=smoothstep(bottom,top,p.y+.006+.02*(beds-.5));
  vec3 base=mix(damp*.69,beach,lit);
  base+=.19*(beds-.5)+.27*(pix-.5)+.13*(n(p*215.)-.5);
  base*=.87+.13*smoothstep(-.04,.04,p.y+.02);
  float penumbra=.53*rim*exp(-abs(p.y-bottom+.014)*42.);
  float crumbs=step(.955,pix)*smoothstep(-.068,.0,d)*.91*rim;
  base=mix(shadeSand*.58,base,max(mask,crumbs));
  gl_FragColor=vec4(base,opacity*max(penumbra,max(mask,crumbs)));
 }`
export function create(word){
 const {width,group}=word
 const wide=width+1.12
 const mat=new T.ShaderMaterial({vertexShader:ridgeVert,fragmentShader:ridgeFrag,
  uniforms:{grit:{value:grit()},wide:{value:wide},opacity:{value:1}},transparent:true,depthWrite:false})
 const ridge=new T.Mesh(ridgeGeom,mat)
 ridge.position.set(0,-.013,.018);ridge.scale.set(wide,.39,1)
 ridge.renderOrder=1;group.add(ridge);const wave=breaker();group.add(wave)
 word.sand={ridge,wave};addPoints(word)
}
export function dispose(word){
 word.sand.ridge.material.dispose()
 word.sand.wave.material.dispose()
 for(const g of word.letters)g.grains.material.dispose()
}


export function prepare(char){sandShape(char);bank(char)}

const pointVert=`
${beachPalette}
${timing}
uniform float px,weight,reduced;
varying vec4 color;
varying float kind;
vec3 hash33(vec3 p){
 p=fract(p*vec3(.1031,.103,.0973));
 p+=dot(p,p.yxz+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
float sat(float v){return clamp(v,0.,1.);}
void main(){
 vec3 orig=position;
 vec3 p=vec3(orig.x+offset,orig.y+.008,orig.z);
 vec3 r=hash33(position*73.+offset*13.);
 vec3 h=hash33(r*126.7+24.43);
 vec3 wind=hash33(floor(p*vec3(11.,16.,7.))+.57);
 float speed=mix(.72,1.22,r.y);
 float a=age,fade=1.,glint=0.,size=.005+.007*h.y*h.y;
 float shade=.56+.47*r.z+.07*wind.x;
 float fine=step(.982,h.z);
 float brightness=.0;
 kind=0.;
 if(effect<-.5){
  if(assemble<.395){
   // Loose sand rises into place from a thin, spread-out bed.
   float end=riseAt(orig)+.046*(h.z-.5);
   float lift=smoothstep(.0,end,assemble);
   fade=smoothstep(.0,.08,assemble)*(1.-smoothstep(end-.014,end+.022,assemble));
   p.y=p.y*lift+.04*r.z*(1.-lift);
   p.x+=(1.-lift)*(1.05*(h.x-.5)+.1*sin(16.*p.y+4.*r.z));
   p.z+=(1.-lift)*(.64*r.y-.16);
   p.z+=.029;
  }else{
   // Chips spray independently on each keystroke.
   a=stroke-.07*h.x;
   float t=max(a,0.);
   float side=sign(orig.x+.18*(r.y-.5));
   p.x+=side*(.14+1.18*r.x)*t;
   p.z=.029+(h.z-.26)*.82*t;
   p.y+=(.82-r.y*1.3)*t-weight*5.2*t*t;
   if(p.y<0.)p.y=.011+min(.082,-p.y*.19)*abs(sin(t*27.+h.x));
   size*=1.+1.72*step(.91,r.x);
   fade=step(0.,a)*(1.-smoothstep(.19,.62,t));
  }
 }else{
  float born=releaseAt(orig)+.028*(h.x-.5)-.013;
  a=age-born;
  bool crestDrop=effect==3.&&h.y>.887;
  if(crestDrop)a=age;
  if(a<0.){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;return;}
  float t=a*speed,drag=1.-exp(-3.3*t);
  float near=step(.949,r.x);
  float side=sign(p.x+.095*(r.x-.5));
  float across=p.x/span;
  // Partial cohesion gives the first few frames small clumps of compressed sand.
  vec3 b=mix(wind,h,.21+.79*smoothstep(.0,.32,a));
  if(effect<.5){
   float ang=atan(p.y-.34+.36*(b.y-.48),.82*across+.24*(b.x-.5));
   float power=.14+1.69*b.x+.87*near;
   power*=.52+.55*wind.x;
   p.x+=cos(ang)*power*drag+(.36*wind.z-.18)*a;
   p.z+=(1.1*h.y-.4+near*.74)*drag;
   p.y+=(.36+sin(ang)*power*.84)*drag-3.52*t*t*weight;
   float floorY=.012+.1*h.x*h.x;
   if(p.y<floorY){
    float reb=mod(-p.y,.5);
    p.y=floorY+(reb*(.5-reb)*3.1)*exp(-a*3.1);
    p.x+=side*.44*a;
   }
   size*=1.+1.12*near;
   fade=1.-smoothstep(.48,1.13,a+.21*h.z);
  }else if(effect<1.5){
   float lane=sin(10.*p.y-3.*a+2.*across);
   float curl=sin(8.*p.y-4.*t+across+2.*wind.z);
   p.x+=t*(2.68+3.45*h.x)+.33*drag*lane;
   p.y+=drag*(.03+.74*curl+.87*h.z)+.132*sin(p.x*3.7+lane)*drag;
   p.z+=drag*(1.12*r.z-.27);
   fade=1.-smoothstep(.34,.91,t);
  }else if(effect<2.5){
   float rest=max(0.,.26-.73*abs(orig.x+.112*sin(offset*18.)))*(.33+.71*r.y);
   float accel=weight*(5.2+3.1*h.x);
   float fall=sqrt(max(0.,p.y-rest)/accel);
   float k=max(0.,t-fall);
   float spread=(h.z-.5)*(.36+.92*k);
   p.y=max(rest,p.y-t*t*accel);
   if(k>0.){
    float bounce=min(.27,k);
    p.y=rest+(.27-bounce)*bounce*6.*r.z*exp(-k*7.);
    p.x+=spread*(1.-exp(-6.*k));
   }
   p.x+=(wind.y-.5)*t*.25;p.z+=(r.x-.4)*.36*drag;
   shade*=.87+.28*smoothstep(.0,.2,p.y);
   fade=1.-smoothstep(.62,1.07,a+.087*r.x);
  }else if(effect<3.5){
   float surf=sin(a*8.+p.y*2.);
   p.x-=t*(1.44+3.6*r.y)+drag*.38*surf;
   p.y=mix(p.y,.018+.16*h.x+.11*surf,drag)+t*(.82+2.18*h.z)-5.9*t*t;
   p.y=max(.023+.06*b.y,p.y);
   p.z+=drag*(.25+.78*r.y);
   fade=1.-smoothstep(.27,.75,t);
   if(crestDrop){
    float k=min(1.,min(age*10.,max(0.,(.83-age)*3.76)));
    float s=fract(h.x+age*2.7);
    float edge=(.5-(age-.064)/.41)*span;
    p.x=edge-.26+(.93*r.z-.42)-s*(.7+.66*h.z);
    p.y=k*(.91+.28*(r.z-.5)+.04*h.z+s*(2.3*r.y-1.42*s));
    p.z=.17+.47*h.y;
    fade=1.24*k*(1.-s*s);
    size*=.37+.7*h.z;
   }
  }else if(effect<4.5){
   float lift=1.-exp(-8.*a);
   float height=.87*p.y+a*(.57+1.22*r.z)+2.*a*a;
   float noise=h.z-.5;
   float coil=height*8.6-age*14.4;
   float theta=mix(atan(p.z+.23,p.x),coil+3.141593*step(.5,h.y),lift)
               +noise*(.67+2.7*pow(r.y,4.));
   float rad=mix(length(vec2(p.x,p.z+.23)),(.094+.63*height)*(.81+.37*r.x),lift);
   p.x=cos(theta)*rad+(.16*height+.117*sin(5.*height-3.*age))*lift;
   p.z=sin(theta)*rad*.73-.17;
   p.y=height+.075*sin(theta)*lift;
   shade+=.24*sin(theta);
   fade=1.-smoothstep(.66,1.2,a+.14*r.y);
  }else{
   float phase=r.y*6.28+a*(1.64+h.z*3.1);
   p.x+=drag*(1.92*(r.z-.5)+.37*sin(phase+p.y*5.));
   p.y+=drag*(h.x-.36)*.67+t*(.7+1.28*r.x);
   p.z+=drag*(h.y*1.5-.44);
   glint=pow(.5+.5*cos(phase*4.+r.x*5.),9.);
   brightness=.126+.69*glint;
   fade=1.-smoothstep(.61,1.28,a+.26*h.z);
   if(r.y>.979){kind=2.;size=.032+.094*glint;}
  }
  if(reduced>.5){
   p=mix(vec3(orig.x+offset,orig.y,orig.z),p,.45);
   fade*=1.-smoothstep(.18,.47,a);
  }
  if(fine>.5&&kind==0.){
   kind=1.;size=(.074+.15*h.y)*(.63+.62*drag);
   fade*=.14;
  }
 }
 if(fade<.001){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;return;}
 vec3 sandColor=mix(damp,beach,h.x)*(.32+.79*shade);
 if(kind==1.)sandColor=beach;
 if(effect==5.){
  sandColor+=vec3(1.,.88,.69)*brightness*.46;
  if(kind==2.)sandColor=vec3(1.,.97,.905);
 }
 if(effect>2.5&&effect<3.5){
  if(h.y>.44)sandColor=mix(vec3(.055,.65,.76),vec3(.97,1.,1.),r.y);
  if(h.y>.94)size*=1.83;
 }
 color=vec4(sandColor,fade);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 gl_PointSize=clamp(size*px*.71*4.55/gl_Position.w,1.15,105.);
}
`
const pointFrag=`
 varying vec4 color;
 varying float kind;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  vec4 c=color;
  if(kind<.5){
   if(r>.97)discard;
   c.rgb*=1.05-.22*(p.x+p.y)-.19*r;
   c.a*=1.-smoothstep(.49,1.,r);
  }else if(kind<1.5){
   float b=max(0.,1.-r);
   c.a*=b*b*b;
  }else{
   vec2 q=abs(p);
   float rays=max(0.,1.-min(q.x,q.y)*16.)*max(0.,1.-max(q.x,q.y));
   c.a*=min(1.,.46*exp(-r*4.)+1.3*rays+exp(-r*67.));
  }
  gl_FragColor=c;
 }`


export const names=['Взрыв','Порыв ветра','Осыпание','Волна','Вихрь','Золотая пыль']
export const life=1.6
export const delay=[.43,.57,.60,.59,.56,.63]
function addPoints(word){
 for(const g of word.letters){
  const u=g.sand
  u.weight={value:1};u.reduced={value:0};u.px={value:200}
  const mat=new T.ShaderMaterial({vertexShader:pointVert,fragmentShader:pointFrag,uniforms:u,transparent:true,depthWrite:false})
  const pts=new T.Points(samples(g.char,1),mat)
  pts.visible=false;pts.renderOrder=3;pts.frustumCulled=false
  word.group.add(pts);g.grains=pts
 }
}
export function breakApart(w,t,id){
 w.dead=t;w.dying=true;w.sand.mode=id;w.group.visible=true
}
export function move(w,t,pixels,gravity,reduced){
 const age=w.dying?t-w.dead:0
 const entry=w.dying||w.index||reduced||w.born===undefined?1:t-w.born
 w.group.visible=entry>=0&&age<life
 if(!w.group.visible)return
 const mode=w.sand.mode??-1
 const wave=w.sand.wave
 wave.visible=mode===3&&age<.96
 if(wave.visible){
  const k=Math.min(1,age*10,Math.max(0,(.83-age)*3.76))
  const crest=(.5-(age-.064)/.41)*w.width
  wave.position.set(crest+1.26,.69*k,.074)
  wave.scale.set(5.2,Math.max(.001,k*1.76),1)
  wave.material.uniforms.phase.value=age
  wave.material.uniforms.crest.value=k*(reduced?.46:1)
 }
 let k=0
 const base=w.sand.ridge.material.uniforms
 base.opacity.value=Math.min(1,Math.max(0,entry*5))*(1-Math.min(1,Math.max(0,(age-.29)/.48)))
 for(const g of w.letters){
  const s=g.sand,pts=g.grains
  s.px.value=pixels*w.scale;s.age.value=age;s.effect.value=mode;s.assemble.value=entry
  s.stroke.value=g.hit===-99?-1:t-g.hit
  s.weight.value=[1,.61,.82,1][gravity]
  s.reduced.value=+reduced
  g.model.visible=age<.67
  pts.visible=w.dying||entry<.395||(s.stroke.value>=0&&s.stroke.value<.71)
  const n=glyphCount(w.letters.length,k)
  if(pts.visible)pts.geometry=samples(g.char,w.dying||entry<.395?n:Math.min(Math.floor(n*.11),1760))
  k++
 }
}


// A travelling breaker. The barrel, spray and the erosion front share one clock.
const waveFrag=`
 varying vec2 vUV;
 uniform float phase,crest;
 ${sandNoise}
 void main(){
  vec2 p=vUV*vec2(5.2,1.76)-vec2(1.34,.19);
  float x=p.x,y=p.y;
  vec2 st=p+vec2(-phase*.39,phase*.53);
  float f=dune(st*12.);
  float fine=n(st*92.);
  float turb=dune(st*5.+vec2(0.,1.4*phase));
  float foam=dune(st*37.+turb*.46);
  float perturb=(turb-.5)*.136+(f-.5)*.09+(fine-.5)*.021;
  float top=1.09-.55*pow(abs(x-.17),1.63)-.064*x+perturb;
  float bed=.085+.026*sin(9.*x+phase*12.)+perturb*.83;
  vec2 disk=vec2((x+.10)*.91,y-.548);
  float rad=length(disk);
  float barrel=rad-.387+.34*perturb;
  if(disk.y<0.&&disk.x<0.)barrel=disk.y-.04;
  float lip=x+.64-.29*pow(2.*abs(y-.78),1.72)+perturb;
  float curl=min(top-y,min(barrel,lip));
  float height=max(curl,bed-y+.16*exp(-abs(x-.52)*2.34));
  float dist=min(height,y+.06+.34*perturb);
  float froth=1.-smoothstep(-.07,.108,dist+.083*(foam-.5));
  float along=rad+.038*pow(x,2.)+.013*(f-.5)+.011*(turb-.5);
  float rip=dune(vec2(8.*x+phase*2.,54.*along-7.*phase));
  float ridge=smoothstep(.57,.84,rip)*.71+.12*f;
  vec3 water=mix(vec3(.016,.203,.39),vec3(.01,.712,.768),smoothstep(.0,.63,along));
  water+=vec3(.01,.12,.17)*f;
  water=mix(water,vec3(.44,.95,.94),clamp(ridge+.29*y+.13*foam,0.,1.));
  float lace=smoothstep(.63,.85,foam+.19*ridge+.23*froth);
  vec3 white=mix(vec3(.70,.936,1.),vec3(.999,1.,1.),smoothstep(.24,.76,fine));
  float crestFoam=smoothstep(.46,.79,froth+.51*foam+.14*turb);
  vec3 col=mix(water,white,max(crestFoam,.77*lace));
  float frothy=dist+.14*(foam-.53)+.075*(fine-.5);
  float alpha=max(smoothstep(-.039,.014,dist),smoothstep(-.056,.011,frothy));
  alpha*=smoothstep(-1.22,-.51,x)*(1.-smoothstep(1.57,3.8,x));
  alpha*=smoothstep(-.15,-.044,y);
  gl_FragColor=vec4(col,alpha*crest*(.73+.24*max(crestFoam,lace)));
 }`
function breaker(){
 const mat=new T.ShaderMaterial({vertexShader:ridgeVert,fragmentShader:waveFrag,
  uniforms:{grit:{value:grit()},phase:{value:0},crest:{value:0}},
  transparent:true,depthWrite:false})
 const plane=new T.Mesh(ridgeGeom,mat)
 plane.renderOrder=2;plane.visible=false
 return plane
}

