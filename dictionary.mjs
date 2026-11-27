const mime = path => path.endsWith('.json') ? 'application/json' : path.endsWith('.mp4') ? 'video/mp4' : path.endsWith('.m4a') ? 'audio/mp4' : path.endsWith('.mp3') ? 'audio/mpeg' : path.endsWith('.webp') ? 'image/webp' : path.endsWith('.jpg') ? 'image/jpeg' : path.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
function validKey(key) { return /^(assets|media)\/[a-zA-Z0-9._/-]+$/.test(key) && !key.split('/').some(p=>!p||p==='.'||p==='..'); }

const dictionaryCache=new Map();
const cleanText=value=>String(value||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').slice(0,300);
const wordKey=word=>word.normalize('NFC').toLocaleLowerCase('de-DE');
function bucketLetter(word){const c=word.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()[0];return /^[a-z]$/.test(c)?c:'other';}
async function externalJSON(url){const r=await fetch(url,{headers:{'User-Agent':'Deutschweg/2.0 (https://deutschweg-yassine.tuftedgrackle1.chatgpt.site)'},signal:AbortSignal.timeout(9000)});if(!r.ok)throw Error('Source unavailable');return r.json();}
async function dictionaryEntry(word,env){
  const irregular={bin:'sein',bist:'sein',ist:'sein',sind:'sein',seid:'sein',war:'sein',waren:'sein',gewesen:'sein',habe:'haben',hast:'haben',hat:'haben',habt:'haben',hatte:'haben',gehabt:'haben',esse:'essen',isst:'essen',sprichst:'sprechen',spricht:'sprechen',liest:'lesen',fährt:'fahren',fährst:'fahren',kann:'können',kannst:'können',möchte:'möchten',äpfel:'Apfel',häuser:'Haus',bücher:'Buch'};
  const key=wordKey(word),candidates=[key,irregular[key],key.endsWith('st')?key.slice(0,-2)+'en':null,key.endsWith('e')?key.slice(0,-1)+'en':null,key.endsWith('t')?key.slice(0,-1)+'en':null].filter(Boolean);
  for(const candidate of candidates){
    const letter=bucketLetter(candidate);let dict=dictionaryCache.get(letter);
    if(!dict){const object=await env.BUCKET?.get('assets/dictionary/'+letter+'.json');dict=object?await new Response(object.body).json():{};dictionaryCache.set(letter,dict);}
    if(dict[candidate])return dict[candidate];
  }
  return null;
}
async function lookupWord(word,env){
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(wordKey(word))))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const cacheKey='study/words/'+digest+'.json',cached=await env.BUCKET?.get(cacheKey);
  if(cached){const value=await new Response(cached.body).json();if(value.expires>Date.now())return value.result;}
  const entry=await dictionaryEntry(word,env),lemma=entry?.word||word;
  const result={word,lemma,translations:entry?.fr||[],ipa:entry?.ipa||'',pos:entry?.pos||'',dictionarySource:entry?'FreeDict / WikDict · CC BY-SA 3.0':null,examples:[],pronunciation:null};
  const jobs=[
    (async()=>{const u=new URL('https://api.tatoeba.org/v1/sentences');for(const [k,v] of Object.entries({lang:'deu',q:lemma,sort:'relevance','trans:lang':'fra','trans:is_direct':'yes','showtrans:lang':'fra',limit:'8',word_count:'3-16',is_unapproved:'no'}))u.searchParams.set(k,v);const data=await externalJSON(u);result.examples=(data.data||[]).filter(s=>s.text?.length>=10&&s.text.length<=150&&s.text.split(/\s+/).length>=3&&s.translations?.some(t=>t.lang==='fra')).slice(0,2).map(s=>({de:s.text,fr:s.translations.find(t=>t.lang==='fra').text,url:'https://tatoeba.org/en/sentences/show/'+s.id,author:s.owner,translationAuthor:s.translations.find(t=>t.lang==='fra').owner,license:s.license}));})(),
    (async()=>{const names=[...new Set([word,word.toLocaleLowerCase('de-DE'),lemma])],titles=names.map(w=>'File:De-'+w+'.ogg');const u=new URL('https://commons.wikimedia.org/w/api.php');for(const [k,v] of Object.entries({action:'query',titles:titles.join('|'),prop:'imageinfo',iiprop:'url|extmetadata',format:'json'}))u.searchParams.set(k,v);const data=await externalJSON(u),pages=Object.values(data.query?.pages||{});for(const title of titles){const page=pages.find(p=>p.title===title),image=page?.imageinfo?.[0];if(image&&/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(image.url)){result.pronunciation={url:image.url,source:image.descriptionurl,text:title.slice(8,-4),artist:cleanText(image.extmetadata?.Artist?.value),license:cleanText(image.extmetadata?.LicenseShortName?.value)};break;}}})()
  ];
  if(!result.translations.length)jobs.push((async()=>{const u=new URL('https://api.mymemory.translated.net/get');u.searchParams.set('q',word);u.searchParams.set('langpair','de|fr');const data=await externalJSON(u);if(data.responseStatus===200&&data.responseData?.translatedText){result.translations=[cleanText(data.responseData.translatedText)];result.dictionarySource='MyMemory';}})());
  await Promise.allSettled(jobs);
  if(!result.translations.length&&!result.examples.length)throw Error('No entry found');
  if(env.BUCKET)await env.BUCKET.put(cacheKey,JSON.stringify({expires:Date.now()+7*86400000,result}),{httpMetadata:{contentType:'application/json'}});
  return result;
}

