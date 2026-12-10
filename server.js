const http=require('node:http'); const fs=require('node:fs'); const path=require('node:path');
// Minimal local .env loader; Vercel supplies environment variables itself.
try { for (const line of fs.readFileSync(path.join(__dirname,'.env'),'utf8').split(/\r?\n/)) { const m=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/); if(m && !process.env[m[1]]) process.env[m[1]]=m[2].replace(/^['"]|['"]$/g,''); } } catch {}
const analyze=require('./api/analyze');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json'};
const server=http.createServer(async(req,res)=>{
  if(req.url==='/api/analyze' && req.method==='POST'){
    let body=''; req.on('data',c=>{body+=c;if(body.length>30000) req.destroy();});
    req.on('end',()=>{try{req.body=JSON.parse(body||'{}');}catch{req.body={};} const out={status(n){res.statusCode=n;return this;},json(data){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));}}; analyze(req,out);}); return;
  }
  let pathname=decodeURIComponent((req.url||'/').split('?')[0]); if(pathname==='/') pathname='/index.html';
  const file=path.join(__dirname,'public',pathname.replace(/^\/+/,''));
  if(!file.startsWith(path.join(__dirname,'public'))) {res.writeHead(403);return res.end('Forbidden');}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(data);});
});
const port=process.env.PORT||3000; server.listen(port,()=>console.log(`BriefReady running at http://localhost:${port}`));
