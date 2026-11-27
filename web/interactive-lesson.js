'use strict';

let interactiveModels = {};

const lessonSteps = {
  fr:['Cours','Écouter','Parler','Exercices'],
  ar:['افهم','استمع','تكلّم','تمارين']
};

function teacherHeading(title,ar) {
  return `<header class="interactive-speaker"><div class="tutor-mini" data-tutor-mini hidden></div>
    <div><span data-tutor-mini-name hidden></span><h3 lang="${ar?'ar':'fr'}">${esc(title)}</h3></div></header>`;
}

function interactiveLessonHTML(l) {
  if (!l.interactiveModels?.length) return '';
  return `<section class="interactive-lesson" aria-label="Leçon interactive">
    <header class="studio-toolbar">
      <nav class="studio-step-nav" aria-label="Étapes de la leçon">
        <ol class="interactive-steps">
          ${lessonSteps.fr.map((title,i)=>`<li><button type="button" data-interactive-step="${i}"><span>${i+1}</span><b>${title}</b></button></li>`).join('')}
        </ol>
      </nav>
      <div class="studio-tools">
        <button type="button" class="secondary studio-pdf" data-open-lesson-pdf aria-haspopup="dialog">${icon('book')} <span>PDF</span></button>
        <details class="studio-settings"><summary class="icon-btn" aria-label="Options de la leçon" title="Options de la leçon">${icon('settings')}</summary>
          <div class="studio-menu">${narratedOptionsHTML(l)}
            <label>Voix des exemples <select data-interactive-voice><option value="">Alternance</option>
              <option value="female" ${state.interactiveVoice==='female'?'selected':''}>Léa</option>
              <option value="male" ${state.interactiveVoice==='male'?'selected':''}>Ben</option></select></label>
            <button type="button" class="secondary" data-full-lesson>${icon('play')} ${l.guidedExplanation?'Passage de la formation':'Vidéo complète'}</button>
            <button type="button" class="link-button" data-open-lesson-notes>${icon('book')} Mes notes</button>
          </div>
        </details>
      </div>
    </header>
    <div class="studio-card">
      <div data-interactive-stage></div>
      <section class="classroom-answers" id="classroom-answers" aria-label="Exercice et corrigé" hidden></section>
      <footer class="studio-actions" data-studio-actions></footer>
    </div>
    <div class="studio-progress" data-studio-progress></div>
    <video preload="none" playsinline hidden data-interactive-example></video>
    <audio preload="none" data-tutor-coach></audio>
  </section>`;
}

function lessonExerciseChoices(l) {
  const primary = narratedTask(l);
  const choices = getPages(l).flatMap(paper=>pdfTasks(paper).map(task=>({
    paper,task,label:solutionFor(book(paper.book),task,paper)?.printedNumber||task.number
  })));
  const key = ({paper,task})=>paper.book+':'+paper.page+':'+task.id;
  if (!primary) {
    const mainPage = l.narratedExercise?.key;
    return choices.sort((a,b)=>Number(b.paper.book+':'+b.paper.page===mainPage)-
      Number(a.paper.book+':'+a.paper.page===mainPage));
  }
  return [primary,...choices.filter(choice=>key(choice)!==key(primary))];
}

