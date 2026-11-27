'use strict';

const tutorCatalog = {scenes:{},chapters:{},motion:{}};
let letterDemoWords = {};
let letterDemoNames = {};
let tutorPresenterTakes = {};
const pronunciationMotion=new Map();
const tutorAlphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜß';
const tutorPictures=new Set('Apfel Ball Cent Dino Elefant Fisch Garten Haus Igel Jacke Katze Lampe Maus Nacht Oma Papier Quelle Rakete Sonne Tiger Uhr Vogel Wasser Xylophon Yoga Zebra Äpfel Öl Übung'.split(' '));
const letterIPA=['aː','beː','tseː','deː','eː','ɛf','ɡeː','haː','iː','jɔt','kaː','ɛl','ɛm','ɛn','oː','peː','kuː','ɛʁ','ɛs','teː','uː','faʊ̯','veː','ɪks','ˈʏpsilɔn','tsɛt','ɛː','øː','yː','ɛsˈtsɛt'];

function tutorLetter(item) {
  return /^([A-ZÄÖÜß])(?: wie |\.$)/u.exec(item?.text)?.[1]||'';
}

async function loadTutorCatalog(){
  try {
    const response=await fetch('assets/audio/tutor/catalog.json');
    if(response.ok)Object.assign(tutorCatalog,await response.json());
  } catch {}
}
const humanCatalog={fps:25,size:[112,100],columns:10,sources:{},letterTimings:{}};
async function loadHumanCatalog(){
  try{
    const response=await fetch('assets/tutor/human/catalog.json');
    if(response.ok)Object.assign(humanCatalog,await response.json());
  }catch{}
}
async function loadPronunciation(file){
  try{
    const response=await fetch('assets/audio/tutor/'+file);
    if(!response.ok)return {};
    const recordings=await response.json();
    for(const voices of Object.values(recordings)){
      for(const take of Object.values(voices))pronunciationMotion.set(take.src,take.motion);
    }
    return recordings;
  }catch{return {};}
}
const tutorReady=Promise.all([loadTutorCatalog(),loadHumanCatalog(),tutorMotionReady,
  fetch('assets/tutor/presenter/catalog.json').then(response=>response.ok?response.json():{})
    .then(takes=>{tutorPresenterTakes=takes;}).catch(()=>{}),
  loadPronunciation('demo-words.json').then(words=>{letterDemoWords=words;}),
  loadPronunciation('demo-letters.json').then(letters=>{letterDemoNames=letters;})]);

function tutorCharacter(person,poster='') {
  return `<div class="tutor-human" data-tutor-rig data-person="${person}" ${poster?'data-filmed':''} aria-hidden="true">
    <img class="tutor-photo" src="${poster||'/assets/tutor/human/'+person+'.webp'}" alt="" width="640" height="640">
    <canvas class="tutor-photo" width="640" height="640" data-tutor-frame></canvas>
  </div>`;
}

const framesCache=new Map();
function loadMouthSheet(filename) {
  if(!framesCache.has(filename)){
    if(framesCache.size>=8)framesCache.delete(framesCache.keys().next().value);
    const img=new Image();
    img.src='/assets/tutor/human/'+filename;
    framesCache.set(filename,img);
  }
  return framesCache.get(filename);
}

function knownMouthPattern(person,value) {
  const sex=person==='ben'?'male':'female';
  const text=value?.toLowerCase()||'';
  const index=/[fvw]/u.test(text)?5:/[aoäu]/u.test(text)?0:4;
  const clip=letterDemoNames[tutorAlphabet[index]]?.[sex];
  return humanCatalog.sources[clip?.src||`/speech/letters/${index}-${sex}.mp3`];
}

