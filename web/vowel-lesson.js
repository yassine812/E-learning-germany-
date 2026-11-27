'use strict';

const vowelLessonId = 'A1.1-s1-l12';
const vowelPatterns = [
  {pair:'au', word:'Haus', image:'Haus', path:['a','ʊ'], sound:'aʊ̯',
    lips:[[23,18],[13,11]],
    labels:{fr:['Bouche ouverte','Lèvres arrondies'],ar:['الفم مفتوح','الشفتان مستديرتان']},
    fr:'Ouvre sur [a], puis arrondis légèrement les lèvres en glissant vers [ʊ]. Garde les deux mouvements dans une seule syllabe.',
    ar:'ابدأ بصوت [a] والفم مفتوح، ثم دوّر شفتيك قليلًا وأنت تنتقل نحو [ʊ]. انطق الانتقال كلّه في مقطع واحد.'},
  {pair:'ei', word:'Ei', image:'Ei', path:['a','ɪ'], sound:'aɪ̯',
    lips:[[23,18],[28,7]],
    labels:{fr:['Bouche ouverte','Langue plus haute'],ar:['الفم مفتوح','اللسان أعلى']},
    fr:'Commence avec la bouche ouverte sur [a]. Remonte la langue vers [ɪ] en gardant un seul mouvement.',
    ar:'ابدأ بصوت [a] والفم مفتوح. ثم ارفع لسانك نحو [ɪ] في حركة واحدة متّصلة.'},
  {pair:'ie', word:'Bier', image:'Bier', path:['iː'], sound:'iː',
    lips:[[29,6],[29,6]],
    labels:{fr:['Prolonge le même son'],ar:['مدّ الصوت نفسه']},
    fr:'Garde la langue haute et vers l’avant. Tiens le [iː] comme un seul son. Dans Bier, le e indique que le i est long.',
    ar:'أبقِ اللسان مرتفعًا وقريبًا من مقدّمة الفم، وأطِل صوت [iː]. في كلمة Bier، يشير الحرف e إلى إطالة صوت i.'},
  {pair:'eu', word:'heute', image:'Heute', path:['ɔ','ʏ'], sound:'ɔʏ̯',
    lips:[[19,15],[13,9]],
    labels:{fr:['Lèvres arrondies','Langue vers l’avant'],ar:['الشفتان مستديرتان','اللسان إلى الأمام']},
    fr:'Démarre sur [ɔ], lèvres arrondies. En gardant les lèvres arrondies, avance et remonte la langue vers [ʏ].',
    ar:'ابدأ بصوت [ɔ] مع تدوير الشفتين. حافظ على استدارتهما، وحرّك اللسان إلى الأمام وإلى الأعلى نحو [ʏ].'}
];

function vowelBoardHTML(pattern, item, ar) {
  const i=pattern.word.toLowerCase().indexOf(pattern.pair);
  const before=pattern.word.slice(0,i);
  const letters=pattern.word.slice(i,i+pattern.pair.length);
  const after=pattern.word.slice(i+letters.length);
  const hold=pattern.path.length===1;
  const [[width,height],[lastWidth,lastHeight]]=pattern.lips;
  const lips=`<div class="vowel-lips" role="img" aria-label="${ar?'رسم يوضّح شكل الشفتين':'Schéma du mouvement des lèvres'}"
    style="--lip-width:${width};--lip-height:${height};--lip-width-change:${lastWidth-width};--lip-height-change:${lastHeight-height}"><i></i></div>`;
  return `<div class="vowel-board" data-vowel-pair="${pattern.pair}">
    <div class="vowel-word-row">
      <div class="vowel-word-copy">
        <span class="vowel-sound-label">${hold?(ar?'صوت تبقيه طويلًا':'Un son à tenir'):(ar?'صوت ينتقل في مقطع واحد':'Un son qui glisse')}</span>
        <strong class="vowel-word" lang="de" dir="ltr">${before}<mark>${letters}</mark>${after}</strong>
        <span class="vowel-word-meaning">${esc(item[ar?'ar':'fr'].replace(/[.!]$/u,''))}</span>
      </div>
      <img class="vowel-picture" src="/assets/tutor/${pattern.image}.webp" width="160" height="160" alt="">
    </div>
    <div class="vowel-route ${hold?'is-held':''}" data-vowel-route>
      <div class="vowel-route-sounds" dir="ltr"><span>[${pattern.path[0]}]</span>${lips}${hold?'':`<span>[${pattern.path[1]}]</span>`}</div>
      <div class="vowel-route-track" dir="ltr" aria-hidden="true"><i></i><b></b></div>
      <div class="vowel-route-labels" dir="ltr">${pattern.labels[ar?'ar':'fr'].map(label=>`<span dir="auto">${label}</span>`).join('')}</div>
    </div>
    <p class="vowel-description">${esc(pattern[ar?'ar':'fr']).replace(/\[([^\]]+)\]|\bBier\b/gu,word=>`<bdi dir="ltr">${word}</bdi>`)}</p>
  </div>`;
}

