'use strict';
let solutionData={answers:{}},pdfWordLayers=new Map(),pdfLookupSequence=0,pdfWordResult=null,pdfSyncLesson=null,pdfHeldCue=null,lastGuidedField=null;

function activePaper(){return readerState?.pages?.[readerState.index]||null;}
function classroomLessonHTML(l){
  if(!l)return '<p class="empty">Cette leçon n’existe pas.</p>';
  const group = reviewedGroup(l);
  const level = levelLabel(group.level);
  const prep = group.level===preparationLevel;
  const number = prep ? reviewedGroups.filter(chapter=>chapter.level===preparationLevel).indexOf(group)+1 : group.number;
  if (route.tab==='listen' && classroomFilmFor(l)) {
    const page=getPages(l).find(p=>pdfTasks(p).some(t=>t.tracks?.length));
    if(page){
      const tasks=pdfTasks(page).filter(t=>t.tracks?.length);
      return `<div class="classroom-heading"><a class="back" href="#lesson/${l.id}/watch">${icon('back')} Cours</a><h1>${esc(group.title)}</h1></div>
        ${lessonActivityHTML(l)}<div class="classroom-layout book-classroom"><section class="classroom-document">${readerHTML(l)}</section>
        <aside class="classroom-coach"><h2>Écouter le manuel</h2>${tasks.map(t=>printedTaskHTML(book(page.book),page,l,t,0)).join('')}
        <a class="secondary" href="#lesson/${l.id}/practice">Continuer vers l’oral</a></aside></div>`;
    }
  }
  if(route.tab==='practice' && l.oralPrompt){
    return `<div class="practice-heading"><button class="back" data-tab="watch">${icon('back')} Cours et PDF</button></div>
      ${lessonActivityHTML(l)}<section class="card"><h1>${esc(group.title)}</h1><lesson-voice-note></lesson-voice-note></section>`;
  }
  if(route.tab==='practice'){
    if(!quiz||quiz.lesson!==l.id)startQuiz(l.id,false);
    return `<div class="practice-heading"><button class="back" data-tab="watch">${icon('back')} Cours et PDF</button><span>${level}</span></div>
      <div class="quiz-shell"><header class="practice-title"><span class="practice-symbol">${icon('mic')}</span><div><h1>Exercice oral</h1><p>${esc(group.title)}</p></div></header>
      <div data-lesson-progress>${lessonActivityHTML(l)}</div>
      ${(l.topics||[l.topic]).length > 1 ? notionTabs(l) : ''}<div id="quiz-area">${quizHTML()}</div></div>`;
  }
  if (pdfSyncLesson !== l.id) {
    pdfSyncLesson = l.id;
    pdfHeldCue = null;
    appliedPDFCue = null;
  }
  const p = progress(l.id);
  const paper = readerHTML(l);
  const split = percentSplit(state.studySplit);
  const interactive = interactiveLessonHTML(l);
  const guided = Boolean(interactive);
  const player = `<section class="classroom-video" aria-label="Vidéo ou audio de la leçon">
        <h2 class="video-label">${icon('play')} Leçon vidéo</h2>
        ${guided?'':chapterListHTML(l)}
        ${interactive?'':narratedOptionsHTML(l)}
        ${mediaHTML(l)}
        ${guided?`<button type="button" class="light-lesson-button" data-close-full-lesson>${icon('back')} Revenir à la leçon interactive</button>`:
          narratedExplanationHTML(l)+narratedGuideHTML(l)+narratedExerciseHTML(l)+narratedReplayHTML(l)}
        ${guided?'':`
        <div class="classroom-video-actions">
          <button class="link-button ${p.watch?'checked':''}" data-study-mark="watch" ${p.watch?'disabled':''}>${icon('check')}${p.watch?'Écoute terminée':'Valider l’écoute'}</button>
          <button class="link-button" data-continue-exercise ${route.tab!=='exercise'&&nextLessonExercise(l)?'':'hidden'}>${icon('chevron')} Continuer vers l’exercice</button>
          <button class="link-button" data-jump-exercises ${lessonExerciseIndex()<0||l.narratedExercise&&route.tab!=='exercise'?'hidden':''}>${icon('book')} ${pdfTasks(activePaper()).length?'Exercices PDF de la page':'Voir les exercices PDF'}</button>
          <button class="link-button" data-open-lesson-notes>${icon('book')} Mes notes</button>
        </div>`}
      </section>`;
  const extraVideo = `<div class="interactive-video" data-interactive-video hidden>${player}</div>`;
  return `<div class="classroom-heading">
    <button class="icon-btn" data-nav="path" aria-label="Retour à la carte">${icon('back')}</button>
    <div><small>${level} · ${prep ? 'Leçon' : esc(recordingFor(l)?.title)+' · Chapitre'} ${number}</small><h1>${esc(group.title)}</h1></div>
    ${guided?'':`<button class="primary" data-complete="${l.id}" data-course-completion ${canFinishLesson(l)?'':'hidden'}>${groupDone(group) ? 'Mon parcours' : (prep ? 'Terminer la leçon' : 'Terminer ce chapitre')}</button>`}
  </div>
  ${guided?'':`<div data-lesson-progress>${lessonActivityHTML(l)}</div>`}
  <div class="classroom-layout split-classroom ${guided?'lesson-studio':''}" style="--study-split:${split}%">
    <section class="classroom-document" id="study-document" aria-label="Le PDF de ton cours">${paper}</section>
    <div class="study-divider" role="separator" aria-label="Ajuster la largeur du PDF" aria-orientation="vertical" aria-controls="study-document" aria-valuemin="35" aria-valuemax="65" aria-valuenow="${split}" tabindex="0"></div>
    <aside class="classroom-coach">
      ${guided ? interactive : player}
      ${guided ? extraVideo : `<section class="classroom-answers" id="classroom-answers" tabindex="-1" aria-label="Réponses et correction" ${classroomAnswersVisible(l)?'':'hidden'}>${exercisePanelHTML(l)}</section>`}
    </aside>
    ${guided ? `<dialog class="lesson-pdf-dialog" aria-label="PDF du cours"><button class="secondary" data-close-lesson-pdf>${icon('back')} Revenir à la leçon</button><div data-lesson-pdf-slot></div></dialog>` : ''}
  </div>`;
}

