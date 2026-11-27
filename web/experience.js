'use strict';

function roadmapHTML(){return recordingJourneyHTML()}

function integratedLessonHTML(l){return classroomLessonHTML(l)}

const listeningRate = .75;
const replayRate = .6;

function listeningSpeedOptions() {
  return '<option value=".75">Lent · 0,75×</option><option value=".6">Très lent · 0,60×</option><option value="1">Original · 1×</option>';
}

function exerciseAudioHTML(track,label,focused=false){
  const player=`<audio controls preload="none" src="${esc(track.src)}" aria-label="Audio de l’exercice du livre"></audio>
    <div class="exercise-audio-tools"><select aria-label="Vitesse de cette écoute" data-exercise-speed>${listeningSpeedOptions()}</select>
      <button type="button" data-exercise-replay aria-label="Réécouter cet exercice plus lentement">${icon('repeat')} Plus lent</button></div>`;
  const ar=focused&&narrationLanguage()==='ar';
  const transcript=`<p data-listening-status role="status"></p>
    <div class="listening-transcript" lang="de" tabindex="0" aria-label="Transcription allemande" hidden></div>`;
  return `<div class="exercise-listen" data-listening-track="${esc(track.id)}">
    <label>${icon('headphones')} ${ar?'التسجيل الأصلي للكتاب':'Piste originale du manuel'}</label>
    <small>${esc(label || track.title.replace('Lektion','Chapitre'))}${track.source ? ` · <a href="${esc(track.source)}" target="_blank" rel="noopener">Hueber</a>` : ''}</small>
    ${focused?`<div class="studio-track-controls">
      <button type="button" class="primary" data-studio-track>${icon('play')} ${ar?'استمع إلى التسجيل':'Écouter la piste'}</button>
      <span data-studio-track-time>${clockLabel(track.duration)}</span></div>
      <details class="studio-track-options listening-follow"><summary>${ar?'السرعة والنص':'Vitesse et texte'}</summary>${player}${transcript}</details>`:
      `${player}<details class="listening-follow" hidden><summary>Suivre mot par mot</summary>${transcript}</details>`}
  </div>`;
}

function bindExerciseAudio(){
  document.querySelectorAll('.exercise-listen audio').forEach(audio=>{
    if(audio.dataset.exerciseBound)return;audio.dataset.exerciseBound='true';audio.preservesPitch=true;audio.playbackRate=data.importedBooksOnly?1:listeningRate;
    audio.closest('.exercise-listen').querySelector('[data-exercise-speed]').value=String(audio.playbackRate);
    const card=audio.closest('.exercise-listen');
    const toggle=$('[data-studio-track]',card);
    if(toggle){
      const timer=$('[data-studio-track-time]',card);
      const ar=narrationLanguage()==='ar';
      const activity=card.closest('[data-listen-key]');
      card.classList.toggle('is-complete',Boolean(state.listenedTasks?.[activity?.dataset.listenKey]?.includes(card.dataset.listeningTrack)));
      const update=()=>{
        if(audio.ended)card.classList.add('is-complete');
        toggle.innerHTML=icon(audio.paused?'play':'pause')+' '+(audio.paused&&card.classList.contains('is-complete')?(ar?'أعد الاستماع':'Réécouter'):
          audio.paused?(ar?'استمع إلى التسجيل':'Écouter la piste'):(ar?'إيقاف مؤقت':'Pause'));
      };
      update();
      toggle.onclick=()=>{
        if(!audio.paused)audio.pause();
        else audio.play().catch(()=>toast('La piste ne se charge pas. Réessaie.'));
      };
      for(const event of ['play','pause','ended'])audio.addEventListener(event,update);
      audio.addEventListener('timeupdate',()=>{
        if(Number.isFinite(audio.duration))timer.textContent=clockLabel(audio.currentTime)+' / '+clockLabel(audio.duration);
      });
    }
    audio.addEventListener('ended',()=>{
      audio.playbackRate=replayRate;
      const track=audio.closest('.exercise-listen');
      track.querySelector('select').value='.6';
      const activity=track.closest('[data-listen-key]');
      if(!activity)return;
      state.listenedTasks ||= {};
      const key=activity.dataset.listenKey;
      const listened=new Set(state.listenedTasks[key]||[]);
      listened.add(track.dataset.listeningTrack);
      state.listenedTasks[key]=[...listened];
      save();
      if($$('[data-listening-track]',activity).every(row=>listened.has(row.dataset.listeningTrack))){
        $('[data-listen-first]',activity).hidden=true;
        $('[data-listen-response]',activity).hidden=false;
        activity.closest('.interactive-lesson')?.refreshLessonProgress?.();
      }
    });
    bindListeningTranscript(audio);
  });
}

let appliedPDFCue = null;

