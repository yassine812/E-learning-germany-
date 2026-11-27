'use strict';

const classroomFilms = {
  'A1.1-s1-l12': 'quatre-sons',
  'A1.1-s2-l08': 'se-presenter',
  'A1.1-s10-l10': 'objets-au-pluriel',
  'A1.1-s11-l13': 'capacites',
  'A1.1-s12-l13': 'heure',
  'A1.1-s13-l05': 'mots-composes',
  'A1.1-s14-l10': 'perfekt-haben',
  'A1.1-s15-l19': 'perfekt-sein',
  'A1.1-s3-l01': 'premier-echange',
  'A1.1-s4-l10': 'verbes-personnels',
  'A1.1-s5-l06': 'metier',
  'A1.1-s6-l10': 'famille',
  'A1.1-s7-l08': 'doch',
  'A1.1-s8-l05': 'prix',
  'A1.1-s9-l04': 'lunettes',
  'A1.2-s1-l07': 'itineraire',
  'A1.2-s2-l04': 'possessifs-logement',
  'A1.2-s3-l13': 'hotel',
  'A1.2-s4-l13': 'conseil',
  'A1.2-s5-l01': 'reaction',
  'A1.2-s6-l19': 'autrefois',
  'A1.2-s7-l15': 'regles-parc',
  'A1.2-s8-l07': 'meteo',
  'A1.2-s9-l16': 'dates',
  'A2.1-s1-l07': 'parente',
  'A2.1-s2-l02': 'placer-un-meuble',
  'A2.1-s4-l04': 'adjectifs-au-marche',
};

function classroomFilmFor(lesson) {
  return lesson.classroomFilm || classroomFilms[lesson.id];
}

function classroomFilmTracks(slug, language) {
  const base = '/assets/unterricht/' + slug + '/';
  return ['fr','ar'].map(lang =>
    `<track kind="subtitles" srclang="${lang}" label="${lang==='ar'?'Deutsch + العربية':'Deutsch + français'}" src="${base}${lang}.vtt" ${lang===language?'default':''}>`
  ).join('');
}

function classroomFilmHTML(slug, language) {
  const base = '/assets/unterricht/' + slug + '/';
  return `<video class="classroom-film" controls playsinline preload="metadata"
    aria-label="${language==='ar'?'شرح الدرس':'Explication du cours'}" poster="${base}affiche.webp" src="${base}cours.mp4">
    ${classroomFilmTracks(slug,language)}</video>`;
}

