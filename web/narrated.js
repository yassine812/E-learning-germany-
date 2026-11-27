'use strict';

const narratedRedirects = new Map();

async function loadNarratedCatalog() {
  const read = async path=>{
    try {
      const result = await fetch(path,{cache:'no-store'});
      return result.ok ? await result.json() : null;
    } catch {
      return null;
    }
  };
  const [classroom,book,classroomPreview] = await Promise.all([
    read('assets/audio/classroom/catalog.json'),
    read('assets/audio/book/catalog.json'),
    read('assets/audio/classroom/preview.json')
  ]);
  if (classroom) {
    const updated = Object.entries(classroomPreview || {}).filter(([id,item])=>item.revision>classroom[id]?.revision);
    return {...classroom,...Object.fromEntries(updated)};
  }
  if (book) return {...book,...classroomPreview};
  const [natural,bookPreview] = await Promise.all([
    read('assets/audio/natural/catalog.json'),
    read('assets/audio/book/preview.json')
  ]);
  if (natural) return {...natural,...bookPreview};
  const [guided,preview] = await Promise.all([
    read('assets/audio/guided/catalog.json'),
    read('assets/audio/natural/preview.json')
  ]);
  return guided ? {...guided,...preview,...bookPreview} : null;
}

function migrateNarratedProgress(parts, chapter) {
  const previous = parts.map(part=>state.lessons[part.id]);
  if (!previous.some(Boolean)) return;
  const has = flag=>previous.some(part=>part?.[flag] || part?.completed);
  const complete = previous.every(part=>part?.completed);
  state.lessons[chapter.id] = {...(state.lessons[chapter.id] || {}),
    position:0,
    watch:previous.every(part=>part?.watch || part?.completed),
    read:has('read'),
    practice:has('practice'),
    completed:complete};
  for (const source of parts) {
    if (!state.notes[chapter.id] && state.notes[source.id]) state.notes[chapter.id] = state.notes[source.id];
  }
}

function activateNarratedLessons(catalog) {
  narratedRedirects.clear();
  if (data.importedBooksOnly) return;
  const entries = reviewedGroups.map(group=>catalog?.[group.id]);
  if (!entries.length || entries.some((item,index)=>!reviewedGroups[index].guidedExplanation&&(!item?.video || !(item.duration>0)))) return;
  const lessonById = new Map();
  const migrate = state.narratedEdition !== 1;

  for (const group of reviewedGroups) {
    if(group.guidedExplanation)continue;
    const item = catalog[group.id];
    const original = group.parts;
    const lesson = {...original[0],
      mediaUrl:item.video, poster:item.poster, duration:item.duration, effectiveDuration:item.duration,
      kind:'video', refs:item.refs, pageCues:item.pageCues, silenceSkips:[],
      narratedWords:item.words, narratedScenes:item.scenes, narratedSources:item.variants,
      narratedParts:item.parts, narratedExercise:item.exercise, interactiveModels:interactiveModels[group.id]};
    delete lesson.mediaStart;
    delete lesson.mediaEnd;
    if (migrate) migrateNarratedProgress(original,lesson);
    const saved = state.lessons[lesson.id];
    if (saved && item.revision>1 && saved.narratedRevision!==item.revision) {
      saved.position = 0;
      saved.narratedRevision = item.revision;
    }

    for (const source of original) {
      narratedRedirects.set(source.id,lesson);
      groupsByClip.set(source.id,group);
    }
    lessonById.set(lesson.id,lesson);
    Object.assign(group,{parts:[lesson], effectiveDuration:item.duration, kind:'video'});
  }
  data.lessons = data.lessons.map(lesson=>lessonById.get(lesson.id) || lesson);
  for (const recording of recordingsBySession.values()) {
    recording.parts = recording.chapters.flatMap(chapter=>chapter.parts);
  }
  state.narratedEdition = 1;
}

function narrationLanguage() {
  return state.explanationLanguage==='ar' ? 'ar' : 'fr';
}

function narratedSource(l) {
  return l.narratedSources?.[narrationLanguage()] || l.mediaUrl;
}

function narratedOptionsHTML(l) {
  if (!l.narratedSources&&!l.guidedExplanation) return '';
  const language = narrationLanguage();
  return `<label class="narration-language">
    <span>${icon('headphones')} Langue de l’explication</span>
    <select data-narration-language aria-label="Langue de l’explication">
      <option value="fr" ${language==='fr'?'selected':''}>Français</option>
      <option value="ar" lang="ar" ${language==='ar'?'selected':''}>العربية</option>
    </select>
  </label>`;
}

function narratedGuideHTML(l) {
  if (!l.narratedParts) return '';
  return `<nav class="narrated-parts" aria-label="Étapes dans la vidéo">
    ${l.narratedParts.map((part,i)=>`<button type="button" data-narrated-part="${i}" title="${esc(part.label)} · ${clockLabel(part.time)}"><span>${esc(part.label)}</span><small>${clockLabel(part.time)}</small></button>`).join('')}
  </nav>`;
}