function pageSyncHTML(l) {
  return `<div class="page-sync">
    <span data-pdf-sync-status>${icon('book')} PDF du cours</span>
    ${route.page==='lesson' && route.tab==='exercise'
      ? '<span class="sync-badge">Page d’exercice</span>'
      : l?.pageCues?.length ? '<span class="sync-badge" data-following-course>Suit le cours</span><button class="link-button" data-rejoin-course hidden>Reprendre le suivi</button>' : ''}
  </div>`;
}

function jumpQuietInterval(media, l) {
  if (media.seeking || media.paused || !Number.isFinite(media.duration)) return false;
  const cut = l.silenceSkips?.find(([start, end]) => media.currentTime >= start && media.currentTime < end - .05);
  if (!cut) return false;
  // Seeking to the duration lets the normal ended event run on a trailing gap.
  media.currentTime = Math.min(l.mediaEnd ?? media.duration, cut[1]);
  return true;
}

function currentPDFCue(media, l) {
  if (!l?.pageCues?.length) return null;
  return l.pageCues.findLast(c => c.time <= media.currentTime + (l.oralPrompt ? 0 : .35)) || null;
}

function syncCoursePage(media) {
  const studio=$('.lesson-studio');
  const followStudio=studio?.hasAttribute('data-video-open')||studio?.querySelector('[data-interactive-step="0"][aria-current]');
  if (route.page !== 'lesson' || (studio ? !followStudio||media.paused : route.tab==='exercise') || media.seeking || wordInteractionOpen() || document.activeElement?.matches('textarea,input:not([type="checkbox"]):not([data-clip-position]),select')) return;
  const l = lesson(route.id);
  if (readerState?.lessonId !== l?.id) return;
  const cue = currentPDFCue(media, l);
  if (pdfHeldCue !== null) {
    if (cue === pdfHeldCue || !cue) {
      const resume = $('[data-rejoin-course]');
      if (resume) resume.hidden = false;
      return;
    }
    pdfHeldCue = null;
  }
  if (!cue || cue === appliedPDFCue) return;
  const index = readerState.pages.findIndex(p => p.book === cue.book && p.page === cue.page);
  if (index < 0) return;
  const resume = $('[data-rejoin-course]');
  if (resume) resume.hidden = true;
  if (index !== readerState.index) {
    readerState.index = index;
    updateReader();
  }
  appliedPDFCue = cue;
  if (cue.exercise || cue.region) focusCourseRegion(cue);
  else {
    const highlight = $('#pdf-exercise-focus');
    if (highlight) highlight.hidden = true;
  }
}

document.addEventListener('click', event => {
  if (!event.target.closest('[data-rejoin-course]')) return;
  const media = $('#recording');
  if (!media) return;
  pdfHeldCue = null;
  appliedPDFCue = null;
  const button = $('[data-rejoin-course]');
  if (button) button.hidden = true;
  syncCoursePage(media);
});

document.addEventListener('click',e=>{
  const start=e.target.closest('[data-start]');if(start&&lesson(start.dataset.start)){state.unit=lesson(start.dataset.start).unit;save();}
  if (e.target.closest('[data-continue-exercise]')) openNextLessonExercise(lesson(route.id));
  const marked=e.target.closest('[data-study-mark]');
  if(marked){
    const saved = progress(route.id);
    const key = marked.dataset.studyMark;
    if (key==='read' && !saved.read) toast('Bien joué, exercices terminés !');
    saved[key]=true;
    save();
    updateCourseFinish();
    marked.classList.add('checked');
    if (key==='watch') {
      marked.disabled = true;
      marked.innerHTML = icon('check')+'Écoute terminée';
      const media = $('#recording');
      const rate = media?.playbackRate || 1;
      media?.pause();
      advanceCoursePassage(lesson(route.id),rate);
    } else {
      marked.innerHTML = icon('check')+'Exercices terminés';
      if (route.tab==='exercise') openNextLessonExercise(lesson(route.id));
    }
  }
  const replay=e.target.closest('[data-exercise-replay]');
  if(replay){const area=replay.closest('.exercise-listen'),audio=area.querySelector('audio');area.querySelector('select').value='.6';audio.playbackRate=replayRate;audio.currentTime=0;audio.play().catch(()=>toast('Appuie sur lecture pour écouter.'));}
  const letter=e.target.closest('[data-answer-letter]');
  if(letter){const field=document.getElementById(letter.dataset.answerTarget);field.setRangeText(letter.dataset.answerLetter,field.selectionStart,field.selectionEnd,'end');field.focus();field.dispatchEvent(new Event('input',{bubbles:true}));}
});
document.addEventListener('input',e=>{const field=e.target;if(!field.dataset.exerciseAnswer)return;lastActive=Date.now();state.answers[field.dataset.exerciseAnswer]=field.value;save();field.closest('.exercise-response').querySelector('[data-save-status]').textContent=storageError?'Export recommandé':'Enregistré ✓';});
document.addEventListener('change',e=>{if(e.target.hasAttribute('data-exercise-speed'))e.target.closest('.exercise-listen').querySelector('audio').playbackRate=Number(e.target.value);});
