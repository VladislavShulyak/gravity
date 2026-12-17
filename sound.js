import samples from './sfx.json'
let audio,volume,clips={},compressor
export let enabled=true
export function toggle(){
 enabled=!enabled
 if(volume)volume.gain.value=enabled?.72:0
 if(enabled)play('key')
 return enabled
}
export function play(name,rate=1,gain=1,delay=0){
 if(!enabled)return
 try{
 if(!audio){
  const Audio=window.AudioContext||window.webkitAudioContext
  audio=new Audio({latencyHint:'interactive'})
  volume=audio.createGain()
  compressor=audio.createDynamicsCompressor()
  compressor.threshold.value=-10;compressor.knee.value=11
  compressor.ratio.value=5;compressor.attack.value=.002;compressor.release.value=.13
  volume.gain.value=.72
  compressor.connect(volume);volume.connect(audio.destination)
 }
 if(audio.state==='suspended')audio.resume()
 if(!clips[name]){
  const raw=atob(samples[name]),a=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i)
  const pcm=new Int16Array(a.buffer),clip=audio.createBuffer(1,pcm.length,24000),buf=clip.getChannelData(0)
  for(let i=0;i<pcm.length;i++)buf[i]=pcm[i]/32768
  clips[name]=clip
 }
 let src=audio.createBufferSource(),amp=audio.createGain()
 amp.gain.value=gain;src.buffer=clips[name];src.playbackRate.value=rate;src.connect(amp);amp.connect(compressor);src.start(audio.currentTime+delay)
 }catch{}
}