const arabicGuideLabels = {
  explain:'الفكرة', demo:'الشرح', meaning:'معنى الجملة', pdf:'من الكتاب',
  listen:'المثال بالألمانية', practice:'دورك', slow:'إعادة المثال',
  exercise:'التَّمرين', 'book-audio':'التسجيل الأصلي للكتاب'
};
const frenchGuideLabels = {
  explain:'La règle', demo:'Explication', meaning:'Le sens de la phrase', pdf:'Dans le PDF',
  listen:'Exemple allemand', practice:'À toi', slow:'Réécoute',
  exercise:'Consigne', 'book-audio':'Piste originale Hueber'
};

function narratedExplanationHTML(l) {
  if (!l.narratedScenes?.some(scene=>scene.guides?.ar)) return '';
  const phrases = l.narratedScenes.flatMap((scene,i)=>
    scene.kind==='meaning' && scene.model ? [{scene,time:l.narratedScenes[i-1].start}] : []);
  return `<section class="narrated-explanation" data-explanation lang="fr" dir="ltr">
    <header><strong data-explanation-label>Explication</strong><button type="button" data-replay-explanation>${icon('repeat')} <span data-replay-label>Réécouter</span></button></header>
    <p data-explanation-model lang="de" dir="ltr" hidden></p>
    <p data-explanation-line></p>
    ${phrases.length ? `<details class="narrated-phrases"><summary data-phrases-label>Revoir les exemples</summary>
      <ol>${phrases.map(({scene,time})=>`<li><button type="button" data-explanation-time="${time/1000}">
        <strong lang="de" dir="ltr">${esc(scene.model)}</strong>
        <span lang="fr" dir="ltr" data-phrase-fr>${esc(scene.guides.fr.map(cue=>cue.text).join(' '))}</span>
        <span lang="ar" dir="rtl" data-phrase-ar>${esc(scene.guides.ar.map(cue=>cue.text).join(' '))}</span>
        ${icon('play')}
      </button></li>`).join('')}</ol></details>` : ''}
  </section>`;
}

function bindNarratedExplanation(media,l) {
  const panel = $('[data-explanation]');
  if (!panel) return;
  const topic = $('[data-explanation-label]',panel);
  const model = $('[data-explanation-model]',panel);
  const line = $('[data-explanation-line]',panel);
  const replay = $('[data-replay-explanation]',panel);
  const replayLabel = $('[data-replay-label]',replay);
  const phrases = $('[data-phrases-label]',panel);
  let previousLanguage,previousScene,previousCue;
  const sync = ()=>{
    const language = narrationLanguage();
    const arabic = language==='ar';
    const time = media.currentTime*1000;
    const scene = l.narratedScenes.findLast(item=>item.start<=time) || l.narratedScenes[0];
    const cue = scene.guides?.[language]?.findLast(item=>item.at<=time);
    if (scene===previousScene && cue===previousCue && language===previousLanguage) return;
    if (language!==previousLanguage) {
      panel.lang = language;
      panel.dir = arabic ? 'rtl' : 'ltr';
      replayLabel.textContent = arabic ? 'أَعِدِ الشَّرْح' : 'Réécouter';
      if (phrases) phrases.textContent = arabic ? 'راجِعِ الأَمْثِلَة' : 'Revoir les exemples';
    }
    const role = {Maya:arabic?'مايا':'Maya',Lea:arabic?'لِيَا':'Léa',Ben:arabic?'بِنْ':'Ben',Hueber:'Hueber'}[scene.who];
    topic.textContent = (role ? role+' · ' : '')+(arabic?arabicGuideLabels:frenchGuideLabels)[scene.kind];
    model.textContent = scene.model || scene.text || '';
    model.hidden = !model.textContent;
    line.textContent = cue?.text || (scene.kind==='book-audio'
      ? (arabic?'اِسْتَمِعْ إِلَى تَسْجِيلِ الْكِتَاب. ثُمَّ أَجِبْ عَنِ التَّمْرِين.':'Écoute le manuel, puis réponds à l’exercice.')
      : '');
    line.hidden = !line.textContent;
    replay.dataset.explanationTime = String((cue?.at ?? scene.start)/1000);
    previousLanguage = language;
    previousScene = scene;
    previousCue = cue;
  };
  for (const event of ['loadedmetadata','timeupdate','seeked']) media.addEventListener(event,sync);
  sync();
}

function narratedTask(l) {
  const guide = l.narratedExercise;
  if (!guide || guide.oral) return null;
  const paper = getPages(l).find(p=>p.book+':'+p.page===guide.key);
  const task = pdfTasks(paper).find(task=>task.id===guide.id);
  return task ? {paper,task,label:guide.label} : null;
}

function narratedExerciseURL(l) {
  const activity = narratedTask(l);
  if (!activity) return '#lesson/'+l.id+'/practice';
  return lessonPageURL(l,activity.paper.book,activity.paper.page,'exercise')+'/'+encodeURIComponent(activity.task.id);
}

