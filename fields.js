import * as T from 'three'
import data from './glyphs.json'

// Shared outline distances and tileable grain maps for ice and sand.
const fields=new Map()
export function distanceTexture(char){
 if(fields.has(char))return fields.get(char)
 const w=336,h=280,el=document.createElement('canvas')
 el.width=w;el.height=h
 const c=el.getContext('2d')
 c.translate(w/2,12);c.scale(.0256,.0256);c.beginPath()
 for(const path of data[char][1]){
  c.moveTo(path[0],path[1])
  for(let i=2;i<path.length;i+=2)c.lineTo(path[i],path[i+1])
  c.closePath()
 }
 c.fill('evenodd')
 const a=c.getImageData(0,0,w,h).data,d=new Uint8Array(w*h)
 // 3-4 chamfer distance for the rolled edge and the direction of the bevel.
 for(let i=w+1;i<d.length-w;i++){
  if(a[i*4+3]>127)d[i]=Math.min(255,d[i-1]+3,d[i-w]+3,d[i-w+1]+4,d[i-w-1]+4)
 }
 for(let i=d.length-w-2;i>w;i--)if(d[i])d[i]=Math.min(d[i],d[i+1]+3,d[i+w]+3,d[i+w-1]+4,d[i+w+1]+4)
 const field=new T.DataTexture(d,w,h,T.RedFormat)
 field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true
 fields.set(char,field)
 return field
}
let tex
export function grit(){
 if(tex)return tex
 let state=7541
 const pix=new Uint8Array(256*256*4)
 for(let i=0;i<pix.length;i++){
  state=(Math.imul(state,1664525)+1013904223)>>>0
  pix[i]=state>>>24
 }
 tex=new T.DataTexture(pix,256,256,T.RGBAFormat)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
 return tex
}

// The running totals keep every finishing strike at exactly 100,000 points,
// including words whose length does not divide the total evenly.
const particleCount=100_000
export function glyphCount(length,i){
 return Math.round((i+1)*particleCount/length)-Math.round(i*particleCount/length)
}

// The full 3D column behind a pixel is filled, including the back of each letter.
const pointBanks=new Map(),ranges=new Map()
export function bank(char){
 if(pointBanks.has(char))return pointBanks.get(char)
 const limit=Math.ceil(particleCount/3),field=distanceTexture(char).image.data
 const pos=new Float32Array(limit*3)
 const width=data[char][0]
 let state=char.charCodeAt(0)*737
 const r=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<pos.length;){
  const x=(r()-.5)*width,y=r()
  if(!field[336*Math.floor(y*256+12)+Math.floor(168+x*256)])continue
  pos[i++]=x;pos[i++]=y;pos[i++]=-.375*r()**1.65
 }
 const attr=new T.BufferAttribute(pos,3)
 pointBanks.set(char,attr)
 return attr
}
export function samples(char,count){
 const id=char+count
 if(!ranges.has(id)){
  const g=new T.BufferGeometry()
  g.setAttribute('position',bank(char));g.setDrawRange(0,count)
  ranges.set(id,g)
 }
 return ranges.get(id)
}
