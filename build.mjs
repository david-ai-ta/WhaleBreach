import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
export async function bundle(){
 const [js,css,html,license,musicCSS]=await Promise.all([
 build({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,legalComments:'inline'}),
 readFile('src/style.css','utf8'),readFile('src/page.html','utf8'),readFile('node_modules/three/LICENSE','utf8'),readFile('src/music.css','utf8')])
 return html.replace('<head>',()=>'<head>\n<!-- Three.js\n'+license+'-->').replace('/*css*/',()=>css+musicCSS).replace('/*js*/',()=>js.outputFiles[0].text.replaceAll('</script','<\\/script'))
}
if(process.argv[1].endsWith('build.mjs')) await writeFile('index.html',await bundle())