function narratedListening(l) {
  return l?.narratedScenes?.find(scene=>scene.kind==='book-audio');
}

function narratedExerciseHTML(l) {
  if (!l.narratedExercise || route.tab==='exercise') return '';
  const activity = narratedTask(l);
  const title = activity
    ? `Exercice ${activity.label} · p. ${activity.paper.printed || activity.paper.page}`
    : 'Exercice oral';
  if (narratedListening(l)) {
    return `<button type="button" class="narration-exercise" data-narrated-listening>${icon('headphones')} <strong>${esc(title)}</strong> Écouter la piste Hueber ${icon('play')}</button>`;
  }
  return `<a class="narration-exercise" href="${esc(narratedExerciseURL(l))}">${icon(activity?'book':'mic')} <strong>${esc(title)}</strong> Ouvrir l’exercice ${icon('chevron')}</a>`;
}

function bindNarratedGuide(media,l) {
  if (!l.narratedParts) return;
  const markers = $$('[data-narrated-part]');
  const sync = ()=>{
    const section = l.narratedParts.findLastIndex(part=>part.time<=media.currentTime+.06);
    markers.forEach((button,i)=>i===section?button.setAttribute('aria-current','step'):button.removeAttribute('aria-current'));
  };
  media.addEventListener('timeupdate',sync);
  media.addEventListener('seeked',sync);
  bindNarratedExplanation(media,l);
  sync();
}

function narratedReplayHTML(lesson) {
  if (!lesson.narratedScenes) return '';
  const cast = Boolean(lesson.narratedParts);
  return `<div class="narration-replays" aria-label="Réécouter l’exemple allemand">
    ${narratedListening(lesson)?'<small class="narration-replay-label">Dialogue d’entraînement</small>':''}
    <button type="button" class="link-button" data-narrated-replay="listen">${icon('headphones')} ${cast?'Écouter Ben':'Voix masculine'}</button>
    <button type="button" class="link-button" data-narrated-replay="slow">${icon('repeat')} ${cast?'Écouter Léa':'Voix féminine'}</button>
  </div>`;
}

document.addEventListener('change',event=>{
  const select = event.target.closest('[data-narration-language]');
  if (!select) return;
  const l = lesson(route.id);
  if (!l?.narratedSources?.[select.value]) return;
  const media = $('#recording');
  state.explanationLanguage = select.value;
  save();
  if (!media) return;
  media.dataset.languagePosition = String(media.currentTime);
  media.dataset.languagePlaying = String(!media.paused && !media.ended);
  select.disabled = true;
  media.src = narratedSource(l);
});

document.addEventListener('click',event=>{
  const marker = event.target.closest('[data-narrated-part],[data-narrated-listening],[data-explanation-time]');
  if (!marker) return;
  const media = $('#recording');
  const l = lesson(route.id);
  let time = l?.narratedParts?.[Number(marker.dataset.narratedPart)]?.time;
  if (marker.hasAttribute('data-narrated-listening')) time = narratedListening(l)?.start/1000;
  if (marker.hasAttribute('data-explanation-time')) time = Number(marker.dataset.explanationTime);
  if (!media || !Number.isFinite(time) || !Number.isFinite(media.duration)) return;
  media.currentTime = time;
  media.play().catch(error=>{if(error.name!=='AbortError')toast('Appuie sur lecture pour continuer.');});
});

document.addEventListener('click',event=>{
  const button = event.target.closest('[data-narrated-replay]');
  if (!button) return;
  const player = $('#recording');
  const scenes = lesson(route.id)?.narratedScenes;
  if (!player || !scenes || !Number.isFinite(player.duration)) return;
  const position = player.currentTime*1000;
  const current = scenes.find(item=>['listen','slow','pdf'].includes(item.kind) && item.start<=position && position<item.end);
  if (scenes.some(item=>item.who)) {
    const voice = button.dataset.narratedReplay==='slow' ? 'female' : 'male';
    const choices = scenes.filter(item=>item.voice===voice && item.text);
    const replay = choices.find(item=>item.key===current?.key && item.text===current?.text) || choices[0];
    if (replay) {
      player.currentTime = replay.start/1000;
      player.play().catch(()=>toast('Appuie sur lecture pour écouter le passage.'));
    }
    return;
  }
  if (current?.kind==='pdf' && current.voice) {
    const voice = button.dataset.narratedReplay==='slow' ? 'female' : 'male';
    const equivalent = scenes.find(item=>item.kind==='pdf' && item.voice===voice && item.key===current.key && item.text===current.text);
    if (equivalent) {
      player.currentTime = equivalent.start/1000;
      player.play().catch(()=>toast('Appuie sur lecture pour écouter le passage.'));
      return;
    }
  }
  const choices = scenes.filter(item=>item.kind===button.dataset.narratedReplay);
  const scene = choices.find(item=>item.text===current?.text) || choices[0];
  if (!scene) return;
  player.currentTime = scene.start/1000;
  player.play().catch(()=>toast('Appuie sur lecture pour écouter l’exemple.'));
});
