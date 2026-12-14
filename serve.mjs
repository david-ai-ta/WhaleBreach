import {createServer} from 'node:http'
import {bundle} from './build.mjs'
createServer(async(req,res)=>{
 if(!['/','/index.html'].includes(req.url.split('?')[0]))return res.writeHead(404).end()
 try{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(await bundle())}catch(e){res.writeHead(500).end(e.message)}
}).listen(5173,'127.0.0.1',()=>console.log('http://127.0.0.1:5173'))