function bindInteractiveLesson(l,media=null) {
  const panel=$('.interactive-lesson');
  if (!panel || !l?.interactiveModels) return;
  panel.disposeInteractive?.();
  const handlers=new AbortController();
  const options={signal:handlers.signal};
  const stageBox=$('[data-interactive-stage]',panel);
  const steps=$$('[data-interactive-step]',panel);
  const exampleAudio=$('[data-interactive-example]',panel);
  const exampleHome=exampleAudio.parentElement;
  const coachAudio=$('[data-tutor-coach]',panel);
  const settings=$('.studio-settings',panel);
  const actions=$('[data-studio-actions]',panel);
  const answers=$('#classroom-answers',panel);
  const studio=panel.closest('.lesson-studio');
  const full=$('[data-interactive-video]',studio);
  const language=$('[data-narration-language]',panel);
  const age=isAgeLesson(l);
  const vowels=l.id===vowelLessonId;
  const visual=visualLessons.get(l.id);
  const dialogue=recordedDialogueFor(l)||(age?ageDialogue:null);
  const saved=progress(age?ageLessonId:l.id);
  const rules=l.narratedScenes.filter(scene=>scene.kind==='explain');
  const findModel=text=>l.interactiveModels.find(item=>item.text===text||item.text.startsWith(text+' wie '));
  const scripted=tutorCatalog.chapters[l.id]?.map(id=>{
    const coach=tutorCatalog.scenes[id];
    const example=findModel(coach?.example||id);
    return {coach,example:coach?null:example,boardExample:coach?example:null,key:example?.key||rules[0]?.key};
  });
  const exercises=lessonExerciseChoices(l);
  const exerciseKey = item=>item ? item.paper.book+':'+item.paper.page+':'+item.task.id : '';
  const linksToExercise = route.tab==='exercise';
  const linked = linksToExercise ? exercises.find(choice=>choice.paper.book===route.bookId &&
    choice.paper.page===route.pdfPage && (!route.task || choice.task.id===route.task)) : null;
  let selected = linked || exercises.find(item=>exerciseKey(item)===saved.interactiveExercise) || exercises[0];
  const defaultStage=dialogue&&!classroomFilmFor(l)?1:0;
  const savedStage=Number.isInteger(saved.interactiveStep)?saved.interactiveStep:0;
  let stage=linksToExercise?3:visual&&route.tab==='explain'?0:Math.max(defaultStage,Math.min(3,savedStage));
  let modelIndex=Math.max(0,Math.min(l.interactiveModels.length-1,Number.isInteger(saved.interactiveModel)?saved.interactiveModel:0));
  let ruleIndex=scripted&&stage===0&&Number.isInteger(saved.tutorBeat) ?
    Math.max(0,Math.min(scripted.length-1,saved.tutorBeat)) : 0;
  let oralCleanup=()=>{}, stageMediaCleanup=()=>{}, extraExercise=null;
  let previewEnd=0, automatic=false, advanceTimer=0, pendingRule=0;
  let exampleFrame=0, spokenWord, spokenAnchor, wordMatches=new Map(), spokenPage, exampleWords=[];
  let practicePause=false;
  let videoOpen=false;
  let tutorFrame=0, tutorTrack=null, paintTutor=null, letterDemo=null;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const isArabic=()=>narrationLanguage()==='ar';
  const label=(fr,ar)=>isArabic()?ar:fr;
  const model=()=>l.interactiveModels[modelIndex];
  const rule=()=>scripted?.[ruleIndex]||rules[ruleIndex];
  const voiceFor=item=>state.interactiveVoice&&item?.altSrc?state.interactiveVoice:item?.voice;
  const presenterFor=item=>tutorPresenterTakes[tutorLetter(item)]?.[voiceFor(item)||'female'];
  const presenterPoster=item=>presenterFor(item)?'/assets/tutor/presenter/'+(voiceFor(item)||'female')+'.webp':'';

  function animateTutor() {
    if(!paintTutor)return;
    cancelAnimationFrame(tutorFrame);
    if(!tutorTrack){
      paintTutor({moving:!reducedMotion.matches});
      return;
    }
    const {player,src,lines,words,offset,inspection,demoEnd,relax,film}=tutorTrack;
    const now=player.currentTime;
    if(demoEnd&&letterDemo&&!letterDemo.pending&&!letterDemo.done&&(player.ended||now>=demoEnd)){
      finishDemoClip();
      return;
    }
    if(inspection&&inspection.frame===null&&(player.ended||now>=(inspection.last+1)/inspection.fps)){
      inspection.frame=inspection.focus;
      player.pause();
      if(film)player.currentTime=(inspection.focus+.5)/inspection.fps;
    }
    const inspecting=inspection?.frame!=null;
    const t=inspecting?(inspection.frame+.5)/inspection.fps:now;
    const speaking=!player.paused&&!player.ended&&!player.seeking;
    const hold=inspecting||(!relax&&player.paused&&!player.ended&&t>offset);
    const index=(speaking||hold)&&words ? listeningWordAt(words,t*1000) : -1;
    if(letterDemo?.take&&!letterDemo.done){
      const [letter,noun]=letterDemo.take.words;
      const phase=!noun||t*1000<letter[1]?0:t*1000<noun[0]?1:2;
      if(phase!==letterDemo.phase){
        letterDemo.phase=phase;
        demoStatus([label('Écoute la lettre seule','استمع إلى الحرف وحده'),
          label('Répète la lettre','كرّر الحرف'),
          label('Écoute le mot d’exemple','استمع إلى كلمة المثال')][phase]);
      }
    }
    paintTutor({
      time:Math.max(0,t-offset),
      mediaTime:t,
      source:src,
      activity:speaking?tutorEnergy(src,t):0,
      word:index,
      vowel:index>=0?words[index][2]:'',
      line:lines?.findLast(cue=>cue.at<=t*1000)?.text??null,
      speaking:speaking&&(!film||index>=0),hold
    });
    if(inspection)updateLetterInspector(inspection,Math.floor(t*inspection.fps));
    if(speaking)tutorFrame=requestAnimationFrame(animateTutor);
  }

  function updateTutorRate() {
    const {player,kind,rate}=tutorTrack;
    const limit=$('[data-tutor-show].is-close [data-tutor-zoom]',stageBox)&&stage<2&&kind!=='demo' ? .6 : 1;
    player.preservesPitch=true;
    player.playbackRate=Math.min(rate,limit);
  }

  function trackTutor(player,src,options={}) {
    cancelAnimationFrame(tutorFrame);
    tutorTrack={player,src,offset:0,kind:'example',rate:1,...options};
    const inspector=$('[data-tutor-inspector]',stageBox);
    if(inspector)inspector.hidden=true;
  }

  function updateLetterInspector(inspection,frame) {
    const slider=$('[data-tutor-scrub]',stageBox);
    if(!slider)return;
    const value=Math.max(inspection.first,Math.min(frame,inspection.last));
    if(Number(slider.value)!==value)slider.value=String(value);
    const count=value-inspection.first+1,total=inspection.last-inspection.first+1;
    slider.setAttribute('aria-valuetext',label(`Image ${count} sur ${total}`,`الصورة ${count} من ${total}`));
    $('[data-tutor-step="-1"]',stageBox).disabled=value===inspection.first;
    $('[data-tutor-step="1"]',stageBox).disabled=value===inspection.last;
  }

  function inspectLetterFrame(frame) {
    const inspection=tutorTrack?.inspection;
    if(!inspection||!Number.isFinite(frame))return;
    automatic=false;
    inspection.frame=Math.max(inspection.first,Math.min(frame,inspection.last));
    tutorTrack.player.pause();
    if(tutorTrack.film)tutorTrack.player.currentTime=(inspection.frame+.5)/inspection.fps;
    cancelAnimationFrame(tutorFrame);
    animateTutor();
  }

  function syncExampleWords() {
    const layer=$('#pdf-text-layer');
    if(spokenAnchor!==layer?.firstElementChild) {
      spokenAnchor=layer?.firstElementChild;
      const print=layer?.dataset.pageKey===spokenPage?[...layer.children]:[];
      wordMatches=matchListeningWords(exampleWords,print);
      for(const [index,word] of exampleWords.entries()){
        const key=listeningWordKey(word[2]);
        if(wordMatches.has(index)||key.length<4)continue;
        const candidates=print.filter(node=>listeningWordKey(node.dataset.pdfWord)===key);
        if(candidates.length===1)wordMatches.set(index,candidates[0]);
      }
    }
    const index=exampleAudio.paused||exampleAudio.seeking?-1:listeningWordAt(exampleWords,exampleAudio.currentTime*1000);
    const highlight=wordMatches.get(index);
    if(highlight!==spokenWord) {
      spokenWord?.classList.remove('is-listening-word');
      spokenWord=highlight;
      spokenWord?.classList.add('is-listening-word');
      if(spokenWord&&!wordInteractionOpen())keepListeningWordVisible($('#pdf-stage'),spokenWord);
    }
    if(!exampleAudio.paused&&exampleAudio.isConnected)exampleFrame=requestAnimationFrame(syncExampleWords);
  }

  function followPaper(key) {
    if(!key||!readerState)return;
    const next=readerState.pages.findIndex(page=>page.book+':'+page.page===key);
    if(next<0)return;
    pdfHeldCue=null;
    appliedPDFCue=null;
    if(next!==readerState.index) {
      readerState.index=next;
      updateReader();
    }
    refreshPDFLabel();
  }

  function refreshPDFLabel() {
    const paper=activePaper();
    const button=$('[data-open-lesson-pdf]',panel);
    button.hidden=!paper;
    if(paper)$('span',button).textContent='PDF · '+(paper.printed||paper.page);
  }

  function focusRelevantPaper() {
    const paper=activePaper();
    if(stage===3&&selected&&paper&&selected.paper.book===paper.book&&selected.paper.page===paper.page){
      focusCourseRegion({exercise:selected.task.id},true);
      return;
    }
    const cue=l.pageCues?.find(item=>item.book===paper?.book&&item.page===paper?.page&&item.region&&!item.exercise);
    if(cue)focusCourseRegion(cue,true);
  }

  function showExample(item,slow=false) {
    releasePresenter();
    followPaper(item.key);
    const useAlt=item.altSrc&&state.interactiveVoice&&state.interactiveVoice!==item.voice;
    const film=stage===2&&!dialogue?presenterFor(item)?.oral:null;
    spokenPage=item.key;
    exampleWords=film?.words||(useAlt?item.altWords:item.words)||[];
    spokenAnchor=null;
    wordMatches=new Map();
    const src=film?.src||(useAlt?item.altSrc:item.src);
    if(!src){speak(item.text,slow);return;}
    const poster=film?presenterPoster(item):'';
    if(stage===2)setOralTutor(voiceFor(item)==='male'?'ben':'lea',poster);
    if(film)placePresenter(film,poster);
    const rate=tutorLetter(item)?(slow?.72:.86):(slow?.6:1);
    trackTutor(exampleAudio,src,{film:Boolean(film),words:exampleWords,rate});
    if(exampleAudio.getAttribute('src')!==src)exampleAudio.src=src;
    else exampleAudio.currentTime=0;
    updateTutorRate();
    exampleAudio.play().catch(error=>{
      if(error.name!=='AbortError'){
        automatic=false;
        updatePlayButton();
        toast('Appuie sur lecture pour lancer l’exemple.');
      }
    });
  }

  function setOralTutor(person,poster='') {
    const portrait=$('[data-tutor-mini]',stageBox);
    if(!portrait)return;
    const name=$('[data-tutor-mini-name]',stageBox);
    portrait.hidden=!poster;
    name.hidden=!poster;
    const actor=$('[data-person]',portrait);
    if(!poster){
      portrait.replaceChildren();
      paintTutor=null;
      return;
    }
    if(actor?.dataset.person!==person){
      portrait.innerHTML=tutorCharacter(person,poster);
      name.textContent=person==='ben'?'Ben':'Léa';
      paintTutor=null;
    }
    paintTutor??=makeTutorRig(portrait);
  }

  function demoStatus(text,next=false) {
    const status=$('[data-tutor-demo-status]',stageBox);
    if(!status)return;
    status.textContent=text;
    status.hidden=!text;
    $('[data-tutor-demo-next]',stageBox).hidden=!next;
  }

  function placePresenter(take,poster) {
    $('[data-tutor-rig]',stageBox).append(exampleAudio);
    exampleAudio.classList.add('tutor-photo');
    exampleAudio.hidden=false;
    exampleAudio.poster=poster;
    if(exampleAudio.getAttribute('src')!==take.src)exampleAudio.src=take.src;
  }

  function releasePresenter() {
    if(exampleAudio.hidden)return;
    exampleAudio.pause();
    exampleAudio.hidden=true;
    exampleAudio.classList.remove('tutor-photo');
    exampleAudio.removeAttribute('poster');
    exampleHome.append(exampleAudio);
  }

  function playPresenterDemo(item,take,slow) {
    stopPlayback();
    automatic=false;
    followPaper(item.key);
    spokenPage=item.key;
    exampleWords=take.words;
    wordMatches=new Map();
    spokenAnchor=null;
    letterDemo={item,take,phase:-1,done:false};
    placePresenter(take,presenterPoster(item));
    trackTutor(exampleAudio,take.src,{film:true,kind:'demo',words:take.words,rate:slow?.72:.86});
    exampleAudio.currentTime=0;
    updateTutorRate();
    exampleAudio.play().catch(error=>{
      if(error.name!=='AbortError')toast(label('La vidéo ne démarre pas. Réessaie.','لم يبدأ الفيديو. حاول مرة أخرى.'));
    });
  }

  function playGerman(item,slow=false) {
    if(stage>1||!tutorLetter(item)){showExample(item,slow);return;}
    const take=presenterFor(item);
    if(take){playPresenterDemo(item,take,slow);return;}
    const letter=tutorLetter(item), voice=voiceFor(item)||'female';
    const alone=letterDemoNames[letter]?.[voice];
    const word=item.text.match(/ wie (.+)\.$/u)?.[1];
    const noun=letterDemoWords[word]?.[voice];
    if(!alone||word&&!noun){toast(label('Audio indisponible.','الصوت غير متاح.'));return;}
    const clips=[{
      src:alone.src,start:alone.start/1000,end:alone.end/1000,
      words:[[alone.start,alone.end,letter]],gap:slow?2600:2000,
      status:label('Écoute la lettre seule','استمع إلى الحرف وحده')
    }];
    if(noun){
      clips.push({src:noun.src,start:noun.start/1000,end:noun.end/1000,
        words:[[-1,-1,letter],[noun.start,noun.end,word]],
        status:label('Écoute le mot d’exemple','استمع إلى كلمة المثال')});
    }
    stopPlayback();
    automatic=false;
    followPaper(item.key);
    for(const clip of clips){
      const frame=humanCatalog.sources[clip.src];
      if(frame)loadMouthSheet(frame[0]);
    }
    letterDemo={item,clips,index:0,rate:slow?.72:.86,pending:false,done:false,timer:0};
    playDemoClip();
  }

  function playDemoClip() {
    const demo=letterDemo;
    if(!demo||demo.done)return;
    const clip=demo.clips[demo.index];
    demo.pending=false;
    demo.timer=0;
    demoStatus(clip.status);
    spokenPage=demo.item.key;
    exampleWords=demo.index===0?[]:clip.words.filter(cue=>cue[0]>=0);
    wordMatches=new Map();
    spokenAnchor=null;
    trackTutor(exampleAudio,clip.src,{words:clip.words,kind:'demo',rate:demo.rate,demoEnd:clip.end});
    if(exampleAudio.getAttribute('src')!==clip.src)exampleAudio.src=clip.src;
    exampleAudio.currentTime=clip.start;
    updateTutorRate();
    exampleAudio.play().catch(error=>{
      if(letterDemo===demo&&error.name!=='AbortError'){
        updatePlayButton();
        toast('Appuie sur lecture pour reprendre.');
      }
    });
  }

  function scheduleDemoClip() {
    const demo=letterDemo;
    demo.timer=setTimeout(()=>{
      if(letterDemo!==demo)return;
      demo.index++;
      playDemoClip();
    },demo.clips[demo.index].gap);
    updatePlayButton();
  }

  function finishDemoClip() {
    const demo=letterDemo;
    if(!demo||demo.pending||demo.done)return;
    const last=Boolean(demo.take)||demo.index===demo.clips.length-1;
    demo.pending=!last;
    demo.done=last;
    tutorTrack.relax=true;
    tutorTrack.demoEnd=0;
    exampleAudio.pause();
    animateTutor();
    if(last){
      demoStatus(label('Répète à ton rythme, puis continue.','كرّر على مهلك، ثم تابع.'),true);
      updatePlayButton();
    }else{
      demoStatus(label('Répète la lettre','كرّر الحرف'));
      scheduleDemoClip();
    }
  }

  function playIsolatedLetter(item) {
    const letter=tutorLetter(item);
    if(!letter)return;
    const gender=voiceFor(item)==='male'?'male':'female';
    const clip=letterDemoNames[letter]?.[gender];
    if(!clip){toast(label('Audio indisponible.','الصوت غير متاح.'));return;}
    automatic=false;
    stopPlayback();
    setTutorZoom(true);
    const take=presenterFor(item);
    const src=take?.src||clip.src;
    const entry=humanCatalog.sources[src];
    const timing=humanCatalog.letterTimings[src];
    const fps=take?25:entry?.[4]||humanCatalog.fps;
    const first=take?Math.floor(take.words[0][0]*fps/1000):timing?.[0];
    const last=take?Math.ceil(take.words[0][1]*fps/1000)-1:timing?.[2];
    const inspection=take||entry&&timing ? {
      first,focus:take?Math.round((first+last)*.5):timing[1],last,fps,frame:null
    } : null;
    const end=inspection ? (inspection.last+1)*1000/fps : clip.end;
    if(take)placePresenter(take,presenterPoster(item));
    trackTutor(exampleAudio,src,{film:Boolean(take),words:[[0,end,letter]],kind:'letter',rate:.5,inspection});
    if(exampleAudio.getAttribute('src')!==src)exampleAudio.src=src;
    exampleAudio.currentTime=inspection ? inspection.first/fps : clip.start/1000;
    spokenPage=null;
    exampleWords=[];
    spokenAnchor=null;
    wordMatches=new Map();
    updateTutorRate();
    if(inspection){
      const inspector=$('[data-tutor-inspector]',stageBox);
      const slider=$('[data-tutor-scrub]',inspector);
      slider.min=String(inspection.first);
      slider.max=String(inspection.last);
      inspector.hidden=false;
      updateLetterInspector(inspection,inspection.first);
    }
    exampleAudio.play().catch(()=>toast('La lettre ne se charge pas. Réessaie.'));
  }

  function isolatedLetterButton(item) {
    return tutorLetter(item) ?
      `<button type="button" class="secondary" data-tutor-letter>${icon('volume')} ${label('Lettre seule','الحرف وحده')}</button>` : '';
  }

  function setTutorZoom(enabled) {
    const show=$('[data-tutor-show]',stageBox);
    if(!show)return;
    const button=$('[data-tutor-zoom]',show);
    if(!button)return;
    show.classList.toggle('is-close',enabled);
    button.setAttribute('aria-pressed',String(enabled));
    button.setAttribute('aria-label',enabled?
      label('Revenir au cadrage normal','العودة إلى العرض العادي'):
      label('Agrandir le visage','تكبير الوجه'));
    state.tutorClose=enabled;
    if(tutorTrack)updateTutorRate();
    save();
  }

  function stopPlayback() {
    clearTimeout(advanceTimer);
    if(letterDemo){clearTimeout(letterDemo.timer);letterDemo=null;demoStatus('');}
    previewEnd=0;
    pendingRule++;
    media?.pause();
    exampleAudio.pause();
    releasePresenter();
    coachAudio.pause();
    cancelAnimationFrame(tutorFrame);
    tutorTrack=null;
    const inspector=$('[data-tutor-inspector]',stageBox);
    if(inspector)inspector.hidden=true;
    $$('audio',answers).forEach(audio=>audio.pause());
  }

  function playRule() {
    const current=rule();
    if(!current)return;
    if(current.example){
      if(dialogue)showExample(current.example);
      else playGerman(current.example);
      return;
    }
    if(current.coach){
      const clip=current.coach[narrationLanguage()];
      const {src,lines}=clip;
      trackTutor(coachAudio,src,{lines,kind:'explanation'});
      if(coachAudio.getAttribute('src')!==src)coachAudio.src=src;
      else coachAudio.currentTime=0;
      updateTutorRate();
      coachAudio.play().catch(error=>{
        if(error.name!=='AbortError')toast('Appuie sur lecture pour lancer l’explication.');
      });
      return;
    }
    if(!media)return;
    const token=++pendingRule;
    const start=()=>{
      if(token!==pendingRule||stage!==0||videoOpen)return;
      previewEnd=current.spokenEnd/1000;
      followPaper(current.key);
      trackTutor(media,narratedSource(l),{lines:current.guides?.[narrationLanguage()],offset:current.start/1000,kind:'explanation'});
      media.currentTime=current.start/1000;
      updateTutorRate();
      media.play().catch(error=>{
        if(error.name!=='AbortError'){
          previewEnd=0;
          automatic=false;
          updatePlayButton();
          toast('Appuie sur lecture pour lancer l’explication.');
        }
      });
    };
    if(Number.isFinite(media.duration)) start();
    else {
      media.addEventListener('loadedmetadata',start,{...options,once:true});
      media.load();
    }
  }

  function updatePlayButton() {
    const button=$('[data-studio-play]',stageBox);
    if(!button)return;
    const playing=Boolean(letterDemo?.timer||tutorTrack&&!tutorTrack.player.paused&&!tutorTrack.player.ended);
    button.innerHTML=icon(playing?'pause':'play')+' '+(playing ? label('Pause','إيقاف مؤقّت') :
      letterDemo?.done?label('Réécouter lentement','استمع من جديد ببطء'):
      letterDemo?label('Reprendre','تابع الاستماع'):
      stage===0 ? label('Écouter la leçon','استمع إلى الدرس') : label('Écouter','استمع'));
  }

  function activityHTML(item) {
    if(!item)return '';
    const {paper,task}=item;
    const title=paper.title.replace(/^Menschen /u,'');
    return `<p class="studio-paper-label">${esc(title)} · p. ${paper.printed||paper.page}</p>
      ${printedTaskHTML(book(paper.book),paper,l,task,0,true)}`;
  }

  function renderExercise() {
    answers.innerHTML=activityHTML(selected);
    answers.hidden=!selected;
    bindExerciseAudio();
    if(selected)focusCourseRegion({exercise:selected.task.id},true);
  }

  function refreshActions() {
    if(stage===0) {
      const next=dialogue?label('Voir la vidéo guidée','شاهد الفيديو مع الشرح'):label('Passer aux exemples','انتقل إلى الأمثلة');
      actions.innerHTML=`<button type="button" class="primary" data-studio-next>${next} ${icon(dialogue?'play':'chevron')}</button>`;
    } else if(stage===1) {
      actions.innerHTML=dialogue?'':`<button type="button" class="primary" data-studio-next>${label('À toi de parler','دورك في الكلام')} ${icon('mic')}</button>`;
    } else if(stage===2) {
      actions.innerHTML=dialogue&&!saved.practice?'':`<button type="button" class="${saved.practice?'primary':'secondary'}" data-studio-next>${saved.practice?label('Continuer vers les exercices','تابع إلى التمارين'):label('Aller aux exercices','انتقل إلى التمارين')} ${icon('chevron')}</button>`;
    } else {
      const closed=selected&&solutionFor(book(selected.paper.book),selected.task,selected.paper)?.parts.some(part=>!part.open);
      const waiting=Boolean(answers.querySelector('[data-listen-response][hidden]'));
      const fields=$$('[data-guided-answer]',answers);
      const filled=!fields.length||fields.some(field=>field.value.trim());
      const finish=canFinishLesson(l) ? `<button type="button" class="primary" data-complete="${esc(l.id)}">${icon('check')} ${label('Terminer la leçon','أنه الدرس')}</button>` :
        !saved.practice ? `<button type="button" class="secondary" data-studio-back-oral>${icon('mic')} ${label('Revenir à l’oral','عُد إلى التمرين الشفهي')}</button>` :
        !saved.watch ? `<button type="button" class="secondary" data-studio-back-course>${icon('play')} ${label('Revenir à l’explication','عُد إلى الشرح')}</button>` : '';
      const choices=exercises.length>1 ? `<details class="studio-other" ${$('.studio-other',actions)?.open?'open':''}><summary>${label('Autres exercices','تمارين أخرى')}</summary>
        <label><span>${label('Choisir un exercice','اختر تمرينًا')}</span>
          <select data-studio-exercise>${exercises.map((item,i)=>`<option value="${i}" ${item===selected?'selected':''}>${esc(item.paper.title.replace(/^Menschen /u,''))} · p. ${item.paper.printed||item.paper.page} · ${esc(item.label)}</option>`).join('')}</select>
        </label></details>` : '';
      actions.innerHTML=`${!age&&!closed&&!waiting&&filled&&selected&&!saved.read?`<button type="button" class="primary" data-studio-mark-read>${icon('check')} ${label('Valider cet exercice','أكمل التمرين')}</button>`:''}${(!(age||extraExercise)||saved.read)?finish:''}${choices}`;
    }
  }

  function refreshProgress() {
    const read=lessonActivities(l).find(item=>item.id==='read');
    const done=[saved.interactiveExplanation||saved.watch,saved.watch,saved.practice,age?saved.read:read?.done||(!read&&saved.practice)];
    const completed=studyPercent(done.filter(Boolean).length,done.length);
    $('[data-studio-progress]',panel).innerHTML=courseProgressHTML(label('Progression','التقدّم'),completed);
    const furthest=Math.max(stage,dialogue&&stage===1?2:0,saved.interactiveFurthest||0,saved.practice?3:saved.watch?2:saved.interactiveExplanation?1:0);
    steps.forEach((button,i)=>{
      button.classList.toggle('done',Boolean(done[i]));
      button.disabled=i>furthest;
      $('span',button).innerHTML=done[i]&&i!==stage?icon('check'):String(i+1);
      button.setAttribute('aria-label',`${i+1}. ${lessonSteps[narrationLanguage()][i]}${done[i]?label(' · terminé',' · مكتمل'):''}`);
    });
    refreshActions();
  }

  function markPractice() {
    saved.practice=true;
    save();
    updateCourseFinish();
  }

  function markWatch() {
    saved.watch=true;
    save();
    updateCourseFinish();
  }

  function enterExamples() {
    saved.interactiveExplanation=true;
    goTo(1,true);
  }

  function focusActivity(scroll) {
    const target=$('h3',stageBox);
    if(!target)return;
    target.tabIndex=-1;
    target.focus({preventScroll:true});
    const bounds=target.getBoundingClientRect();
    if(scroll&&(bounds.top<100||bounds.bottom>innerHeight-100))studio.scrollIntoView({block:'start',behavior:'instant'});
  }

  function show(next,{focus=false,reset=false}={}) {
    oralCleanup();
    stageMediaCleanup();
    stageMediaCleanup=()=>{};
    extraExercise=null;
    stopPlayback();
    videoOpen=false;
    delete studio.dataset.videoOpen;
    if(full)full.hidden=true;
    stageBox.hidden=false;
    actions.hidden=false;
    stage=next;
    saved.interactiveStep=stage;
    saved.interactiveFurthest=Math.max(stage,saved.interactiveFurthest||0);
    saved.interactiveModel=modelIndex;
    const lang=narrationLanguage();
    stageBox.lang=lang;
    stageBox.dir=isArabic()?'rtl':'ltr';
    for (const [i,button] of steps.entries()) {
      $('b',button).textContent=lessonSteps[lang][i];
      if(i===stage)button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    }
    answers.hidden=true;
    paintTutor=null;
    if(vowels&&stage===0) {
      stageBox.innerHTML=vowelLessonHTML(isArabic());
      stageMediaCleanup=bindVowelLesson($('[data-vowel-lesson]',stageBox),l.interactiveModels,isArabic(),modelIndex,
        ()=>state.interactiveVoice,index=>{
          modelIndex=index;
          saved.interactiveModel=index;
          followPaper(model().key);
          save();
        });
    } else if(visual&&stage===0){
      stageBox.innerHTML=visualLessonHTML(visual,l.interactiveModels,isArabic());
      stageMediaCleanup=bindVisualLesson($('[data-visual-lesson]',stageBox),visual,l.interactiveModels,isArabic(),modelIndex,
        ()=>state.interactiveVoice,(item,index)=>{
          modelIndex=index;
          saved.interactiveModel=index;
          followPaper(item.key);
          save();
        });
    } else if(age&&stage===0){
      followPaper('notes:6');
      stageBox.innerHTML=ageExplanationHTML(isArabic());
    } else if(stage===0&&l.guidedExplanation){
      followPaper(model().key);
      stageBox.innerHTML=`<section class="age-explanation"><h3>${label('Le point du cours','شرح الدرس')}</h3>
        <p>${esc(l.guidedExplanation[lang])}</p><dl class="age-patterns">
        ${l.interactiveModels.map(item=>`<div><dd lang="de" dir="ltr">${esc(item.text)}</dd>
          <dt>${esc(item[lang])}</dt></div>`).join('')}</dl></section>`;
    } else if(dialogue&&stage===1){
      followPaper(age?'notes:6':model().key);
      const demo=dialogue.kind==='pronunciation';
      const heading=age?label('Écoute Sebastian et Nico','استمع إلى سيباستيان ونيكو'):
        demo?label('Écoute la prononciation','استمع إلى النطق'):label('Regarde et écoute','شاهد واستمع');
      const instruction=age?label('Repère la question, puis le nombre dans la réponse.','انتبه إلى السؤال، ثم حاول سماع العدد في الإجابة.'):
        dialogue[narrationLanguage()];
      stageBox.innerHTML=`<section class="age-explanation">
        <h3>${heading}</h3>
        <p>${esc(instruction)}</p>
        ${age?ageVideoHTML(dialogue,isArabic()):recordedDialogueHTML(dialogue,isArabic(),'',{initialVariant:vowels?modelIndex:0})}</section>`;
    } else if(stage===0) {
      if(reset)ruleIndex=0;
      if(scripted)saved.tutorBeat=ruleIndex;
      const scene=rule();
      followPaper(scene?.key);
      const example=scene?.example;
      const person=example?(voiceFor(example)==='male'?'ben':'lea'):'maya';
      const caption=example?.[lang]||scene?.coach?.[lang]?.lines[0]?.text||scene?.guides?.[lang]?.[0]?.text||'';
      const board=scene?.coach?.board?tutorLetterBoard(scene.coach.board,lang):
        tutorExampleBoard(scene?.boardExample||example||model(),lang,Boolean(example));
      stageBox.innerHTML=tutorStageHTML({person,title:example?label('Écoute et répète','استمع وكرّر'):label('Le point du cours','شرح الدرس'),
        caption,board,lang,poster:dialogue?'':presenterPoster(example),close:Boolean(state.tutorClose),
        controls:`<button type="button" class="primary" data-studio-play>${icon('play')} ${label('Écouter la leçon','استمع إلى الدرس')}</button>
        ${dialogue?'':isolatedLetterButton(example)}
        ${!scripted&&rules.length>1?`<bdi class="tutor-count" dir="ltr">${ruleIndex+1} / ${rules.length}</bdi>`:''}`});
    } else if(stage===1) {
      if(reset)modelIndex=0;
      followPaper(model().key);
      const person=voiceFor(model())==='male'?'ben':'lea';
      stageBox.innerHTML=tutorStageHTML({person,title:label('Écoute et répète','استمع وكرّر'),caption:model()[lang],
        board:tutorExampleBoard(model(),lang,true),lang,poster:presenterPoster(model()),close:Boolean(state.tutorClose),controls:`<div class="studio-listen">
          <button type="button" class="primary" data-studio-play>${icon('play')} ${label('Écouter','استمع')}</button>
          <button type="button" class="secondary" data-studio-slow>${icon('repeat')} ${label('Plus lentement','ببطء')}</button>
          ${isolatedLetterButton(model())}
          <div class="studio-model-nav" aria-label="${label('Exemples','الأمثلة')}">
            <button type="button" class="icon-btn" data-example-move="-1" ${modelIndex===0?'disabled':''} title="${label('Exemple précédent','المثال السابق')}" aria-label="${label('Exemple précédent','المثال السابق')}">${icon('back')}</button>
            <span dir="ltr">${modelIndex+1} / ${l.interactiveModels.length}</span>
            <button type="button" class="icon-btn" data-example-move="1" ${modelIndex===l.interactiveModels.length-1?'disabled':''} title="${label('Exemple suivant','المثال التالي')}" aria-label="${label('Exemple suivant','المثال التالي')}">${icon('chevron')}</button>
          </div>
        </div>`});
    } else if(stage===2) {
      followPaper(l.id==='A1.1-s3-l01'?'a11-kb:9':model().key);
      stageBox.innerHTML=`${lessonOralHTML(l,model())}
        ${dialogue?`<details class="age-oral-model"><summary>${label('Revoir le passage filmé','شاهد المقطع من جديد')}</summary>${age?ageVideoHTML(dialogue,isArabic()):recordedDialogueHTML(dialogue,isArabic())}</details>`:''}
        ${age||l.id==='A1.1-s3-l01'||l.interactiveModels.length<2?'':`<details class="studio-oral-examples"><summary>${label('Changer de phrase','غيّر الجملة')}</summary><select aria-label="${label('Phrase à répéter','الجملة للتكرار')}" data-interactive-model lang="de" dir="ltr">${l.interactiveModels.map((item,i)=>`<option value="${i}" ${i===modelIndex?'selected':''}>${esc(item.text)}</option>`).join('')}</select></details>`}`;
      setOralTutor('maya');
      animateTutor();
      oralCleanup=bindLessonOral($('[data-live-oral]',stageBox),l,model(),showExample,markPractice,()=>{
        tutorTrack=null;
        releasePresenter();
        setOralTutor('maya');
        animateTutor();
      });
    } else if(age){
      followPaper('notes:6');
      stageBox.innerHTML=ageExerciseHTML(dialogue,isArabic());
    } else if(dialogue&&!selected&&(extraExercise=modelExercise(l.interactiveModels.at(-1),isArabic()))){
      followPaper(l.interactiveModels.at(-1).key);
      stageBox.innerHTML=extraExercise.html;
    } else {
      const title=selected?.task.tracks?.length ? label('Exercice d’écoute','تمرين استماع') :
        selected ? label('Exercice du manuel','تمرين من الكتاب') : label('Bilan de la leçon','نهاية الدرس');
      stageBox.innerHTML=`<h3>${title}</h3>
        ${selected?'':`<p>${label('La dernière activité de cette leçon est à l’oral.','آخر تمرين في هذا الدرس شفهي.')}</p>`}`;
      if(selected){
        saved.interactiveExercise=exerciseKey(selected);
        followPaper(selected.paper.book+':'+selected.paper.page);
      }
      renderExercise();
    }
    if(stage===0&&classroomFilmFor(l)){
      stageBox.insertAdjacentHTML('afterbegin',classroomFilmHTML(classroomFilmFor(l),lang));
    }
    const show=$('[data-tutor-show]',stageBox);
    if(show){paintTutor=makeTutorRig(show);animateTutor();}
    const video=$('[data-recorded-dialogue]',stageBox);
    if(video)stageMediaCleanup=bindRecordedDialogue(video,dialogue,isArabic(),model(),stage===1?goForward:undefined);
    saved.interactiveModel=modelIndex;
    save();
    refreshPDFLabel();
    if(stage!==3)focusRelevantPaper();
    refreshProgress();
    if(focus)focusActivity(true);
  }

  function goTo(next,auto=false) {
    automatic=auto;
    show(next,{focus:!auto,reset:next===1&&stage===0});
    if(auto&&next===0)playRule();
    if(auto&&next===1&&!dialogue)playGerman(model());
  }

  function goForward() {
    if(stage===0)enterExamples();
    else if(stage===1){markWatch();goTo(2);}
    else if(stage===2)goTo(3);
  }

  function nextSpokenItem() {
    if(!automatic||videoOpen||letterDemo)return;
    advanceTimer=setTimeout(advanceSpokenItem,stage===0?550:1650);
  }

  function advanceSpokenItem() {
      if(stage===0&&ruleIndex+1<(scripted||rules).length) {
        ruleIndex++;
        show(0);
        playRule();
      } else if(stage===0)enterExamples();
      else if(stage===1&&modelIndex+1<l.interactiveModels.length) {
        modelIndex++;
        show(1);
        playGerman(model());
      } else if(stage===1){
        modelIndex=0;
        markWatch();
        goTo(2);
      }
  }

  const pdfDialog=$('.lesson-pdf-dialog',studio);
  const documentPane=$('#study-document',studio);
  const separator=$('.study-divider',studio);
  let returnToPDFButton=null;
  function openPDF(button) {
    if(pdfDialog.open||!documentPane)return;
    returnToPDFButton=button;
    $('[data-lesson-pdf-slot]',pdfDialog).append(documentPane);
    pdfDialog.showModal();
    focusRelevantPaper();
  }
  function restorePDF() {
    studio.insertBefore(documentPane,separator);
    hideWordCard();
    for(const popup of $$('#pdf-word-card,#pdf-word-actions',pdfDialog))document.body.append(popup);
    if(returnToPDFButton?.isConnected)returnToPDFButton.focus({preventScroll:true});
  }
  pdfDialog.addEventListener('close',restorePDF,options);
  pdfDialog.addEventListener('cancel',event=>{
    if(wordInteractionOpen()) {event.preventDefault();hideWordCard();}
  },options);

  panel.refreshLessonProgress=refreshProgress;
  panel.refreshLessonPaper=refreshPDFLabel;
  panel.finishLessonPlayback=()=>{
    full.hidden=true;
    videoOpen=false;
    goTo(saved.practice?3:2);
  };

  studio.addEventListener('click',event=>{
    const step=event.target.closest('[data-interactive-step]');
    if(step){
      if(step.disabled)return;
      const next=Number(step.dataset.interactiveStep);
      if(next===0&&stage!==0)ruleIndex=0;
      if(next===2&&stage===1&&dialogue)markWatch();
      goTo(next);
      return;
    }
    const button=event.target.closest('button');
    if(!button)return;
    if(button.matches('[data-tutor-demo-next]')&&letterDemo?.done){
      automatic=true;
      advanceSpokenItem();
      return;
    }
    if(button.matches('[data-tutor-zoom]')){
      setTutorZoom(!button.closest('[data-tutor-show]').classList.contains('is-close'));
      return;
    }
    if(button.matches('[data-tutor-letter]')){
      playIsolatedLetter(stage===0?rule()?.example:model());
      return;
    }
    if(button.matches('[data-tutor-step]')){
      const slider=$('[data-tutor-scrub]',stageBox);
      inspectLetterFrame(Number(slider.value)+Number(button.dataset.tutorStep));
      return;
    }
    if(button.matches('[data-open-lesson-pdf],[data-pdf-expand]')) {
      event.stopPropagation();
      if(pdfDialog.open)pdfDialog.close();else openPDF(button);
      return;
    }
    if(button.matches('[data-close-lesson-pdf]'))pdfDialog.close();
    if(button.matches('[data-focus-task]')&&selected) {
      followPaper(selected.paper.book+':'+selected.paper.page);
      if(matchMedia('(max-width:820px)').matches)openPDF(button);
      focusCourseRegion({exercise:selected.task.id},true);
    }
    if(button.matches('[data-close-full-lesson]'))goTo(stage);
    if(button.matches('[data-full-lesson]')) {
      settings.open=false;
      if(videoOpen){goTo(stage);return;}
      automatic=false;
      oralCleanup();
      stageMediaCleanup();
      stageMediaCleanup=()=>{};
      stopPlayback();
      videoOpen=true;
      studio.dataset.videoOpen='';
      stageBox.hidden=true;
      answers.hidden=true;
      actions.hidden=true;
      full.hidden=false;
      const play=full.querySelector('[data-clip-play]')||media;
      play?.focus({preventScroll:true});
      if(media)media.playbackRate=Number($('#recording-speed')?.value)||1;
      media?.play().catch(()=>{});
      return;
    }
    if(button.matches('[data-studio-next]'))goForward();
    if(button.matches('[data-studio-back-oral]'))goTo(2);
    if(button.matches('[data-studio-back-course]'))goTo(0);
    if(button.matches('[data-studio-mark-read]')) {
      saved.read=true;
      save();
      updateCourseFinish();
      toast('Bien joué !');
    }
    if(button.matches('[data-studio-play]')) {
      if(letterDemo?.done){playGerman(letterDemo.item,true);return;}
      if(letterDemo?.pending){
        if(letterDemo.timer){clearTimeout(letterDemo.timer);letterDemo.timer=0;updatePlayButton();}
        else scheduleDemoClip();
        return;
      }
      const player=tutorTrack?.player;
      if(player&&!player.paused&&!player.ended){
        automatic=false;
        player.pause();
        updatePlayButton();
      } else {
        automatic=true;
        clearTimeout(advanceTimer);
        if(player&&!tutorTrack.inspection&&!player.ended&&player.currentTime>0&&(player!==media||previewEnd)){
          player.play().catch(()=>toast('Appuie sur lecture pour reprendre.'));
        } else if(stage===0)playRule();
        else playGerman(model());
      }
    }
    if(button.matches('[data-studio-slow]')){
      automatic=false;
      stopPlayback();
      playGerman(model(),true);
    }
    if(button.matches('[data-example-move]')) {
      automatic=false;
      modelIndex+=Number(button.dataset.exampleMove);
      show(1);
      $('[data-studio-play]',stageBox).focus({preventScroll:true});
      playGerman(model());
    }
  },options);

  stageBox.addEventListener('input',event=>{
    if(event.target.matches('[data-tutor-scrub]'))inspectLetterFrame(Number(event.target.value));
  },options);
  stageBox.addEventListener('submit',event=>{
    if(event.target.matches('[data-model-exercise]')&&extraExercise){
      event.preventDefault();
      const response=new FormData(event.target).get('answer');
      const correct=normalizedSpeechWords(response).join(' ')===normalizedSpeechWords(extraExercise.answer).join(' ');
      const feedback=$('[data-model-result]',stageBox);
      feedback.hidden=false;
      feedback.classList.toggle('passed',correct);
      feedback.textContent=correct?label('Bien joué !','أحسنت!'):
        label('Réessaie avec ce mot du cours · ','أعد المحاولة بهذه الكلمة · ')+extraExercise.answer;
      if(correct){saved.read=true;save();updateCourseFinish();}
      return;
    }
    if(!event.target.matches('[data-age-answer]'))return;
    event.preventDefault();
    const correct=new FormData(event.target).get('age')==='22';
    const result=$('[data-age-result]',stageBox);
    result.hidden=false;
    result.classList.toggle('passed',correct);
    result.textContent=correct?label('Bien joué ! Zweiundzwanzig, c’est 22.','أحسنت! «Zweiundzwanzig» تعني ٢٢.'):
      label('Réécoute le nombre. Dans ce mot, l’unité vient avant la dizaine.','استمع إلى العدد مرة أخرى. الآحاد تأتي قبل العشرات.');
    if(correct){saved.read=true;save();updateCourseFinish();}
  },options);

  panel.addEventListener('change',event=>{
    if(event.target.matches('[data-interactive-voice]')) {
      state.interactiveVoice=event.target.value;
      save();
      settings.open=false;
      goTo(stage);
    }
    if(event.target.matches('[data-interactive-model]')){
      modelIndex=Number(event.target.value);
      goTo(2);
    }
    if(event.target.matches('[data-studio-exercise]')) {
      selected=exercises[Number(event.target.value)];
      goTo(3);
    }
  },options);
  answers.addEventListener('input',event=>{
    if(event.target.matches('[data-guided-answer]')&&stage===3)refreshActions();
  },options);
  exampleAudio.addEventListener('play',()=>{
    cancelAnimationFrame(exampleFrame);
    updatePlayButton();
    syncExampleWords();
  },options);
  for(const event of ['pause','ended'])exampleAudio.addEventListener(event,()=>{
    cancelAnimationFrame(exampleFrame);
    syncExampleWords();
    updatePlayButton();
    if(event==='ended'&&letterDemo){finishDemoClip();return;}
    if(event==='ended'&&(stage===1||stage===0&&rule()?.example))nextSpokenItem();
  },options);
  language?.addEventListener('change',()=>{
    state.explanationLanguage=language.value;
    settings.open=false;
    if(videoOpen){save();return;}
    goTo(stage);
  },options);
  media?.addEventListener('play',updatePlayButton,options);
  media?.addEventListener('pause',updatePlayButton,options);
  coachAudio.addEventListener('ended',()=>{if(stage===0&&rule()?.coach)nextSpokenItem();},options);
  for(const player of [media,coachAudio,exampleAudio].filter(Boolean)){
    for(const event of ['play','pause','ended','seeked']){
      player.addEventListener(event,()=>{
        if(tutorTrack?.player!==player)return;
        cancelAnimationFrame(tutorFrame);
        updatePlayButton();
        animateTutor();
      },options);
    }
  }
  media?.addEventListener('timeupdate',()=>{
    if(previewEnd&&media.currentTime>=previewEnd) {
      previewEnd=0;
      media.pause();
      nextSpokenItem();
    }
    if(!videoOpen||media.paused||media.seeking||practicePause)return;
    const prompt=l.narratedScenes.find(s=>s.kind==='practice'&&s.end-s.spokenEnd>5000);
    if(prompt&&media.currentTime*1000>=prompt.spokenEnd&&media.currentTime*1000<prompt.end) {
      practicePause=true;
      markWatch();
      goTo(2);
    }
  },options);
  const previous=disposeSpeech;
  panel.disposeInteractive=()=>{
    if(pdfDialog.open){pdfDialog.close();restorePDF();}
    handlers.abort();
    oralCleanup();
    stageMediaCleanup();
    stopPlayback();
    cancelAnimationFrame(exampleFrame);
    spokenWord?.classList.remove('is-listening-word');
    disposeSpeech=previous;
    previous();
  };
  disposeSpeech=panel.disposeInteractive;
  show(stage);
}
