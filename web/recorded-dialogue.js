'use strict';

let recordedDialogues = {lessons:{},scenes:{},supplemental:[]};
let dialogueTracks = {};

async function loadRecordedDialogues() {
  await Promise.allSettled([
    fetch('assets/dialogues.json').then(async response=>{
      if(response.ok)recordedDialogues=await response.json();
    }),
    fetch('assets/dialogue-tracks.json').then(async response=>{
      if(response.ok)dialogueTracks=await response.json();
    })
  ]);
}

function recordedDialogueFor(lesson) {
  if(data?.importedBooksOnly)return null;
  const assignment=recordedDialogues.lessons[lesson.id];
  const scene=recordedDialogues.scenes[assignment?.scene];
  if(!scene)return null;
  const variants=assignment.playlist?.map(id=>recordedDialogues.scenes[id]);
  return {...scene,...assignment,variants};
}

function addRecordedCourseLessons(course) {
  if(course.importedBooksOnly)return;
  const chapters=recordedDialogues.supplemental||[];
  course.lessons.push(...chapters.filter(chapter=>!course.lessons.some(lesson=>lesson.id===chapter.id)));
  if(chapters.length&&!course.sessions.some(session=>session.id===chapters[0].session)){
    const first=chapters[0];
    course.sessions.push({
      id:first.session,level:first.level,unit:first.unit,
      title:'Faire ses courses et décrire les produits',lessonCount:chapters.length,ready:true
    });
  }
}

function recordedDialogueHTML(dialogue, ar, transcript='', {guided=true,initialVariant=0}={}) {
  const initial=dialogue.variants?.[initialVariant]||dialogue;
  const title=initial.title;
  const demo=dialogue.kind==='pronunciation';
  const watch=demo?(ar?'شاهد النطق':'Voir la prononciation'):(ar?'شاهد الحوار':'Voir le dialogue');
  return `<div class="age-dialogue" data-recorded-dialogue ${guided?'':'data-dialogue-unguided'}>
    ${dialogue.variants?`<label class="dialogue-choice">${ar?'الحرف أو الصوت':'Lettre ou son'}
      <select data-dialogue-variant lang="de" dir="ltr">
        ${dialogue.variants.map((item,i)=>`<option value="${i}" ${i===initialVariant?'selected':''}>${esc(item.title)}</option>`).join('')}
      </select></label>`:''}
    <div class="age-player">
      <video data-dialogue-film playsinline preload="none" poster="${esc(initial.poster)}" aria-label="${esc(title)}"></video>
      <button type="button" class="primary age-video-start" data-dialogue-play>${icon('play')} ${watch}</button>
    </div>
    ${guided?`<div class="dialogue-support" data-dialogue-support hidden>
      <div class="dialogue-caption" data-dialogue-caption>
        <p lang="de" dir="ltr" data-dialogue-de></p>
        <p data-dialogue-translation></p>
      </div>
      <div class="dialogue-insight" data-dialogue-insight hidden></div>
      <div class="dialogue-seek" dir="ltr">
        <input type="range" min="0" max="0" value="0" step=".05" disabled data-dialogue-seek aria-label="${ar?'موضع التشغيل':'Position dans le passage'}">
        <span data-dialogue-time></span>
      </div>
      <div class="dialogue-settings">
        <label class="dialogue-caption-language"><span>${ar?'الترجمة':'Sous-titres'}</span>
          <select data-dialogue-language dir="auto">
            <option value="fr" ${ar?'':'selected'}>DE + Français</option>
            <option value="ar" ${ar?'selected':''}>DE + العربية</option>
            <option value="de">Deutsch</option>
            <option value="off">${ar?'بدون ترجمة':'Sans sous-titres'}</option>
          </select>
        </label>
      </div>
    </div>`:''}
    <div class="age-media-tools">
      <button type="button" class="secondary" data-dialogue-replay>${icon('repeat')} ${ar?'أعد المقطع ببطء':'Réécouter plus lentement'}</button>
    </div>
    <p class="age-video-status" data-dialogue-status role="status" hidden></p>
    ${transcript}
  </div>`;
}