function vowelLessonHTML(ar) {
  return `<section class="vowel-lesson" data-vowel-lesson>
    <h3>${ar?'حرفان وصوت واحد':'Deux lettres, un son'}</h3>
    <p class="vowel-intro">${ar?'اضغط على الحرفين. تابع مسار الصوت، ثم استمع إلى نطقه داخل الكلمة.':'Choisis deux lettres. Regarde le trajet du son, puis écoute-le dans le mot.'}</p>
    <div class="vowel-pairs" dir="ltr" role="group" aria-label="${ar?'اختر الصوت':'Choisir le son'}">
      ${vowelPatterns.map(({pair,sound},index)=>`<button type="button" data-vowel-select="${index}" data-vowel-pair="${pair}" aria-pressed="false"><strong lang="de">${pair}</strong><span>[${sound}]</span></button>`).join('')}
    </div>
    <div data-vowel-board></div>
    <div class="vowel-controls">
      <button class="primary" type="button" data-vowel-listen></button>
      <button class="secondary" type="button" data-vowel-compare>${icon('repeat')} ${ar?'قارن بين':'Comparer'} <bdi lang="de">ei / ie</bdi></button>
    </div>
    <p class="vowel-status" data-vowel-status role="status" hidden></p>
    <audio preload="none" data-vowel-audio></audio>
  </section>`;
}

function bindVowelLesson(root, models, ar, initial, voice, selectExample) {
  const buttons=$$('[data-vowel-select]',root);
  const board=$('[data-vowel-board]',root);
  const listen=$('[data-vowel-listen]',root);
  const compare=$('[data-vowel-compare]',root);
  const player=$('[data-vowel-audio]',root);
  const status=$('[data-vowel-status]',root);
  const lifecycle=new AbortController();
  const options={signal:lifecycle.signal};
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const examples=vowelPatterns.map(pattern=>models.find(item=>item.text.replace(/[.!]$/u,'').toLowerCase()===pattern.word.toLowerCase()));
  let index=0, timer=0, frame=0, active=false, comparison=false, cue;
  const heard=new Set();

  function setProgress(progress) {
    $('[data-vowel-route]',board).style.setProperty('--vowel-progress',String(progress));
    board.classList.toggle('is-sounding',active);
  }

  function preview() {
    cancelAnimationFrame(frame);
    if(motion.matches){setProgress(1);return;}
    const start=performance.now();
    function advance(now) {
      const position=Math.min(1,(now-start)/1250);
      setProgress(position);
      if(position<1)frame=requestAnimationFrame(advance);
    }
    setProgress(0);
    frame=requestAnimationFrame(advance);
  }

  function updateControls() {
    const word=`<bdi lang="de">${vowelPatterns[index].word}</bdi>`;
    const action=heard.has(index)?(ar?'أعد ببطء':'Réécouter lentement'):(ar?'استمع إلى':'Écouter');
    listen.innerHTML=active&&!comparison?
      `${icon('pause')} ${ar?'إيقاف':'Arrêter'}`:
      `${icon('volume')} ${action} ${word}`;
    compare.innerHTML=comparison?
      `${icon('pause')} ${ar?'أوقف المقارنة':'Arrêter la comparaison'}`:
      `${icon('repeat')} ${ar?'قارن بين':'Comparer'} <bdi lang="de">ei / ie</bdi>`;
  }

  function choose(next, animate=false) {
    index=next;
    const item=examples[index];
    board.innerHTML=vowelBoardHTML(vowelPatterns[index],item,ar);
    status.hidden=true;
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    selectExample(models.indexOf(item));
    updateControls();
    if(animate)preview();
    else setProgress(0);
  }

  function stop() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    active=false;
    comparison=false;
    player.pause();
    board.classList.remove('is-sounding');
    updateControls();
  }

  function play() {
    const item=examples[index];
    const selectedVoice=voice()||(comparison?'female':item.voice);
    const alternate=selectedVoice!==item.voice&&item.altSrc;
    cue=(alternate?item.altWords:item.words)?.[0];
    active=true;
    status.hidden=true;
    stopOtherMedia(player);
    player.src=alternate?item.altSrc:item.src;
    player.preservesPitch=true;
    player.playbackRate=!comparison&&heard.has(index) ? .77 : .9;
    updateControls();
    player.play().catch(error=>{
      if(error.name==='AbortError'||lifecycle.signal.aborted)return;
      stop();
      status.textContent=ar?'تعذّر تشغيل الصوت. حاول مرة أخرى.':'Le son n’a pas démarré. Réessaie.';
      status.hidden=false;
    });
  }

  function followAudio() {
    cancelAnimationFrame(frame);
    if(player.paused)return;
    const [start,end]=cue||[0,player.duration*1000];
    const progress=Math.max(0,Math.min(1,(player.currentTime*1000-start)/Math.max(1,end-start)));
    setProgress(motion.matches?1:progress);
    frame=requestAnimationFrame(followAudio);
  }

  root.addEventListener('click',event=>{
    const target=event.target.closest('button');
    if(!target)return;
    if(target.hasAttribute('data-vowel-select')){
      stop();
      choose(Number(target.dataset.vowelSelect),true);
    }else if(target===listen){
      const shouldPlay=!active||comparison;
      stop();
      if(shouldPlay)play();
    }else if(target===compare){
      const shouldPlay=!comparison;
      stop();
      if(!shouldPlay)return;
      comparison=true;
      choose(1);
      play();
    }
  },options);
  player.addEventListener('playing',followAudio,options);
  document.addEventListener('play',event=>{
    if(event.target!==player&&comparison)stop();
  },{...options,capture:true});
  player.addEventListener('pause',()=>{
    if(active&&player.paused&&!player.ended)stop();
  },options);
  player.addEventListener('ended',()=>{
    cancelAnimationFrame(frame);
    if(active&&!comparison)heard.add(index);
    active=false;
    setProgress(1);
    if(comparison&&index===1){
      timer=setTimeout(()=>{choose(2);play();},1050);
    }else comparison=false;
    updateControls();
  },options);
  choose(Math.max(0,examples.indexOf(models[initial])),true);
  return ()=>{lifecycle.abort();stop();player.removeAttribute('src');player.load();};
}