function classroomBookHTML(bid){
  const b=book(bid);if(!b)return '<p class="empty">Livre introuvable.</p>';
  const paper=readerHTML(null,bid,Number(route.tab)||1);
  const back = b.level===preparationLevel ? '#path/'+preparationLevel : '#library';
  return `<div class="classroom-heading"><a class="icon-btn" href="${back}" aria-label="Retour">${icon('back')}</a><div><small>${b.level===preparationLevel?'Document de préparation':levelLabel(b.level)+' · Document de référence'}</small><h1 title="${esc(b.title)}">${esc(b.title)}</h1></div><button class="secondary" data-toggle-exercises data-book-answers-toggle ${pdfTasks(activePaper()).length?'':'hidden'}>${icon('book')} Répondre</button></div><div class="classroom-layout book-classroom"><section class="classroom-document">${paper}</section><aside class="classroom-coach"><section class="classroom-answers book-answers" id="classroom-answers" ${pdfTasks(activePaper()).length?'':'hidden'}>${exercisePanelHTML(null)}</section></aside></div>`;
}

function printedAudioMarkers(bookId, page) {
  return pdfTasks({...page,book:bookId}).filter(task=>task.audioMarker && task.tracks?.length).map(task=>{
    const [x,y]=task.audioMarker;
    const title='Écouter · '+task.section+' · '+task.number;
    return `<button class="pdf-audio-marker" type="button" data-printed-audio="${esc(task.id)}" title="${esc(title)}" aria-label="${esc(title)}" style="left:${Math.max(0,x-.006)*100}%;top:${Math.max(0,y-.006)*100}%"></button>`;
  }).join('');
}

document.addEventListener('click',event=>{
  const marker=event.target.closest('[data-printed-audio]');
  if(!marker)return;
  const paper=activePaper();
  const task=pdfTasks(paper).find(item=>item.id===marker.dataset.printedAudio);
  if(!task)return;
  const answers=$('#classroom-answers');
  const item=answers?.querySelector('[data-guided-task="'+CSS.escape(task.id)+'"]');
  if(!item){
    if(route.page==='lesson')navigate(lessonPageURL(lesson(route.id),paper.book,paper.page,'exercise')+'/'+task.id);
    return;
  }
  answers.hidden=false;
  if(matchMedia('(max-width: 740px)').matches)document.body.classList.add('answers-open');
  if(item.tagName==='DETAILS')item.open=true;
  const audio=$('audio',item);
  if(!audio)return;
  audio.play().catch(()=>toast('Appuie sur lecture pour écouter la piste.'));
  item.scrollIntoView({block:'nearest'});
});

function fullPDFPageHTML(b,p){
  const linked = route.page === 'book' ? findPageLesson(b.id,p.page) : null;
  const linkedButton = linked ? `<a class="pdf-course-link" href="${lessonPageURL(linked,b.id,p.page)}">${icon('play')} Étudier cette page avec le cours</a>` : '';

  return `<div class="pdf-tools">${linkedButton || '<span>Survole un mot pour le traduire ou l’écouter.</span>'}<form id="pdf-word-search"><input name="word" maxlength="64" aria-label="Un mot à traduire" placeholder="Traduire un mot…"><button aria-label="Traduire ce mot">${icon('search')}</button></form></div><div class="pdf-stage ${paperView()==='page'?'fit-paper':''}" id="pdf-stage"><div class="pdf-paper" id="pdf-paper" data-book="${b.id}" data-page="${p.page}" style="--pdf-zoom:${readerZoom()}"><img class="pdf-page-image" src="${p.image}" alt="${esc(b.title)}, page ${p.printed||p.page}" draggable="false"><div class="pdf-text-layer" id="pdf-text-layer" lang="de" aria-label="Texte sélectionnable de la page"></div><div class="pdf-exercise-focus" id="pdf-exercise-focus" hidden></div>${printedAudioMarkers(b.id,p)}</div></div>`;
}

function solutionFor(b,t,p=activePaper()){
  const custom=p?solutionData.custom?.[`${b.id}:${p.page}:${t.id}`]:null;if(custom)return custom;
  if(!t.lesson)return null;
  const section=b.kind==='coursebook'?'Cours':t.section;
  return solutionData.answers?.[`${b.id}:${t.lesson}:${section}:${t.number}`]||null;
}
function answerBase(p,t){return `${p.book}:${p.page}:ex${t.id}`;}
function answerField(key,label,value,multiline=false){
  return `<label class="guided-answer-label">${esc(label)}${multiline?`<textarea data-guided-answer="${esc(key)}" lang="de" spellcheck="false" placeholder="Ta réponse en allemand…">${esc(value||'')}</textarea>`:`<input data-guided-answer="${esc(key)}" value="${esc(value||'')}" lang="de" spellcheck="false" autocomplete="off" placeholder="Ta réponse…">`}</label>`;
}
function choiceAnswerField(key,label,value,choices) {
  return `<label class="guided-answer-label">${esc(label)}
    <select data-guided-answer="${esc(key)}"><option value="">Choisir</option>${choices.map(option =>
      `<option value="${esc(option)}" ${normalizedAnswer(value)===normalizedAnswer(option)?'selected':''}>${esc(option)}</option>`).join('')}</select>
    </label>`;
}

function taskChoices(part) {
  if (part.open) return null;
  if (Array.isArray(part.choices)) return part.choices;
  const answer = normalizedAnswer(part.expected);
  if (['richtig','falsch'].includes(answer)) return ['Richtig','Falsch'];
  if (['ja','nein'].includes(answer)) return ['Ja','Nein'];
  return null;
}