function bindClassroomFilm(card,video,l) {
  const lang=narrationLanguage();
  const bar=document.createElement('div');
  bar.className='classroom-caption-controls';
  bar.innerHTML=`<label>Sous-titres <select data-classroom-caption aria-label="Langue des sous-titres">
    <option value="fr">Deutsch + français</option><option value="ar">Deutsch + العربية</option></select></label>
    <label><input type="checkbox" data-teaching-pause> Pause pédagogique</label>
    <div class="classroom-line" data-classroom-line hidden>
      <p lang="de"></p><p data-translation></p>
      <button type="button" class="secondary" data-line-replay>Réécouter à 0,75×</button>
      <button type="button" class="primary" data-line-resume>Reprendre</button></div>`;
  video.after(bar);
  const selector=bar.querySelector('select'),enabled=bar.querySelector('input');
  const panel=bar.querySelector('[data-classroom-line]');
  selector.value=lang;
  enabled.checked=state.classroomPause!==false;
  const track=()=>Array.from(video.textTracks).find(t=>t.language===selector.value);
  const cue=()=>{const list=track()?.cues;return list?.[Math.min(1,list.length-1)];};
  let passed=false,replay=false,last=video.currentTime,rate=null;
  function showLine() {
    const line=cue();if(!line)return;
    const [spoken,...translated]=line.text.split('\n');
    panel.querySelector('[lang=de]').textContent=spoken;
    const meaning=panel.querySelector('[data-translation]');
    meaning.textContent=translated.join(' ');meaning.lang=selector.value;meaning.dir=selector.value==='ar'?'rtl':'ltr';
    panel.hidden=false;
  }
  function choose() {
    for(const t of video.textTracks)t.mode=t.language===selector.value?'showing':'disabled';
    if(!panel.hidden){showLine();video.querySelector(`track[srclang="${selector.value}"]`).addEventListener('load',showLine,{once:true});}
  }
  choose();
  selector.onchange=()=>{state.explanationLanguage=selector.value;save();choose();selector.blur();};
  enabled.onchange=()=>{state.classroomPause=enabled.checked;save();};
  const restoreRate=()=>{if(rate!==null)video.playbackRate=rate;rate=null;};
  bar.querySelector('[data-line-replay]').onclick=()=>{
    const line=cue();if(!line)return;
    rate??=video.playbackRate;replay=true;video.currentTime=line.startTime;video.playbackRate=.75;
    video.play().catch(()=>{replay=false;restoreRate();});
  };
  bar.querySelector('[data-line-resume]').onclick=()=>{
    const line=cue();if(replay&&line)video.currentTime=line.endTime;
    replay=false;restoreRate();panel.hidden=true;video.play().catch(()=>{});
  };
  for(const event of ['seeking','seeked'])video.addEventListener(event,()=>{last=video.currentTime;});
  video.addEventListener('play',()=>{if(!replay){restoreRate();panel.hidden=true;}});
  video.addEventListener('timeupdate',()=>{
    const line=cue(),t=video.currentTime;
    if(!video.paused&&!video.seeking&&line&&(replay||(!passed&&enabled.checked))&&last<line.endTime&&t>=line.endTime&&t-line.endTime<Math.max(.7,video.playbackRate)){
      passed=true;replay=false;video.pause();restoreRate();showLine();
    }
    last=t;
  });
  if(l.id===vowelLessonId) {
    const models=interactiveModels[l.id];
    if(models?.length===4){
      const box=document.createElement('details');box.className='classroom-vowels';
      box.innerHTML='<summary>Comparer les sons au, ei, ie et eu</summary>'+vowelLessonHTML(lang==='ar');
      bar.after(box);
      bindVowelLesson(box,models,lang==='ar',0,()=>state.interactiveVoice,()=>{});
    }
  }
}

class LessonVoiceNote extends HTMLElement {
  connectedCallback() {
    const l=lesson(route.id);
    const available=interactiveModels[l.id]||[];
    const model=available.find(m=>normalize(m.text)===normalize(l.oralPrompt)) ||
      {text:l.oralPrompt,fr:l.oralMeaning?.fr||'',ar:l.oralMeaning?.ar||''};
    const lessonWithModels={...l,interactiveModels:[model,...available.filter(m=>m!==model)]};
    this.innerHTML=lessonOralHTML(lessonWithModels,model)+
      '<button type="button" class="primary" data-finish hidden>Continuer</button>';
    const finish=this.querySelector('[data-finish]');
    finish.hidden=!progress(l.id).practice;
    const mark=()=>{progress(l.id).practice=true;save();finish.hidden=false;};
    finish.onclick=()=>{
      const paper=getPages(l).find(page=>pdfTasks(page).length);
      if(paper)navigate(lessonPageURL(l,paper.book,paper.page,'exercise'));
      else {progress(l.id).read=true;save();completeLesson(l.id);}
    };
    const play=(item,slow)=>{
      this.player?.pause();
      if(!item.src&&!l.oralSpan){speak(item.text);return;}
      const player=new Audio(item.src||l.mediaUrl);
      this.player=player;player.preservesPitch=true;player.playbackRate=slow ? .75 : 1;
      if(!item.src){
        const [start,end]=l.oralSpan;
        player.addEventListener('loadedmetadata',()=>{player.currentTime=start;},{once:true});
        player.addEventListener('timeupdate',()=>{if(player.currentTime>=end)player.pause();});
      }
      player.play().catch(()=>toast('Appuie à nouveau pour écouter.'));
    };
    this.release=bindLessonOral(this,lessonWithModels,model,play,mark,()=>this.player?.pause());
  }
  disconnectedCallback() {this.release?.();this.player?.pause();}
}
customElements.define('lesson-voice-note',LessonVoiceNote);