function illustrativeMouth(person,vowel,activity,time) {
  if(activity<.09)return null;
  const entry = person==='maya'
    ? humanCatalog.sources[tutorCatalog.scenes.start?.ar?.src]
    : knownMouthPattern(person,vowel);
  if(!entry)return null;
  const count=entry[1];
  const fraction=person==='maya' ? .13+.011*Math.sin(time*18)+activity*.015 : .19+activity*.11;
  let index=Math.min(count-1,Math.floor(count*fraction));
  if(entry[5]?.[index]===-1){
    const active=entry[5].findIndex((value,frame)=>frame>=index&&value>=0);
    if(active>=0)index=active;
  }
  return {entry,index};
}
function tutorStageHTML({person,title,caption,board,controls,lang,poster='',close=false}) {
  const name=person==='maya'?(lang==='ar'?'مايا · المعلّمة':'Maya · Professeure'):person==='ben'?'Ben':'Léa';
  return `<section class="tutor-show ${poster?(close?'is-close':''):'tutor-board-only'}" data-tutor-show dir="ltr">
    <div class="tutor-set">
      ${poster?`<div class="tutor-performer">
        ${tutorCharacter(person,poster)}
        <span class="tutor-name" lang="${lang}">${name}</span>
      </div>`:''}
      <div class="tutor-board" data-tutor-board>${board}</div>
      ${poster?`<button type="button" data-tutor-zoom class="tutor-focus" aria-pressed="${close}" aria-label="${lang==='ar'?(close?'العودة إلى العرض العادي':'تكبير الوجه'):(close?'Revenir au cadrage normal':'Agrandir le visage')}">${icon('search')} ${lang==='ar'?'تكبير الوجه':'Agrandir'}</button>`:''}
    </div>
    <div class="tutor-console" dir="${lang==='ar'?'rtl':'ltr'}">
      <h3 class="tutor-title">${esc(title)}</h3>
      <p class="tutor-caption" data-tutor-caption>${esc(caption)}</p>
      <p class="tutor-demo-status" data-tutor-demo-status role="status" hidden></p>
      ${controls}
      <button type="button" class="primary tutor-demo-next" data-tutor-demo-next hidden>${lang==='ar'?'تابع':'Continuer'} ${icon('chevron')}</button>
      <fieldset class="tutor-inspector" data-tutor-inspector hidden>
        <legend>${lang==='ar'?'صورة بصورة':'Image par image'}</legend>
        <div class="tutor-frame-controls" dir="ltr">
          <button type="button" class="icon-btn" data-tutor-step="-1" aria-label="${lang==='ar'?'الصورة السابقة':'Image précédente'}">${icon('back')}</button>
          <input type="range" min="0" max="1" value="0" step="1" data-tutor-scrub aria-label="${lang==='ar'?'وضعية الشفتين':'Position des lèvres'}">
          <button type="button" class="icon-btn" data-tutor-step="1" aria-label="${lang==='ar'?'الصورة التالية':'Image suivante'}">${icon('chevron')}</button>
        </div>
      </fieldset>
    </div>
  </section>`;
}

function tutorLetterBoard(letters,lang) {
  const intro=letters.length===2&&letters[0]==='A'&&letters[1]==='G';
  return `<div class="tutor-board-note" lang="${lang}" dir="auto">${lang==='ar'?'الحروف الألمانية':'L’alphabet allemand'}</div>
    <div class="tutor-letters" lang="de" data-letter-pair>${letters.map((letter,index)=>
      (intro&&index===1?'<span class="tutor-range">–</span>':'')+`<strong>${esc(letter)}</strong>`).join('')}</div>`;
}

function tutorExampleBoard(item,lang,alphabetDemo=false) {
  if(!item)return '';
  const match=/^([A-ZÄÖÜß]) wie (.+)\.$/u.exec(item.text);
  const letter=tutorLetter(item);
  const picture=match&&tutorPictures.has(match[2])&&match[2]+'.webp';
  const text=item.text.trim();
  const exactWords=alphabetDemo&&letter ? (match?[letter,match[2]]:[letter]) : text.match(/\S+/gu)||[];
  return `<div class="tutor-board-note" lang="${lang}" dir="auto">${lang==='ar'?'مثال بالألمانية':'Exemple en allemand'}</div>
    ${letter?`<div class="tutor-object"><div class="tutor-letter-sound" lang="de"><strong>${esc(letter)}</strong><span>[${letterIPA[tutorAlphabet.indexOf(letter)]}]</span></div>
      ${picture?`<img width="84" height="84" alt="" src="/assets/tutor/${picture}">`:''}</div>`:''}
    <p class="tutor-german${text.length>64?' is-long':''}" lang="de" dir="ltr">${exactWords.map((word,i)=>
      `<span data-tutor-word="${i}">${esc(word)}</span>`).join(alphabetDemo&&letter?' · ':' ')}</p>`;
}


function tutorMouthLayer(person){
  const mouth=tutorMotion.portraits[person]?.lip;
  if(!mouth?.[2])return null;
  const layer=document.createElement('canvas');
  const mask=document.createElement('canvas');
  const paint=layer.getContext('2d');
  const matte=mask.getContext('2d');
  let geometry='';
  return (sheet,index,rect,tile)=>{
    const [left,top,right,bottom]=rect;
    const width=right-left,height=bottom-top;
    if(rect.join(':')!==geometry){
      geometry=rect.join(':');
      layer.width=mask.width=width;
      layer.height=mask.height=height;
      const [x,y,span]=mouth;
      matte.translate(x-left,y-top);
      matte.scale(span*.94,span*.72);
      const fade=matte.createRadialGradient(0,0,.59,0,0,1);
      fade.addColorStop(0,'black');
      fade.addColorStop(1,'transparent');
      matte.fillStyle=fade;
      matte.fillRect(-1,-1,2,2);
    }
    const [w,h]=tile;
    paint.globalCompositeOperation='copy';
    paint.drawImage(sheet,index%humanCatalog.columns*w,Math.floor(index/humanCatalog.columns)*h,w,h,0,0,width,height);
    paint.globalCompositeOperation='destination-in';
    paint.drawImage(mask,0,0);
    return layer;
  };
}