function taskResponse(t) {
  const label = t.label || '';
  const writing = /verfass|schreiben sie (?:über|eine?n? (?:e-mail|brief|text|bericht|einladung))|schriftlich beantworten/iu.test(label);
  if (writing) return 'writing';
  if (/sprechen|aussprache/iu.test(t.section || '') || /^sprechen sie|^spielen sie|^sprechen sie nach|^lesen sie laut/iu.test(label)) return 'oral';
  return 'short';
}

function printedTaskHTML(b,p,l,t,index,focused=false) {
  const correction = solutionFor(b,t,p);
  const key = answerBase(p,t);
  const pack = data.bookAudio?.[b.id]?.tracks || [];
  const tracks = (t.tracks || []).map(id => pack.find(audio => audio.id===id)).filter(track => track?.src.startsWith('assets/book-audio/'));
  const waitForAudio = tracks.length>0 && !tracks.every(track=>state.listenedTasks?.[key]?.includes(track.id));
  const mode = taskResponse(t);
  const oral = !correction && (mode==='oral' || /singen sie mit|singen oder tanzen/iu.test(t.label||''));
  const arabic = narrationLanguage()==='ar' && correction?.instructionAr;
  const prompt = arabic || correction?.instruction;
  let fields = '';
  if (correction) {
    fields = correction.parts.map((part,i) => {
      const fieldKey = key + ':part' + i;
      const choices = taskChoices(part);
      return choices ? choiceAnswerField(fieldKey,part.label,state.answers[fieldKey],choices) :
        answerField(fieldKey,part.label,state.answers[fieldKey],part.open || part.expected.length>90);
    }).join('');
  } else if (t.writtenResponse) {
    fields=answerField(key,'Mes réponses dans l’ordre du PDF',state.answers[key],true);
  } else if (!oral && !t.printOnly) {
    fields = answerField(key, mode==='writing' ? 'Rédige le texte demandé' : 'Réponse à cet exercice',state.answers[key],mode==='writing');
  }
  const action = t.printOnly && !correction ? '' : oral ? (l ? `<button class="secondary" data-tab="practice">${icon('mic')} S’entraîner à l’oral</button>` : '') :
    `<button class="primary full" data-check-task="${t.id}">${correction?'Vérifier mes réponses':'Relire ma réponse'}</button>`;
  const tag=focused?'article':'details';
  const heading=focused?'header':'summary';
  return `<${tag} class="guided-task" data-guided-task="${t.id}" data-exercise-book="${esc(p.book)}" data-exercise-page="${p.page}" data-listen-key="${esc(key)}" ${!focused&&(route.task?t.id===route.task:index===0)?'open':''}>
    <${heading} class="guided-task-heading"><span class="exercise-number">${esc(correction?.printedNumber || t.number)}</span><span>${esc(correction?.title || t.label || 'Exercice '+t.number)}<small>${esc(t.section)}</small></span>
    ${oral?'<span class="task-correction-label">Oral</span>':''}</${heading}>
    <div class="guided-task-body">
      ${prompt?`<p class="exercise-prompt" ${arabic?'lang="ar" dir="rtl"':''}>${esc(prompt)}</p>`:''}
      ${tracks.map(track=>exerciseAudioHTML(track,l?.narratedScenes?.find(scene=>scene.trackId===track.id)?.trackLabel,focused)).join('')}
      ${tracks.length?`<p data-listen-first class="listen-before-answer" ${waitForAudio && (fields || action)?'':'hidden'}>${narrationLanguage()==='ar'?'اِسْتَمِعْ إِلَى التَّسْجِيلِ أَوَّلًا.':'Écoute la piste jusqu’au bout pour ouvrir les réponses.'}</p>`:''}
      <div data-listen-response ${waitForAudio?'hidden':''}>
      ${fields}${fields?'<div class="answer-save-message" data-guided-status></div>':''}
      ${action}${!correction && t.chapterKey ? `<a class="link-button" href="${esc(t.chapterKey)}" target="_blank" rel="noopener">Corrigé Hueber · chapitre ${esc(t.keyChapter)}</a>` : ''}<div class="task-feedback" data-task-feedback="${t.id}" aria-live="polite"></div>
      ${correction?`<details class="answer-reference"><summary>Voir le corrigé</summary>
        <dl>${correction.parts.map(part=>`<dt>${esc(part.label)}</dt><dd lang="de">${esc(part.open?'Réponse personnelle':part.expected)}</dd>`).join('')}</dl>
        ${correction.source ? `<a href="${esc(correction.source)}" target="_blank" rel="noopener">${esc(correction.sourceName||'Source du corrigé · Hueber')}</a>` : esc(correction.sourceName||'Corrigé du support') }</details>`:''}
      ${state.answers[key]&&correction?`<details class="old-answer"><summary>Ma réponse précédente</summary><p>${esc(state.answers[key])}</p></details>`:''}
      </div>
      <button class="link-button focus-task-button" data-focus-task="${t.id}">${icon('book')} Voir dans le PDF</button>
    </div></${tag}>`;
}

function pdfTasks(p) {
  return data.exercisePages?.books?.[p?.book]?.[p?.page]?.tasks || [];
}

function classroomAnswersVisible(l) {
  const paper = activePaper();
  if (l?.interactiveModels?.length && route.tab!=='exercise') return false;
  return pdfTasks(paper).length>0 && (route.tab==='exercise' || !narratedListening(l) ||
    paper.book+':'+paper.page!==l.narratedExercise.key);
}

function lessonExerciseIndex() {
  const pages = readerState?.pages || [];
  const start = readerState?.index || 0;
  const next = pages.findIndex((page,i) => i>=start && pdfTasks(page).length);
  return next>=0 ? next : pages.findIndex(page => pdfTasks(page).length);
}

function lessonHasExercises(l) {
  return getPages(l).some(page => pdfTasks(page).length);
}

