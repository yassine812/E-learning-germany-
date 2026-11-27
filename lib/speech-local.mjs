import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const limit = 16000 * 2 * 45;
const script = fileURLToPath(new URL('../recognize_german.py', import.meta.url));
let active = 0;

function transcribe(pcm) {
  return new Promise((resolve,reject)=>{
    const child = spawn(process.env.DEUTSCHWEG_PYTHON || 'python', [script], {
      windowsHide:true, stdio:['pipe','pipe','ignore']
    });
    const timeout = setTimeout(()=>child.kill(),20000);
    let response = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',chunk=>{response+=chunk;});
    child.on('error',reject);
    child.stdin.on('error',reject);
    child.on('close',code=>{
      clearTimeout(timeout);
      if (code!==0) return reject(Error('Recogniser unavailable'));
      try { resolve(JSON.parse(response)); }
      catch (error) { reject(error); }
    });
    child.stdin.end(pcm);
  });
}

export async function recognizeTake(req, res, respond, origin) {
  if (req.method!=='POST') return res.writeHead(405,{Allow:'POST'}).end();
  if (req.headers.origin!==origin) return res.writeHead(403).end();
  if (req.headers['content-type']!=='application/octet-stream') return res.writeHead(415).end();
  if (Number(req.headers['content-length'])>limit) return res.writeHead(413).end();
  if (active>=2) return respond(res,429,{error:'Une analyse est déjà en cours. Réessaie dans un instant.'});
  active++;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size>limit) return res.writeHead(413).end();
      chunks.push(chunk);
    }
    if (size<3200 || size%2) return respond(res,400,{error:'La prise est trop courte.'});
    return respond(res,200,await transcribe(Buffer.concat(chunks,size)));
  } catch {
    if (!res.destroyed) respond(res,503,{error:'L’analyse locale est indisponible. Tu peux réécouter ta prise.'});
  } finally {
    active--;
  }
}
