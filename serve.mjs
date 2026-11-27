import http from 'node:http';
import {createHmac} from 'node:crypto';
import {createReadStream,existsSync} from 'node:fs';
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {resolve,join,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {handleSession} from './api/session.js';
import {authConfig,cookieName,sessionUser} from './lib/session.js';
import {createHandler} from './dictionary.mjs';
import {recognizeTake} from './lib/speech-local.mjs';

const root = fileURLToPath(new URL('.',import.meta.url));
const web = join(root,'web');
const contentRoot = resolve(process.env.DEUTSCHWEG_CONTENT_DIR ||
  (existsSync(join(web,'course.json')) ? root : join(root,'..','deutschweg-local')));
const contentWeb = join(contentRoot,'web');
process.env.DEUTSCHWEG_CONTENT_DIR = contentRoot;
const port = Number(process.argv[2] || 8780);
const userData = join(process.env.LOCALAPPDATA || process.env.XDG_DATA_HOME || join(homedir(),'.local','share'),'Deutschweg');
const accountDirectory = join(userData,'illustrated-accounts');
const localCookie = 'deutschweg-illustrated-session';
const courseFile = join(contentWeb,'course.json');
const course = JSON.parse(await readFile(courseFile,'utf8').catch(error=>{
  if(error.code==='ENOENT')throw Error('Indique le dossier de la copie locale dans DEUTSCHWEG_CONTENT_DIR.');
  throw error;
}));
const videos = new Set(course.lessons.map(lesson=>lesson.mediaUrl));
const posters = new Set(course.lessons.map(lesson=>lesson.poster));
process.env.DEUTSCHWEG_AUTH = await readFile(join(userData,'session-preview.json'),'utf8');
const auth = authConfig();
if (!auth) throw Error('Le profil local Deutschweg est invalide.');
process.env.DEUTSCHWEG_ACCOUNTS_DATA = createHmac('sha256',Buffer.from(auth.key,'hex')).update('illustrated/accounts').digest('hex');
await mkdir(accountDirectory,{recursive:true});

const store = {
  async get(id) {
    try { return await readFile(join(accountDirectory,id),'utf8'); }
    catch (e) { if (e.code==='ENOENT') return null; throw e; }
  },
  async create(id,record) {
    try { await writeFile(join(accountDirectory,id),record,{flag:'wx'}); return true; }
    catch (e) { if (e.code==='EEXIST') return false; throw e; }
  }
};
const dictionary = createHandler({});
const wordCache = new Map();
const dictionaryStore = {
  async get(key) {
    if (wordCache.has(key)) return {body:wordCache.get(key)};
    if (!/^assets\/dictionary\/[a-z]+\.json$/u.test(key)) return null;
    try { return {body:await readFile(join(contentWeb,key))}; }
    catch (e) { if (e.code==='ENOENT') return null; throw e; }
  },
  async put(key,body) {
    if (wordCache.size>=120) wordCache.delete(wordCache.keys().next().value);
    wordCache.set(key,body);
  }
};

const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.webp':'image/webp',
  '.png':'image/png', '.jpg':'image/jpeg', '.mp4':'video/mp4', '.m4a':'audio/mp4', '.mp3':'audio/mpeg',
  '.wasm':'application/wasm', '.woff2':'font/woff2', '.vtt':'text/vtt; charset=utf-8'
};
const localFiles = new Map([
  ['/course.json',courseFile],
  ['/solutions.json',join(contentWeb,'solutions.json')],
  ['/api/reviewed-journey',join(root,'data','reviewed-journey.json')],
  ['/api/workbook-keys',join(contentRoot,'data','workbook-keys.json')]
]);

function json(res,status,body) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'});
  res.end(JSON.stringify(body));
}

function sessionCookieFromRequest(req) {
  const value = (req.headers.cookie || '').split(';').map(s=>s.trim()).find(cookie=>cookie.startsWith(localCookie+'='));
  return value ? cookieName + value.slice(localCookie.length) : '';
}

function isProtected(path) {
  return path==='/course.json' || path==='/solutions.json' || path.startsWith('/api/') ||
    path.startsWith('/videos/') || path.startsWith('/posters/') || path.startsWith('/assets/unterricht/cours-') ||
    /^\/assets\/(audio|book-audio|books|text|dictionary|words)\//u.test(path);
}