function lessonActivities(l) {
  const group = reviewedGroup(l);
  if(isAgeLesson(l) && !classroomFilmFor(l)) {
    const current=progress(ageLessonId);
    const complete=groupDone(group);
    return [{id:'watch',key:'lesson',title:'Cours et dialogue',done:complete||current.watch},
      {id:'practice',key:'exercise',title:'Réponse en allemand',done:complete||current.practice},
      {id:'read',key:'exercise',title:'Exercice d’écoute',done:complete||current.read}];
  }
  const saved = group.parts.map(clip=>state.lessons[clip.id]);
  const complete = groupDone(group);
  const steps = [{id:'watch',key:'lesson',title:'Leçon',done:saved.every(p=>p?.watch || p?.completed)}];
  const printed = group.parts.some(lessonHasExercises);
  if (classroomFilmFor(l)) steps.push({id:'practice',key:'exercise',title:'Parler',done:saved.some(p=>p?.practice || p?.completed)});
  if (printed || recordedDialogueFor(l)) {
    steps.push({id:'read',key:'exercise',title:printed?'Exercices PDF':'Exercice de la leçon',done:complete || saved.some(p=>p?.read)});
  }
  if (!classroomFilmFor(l)) steps.push({id:'practice',key:'exercise',title:'Exercice oral',done:saved.some(p=>p?.practice || p?.completed)});
  return steps;
}

function nextLessonExercise(l) {
  const step = lessonActivities(l).find(activity=>!activity.done);
  return step?.id==='watch' ? null : step?.id;
}

function openNextLessonExercise(l) {
  const next = nextLessonExercise(l);
  if(isAgeLesson(l) && !classroomFilmFor(l)) {
    if(next)navigate('#lesson/'+ageLessonId+(next==='read'?'/exercise':'/practice'));
    return;
  }
  if (next==='practice') {
    navigate('#lesson/'+l.id+'/practice');
  } else if (next==='read') {
    if (narratedTask(l)) {
      navigate(narratedExerciseURL(l));
      return;
    }
    const clip = lessonHasExercises(l) ? l : reviewedGroup(l).parts.find(lessonHasExercises);
    if(!clip&&recordedDialogueFor(l)){
      navigate('#lesson/'+l.id+'/exercise');
      return;
    }
    const paper = clip===l && pdfTasks(activePaper()).length ? activePaper() :
      getPages(clip).find(page=>pdfTasks(page).length);
    navigate(lessonPageURL(clip,paper.book,paper.page,'exercise'));
  }
}

function courseProgressHTML(label, percent) {
  return `<div class="course-progress">
    <span>${esc(label)}</span><progress value="${percent}" max="100" aria-label="${esc(label)}"></progress><strong>${percent} %</strong>
  </div>`;
}

function lessonActivityHTML(l) {
  const steps = lessonActivities(l);
  const percent = studyPercent(steps.filter(step=>step.done).length,steps.length);
  if (classroomFilmFor(l)) {
    const pages=getPages(l);
    const listening=pages.find(page=>pdfTasks(page).some(task=>task.tracks?.length));
    const exercise=pages.find(page=>pdfTasks(page).length);
    const links=[['watch','Cours','#lesson/'+l.id+'/watch'],
      ...(listening?[['listen','Écouter',lessonPageURL(l,listening.book,listening.page,'listen')]]:[]),
      ['practice','Parler','#lesson/'+l.id+'/practice'],
      ...(exercise?[['exercise','Exercices',lessonPageURL(l,exercise.book,exercise.page,'exercise')]]:[])];
    return `<nav class="lesson-activities classroom-steps" aria-label="Étapes de la leçon">${links.map(([tab,title,href])=>
      `<a href="${esc(href)}" ${(route.tab==='explain'?'watch':route.tab)===tab?'aria-current="step"':''}>${title}</a>`).join('')}${courseProgressHTML('Progression de la leçon',percent)}</nav>`;
  }
  return `<section class="lesson-activities" aria-label="Activités de la leçon">
    <ul>${steps.map(step=>`<li class="${step.key}-type ${step.done?'done':''}" aria-label="${step.title} · ${step.done?'terminé':'à faire'}">
      ${icon(step.done?'check':step.key==='lesson'?'play':'book')}${step.title}</li>`).join('')}</ul>
    ${courseProgressHTML('Progression de la leçon',percent)}
  </section>`;
}

function canFinishLesson(l) {
  return Boolean(l && lessonActivities(l).every(step=>step.done));
}

function updateCourseFinish() {
  if (route.page!=='lesson') return;
  const l = lesson(route.id);
  if (!l) return;
  const button = $('[data-course-completion]');
  if (button) button.hidden = !canFinishLesson(l);
  const next = $('[data-continue-exercise]');
  if (next) next.hidden = route.tab==='exercise' || !nextLessonExercise(l);
  const activity = $('[data-lesson-progress]');
  if (activity) activity.innerHTML = lessonActivityHTML(l);
  $('.interactive-lesson')?.refreshLessonProgress?.();
}

function exercisePanelHTML(l) {
  const p = activePaper();
  const printed = pdfTasks(p);
  if (!printed.length) return '';
  const b = book(p.book);
  const readLabel = l && route.tab==='exercise' && lessonActivities(l).some(step=>step.id==='practice' && !step.done) ?
    'Terminer et passer à l’oral' : l && progress(l.id).read ? 'Exercices terminés' : 'Terminer les exercices';
  const pageFinish = route.page === 'assessment' ? assessmentFinishPageHTML() :
    l ? `<button class="study-check ${progress(l.id).read?'checked':''}" data-study-mark="read">${icon('check')}
      ${readLabel}</button>` :
    '<button class="study-check" data-finish-page>' + icon('check') + ' Valider cette page</button>';
  return `<div class="coach-heading"><button class="answers-close" data-toggle-exercises aria-label="Fermer les réponses">×</button>
    <h2>Exercices PDF de la page</h2><span>${p.printed?'p. '+p.printed:'PDF '+p.page}</span></div>
    <div class="page-task-list">${printed.map((task,i) => printedTaskHTML(b,p,l,task,i)).join('')}</div>${pageFinish}`;
}

