'use strict';

let visualLessons = new Map();

async function loadVisualLessons() {
  const response=await fetch('assets/visual-lessons.tsv');
  if(!response.ok)return;
  const rows=(await response.text()).split(/\r?\n/u).filter(line=>line&&!line.startsWith('#'));
  visualLessons=new Map(rows.map(line=>{
    const [id,view,focus,visual,fr,ar]=line.split('\t');
    return [id,{view,focus:focus.split('|'),visual:visual.split('|'),fr,ar}];
  }));
}

const visualHeadings = {
  spelling:['Les sons dans les mots','الأصوات داخل الكلمات'], dialogue:['Les répliques dans le dialogue','الجمل في الحوار'],
  contrast:['Ce qui change','ما الذي يتغيّر؟'], order:['La place des mots','ترتيب الكلمات'],
  number:['Les nombres dans l’exemple','الأعداد في المثال'], clock:['Lire l’heure','قراءة الساعة'],
  route:['Les étapes du trajet','خطوات الطريق'], place:['Position et déplacement','الموقع والحركة'],
  timeline:['L’ordre des événements','ترتيب الأحداث'], weather:['Décrire le temps','وصف الطقس'],
  feature:['Les détails à repérer','التفاصيل المهمّة'], scale:['Le degré ou la fréquence','الدرجة أو التكرار']
};