async function serveSession(req,res,origin) {
  if (req.method==='POST' || req.method==='DELETE') {
    if (req.headers.origin!==origin) return res.writeHead(403).end();
    req.headers.origin='https://'+req.headers.host;
  }
  if (req.method==='POST') {
    const chunks=[];
    let size=0;
    for await (const chunk of req) {
      size+=chunk.length;
      if (size>4096) return json(res,413,{error:'Requête trop longue.'});
      chunks.push(chunk);
    }
    try { req.body=JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { return json(res,400,{error:'Requête invalide.'}); }
  }
  const adapter={
    setHeader(name,value) {
      res.setHeader(name,name.toLowerCase()==='set-cookie'
        ? value.replace(cookieName,localCookie).replace('; Secure','') : value);
    },
    status(code) {res.statusCode=code;return this;},
    json(body) {json(res,res.statusCode,body);},
    end() {res.end();}
  };
  return handleSession(req,adapter,store);
}

async function sendFile(req,res,path) {
  const file=await stat(path).catch(e=>{if (e.code==='ENOENT'||e.code==='ENOTDIR') return null;throw e;});
  if (!file?.isFile()) return json(res,404,{error:'Contenu introuvable.'});
  const headers={
    'Content-Type':types[extname(path)] || 'application/octet-stream',
    'Accept-Ranges':'bytes','Content-Length':file.size,
    'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-cache'
  };
  let start=0,end=file.size-1,status=200;
  if (req.headers.range) {
    const match=/^bytes=(\d*)-(\d*)$/u.exec(req.headers.range);
    if (!match || (!match[1]&&!match[2])) return res.writeHead(416,{'Content-Range':'bytes */'+file.size}).end();
    start=match[1]?Number(match[1]):Math.max(0,file.size-Number(match[2]));
    end=match[1]&&match[2]?Math.min(end,Number(match[2])):end;
    if (start>end) return res.writeHead(416,{'Content-Range':'bytes */'+file.size}).end();
    status=206;
    headers['Content-Range']=`bytes ${start}-${end}/${file.size}`;
    headers['Content-Length']=end-start+1;
  }
  res.writeHead(status,headers);
  if (req.method==='HEAD' || !file.size) return res.end();
  const stream=createReadStream(path,{start,end});
  stream.on('error',()=>res.destroy());
  res.on('close',()=>stream.destroy());
  stream.pipe(res);
}

async function handle(req,res) {
  if (!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)) return res.writeHead(400).end();
  const origin='http://'+req.headers.host;
  const url=new URL(req.url,origin);
  const path=decodeURIComponent(url.pathname);
  if (path.includes('//') || path.includes('\\') || path.includes('\0') || path.split('/').some(segment=>segment.startsWith('.'))) return res.writeHead(404).end();
  req.headers.cookie=sessionCookieFromRequest(req);
  if (path==='/api/session') return serveSession(req,res,origin);
  const reviewOrigin = origin.replace(/:8781$/u,':8780');
  const previousServer = path==='/api/speech' && port===8781 && req.headers.origin===reviewOrigin;
  if(previousServer) {
    res.setHeader('Access-Control-Allow-Origin',reviewOrigin);
    res.setHeader('Access-Control-Allow-Credentials','true');
    res.setHeader('Vary','Origin');
    if(req.method==='OPTIONS') {
      return res.writeHead(204,{'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type'}).end();
    }
  }
  if (isProtected(path)&&!sessionUser(req,auth)) return json(res,401,{error:'Connecte-toi pour accéder à ton cours.'});
  if (path==='/api/speech') return recognizeTake(req,res,json,previousServer?reviewOrigin:origin);
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{'Allow':'GET, HEAD'}).end();
  if (path==='/api/word') {
    const word=await dictionary.fetch(new Request(url),{BUCKET:dictionaryStore});
    res.writeHead(word.status,Object.fromEntries(word.headers));
    return res.end(req.method==='HEAD'?undefined:Buffer.from(await word.arrayBuffer()));
  }
  if (localFiles.has(path)) return sendFile(req,res,localFiles.get(path));
  if (path.startsWith('/api/')) return json(res,404,{error:'Contenu introuvable.'});
  if (!path.startsWith('/assets/') && (videos.has(path)||posters.has(path))) return sendFile(req,res,join(contentRoot,path.slice(1)));
  const file=resolve(web,path==='/'?'index.html':path.slice(1));
  if (!file.startsWith(web+sep)) return res.writeHead(404).end();
  if(contentWeb!==web&&path.startsWith('/assets/')&&!existsSync(file)){
    const asset=resolve(contentWeb,path.slice(1));
    if(!asset.startsWith(contentWeb+sep))return res.writeHead(404).end();
    return sendFile(req,res,asset);
  }
  return sendFile(req,res,file);
}

http.createServer((req,res)=>{
  handle(req,res).catch(e=>{
    console.error(e.message);
    if (res.headersSent) res.destroy();
    else json(res,500,{error:'Impossible de charger le cours local.'});
  });
}).listen(port,'127.0.0.1',()=>console.log(`Deutschweg local · http://127.0.0.1:${port}/`));