function makeTutorRig(host) {
  const portrait=$('[data-person]',host);
  const caption=$('[data-tutor-caption]',host);
  const words=$$('[data-tutor-word]',host);
  let previousWord=-1;
  function paintText(line,word) {
    if(caption&&line!==null&&caption.textContent!==line)caption.textContent=line;
    if(word===previousWord)return;
    words[previousWord]?.classList.remove('is-current');
    words[word]?.classList.add('is-current');
    previousWord=word;
  }
  if(!portrait||portrait.hasAttribute('data-filmed')){
    return ({word=-1,line=null}={})=>paintText(line,word);
  }
  const person=portrait.dataset.person;
  const photo=$('img',portrait);
  const canvas=$('canvas',portrait);
  const filmed=portrait.hasAttribute('data-filmed');
  const paint=canvas.getContext('2d');
  const faceMotion=filmed?null:makeTutorFaceMotion(person);
  const mouthLayer=tutorMouthLayer(person);
  const texture=document.createElement('canvas');
  texture.width=texture.height=portraitSize;
  const compose=texture.getContext('2d');
  const start=performance.now();
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let lastDrawing='',lastSprite='';

  return ({time=0,mediaTime=0,source='',activity=0,word=-1,vowel='',line=null,speaking=false,hold=false,moving=false}={})=>{
    host.classList.toggle('is-speaking',speaking);
    const matched=humanCatalog.sources[source];
    const exact=matched?.[2]===person;
    host.dataset.tutorSync=filmed?'video':exact?'audio':'illustrative';
    const frame=(speaking||hold)&&exact
      ? {entry:matched,index:Math.min(matched[1]-1,Math.floor(mediaTime*(matched[4]||humanCatalog.fps)))}
      : speaking ? illustrativeMouth(person,vowel,activity,time) : null;
    const atlasIndex=frame?.entry[5]?.[frame.index]??frame?.index??-1;
    const file=frame?.entry[0];
    const sheet=atlasIndex>=0 ? loadMouthSheet(file) : null;
    const hasMouth=sheet?.complete&&sheet.naturalWidth;
    const canMove=Boolean(faceMotion);
    const pulse=(performance.now()-start)*.001;
    const motion=canMove&&(speaking||moving&&!reducedMotion.matches)&&!hold;
    const poseFrame=motion?Math.floor(pulse*30):'hold';
    const sprite=hasMouth?file+':'+atlasIndex:'rest';
    const drawing=sprite+':'+poseFrame;
    if(!filmed&&drawing!==lastDrawing&&photo.complete&&photo.naturalWidth){
      if(sprite!==lastSprite){
        compose.drawImage(photo,0,0,portraitSize,portraitSize);
        if(hasMouth){
          const tile=frame.entry[6]||humanCatalog.size;
          const [width,height]=tile;
          const [left,top,right,bottom]=frame.entry[3];
          if(mouthLayer)compose.drawImage(mouthLayer(sheet,atlasIndex,frame.entry[3],tile),left,top);
          else compose.drawImage(sheet,atlasIndex%humanCatalog.columns*width,Math.floor(atlasIndex/humanCatalog.columns)*height,
            width,height,left,top,right-left,bottom-top);
        }
        lastSprite=sprite;
      }
      const speakingEnergy=speaking?Math.max(activity,hasMouth?.25:0):0;
      const rendered=canMove?faceMotion(texture,sprite,pulse,speakingEnergy,!motion):null;
      paint.drawImage(rendered||texture,0,0);
      canvas.dataset.tutorFace=rendered?'mesh':'still';
      if(hasMouth)canvas.dataset.presented=String(frame.index);
      else delete canvas.dataset.presented;
      lastDrawing=drawing;
    }

    paintText(line,word);
  };
}
function tutorEnergy(source,time) {
  const frames=pronunciationMotion.get(source)||tutorCatalog.motion[source];
  if(!frames)return 0;
  const frame=Math.max(0,time*25);
  const left=Math.floor(frame);
  const mix=frame-left;
  return ((Number(frames[left])||0)*(1-mix)+(Number(frames[left+1])||0)*mix)/9;
}