function visualText(text, focus, spelling=false) {
  const alternatives=focus.filter(Boolean).sort((a,b)=>b.length-a.length)
    .map(term=>term.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&')).join('|');
  const units=new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{N}])|[\\p{L}\\p{N}]+(?:[-’'][\\p{L}\\p{N}]+)*`, 'giu');
  const known=new Set(focus.map(term=>term.toLowerCase()));
  let end=0, word=0, html='';
  for(const match of text.matchAll(units)){
    const value=match[0];
    const size=value.match(/[\p{L}\p{N}]+/gu).length;
    const tag=known.has(value.toLowerCase())?'mark':'span';
    let content=esc(value);
    if(spelling&&tag==='span'){
      const part=focus.find(term=>value.toLowerCase().includes(term.toLowerCase()));
      if(part){
        const start=value.toLowerCase().indexOf(part.toLowerCase());
        content=esc(value.slice(0,start))+'<mark>'+esc(value.slice(start,start+part.length))+'</mark>'+esc(value.slice(start+part.length));
      }
    }
    html+=esc(text.slice(end,match.index))+`<${tag} data-visual-word="${word}" data-visual-last="${word+size}" style="--delay:${Math.min(word,12)}">${content}</${tag}>`;
    end=match.index+value.length;
    word+=size;
  }
  return html+esc(text.slice(end));
}

function visualScene(guide, examples, index, ar) {
  const item=examples[index];
  const value=guide.visual[index]||guide.visual[0];
  const text=(fr,arabic)=>ar?arabic:fr;
  switch(guide.view){
    case 'spelling':{
      const pair=item.text.match(/^(\S+) wie (.+)\./u);
      const illustration=pair?.[2]||item.text.replace(/[.!?]$/u,'');
      const image=visualIllustrations.has(illustration)?`<img src="/assets/tutor/${esc(illustration)}.webp" alt="" width="64" height="64">`:'';
      const tiles=pair?[pair[1],pair[2]]:Array.from(illustration);
      return `<div class="visual-spelling" dir="ltr" aria-hidden="true">${tiles.map((key,i)=>`<span style="--delay:${i}">${esc(key)}</span>`).join('')}${image}</div>`;
    }
    case 'clock': {
      const [hour,minute]=value.split(':').map(Number);
      if(!Number.isFinite(minute))return `<div class="visual-clock-graphic" aria-hidden="true"><b>?</b></div>`;
      const markers=['12','3','6','9'].map((n,i)=>`<b data-clock-mark="${i}">${n}</b>`).join('');
      return `<div class="visual-clock" aria-hidden="true"><div class="visual-clock-graphic" style="--hour:${(hour%12)*30+minute/2}deg;--minute:${minute*6}deg">${markers}<i></i><i></i><span></span></div><strong dir="ltr">${esc(value)}</strong></div>`;
    }
    case 'route': {
      if(value==='near')return '<div class="visual-place" data-placement="beside" aria-hidden="true"><b></b><i></i><span>Wo?</span></div>';
      const turn=value.includes('L')?'left':value.includes('R')?'right':'straight';
      return `<div class="visual-map" data-turn="${turn}" ${value==='pin'?'data-destination':''} aria-hidden="true"><i></i><i></i><b></b><span></span><em></em></div>`;
    }
    case 'place':
      return `<div class="visual-place" data-placement="${esc(value)}" aria-hidden="true"><b></b><i></i><span>${value==='move'?'Wohin?':'Wo?'}</span></div>`;
    case 'number':
      return `<div class="visual-numbers" dir="ltr" aria-hidden="true">${value.split(/([+=,])/u).filter(value=>value&&value!==',').map((value,i)=>`<span style="--delay:${i}">${esc(value)}</span>`).join('')}</div>`;
    case 'timeline': {
      const labels=value==='sequence'?[text('D’abord','أولًا'),text('Ensuite','ثم')]:
        [text('Avant','قبل الآن'),text('Maintenant','الآن'),text('Après','بعد الآن')];
      const active=value==='future'?2:value==='now'?1:value==='sequence'?index%2:0;
      return `<div class="visual-timeline" aria-hidden="true">${labels.map((label,i)=>`<div ${i===active?'class="is-current"':''}><i></i><span>${label}</span></div>`).join('')}</div>`;
    }
    case 'weather':
      return `<div class="visual-weather" data-weather="${esc(value)}" aria-hidden="true"><i></i><b></b><span></span></div>`;
    case 'feature':
      return `<div class="visual-feature" data-feature="${esc(value)}" aria-hidden="true"><i></i>${/\d/u.test(value)?esc(value):''}</div>`;
    case 'scale':
      return `<div class="visual-scale" aria-hidden="true">${Array.from({length:3},(_,i)=>`<i style="--delay:${i}" ${i<Number(value)?'class="is-current"':''}></i>`).join('')}</div>`;
    case 'dialogue': {
      const role=value==='celebrate'?(index%2?text('Félicitations','تهنئة'):text('Bonne nouvelle','خبر سار')):
        item.text.endsWith('?')?text('Question','سؤال'):examples[index-1]?.text.endsWith('?')?text('Réponse','جواب'):'';
      return `<div class="visual-speaker" aria-hidden="true"><i ${role?'':'class="visual-bubble"'}>${role}</i>${value==='celebrate'?'<img src="/assets/tutor/gift.webp" alt="" width="52" height="52">':''}</div>`;
    }
    default:
      return '';
  }
}

const visualIllustrations=new Set(['Apfel','Ball','Cent','Dino','Elefant','Fisch','Garten','Haus','Igel','Jacke','Katze','Lampe','Maus','Nacht','Oma','Papier','Quelle','Rakete','Sonne','Tiger','Uhr','Vogel','Wasser','Xylophon','Yoga','Zebra','Äpfel','Öl','Übung','Straße','Schule','Sport','Ich']);

function visualLessonHTML(guide, examples, ar) {
  const labels=(fr,arabic)=>ar?arabic:fr;
  const heading=visualHeadings[guide.view][ar?1:0];
  const tabs=examples.length<2?'':`<div class="visual-options" dir="ltr" role="group" aria-label="${labels('Choisir un exemple','اختر مثالًا')}">
    ${examples.map((item,i)=>{
      const distinctive=guide.focus.find(phrase=>item.text.toLowerCase().includes(phrase.toLowerCase())&&
        !examples.some((other,otherIndex)=>i!==otherIndex&&other.text.toLowerCase().includes(phrase.toLowerCase())));
      const title=(distinctive||item.text).replace(/[.!?,]$/u,'');
      return `<button type="button" data-visual-select="${i}" aria-pressed="false" lang="de" aria-label="${esc(item.text)}">${esc(title.length>33?title.slice(0,30)+'…':title)}</button>`;
    }).join('')}
  </div>`;
  const rule=ar?guide.ar.split(/(«[^«»\p{Script=Arabic}]*\p{Script=Latin}[^«»\p{Script=Arabic}]*»|\p{Script=Latin}+(?:[ -]+\p{Script=Latin}+)*)/gu)
    .map((part,i)=>i%2?`<bdi dir="ltr">${esc(part)}</bdi>`:esc(part)).join(''):esc(guide.fr);
  return `<section class="visual-lesson" data-visual-lesson data-visual-view="${guide.view}">
    <h3>${esc(heading)}</h3>
    ${tabs}
    <div data-visual-example></div>
    <p class="visual-rule">${rule}</p>
    <div class="visual-actions">
      <button class="primary" type="button" data-visual-listen></button>
      ${examples.length>1?'<button class="secondary" type="button" data-visual-sequence></button>':''}
    </div>
    <p data-visual-status role="status" hidden></p>
    <audio preload="none" data-visual-audio></audio>
  </section>`;
}

function bindVisualLesson(root, guide, examples, ar, initial, voice, selectExample) {
  const panel=$('[data-visual-example]',root);
  const listen=$('[data-visual-listen]',root);
  const sequence=$('[data-visual-sequence]',root);
  const status=$('[data-visual-status]',root);
  const audio=$('[data-visual-audio]',root);
  const tabs=$$('[data-visual-select]',root);
  const lifecycle=new AbortController();
  const options={signal:lifecycle.signal};
  const heard=new Set();
  const labels=(fr,arabic)=>ar?arabic:fr;
  let index=0, playing=false, all=false, timer=0, frame=0, cues=[];

  function controls() {
    const label=playing&&!all?labels('Arrêter','إيقاف'):
      heard.has(index)?labels('Réécouter lentement','أعد الاستماع ببطء'):labels('Écouter l’exemple','استمع إلى المثال');
    listen.innerHTML=icon(playing&&!all?'pause':'volume')+' '+label;
    if(sequence){
      const sequenceLabel=guide.view==='dialogue'?labels('Écouter le dialogue','استمع إلى الحوار'):
        guide.view==='contrast'?labels('Comparer les exemples','قارن الأمثلة'):labels('Écouter à la suite','استمع بالترتيب');
      sequence.innerHTML=icon(all?'pause':'repeat')+' '+(all?labels('Arrêter','إيقاف'):sequenceLabel);
    }
  }

  function choose(next) {
    index=next;
    const item=examples[next];
    const letter=guide.view==='spelling'&&item.text.match(/^(\S+) wie /u)?.[1];
    const focus=letter?[letter]:guide.focus;
    const compare=(guide.view==='contrast'||guide.view==='order')&&examples.length>1;
    const other=examples[next===0?1:0];
    panel.innerHTML=`<div class="visual-card" data-visual-position="${next%2}">
      ${visualScene(guide,examples,next,ar)}
      <div class="visual-phrase" lang="de" dir="ltr">${visualText(item.text,focus,guide.view==='spelling')}</div>
      <p class="visual-translation" dir="auto">${esc(item[ar?'ar':'fr']||'')}</p>
      ${compare?`<div class="visual-variant" lang="de" dir="ltr">${visualText(other.text,guide.focus)}</div>`:''}
    </div>`;
    tabs.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    status.hidden=true;
    selectExample(item,next);
    controls();
  }

  function stop() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    all=false;
    playing=false;
    audio.pause();
    $('.visual-card',panel)?.classList.remove('is-playing');
    controls();
  }

  function play() {
    const item=examples[index];
    const alternate=item.altSrc&&(voice()||(all?'female':item.voice))!==item.voice;
    cues=(alternate?item.altWords:item.words)||[];
    playing=true;
    status.hidden=true;
    stopOtherMedia(audio);
    audio.src=alternate?item.altSrc:item.src;
    audio.preservesPitch=true;
    audio.playbackRate=!all&&heard.has(index) ? .77 : .92;
    controls();
    audio.play().catch(error=>{
      if(error.name==='AbortError'||lifecycle.signal.aborted)return;
      stop();
      status.textContent=labels('Le son n’a pas démarré. Réessaie.','تعذّر تشغيل الصوت. حاول مرّة أخرى.');
      status.hidden=false;
    });
  }

  function follow() {
    cancelAnimationFrame(frame);
    if(audio.paused)return;
    const current=audio.currentTime*1000;
    const active=cues.findIndex(([start,end])=>current>=start&&current<=end);
    for(const word of $$('.visual-phrase [data-visual-word]',panel)){
      word.classList.toggle('is-speaking',active>=Number(word.dataset.visualWord)&&active<Number(word.dataset.visualLast));
    }
    frame=requestAnimationFrame(follow);
  }

  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.matches('[data-visual-select]')){
      stop();
      choose(Number(button.dataset.visualSelect));
    }else if(button===listen){
      const resume=!playing||all;
      stop();
      if(resume)play();
    }else if(button===sequence){
      const resume=!all;
      stop();
      if(!resume)return;
      all=true;
      choose(0);
      play();
    }
  },options);
  audio.addEventListener('playing',()=>{$('.visual-card',panel).classList.add('is-playing');follow();},options);
  audio.addEventListener('pause',()=>{if(playing&&audio.paused&&!audio.ended)stop();},options);
  audio.addEventListener('ended',()=>{
    if(playing&&!all)heard.add(index);
    playing=false;
    cancelAnimationFrame(frame);
    $('.visual-card',panel).classList.remove('is-playing');
    $$('.is-speaking',panel).forEach(word=>word.classList.remove('is-speaking'));
    if(all&&index+1<examples.length)timer=setTimeout(()=>{choose(index+1);play();},980);
    else all=false;
    controls();
  },options);
  document.addEventListener('play',event=>{if(event.target!==audio&&all)stop();},{...options,capture:true});
  choose(Math.min(examples.length-1,Math.max(0,initial)));
  return ()=>{lifecycle.abort();stop();audio.removeAttribute('src');audio.load();};
}
