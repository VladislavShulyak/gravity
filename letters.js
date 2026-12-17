import * as T from 'three'
import data from './glyphs.json'
export const glyphW=c=>data[c][0]
const vertex=`
varying vec3 N,P,U;
attribute float fracture;
varying float cut;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz; U=position;
  N=normalize(mat3(modelMatrix)*normal);
  cut=fracture;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fragment=`
varying vec3 N,P,U;
varying float cut;
uniform vec3 tint;
uniform float time,night,hot,flash,ember;
uniform vec3 hit;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
 vec3 n=normalize(N);
 vec3 view=normalize(cameraPosition-P);
 float facing=max(0.,dot(view,n));
 float front=smoothstep(.92,.999,n.z);
 float f=smoothstep(-.4,.85,n.z);
 float ao=smoothstep(-.05,.23,P.y);
 vec3 L=normalize(vec3(-.72,.87,.23));
 float diffuse=max(0.,dot(n,L));
 float edge=pow(1.-facing,3.);
 float wave=.5+.5*sin(time*.8);
 float spot=exp(-pow(abs((P.x+.85-wave*.83+.42*P.y)*.86),2.)-pow(abs((P.y-.44)*1.45),2.));
 float fill=.5+.5*sin(P.x*2.7-P.y+time*.31);
 float grain=(hash(gl_FragCoord.xy)-.5)*.014;
 float val=.064+.073*f+.027*fill+.036*diffuse+.042*front+.157*spot*(.18+.82*f);
 val*=.77+.23*ao;
 vec3 color=(vec3(.80,.802,.832)+tint*.30)*val;
 color*=1.-.55*night;
 color+=vec3(.017,.010,.006)*night;
 vec3 H=normalize(L+view);
 float spec=pow(max(0.,dot(H,n)),35.);
 float strip=pow(max(0.,dot(n,normalize(vec3(.1,.83,.68)))),9.);
 float rim=pow(max(0.,dot(n,normalize(vec3(-.84,.12,.5)))),16.);
 float cold=pow(max(0.,dot(n,normalize(vec3(.83,-.05,.58)))),35.);
 color+=vec3(.94,.965,1.)*(spec*.35+strip*.33+rim*.36+cold*.16+edge*(.037+diffuse*.06))*(1.-night*.38);
 color+=vec3(.064,.041,.02)*max(0.,-n.y)*(1.-night);
 float b=length(vec3((P.x-hit.x),P.y-hit.y,P.z-hit.z));
 color+=tint*hot*(.8*pow(max(0.,dot(n,normalize(hit-P+vec3(0.,.04,.04)))),2.)+.07)/(1.+b*b*5.);
 if(cut>.3){
   float glow=pow(clamp(abs(U.z)*4.98,0.,1.),9.);
   float vein=.45+.32*sin(U.y*16.+U.x*19.+sin(U.z*13.+U.y*7.)*1.4);
   float grain2=hash(floor(U.xy*130.));
   float m=glow*.55+.08+vein*(.27+.11*grain2);
   color=color*.26+vec3(.04,.011,.008)+tint*m*(.16+.99*ember*ember);
 }
 color+=tint*ember*.052;
 color+=vec3(grain);
 color=mix(color,vec3(1.,.975,.89),flash);
 gl_FragColor=vec4(color,1.);
}`
export const env={tint:{value:new T.Vector3(1,.2,.08)},time:{value:0},night:{value:0},hot:{value:0},hit:{value:new T.Vector3(0,0,.4)}}
function material(){
 return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
 uniforms:{...env,flash:{value:0},ember:{value:0}},side:T.DoubleSide})
}
const memo=new Map()
function shapeFrom(array){
 const pts=array=>{let out=[]; for(let i=0;i<array.length;i+=2)out.push(new T.Vector2(array[i]/10000,array[i+1]/10000-.5));return out}
 const sh=new T.Shape(pts(array[0]))
 for(const hole of array.slice(1))sh.holes.push(new T.Path(pts(hole)))
 return sh
}
function extrude(loops,edges=null){
 let bevel=edges?.0042:.012
 const geom=new T.ExtrudeGeometry(shapeFrom(loops),{
  depth:.416-bevel*2, bevelEnabled:true,bevelSegments:3,bevelThickness:bevel,bevelSize:bevel,steps:1,curveSegments:2})
 geom.translate(0,0,-.416+bevel)
 geom.clearGroups()
 const pos=geom.attributes.position,normal=geom.attributes.normal,attr=new Float32Array(pos.count)
 if(edges){
  for(let i=0;i<pos.count;i+=3){
   if(Math.abs(normal.getZ(i))>.995)continue
   let x=0,y=0
   for(let j=0;j<3;j++){x+=pos.getX(i+j)/3;y+=pos.getY(i+j)/3}
   for(let j=0;j<edges.length;j+=4){
    let ax=edges[j]/1e4,ay=edges[j+1]/1e4-.5,dx=edges[j+2]/1e4-ax,dy=edges[j+3]/1e4-.5-ay
    let u=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
    if((x-ax-u*dx)**2+(y-ay-u*dy)**2<.000044){attr[i]=attr[i+1]=attr[i+2]=1;break}
   }
  }
 }
 geom.setAttribute('fracture',new T.BufferAttribute(attr,1))
 geom.computeBoundingBox()
 const cen=geom.boundingBox.getCenter(new T.Vector3()),size=geom.boundingBox.getSize(new T.Vector3())
 geom.translate(-cen.x,-cen.y,-cen.z)
 return {geom,cen,size}
}
export function geometry(char,split=false){
 const key=char+(split?'*':'')
 if(!memo.has(key)){
  const a=data[char]
  memo.set(key,split?a[2].map(([loops,edge])=>extrude(loops,edge)):[extrude(a[1])])
 }
 return memo.get(key)
}
export function makeGlyph(char,x,group,paint=material()){
 const model=new T.Group()
 group.add(model);model.position.set(x,.508,0)
 const obj={char,x,model,paint,pieces:[],split:false,hit:-99}
 const make=(split)=>{
  model.clear()
  obj.split=split
  obj.pieces=geometry(char,split).map(({geom,cen,size},i)=>{
   const mesh=new T.Mesh(geom,paint)
   mesh.position.copy(cen)
   model.add(mesh)
   return {mesh,cen,size,i}
  })
 }
 obj.splitUp=()=>{if(!obj.split)make(true)}
 make(false)
 return obj
}
export function prepare(word){for(let c of word){geometry(c);geometry(c,true)}}