export function createHandler(files) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url), path = decodeURIComponent(url.pathname);
      if(path==='/api/version')return new Response(files['build.json']?.text||'{"id":"development"}',{headers:{'content-type':'application/json','cache-control':'no-store'}});
      if(path==='/api/word'){
        if(request.method!=='GET')return Response.json({error:'Method not allowed'},{status:405});
        const word=(url.searchParams.get('q')||'').trim();
        if(!/^[\p{L}\p{M}][\p{L}\p{M}’' -]{0,63}$/u.test(word)||word.split(/\s+/).length>3)return Response.json({error:'Sélectionne un mot allemand.'},{status:400});
        try{return Response.json(await lookupWord(word,env),{headers:{'cache-control':'private, max-age=3600'}});}
        catch{return Response.json({error:'Ce mot est momentanément indisponible. Essaie sa forme de base.'},{status:503});}
      }
      if (path === '/api/health') return Response.json({ok:true, storage:!!env.BUCKET, edition:'edited-lessons'});
      if (path === '/api/local') return Response.json({available:false,hosted:true});
      // Sites validates owner-private service access before this Worker runs.
      // The ingestion route remains protected by the existing Site audience.
      if (path.startsWith('/_ingest/')) {
        const key = path.slice('/_ingest/'.length);
        if (!validKey(key)) return new Response('Invalid media key',{status:400});
        if (request.method === 'HEAD') {
          const obj = await env.BUCKET.head(key);
          return obj ? new Response(null,{headers:{'content-length':String(obj.size),'x-content-sha256':obj.customMetadata?.sha256||'',etag:obj.httpEtag}}) : new Response(null,{status:404});
        }
        if (request.method !== 'PUT') return new Response('Method not allowed',{status:405});
        const size=Number(request.headers.get('content-length')||0);
        if (!size || size > 95*1024*1024) return new Response('Invalid media size',{status:413});
        const sha=url.searchParams.get('sha256')||'';
        if (!/^[a-f0-9]{64}$/.test(sha)) return new Response('Missing checksum',{status:400});
        const obj = await env.BUCKET.put(key, request.body, {httpMetadata:{contentType:mime(key)},customMetadata:{sha256:sha}});
        return Response.json({ok:true,key,size:obj.size,sha256:sha},{status:201});
      }
      if (path.startsWith('/assets/') || path.startsWith('/media/')) {
        if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
        const key=path.slice(1);
        if (!validKey(key)) return new Response('Not found',{status:404});
        if (request.method==='HEAD') {
          const obj=await env.BUCKET.head(key);
          if(!obj)return new Response(null,{status:404});
          return new Response(null,{headers:{'content-type':key.endsWith('.json')?'application/json':(obj.httpMetadata?.contentType||mime(key)),'content-length':String(obj.size),'accept-ranges':'bytes',etag:obj.httpEtag}});
        }
        let obj;
        try { obj=await env.BUCKET.get(key,{range:request.headers}); }
        catch { return new Response('Invalid range',{status:416}); }
        if (!obj) return new Response('Not found',{status:404});
        const headers=new Headers();obj.writeHttpMetadata(headers);
        headers.set('content-type',key.endsWith('.json')?'application/json':(obj.httpMetadata?.contentType||mime(key)));
        headers.set('etag',obj.httpEtag);headers.set('accept-ranges','bytes');
        headers.set('cache-control','private, max-age=86400');
        headers.set('x-content-type-options','nosniff');
        let status=200;
        if (obj.range && request.headers.has('range')) {
          const offset=obj.range.offset||0,length=obj.range.length||obj.size;
          headers.set('content-range',`bytes ${offset}-${offset+length-1}/${obj.size}`);
          headers.set('content-length',String(length));status=206;
        } else headers.set('content-length',String(obj.size));
        return new Response(obj.body,{status,headers});
      }
      const key=path==='/'?'index.html':path.slice(1),file=files[key];
      if (!file) return new Response('Not found',{status:404});
      return new Response(request.method==='HEAD'?null:file.text,{headers:{'content-type':file.type,'cache-control':'no-cache','x-content-type-options':'nosniff'}});
    }
  };
}