function bindRecordedDialogue(block, dialogue, ar, practice, onFinish) {
  const video=$('[data-dialogue-film]',block);
  const play=$('[data-dialogue-play]',block);
  const replay=$('[data-dialogue-replay]',block);
  const status=$('[data-dialogue-status]',block);
  const handlers=new AbortController();
  const options={signal:handlers.signal};
  const support=$('[data-dialogue-support]',block);
  const captions=$('[data-dialogue-caption]',block);
  const german=$('[data-dialogue-de]',block);
  const translation=$('[data-dialogue-translation]',block);
  const insight=$('[data-dialogue-insight]',block);
  const seek=$('[data-dialogue-seek]',block);
  const time=$('[data-dialogue-time]',block);
  const lang=$('[data-dialogue-language]',block);
  const variant=$('[data-dialogue-variant]',block);
  let variantIndex=Number(variant?.value||0);
  let current=dialogue.variants?.[variantIndex]||dialogue;
  const watch=play.textContent.trim();
  let first, last, cues, stops, duration, finished=false, frame=0, previous=0;
  let activeStop=null, lineRepeat=null;
  const seen=new Set();

  function prepare() {
    const track=support&&dialogueTracks[current.url.split('-').at(-1)];
    first=current.start??dialogue.start??0;
    last=current.end??dialogue.end??null;
    duration=Math.max(0,(last??track?.duration??first)-first);
    cues=(track?.cues||[]).filter(row=>row[1]>first+.1&&(!last||row[0]<last-.08));
    stops=coachingStops(cues,current,last,practice);
    seen.clear();
    lineRepeat=null;
    previous=first;
    finished=false;
    if(support){
      support.hidden=!cues.length;
      support.classList.remove('is-started');
      seek.max=duration;
      dismissNote();
      sync();
    }
  }

  function stamp(seconds) {
    const whole=Math.floor(Math.max(0,seconds));
    return `${Math.floor(whole/60)}:${String(whole%60).padStart(2,'0')}`;
  }

  function sync() {
    if(!support||!cues.length)return;
    const moment=video.readyState?video.currentTime:first;
    const cue=activeStop?.cue||cues.find(row=>row[0]<=moment&&row[1]>moment);
    const index=lang.value==='fr'?3:lang.value==='ar'?4:0;
    const de=cue?.[2]||'';
    const secondary=index?(cue?.[index]||''):'';
    if(german.textContent!==de)german.textContent=de;
    if(translation.textContent!==secondary)translation.textContent=secondary;
    translation.lang=lang.value;
    translation.dir=lang.value==='ar'?'rtl':'ltr';
    translation.hidden=!index;
    captions.hidden=lang.value==='off';
    seek.value=Math.min(duration,Math.max(0,moment-first));
    seek.disabled=video.readyState<1||!duration;
    const clock=`${stamp(moment-first)} / ${stamp(duration)}`;
    if(time.textContent!==clock)time.textContent=clock;
  }

  function dismissNote() {
    activeStop=null;
    if(insight)insight.hidden=true;
  }

  function showNote(stop) {
    activeStop=stop;
    const language=lang.value==='ar'||(lang.value!=='fr'&&ar)?'ar':'fr';
    const arabic=language==='ar';
    const help=stop[language];
    const localizedHelp=arabic?esc(help||'').replace(/«([^»]+)»/gu,'«<bdi lang="de" dir="ltr">$1</bdi>»'):esc(help||'');
    insight.lang=language;
    insight.dir=arabic?'rtl':'ltr';
    insight.innerHTML=`<div class="dialogue-insight-body" role="status">
      <div class="dialogue-insight-label">${icon('star')} ${arabic?'وقفة للفهم':'Pause pour comprendre'}</div>
      ${stop.practice?`<p>${arabic?'استمع إلى هذه الجملة من جديد، ثم كرّرها.':'Réécoute cette réplique, puis répète-la.'}</p>`:''}
      ${stop.word?`<strong lang="de" dir="ltr">${esc(stop.word)}</strong>`:''}
      ${help?`<p>${localizedHelp}</p>`:''}
    </div><div class="dialogue-insight-actions">
      <button type="button" class="secondary" data-dialogue-line>${icon('repeat')} ${arabic?'أعد الجملة':'Réécouter la réplique'}</button>
      <button type="button" class="primary" data-dialogue-continue>${icon('play')} ${arabic?'واصل المشاهدة':'Reprendre la vidéo'}</button>
    </div>`;
    insight.hidden=false;
    sync();
  }

  function jump(moment) {
    const target=Math.max(first,Math.min(last??Infinity,moment));
    previous=target;
    video.currentTime=target;
    sync();
  }

  function update() {
    const playing=!video.paused&&!finished;
    const label=playing?(ar?'إيقاف مؤقّت':'Pause'):
      finished&&!activeStop?(ar?'أعد المقطع':'Revoir le passage'):
      video.currentTime>first+.1?(ar?'واصل المشاهدة':'Reprendre'):watch;
    play.innerHTML=icon(playing?'pause':'play')+' '+esc(label);
    play.classList.toggle('age-video-start',!video.src||video.readyState===0);
  }

  function start(rate,restart=false) {
    status.hidden=true;
    if(!video.getAttribute('src'))video.src=current.source+(last?`#t=${first},${last}`:`#t=${first}`);
    if(restart||finished){
      seen.clear();
      lineRepeat=null;
      if(video.readyState>=1)jump(first);
    }
    dismissNote();
    support?.classList.add('is-started');
    finished=false;
    stopOtherMedia(video);
    video.preservesPitch=true;
    video.playbackRate=rate;
    video.play().catch(error=>{
      if(handlers.signal.aborted||error.name==='AbortError')return;
      status.textContent=ar?'تعذّر تشغيل المقطع. أعد المحاولة.':'Le passage ne peut pas se charger. Réessaie.';
      status.hidden=false;
      update();
    });
  }

  function finishPlayback() {
    if(finished)return;
    finished=true;
    video.pause();
    update();
    if(!onFinish)return;
    if(variantIndex+1<(dialogue.variants?.length||0)){
      variant.value=String(variantIndex+1);
      changeVariant(variantIndex+1);
      start(video.playbackRate);
    }else onFinish();
  }

  function watchPlayback() {
    if(video.paused||video.seeking)return;
    const moment=video.currentTime;
    if(lineRepeat&&moment>=lineRepeat.stop.at-.06){
      finishLineReplay();
      return;
    }
    const stop=!lineRepeat&&stops.find(point=>
      !seen.has(point)&&point.at>=previous-.06&&point.at<=moment+.09);
    previous=moment;
    if(stop){
      seen.add(stop);
      video.pause();
      if(Math.abs(moment-stop.at)>.15&&(!last||stop.at<last-.1))jump(stop.at);
      showNote(stop);
      return;
    }
    sync();
    if(last&&moment>=last-.025)finishPlayback();
    else frame=requestAnimationFrame(watchPlayback);
  }

  function finishLineReplay() {
    const {stop,rate}=lineRepeat;
    lineRepeat=null;
    video.pause();
    video.playbackRate=rate;
    showNote(stop);
  }

  function resumeNote() {
    dismissNote();
    if(video.ended||last&&video.currentTime>=last-.1){
      finishPlayback();
      sync();
    }else start(video.playbackRate);
  }

  play.addEventListener('click',()=>{
    if(activeStop)resumeNote();
    else if(video.paused||finished)start(finished?1:video.playbackRate);
    else video.pause();
  },options);
  replay.addEventListener('click',()=>start(.8,true),options);
  lang?.addEventListener('change',()=>activeStop?showNote(activeStop):sync(),options);
  insight?.addEventListener('click',event=>{
    const cue=activeStop?.cue;
    if(!cue)return;
    if(event.target.closest('[data-dialogue-line]')){
      lineRepeat={stop:activeStop,rate:video.playbackRate};
      finished=false;
      jump(cue[0]);
      start(.8);
    }else if(event.target.closest('[data-dialogue-continue]'))resumeNote();
    else return;
    if(play.isConnected)play.focus({preventScroll:true});
  },options);
  seek?.addEventListener('input',()=>{
    dismissNote();
    lineRepeat=null;
    finished=false;
    jump(first+Number(seek.value));
    update();
  },options);
  function changeVariant(index) {
    current=dialogue.variants[index];
    variantIndex=index;
    cancelAnimationFrame(frame);
    video.pause();
    video.removeAttribute('src');
    video.poster=current.poster;
    video.setAttribute('aria-label',current.title);
    video.load();
    status.hidden=true;
    prepare();
    update();
  }

  variant?.addEventListener('change',()=>{
    const playing=!video.paused;
    const rate=video.playbackRate;
    changeVariant(Number(variant.value));
    if(playing)start(rate);
  },options);
  for(const event of ['loadedmetadata','playing','pause','ended','seeked']){
    video.addEventListener(event,()=>{
      cancelAnimationFrame(frame);
      if(event==='loadedmetadata'){
        duration=Math.max(0,(last??video.duration)-first);
        if(seek)seek.max=duration;
        if(video.currentTime<first-.04)jump(first);
      }
      if(event==='ended'||event==='pause'&&last&&video.currentTime>=last-.08){
        if(lineRepeat)finishLineReplay();
        else if(!activeStop){
          const finalStop=stops.find(stop=>!seen.has(stop)&&Math.abs(stop.at-video.currentTime)<.18);
          if(finalStop){
            seen.add(finalStop);
            showNote(finalStop);
          }else finishPlayback();
        }
      }
      if(!block.isConnected)return;
      update();
      sync();
      if(!video.paused)watchPlayback();
    },options);
  }
  video.addEventListener('timeupdate',sync,options);
  prepare();
  return ()=>{
    handlers.abort();
    cancelAnimationFrame(frame);
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
}

function modelExercise(model, ar) {
  const tokens=[...model.text.matchAll(/[\p{L}\p{N}]+/gu)];
  const gap=tokens.filter(token=>token[0].length>=3).sort((a,b)=>b[0].length-a[0].length)[0]||tokens.at(-1);
  if(!gap)return null;
  const example=model.text.slice(0,gap.index)+'_____'+model.text.slice(gap.index+gap[0].length);
  return {
    answer:gap[0],
    html:`<section class="age-exercise">
      <h3>${ar?'أكمل الجملة':'Complète l’exemple'}</h3>
      <p>${esc(model[ar?'ar':'fr']||'')}</p>
      <form data-model-exercise>
        <label><strong lang="de" dir="ltr">${esc(example)}</strong>
          <input name="answer" lang="de" dir="ltr" spellcheck="false" autocomplete="off" required aria-label="${ar?'الكلمة الناقصة':'Le mot manquant'}"></label>
        <button class="primary" type="submit">${ar?'تحقّق من إجابتي':'Vérifier ma réponse'}</button>
      </form>
      <p data-model-result class="age-feedback" role="status" hidden></p>
    </section>`
  };
}