function normalizedAnswer(text){return String(text||'').normalize('NFC').toLocaleLowerCase('de-DE').replace(/[’‘`]/g,"'").replace(/[.,;:!?–—_()\[\]«»"']/g,' ').replace(/\s+/g,' ').trim();}
function gradeClosedAnswer(answer,part){
  if(part.open)return {status:'open',message:'Réponse personnelle : consulte les conseils de langue.'};
  if(!answer.trim())return {status:'empty',message:'Complète cette réponse.'};
  const expected=part.expected.replace(/\((?:von oben|von links|in der Reihenfolge)[^)]*\)/gi,'').trim();
  const accepted=[expected,...(expected.includes('/')?expected.split('/'):[])].filter(x=>x.trim());
  const matched=accepted.find(value=>normalizedAnswer(value)===normalizedAnswer(answer));
  if(matched){
    const targetWords=matched.match(/[\p{L}]+/gu)||[],answerWords=answer.match(/[\p{L}]+/gu)||[];
    if(targetWords.some((w,i)=>w.length>1&&/^[A-ZÄÖÜ]/u.test(w)&&/^[a-zäöü]/u.test(answerWords[i]||'')))return {status:'review',message:'La réponse est juste : vérifie les majuscules.',expected:matched.trim()};
    return {status:'correct',message:'Correct ✓'};
  }
  return {status:'review',message:'À revoir',expected:part.expected};
}

function grammarAdvice(text){
  const issues=[];let corrected=text;
  const groups=[
    ['ich','bin',['bist','ist','sind','seid']],['du','bist',['bin','ist','sind','seid']],['er|es','ist',['bin','bist','sind','seid']],['wir','sind',['bin','bist','ist','seid']],['ihr','seid',['bin','bist','ist','sind']],
    ['ich','habe',['hast','hat','haben','habt']],['du','hast',['habe','hat','haben','habt']],['er|es','hat',['habe','hast','haben','habt']],['wir','haben',['habe','hast','hat','habt']],['ihr','habt',['habe','hast','hat','haben']]
  ];
  for(const [subject,right,wrong] of groups){const pattern=new RegExp('\\b('+subject+')\\s+('+wrong.join('|')+')\\b','gi');corrected=corrected.replace(pattern,(whole,pronoun)=>{issues.push({before:whole,after:pronoun+' '+right,message:'Accorde le verbe avec « '+pronoun+' ».'});return pronoun+' '+right;});}
  for(const verb of ['machen','wohnen','kommen','lernen','leben','spielen','arbeiten']){
    const stem=verb.slice(0,-2),forms=[stem+'e',stem+(verb==='arbeiten'?'est':'st'),stem+(verb==='arbeiten'?'et':'t'),verb];
    for(const [subject,right] of [['ich',forms[0]],['du',forms[1]],['er|es',forms[2]],['wir',verb],['ihr',forms[2]]]){
      const wrong=[...new Set(forms)].filter(v=>v!==right),pattern=new RegExp('\\b('+subject+')\\s+('+wrong.join('|')+')\\b','gi');
      corrected=corrected.replace(pattern,(whole,pronoun)=>{issues.push({before:whole,after:pronoun+' '+right,message:'Au présent, vérifie la terminaison de « '+verb+' ».'});return pronoun+' '+right;});
    }
  }
  if(/^[a-zäöüß]/u.test(corrected.trim())){const first=corrected.search(/\S/);issues.push({before:corrected[first],after:corrected[first].toUpperCase(),message:'Une phrase commence par une majuscule.'});corrected=corrected.slice(0,first)+corrected[first].toUpperCase()+corrected.slice(first+1);}
  return {issues,corrected,scope:'Vérification de base : conjugaison des verbes courants et majuscule initiale.'};
}

function grammarHTML(text){const result=grammarAdvice(text);if(!text.trim())return '<p>Écris une phrase pour obtenir des conseils.</p>';return `${result.issues.length?`<strong>${result.issues.length} point${result.issues.length>1?'s':''} à corriger</strong><ul>${result.issues.map(i=>`<li>${esc(i.message)} <del>${esc(i.before)}</del> <strong lang="de">${esc(i.after)}</strong></li>`).join('')}</ul><p lang="de" class="suggested-sentence">${esc(result.corrected)}</p>`:'<p>Aucun point repéré par les règles de base. Compare aussi ta réponse avec la consigne et le corrigé.</p>'}<small>${result.scope} Une rédaction personnelle peut avoir plusieurs formulations correctes.</small>`;}

function checkCurrentTask(id, area) {
  const {exerciseBook:source,exercisePage:page}=area.dataset;
  const p={book:source,page:Number(page)}, b=book(source);
  const task=pdfTasks(p).find(t=>t.id===id);
  if(!task||!b)return;
  const correction=solutionFor(b,task,p),key=answerBase(p,task),feedback=$('[data-task-feedback]',area);
  if(!correction){feedback.innerHTML=grammarHTML(state.answers[key]||'');return;}
  const checked=correction.parts.map((part,i)=>{
    const value=state.answers[key+':part'+i]||'';
    const exactChoice=taskChoices(part)&&normalizedAnswer(value)===normalizedAnswer(part.expected);
    const result=exactChoice?{status:'correct',message:'Correct ✓'}:gradeClosedAnswer(value,part);
    return {...result,part,index:i};
  });
  feedback.innerHTML=checked.map(c=>`<div class="part-result ${c.status}"><strong>${esc(c.part.label)} · ${esc(c.message)}</strong>${c.expected?`<p>Réponse attendue : <span lang="de">${esc(c.expected)}</span></p>`:''}${c.status==='open'?grammarHTML(state.answers[key+':part'+c.index]||''):''}</div>`).join('');
  const closed=checked.filter(c=>c.status!=='open');
  const guided=Boolean(area.closest('.lesson-studio'));
  if(closed.length&&closed.every(c=>c.status==='correct')&&route.page==='lesson'){
    const saved=progress(route.id);
    if (!saved.read&&!guided) toast('Bravo, les réponses corrigées sont justes !');
    saved.read=true;
    save();
    updateCourseFinish();
  }
  if(guided){
    const first=$('.part-result.review,.part-result.empty',feedback)||feedback;
    const bounds=first.getBoundingClientRect();
    if(bounds.bottom>innerHeight||bounds.top<85)first.scrollIntoView({block:'nearest',behavior:'instant'});
  }
}

async function loadPDFWords(){
  const paper=document.getElementById('pdf-paper'),layer=document.getElementById('pdf-text-layer');if(!paper||!layer)return;
  const key=paper.dataset.book+':'+paper.dataset.page;layer.dataset.pageKey=key;
  try{
    if(!pdfWordLayers.has(key)){const r=await fetch(`assets/text/${paper.dataset.book}/${paper.dataset.page}.json?v=${window.DEUTSCHWEG_BUILD||'2'}`);if(!r.ok)throw Error();pdfWordLayers.set(key,await r.json());}
    if(!layer.isConnected||layer.dataset.pageKey!==key)return;
    const image=paper.querySelector('img');try{await image.decode()}catch{}const ratio=image.naturalHeight/image.naturalWidth||1.414;
    layer.innerHTML=pdfWordLayers.get(key).words.map(([x,y,w,h,text])=>`<span class="pdf-word" data-pdf-word="${esc(text)}" style="left:${x*100}%;top:${y*100}%;width:${w*100}%;height:${h*100}%;font-size:${h*ratio*80}cqw">${esc(text)} </span>`).join('');
  }catch{layer.innerHTML='';const hint=document.querySelector('.pdf-tools>span');if(hint)hint.textContent='Utilise le champ pour traduire un mot de cette page.';}
}

function focusPDFExercise(id){
  const p=activePaper(),task=data.exercisePages?.books?.[p?.book]?.[String(p?.page)]?.tasks.find(t=>t.id===id),focus=document.getElementById('pdf-exercise-focus'),paper=document.getElementById('pdf-paper'),stage=document.getElementById('pdf-stage');
  if(!task||!focus||!paper||!stage)return;
  focus.hidden=false;focus.style.cssText=`left:${(task.left||0)*100}%;top:${task.top*100}%;width:${((task.right??1)-(task.left??0))*100}%;height:${(task.bottom-task.top)*100}%`;
  if(stage.clientHeight)stage.scrollTo({top:Math.max(0,task.top*paper.clientHeight-20),behavior:'smooth'});
}
function focusCourseRegion(cue,manual=false) {
  const paper = document.getElementById('pdf-paper');
  const stage = document.getElementById('pdf-stage');
  if (!paper || !stage) return;
  const image = paper.querySelector('img');
  const focus = () => {
    if (!paper.isConnected || (!manual && (appliedPDFCue !== cue || pdfHeldCue !== null))) return;
    if (cue.exercise) {
      focusPDFExercise(cue.exercise);
      const task = document.querySelector(`[data-guided-task="${cue.exercise}"]`);
      if (task && !task.open) task.open = true;
      return;
    }
    const [top, bottom] = cue.region;
    const highlight = document.getElementById('pdf-exercise-focus');
    if (highlight) {
      highlight.hidden = false;
      highlight.style.cssText = `left:${(cue.left??.01)*100}%;width:${((cue.right??.99)-(cue.left??.01))*100}%;top:${top*100}%;height:${(bottom-top)*100}%`;
    }
    stage.scrollTo({top:Math.max(0, top * paper.clientHeight - 14), behavior:'smooth'});
  };
  if (image.complete) focus();
  else image.addEventListener('load', focus, {once:true});
}

function percentSplit(value) {
  return Number.isFinite(value) ? Math.round(Math.min(65, Math.max(35, value))) : 55;
}

function bindStudyDivider() {
  const divider = $('.study-divider');
  if (!divider) return;
  const layout = divider.parentElement;
  const resize = value => {
    state.studySplit = percentSplit(value);
    layout.style.setProperty('--study-split', state.studySplit + '%');
    divider.setAttribute('aria-valuenow', state.studySplit);
  };
  divider.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const size = percentSplit(state.studySplit);
    resize(({ArrowLeft:size - 3, ArrowRight:size + 3, Home:35, End:65})[event.key]);
    save();
  });
  divider.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    divider.setPointerCapture(event.pointerId);
    divider.classList.add('dragging');
  });
  divider.addEventListener('pointermove', event => {
    if (!divider.hasPointerCapture(event.pointerId)) return;
    const bounds = layout.getBoundingClientRect();
    resize((event.clientX - bounds.left) / bounds.width * 100);
  });
  divider.addEventListener('lostpointercapture', () => {
    divider.classList.remove('dragging');
    save();
  });
  divider.addEventListener('dblclick', () => { resize(percentSplit()); save(); });
}

function bindClassroom(){
  hideWordCard();
  document.body.classList.remove('answers-open');
  document.body.classList.toggle('in-classroom',(route.page==='lesson'&&route.tab!=='practice')||route.page==='book'||(route.page==='assessment'&&route.tab!=='result'));
  appliedPDFCue = null;
  loadPDFWords();bindPaperAspect();bindExerciseAudio();bindStudyDivider();
  if (route.page==='lesson' && route.tab==='exercise' && !$('.lesson-studio')) requestAnimationFrame(focusExercisePanel);
  if(!document.getElementById('pdf-word-card')){const box=document.createElement('aside');box.id='pdf-word-card';box.className='word-card';box.hidden=true;box.setAttribute('aria-label','Traduction du mot');document.body.append(box);}
}

function focusExercisePanel() {
  const answers = $('#classroom-answers');
  if (!answers || answers.hidden) return;
  answers.focus({preventScroll:true});
  const task = route.task ? $('[data-guided-task="'+route.task+'"]',answers) : null;
  if (task) focusCourseRegion({exercise:route.task},true);
  (task || answers).scrollIntoView({block:'nearest'});
}
function afterPDFPageChange() {
  const panel = $('#classroom-answers');
  const l = route.page==='lesson' ? lesson(route.id) : null;
  if (route.page==='assessment') {
    if (panel) panel.innerHTML = assessmentPaperHTML();
    saveAssessmentPage(readerState.index);
  } else {
    const hasExercises = pdfTasks(activePaper()).length > 0;
    if (panel) {
      const studio = panel.closest('.interactive-lesson');
      if (studio) studio.refreshLessonPaper?.();
      else {
        panel.hidden = !classroomAnswersVisible(l);
        panel.innerHTML = exercisePanelHTML(l);
      }
    }
    const jumper = $('[data-jump-exercises]');
    if (jumper) {
      jumper.hidden = lessonExerciseIndex()<0 || Boolean(l?.narratedExercise && route.tab!=='exercise');
      jumper.innerHTML = icon('book') + (hasExercises?' Exercices PDF de la page':' Voir les exercices PDF');
    }
    const bookToggle = $('[data-book-answers-toggle]');
    if (bookToggle) bookToggle.hidden = !hasExercises;
    if (!hasExercises) document.body.classList.remove('answers-open');
  }
  bindPaperAspect();
  loadPDFWords();
  bindBookAudio();
  hideWordCard();
  const resume = $('[data-rejoin-course]');
  if (resume && pdfHeldCue!==null) resume.hidden = false;
}
function holdCurrentPDFCue() {
  const media = document.getElementById('recording');
  if (!media || route.page !== 'lesson') return;
  pdfHeldCue = currentPDFCue(media, lesson(route.id)) || false;
  const resume = $('[data-rejoin-course]');
  if (resume) resume.hidden = false;
}
function hideWordCard(){pdfLookupSequence++;pdfWordResult=null;hideWordActions();const card=document.getElementById('pdf-word-card');if(card)card.hidden=true;}
const wordLookupCache=new Map();

const wordDictionaryShards = new Map();
const nativeWordPronunciations = {
  igel:{url:'https://upload.wikimedia.org/wikipedia/commons/8/86/De-Igel.ogg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original',source:'https://commons.wikimedia.org/wiki/File:De-Igel.ogg',
    text:'Igel',artist:'Jeuwre',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/'}
};

async function getWordDetails(word) {
  const key = word.normalize('NFC').toLocaleLowerCase('de-DE');
  const pronunciation = nativeWordPronunciations[key];
  try {
    const response = await fetch('/api/word?q='+encodeURIComponent(word),{signal:AbortSignal.timeout(10500)});
    if (response.ok) {
      const result = await response.json();
      return {...result,pronunciation:result.pronunciation || pronunciation};
    }
  } catch {}
  const letter = key.normalize('NFD').replace(/\p{M}/gu,'')[0];
  const bucket = /^[a-z]$/.test(letter) ? letter : 'other';
  if (!wordDictionaryShards.has(bucket)) {
    const response = await fetch('assets/dictionary/'+bucket+'.json',{signal:AbortSignal.timeout(5000)}).catch(()=>null);
    if (response?.ok) wordDictionaryShards.set(bucket,await response.json());
  }
  const entry = wordDictionaryShards.get(bucket)?.[key];
  if (!entry && !pronunciation) throw Error('Ce mot est momentanément indisponible. Essaie sa forme de base.');
  return {word,lemma:entry?.word || word,translations:entry?.fr || [],
    ipa:entry?.ipa || '',dictionarySource:'FreeDict / WikDict',examples:[],pronunciation};
}

async function openPDFWord(raw,anchor=null,play=false){
  const word=cleanPDFWord(raw);if(!word||word.length>64)return;
  const card=document.getElementById('pdf-word-card');if(!card)return;
  hideWordActions();holdCurrentPDFCue();const sequence=++pdfLookupSequence;pdfWordResult=null;
  ($('.lesson-pdf-dialog[open]')||document.body).append(card);
  card.hidden=false;card.innerHTML=`<button class="word-close" data-close-word aria-label="Fermer">×</button><h2 lang="de">${esc(word)}</h2><p>Traduction, prononciation et exemple…</p>`;
  card.style.removeProperty('left');card.style.removeProperty('top');
  if(anchor&&innerWidth>650){const r=anchor.getBoundingClientRect();card.style.left=Math.max(12,Math.min(innerWidth-405,r.left))+'px';card.style.top=Math.max(80,Math.min(innerHeight-430,r.bottom+8))+'px';}
  try{
    let result=wordLookupCache.get(word);
    if(!result){
      result=await getWordDetails(word);
      if(wordLookupCache.size>=250)wordLookupCache.delete(wordLookupCache.keys().next().value);
      wordLookupCache.set(word,result);
    }
    if(sequence!==pdfLookupSequence)return;pdfWordResult=result;
    card.innerHTML=`<button class="word-close" data-close-word aria-label="Fermer">×</button><small>ALLEMAND · FRANÇAIS</small><h2 lang="de">${esc(result.word)}</h2>${result.lemma!==result.word?`<p class="word-lemma">Forme de ${esc(result.lemma)}</p>`:''}<p class="word-translation">${result.translations.slice(0,4).map(esc).join(' · ')}</p>${result.ipa?`<p class="word-ipa">[${esc(result.ipa)}]</p>`:''}<div class="word-buttons"><button class="primary" data-pronounce-word>${icon('volume')}${result.pronunciation?.text&&normalizedAnswer(result.pronunciation.text)!==normalizedAnswer(result.word)?'Écouter : '+esc(result.pronunciation.text):'Écouter le mot'}</button><button class="secondary" data-pronounce-word="slow">Plus lent</button></div>${result.examples.map(e=>`<div class="word-example"><strong>Dans une phrase</strong><p lang="de">${esc(e.de)}</p><p>${esc(e.fr)}</p><a href="${esc(e.url)}" target="_blank" rel="noopener">Tatoeba · ${esc(e.author||'contributeurs')} / ${esc(e.translationAuthor||'contributeurs')} · ${esc(e.license||'CC BY')}</a></div>`).join('')}${!result.examples.length?'<p class="word-example">Pas d’exemple trouvé pour cette forme. Essaie le mot de base.</p>':''}<div class="word-credits"><a href="${result.dictionarySource==='MyMemory'?'https://mymemory.translated.net/':'https://download.freedict.org/dictionaries/deu-fra/2025.11.23/'}" target="_blank" rel="noopener">${esc(result.dictionarySource||'Dictionnaire')}</a><a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">Données FreeDict/WikDict · CC BY-SA 3.0</a>${result.pronunciation?`<a href="${esc(result.pronunciation.source)}" target="_blank" rel="noopener">Audio : ${esc(result.pronunciation.artist||'Wikimedia Commons')} · ${esc(result.pronunciation.license)}</a>${result.pronunciation.licenseUrl?` · <a href="${esc(result.pronunciation.licenseUrl)}" target="_blank" rel="noopener">Licence</a>`:''}`:''}</div>`;
    }catch(error){
    if(sequence!==pdfLookupSequence)return;
    pdfWordResult={word,lemma:word};
    card.innerHTML=`<button class="word-close" data-close-word aria-label="Fermer">×</button><h2 lang="de">${esc(word)}</h2><p class="word-error">${esc(error.message)}</p><button class="primary" data-pronounce-word>${icon('volume')} Écouter le mot</button>`;
  }
  if(play&&sequence===pdfLookupSequence)pronouncePDFWord();
}
async function pronouncePDFWord(slow=false){
  if(!pdfWordResult)return;const result=pdfWordResult,lemma=result.lemma;
  const keys=[result.word,'der '+result.word,'die '+result.word,'das '+result.word,...(normalizedAnswer(result.word)===normalizedAnswer(lemma)?[lemma,'der '+lemma,'die '+lemma,'das '+lemma]:[])];
  const cached=keys.map(k=>wordAudio[k]?.[state.voice||'female']).find(Boolean),src=cached||result.pronunciation?.url;
  if(src){
    if(wordPlayer)wordPlayer.pause();
    const player = new Audio(src);
    wordPlayer=player;stopOtherMedia(player);player.preservesPitch=true;player.playbackRate=slow?.7:.9;
    try {await player.play();return;} catch {
      if(wordPlayer!==player)return;
    }
  }
  if('speechSynthesis' in window){const voice=speechSynthesis.getVoices().find(v=>v.lang.startsWith('de'));if(voice){stopOtherMedia(null);speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(result.word);utterance.voice=voice;utterance.lang='de-DE';utterance.rate=slow?.65:.85;speechSynthesis.speak(utterance);return;}}
  toast('Pas d’enregistrement disponible pour cette forme. Essaie le mot de base.');
}

document.addEventListener('input',e=>{
  const field=e.target,key=field.dataset.guidedAnswer;if(!key)return;lastActive=Date.now();state.answers[key]=field.value;save();
  const status=field.closest('.guided-task-body')?.querySelector('[data-guided-status]');if(status)status.textContent=storageError?'Pense à exporter tes réponses':'Enregistré ✓';
});
document.addEventListener('click',e=>{
  if(e.target.closest('[data-reader]'))holdCurrentPDFCue();
  const summary=e.target.closest('.guided-task>summary');if(summary&&!summary.parentElement.open){holdCurrentPDFCue();focusPDFExercise(summary.parentElement.dataset.guidedTask);}
  const word=e.target.closest('[data-pdf-word]');if(word){
    const selection=window.getSelection()?.toString().trim();
    if(selection&&selection.length<65) openPDFWord(selection,word);
    else {hideWordCard();showWordActions(word,true);}
    return;
  }
  if(e.target.closest('[data-close-word]'))hideWordCard();
  const pronounce=e.target.closest('[data-pronounce-word]');if(pronounce)pronouncePDFWord(pronounce.dataset.pronounceWord==='slow');
  const focus=e.target.closest('[data-focus-task]');if(focus){holdCurrentPDFCue();focusPDFExercise(focus.dataset.focusTask);}
  const check=e.target.closest('[data-check-task]');if(check)checkCurrentTask(check.dataset.checkTask,check.closest('.guided-task'));
  const grammar=e.target.closest('[data-grammar-key]');if(grammar){const key=grammar.dataset.grammarKey;document.querySelector(`[data-grammar-result="${key}"]`).innerHTML=grammarHTML(state.answers[key]||'');}
  const key=e.target.closest('[data-guided-letter]');if(key){const body=key.closest('.guided-task-body'),field=lastGuidedField&&body.contains(lastGuidedField)?lastGuidedField:body.querySelector('[data-guided-answer]');if(field){const a=field.selectionStart,b=field.selectionEnd;field.setRangeText(key.dataset.guidedLetter,a,b,'end');field.focus();field.dispatchEvent(new Event('input',{bubbles:true}));}}
  if(e.target.closest('[data-toggle-exercises]'))document.body.classList.toggle('answers-open');
  if (e.target.closest('[data-jump-exercises]')) {
    const index = lessonExerciseIndex();
    if (index < 0) return;
    if (readerState.index !== index) {
      holdCurrentPDFCue();
      readerState.index = index;
      updateReader();
    }
    focusExercisePanel();
  }

});
document.addEventListener('change',e=>{if(e.target.id==='reader-page')holdCurrentPDFCue();});
document.addEventListener('focusin',e=>{if(e.target.matches('[data-guided-answer]'))lastGuidedField=e.target;});
document.addEventListener('submit',e=>{if(e.target.id==='pdf-word-search'){e.preventDefault();openPDFWord(new FormData(e.target).get('word'));}});
async function checkClassroomVersion(){if(!window.DEUTSCHWEG_BUILD)return;try{const r=await fetch('/api/version',{cache:'no-store'}),v=await r.json();if(v.id!==window.DEUTSCHWEG_BUILD&&!document.getElementById('version-refresh')){const button=document.createElement('button');button.id='version-refresh';button.className='version-refresh';button.textContent='Une nouvelle version est prête · Actualiser';button.onclick=()=>{persistMedia();save();location.reload()};document.body.append(button);}}catch{}}
window.addEventListener('focus',checkClassroomVersion);setInterval(checkClassroomVersion,90000);
