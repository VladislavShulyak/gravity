const fs=require('node:fs'),esbuild=require('esbuild')
const get=f=>fs.readFileSync(f,'utf8')
const font=(name,w)=>fs.readFileSync('node_modules/@fontsource/'+name+'/files/'+name+'-latin-'+w+'-normal.woff2').toString('base64')
const script=esbuild.buildSync({entryPoints:['game.js'],bundle:true,loader:{'.jpg':'dataurl'},format:'iife',target:'es2020',minify:true,write:false,legalComments:'inline'}).outputFiles[0].text
const licenses=['three','@fontsource/archivo-black','@fontsource/barlow-condensed'].map(f=>get('node_modules/'+f+'/LICENSE')).join('\n').replace(/--/g,'==')
const html=get('template.html').replace('FONT_BLACK',font('archivo-black',400)).replace('FONT_HEAVY',font('barlow-condensed',900)).replace('MAIN_SCRIPT',()=>script.replace(/<\/script/gi,'<\\/script')).replace('LICENSES',()=>licenses)
fs.writeFileSync('index.html',html)
