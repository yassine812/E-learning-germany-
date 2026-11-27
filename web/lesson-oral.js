'use strict';

const introductionChecks = [
  {fr:'Ton prénom',ar:'اسمك',model:'Ich heiße Lea.',pattern:/\b(?:ich (?:heis(?:s)?e|bin)|mein name ist)\s+([a-z]+)/gu,exclude:['aus','in','hier','da','auch','ich','von']},
  {fr:'Ton pays ou ton lieu d’origine',ar:'بلدك أو المكان الذي أتيت منه',model:'Ich komme aus Tunesien.',pattern:/\bich (?:komme|bin) aus\s+(?:(?:der|dem|den|die)\s+)?([a-z]+)/gu,exclude:['ich','der','dem','den','die','und']},
  {fr:'La ville où tu habites',ar:'المدينة التي تسكن فيها',model:'Ich wohne in Sfax.',pattern:/\bich (?:wohne|lebe) in\s+(?:(?:der|dem|den|die)\s+)?([a-z]+)/gu,exclude:['ich','der','dem','den','die','und']}
];

function checkIntroduction(text) {
  const words = normalizedSpeechWords(text).join(' ');
  return introductionChecks.map(rule=>{
    const value = [...words.matchAll(rule.pattern)].map(match=>match[1]).find(word=>!rule.exclude.includes(word));
    return {...rule,ok:Boolean(value)};
  });
}

function normalizedSpeechWords(text) {
  return normalize(text).match(/[a-z0-9]+/gu) || [];
}

function letterExample(model) {
  return /^[A-ZÄÖÜß] wie (.+?)[.!?]?$/u.exec(model.text)?.[1];
}

function oralDifference(expected, response, recognized=false) {
  const originals = expected.match(/[\p{L}\p{N}]+/gu) || [];
  const equivalent=token=>token==='gerne'?'gern':token;
  const target = originals.map(word=>equivalent(normalize(word)));
  const homophones={hemmt:'hemd',becker:'baecker',sarah:'sara'};
  const heard = normalizedSpeechWords(response
    .replace(/\bwieviel(e|en)?\b/giu,'wie viel$1')
    .replace(/\bgerade aus\b/giu,'geradeaus')
    .replace(/\bzuhause\b/giu,'zu Hause')).map(word=>
      recognized&&target.includes(homophones[word])?homophones[word]:equivalent(word));
  if (/^[A-ZÄÖÜ] wie /u.test(expected) && heard.length) {
    const letterForms = {be:'b',ce:'c',ge:'g',te:'t',deh:'d',...spokenLetters};
    heard[0] = letterForms[heard[0]] || heard[0];
  }
  const n = target.length, m = heard.length;
  const grid = Array.from({length:n+1},()=>new Uint16Array(m+1));
  for (let i=0;i<=n;i++) grid[i][0]=i;
  for (let j=0;j<=m;j++) grid[0][j]=j;
  for (let i=1;i<=n;i++) {
    for (let j=1;j<=m;j++) {
      grid[i][j]=Math.min(grid[i-1][j]+1,grid[i][j-1]+1,
        grid[i-1][j-1]+(target[i-1]===heard[j-1]?0:1));
    }
  }
  const edits = [];
  let i=n,j=m;
  while (i||j) {
    if (i&&j&&grid[i][j]===grid[i-1][j-1]+(target[i-1]===heard[j-1]?0:1)) {
      if (target[i-1]!==heard[j-1]) edits.push({wanted:originals[i-1],heard:heard[j-1]});
      i--;
      j--;
    } else if (i&&grid[i][j]===grid[i-1][j]+1) {
      edits.push({wanted:originals[--i]});
    } else {
      edits.push({heard:heard[--j]});
    }
  }
  return edits.reverse();
}

async function lessonPCM(blob) {
  const context = new OfflineAudioContext(1,1,16000);
  const buffer = await context.decodeAudioData(await blob.arrayBuffer());
  const data = buffer.getChannelData(0);
  const pcm = new DataView(new ArrayBuffer(Math.min(data.length,16000*44)*2));
  for (let i=0;i<pcm.byteLength/2;i++) pcm.setInt16(i*2,Math.round(Math.max(-1,Math.min(1,data[i]))*32767),true);
  return pcm.buffer;
}

function lessonOralHTML(l,model) {
  const ar = narrationLanguage()==='ar';
  const intro = l.id==='A1.1-s3-l01';
  const age = isAgeLesson(l);
  const letter = letterExample(model);
  const title = age ? (ar?'قل كم عمرك':'Donne ton âge') :
    intro ? (ar?'عَرِّفْ بِنَفْسِكَ':'Présente-toi en allemand') : (ar?'كَرِّرِ الْمِثَالَ':'Répète le modèle');
  return `<div class="live-oral" data-live-oral>
    ${teacherHeading(title,ar)}
    ${intro ? `<ul class="oral-targets">${introductionChecks.map(item=>`<li>${ar?item.ar:item.fr}
      <button type="button" class="link-button" data-oral-review="${esc(item.model)}">${icon('volume')} ${ar?'مِثَال':'Exemple'}</button></li>`).join('')}</ul>`
      : age ? `<p class="lesson-model" lang="de" dir="ltr">Wie alt bist du?</p>
        <p>${ar?'أجب بالألمانية. يمكنك أن تستخدم عمرك أو أن تختار عمرًا آخر.':'Réponds en allemand avec ton âge ou un âge inventé.'}</p>` :
        `<p class="lesson-model" lang="de" dir="ltr">${esc(model.text)}</p><p>${esc(model[ar?'ar':'fr'])}</p>
        ${letter?`<p>${ar?'انطق الحرف ثم الكلمة. يتحقّق الميكروفون من كلمة المثال.':'Prononce la lettre puis le mot. Le micro vérifie le mot d’exemple.'}</p>`:''}`}
    <div class="interactive-actions">
      <button type="button" data-oral-record class="primary">${icon('mic')} ${ar?'سَجِّلْ صَوْتَكَ':'Parler au micro'}</button>
      ${intro||age?'':`<button type="button" data-oral-model class="secondary">${icon('volume')} ${ar?'اِسْتَمِعْ إِلَى الْمِثَالِ':'Écouter le modèle'}</button>`}
    </div>
    <p class="oral-status" data-oral-status role="status"></p>
    <audio hidden data-oral-take controls aria-label="Réécouter ma voix"></audio>
    <div data-oral-result></div>
    ${!intro&&!age&&model.altSrc?`<div class="sound-analysis" data-oral-sounds hidden>
      <button type="button" class="secondary" data-oral-analyze>${ar?'حَلِّلْ أَصْوَاتَ النُّطْقِ':'Analyser mes sons'}</button>
      <div class="sound-feedback" data-oral-phones role="status"></div>
      <audio data-oral-clip preload="none"></audio>
    </div>`:''}
    <details><summary>${ar?'الإجابة كتابةً':'Répondre par écrit'}</summary>
      <form data-oral-type>
        <label>${ar?'إجابتك بالألمانية':'Ta réponse en allemand'} <input maxlength="350" lang="de" dir="ltr" spellcheck="false" required></label>
        <button type="submit" class="secondary">${ar?'تَحَقَّقْ':'Vérifier'}</button>
      </form>
    </details>
  </div>`;
}

function bindLessonOral(card,l,model,playExample,markPractice,onRecordingStart) {
  if (!card) return ()=>{};
  const ar = narrationLanguage()==='ar';
  const intro = l.id==='A1.1-s3-l01';
  const age = isAgeLesson(l);
  const letter = letterExample(model);
  const control = $('[data-oral-record]',card);
  const status = $('[data-oral-status]',card);
  const result = $('[data-oral-result]',card);
  const take = $('[data-oral-take]',card);
  const soundPanel = $('[data-oral-sounds]',card);
  const analyze = $('[data-oral-analyze]',card);
  const soundFeedback = $('[data-oral-phones]',card);
  const soundClip = $('[data-oral-clip]',card);
  const micText = text=>{control.innerHTML=icon('mic')+' '+text;};
  let session,stream,limit,recordingURL,analysis,recording,soundURL,closed=false;
  let generation=0;
  const valid=token=>!closed&&token===generation;
  function release() {
    clearTimeout(limit);
    stream?.getTracks().forEach(track=>track.stop());
    stream=null;
  }
  function resetSounds() {
    if (!soundPanel) return;
    soundPanel.hidden=true;
    analyze.disabled=false;
    soundFeedback.replaceChildren();
    soundClip.pause();
    soundClip.removeAttribute('src');
    if (soundURL) URL.revokeObjectURL(soundURL);
    soundURL=null;
  }
  async function analyzeSounds() {
    if (!recording) return;
    const token=generation;
    analyze.disabled=true;
    stopOtherMedia(null);
    const working=ar?'جَارٍ تَحْلِيلُ النُّطْقِ…':'Analyse des sons…';
    soundFeedback.textContent=working;
    const report=percent=>{
      if(valid(token))soundFeedback.textContent=percent<100 ? working+' '+percent+' %' : working;
    };
    async function audioFrom(url) {
      const response=await fetch(url);
      if(!response.ok)throw Error('model audio');
      return decodeVoice(await response.arrayBuffer());
    }
    const referenceRow=({symbol,start,end,probability})=>[symbol,start,end,probability];
    try {
      const [primary,alternate,heard]=await Promise.all([
        audioFrom(model.src),audioFrom(model.altSrc),recording.arrayBuffer().then(decodeVoice)
      ]);
      if(!valid(token))return;
      const first=await phoneRequest(primary.getChannelData(0).slice(),report);
      if(!valid(token))return;
      const second=await phoneRequest(alternate.getChannelData(0),report);
      if(!valid(token))return;
      const attempt=await phoneRequest(heard.getChannelData(0),report);
      if(!valid(token))return;
      const refs={example:{female:first.map(referenceRow),male:second.map(referenceRow)}};
      const {issues,unclear}=comparePhones({sample:'example',model:{}},refs,attempt,'female');
      if(!issues.length){
        soundFeedback.textContent=unclear ?
          (ar?'بَعْضُ الأَصْوَاتِ غَيْرُ وَاضِحَةٍ. أَعِدِ التَّسْجِيلَ.':'Les sons sont trop peu distincts. Refais une prise.') :
          (ar?'لَمْ أَرْصُدْ فَرْقًا وَاضِحًا.':'Aucun écart net repéré.');
        return;
      }
      soundFeedback.innerHTML=`<ul>${issues.map((issue,index)=>`<li>
        <span><strong dir="ltr">/${esc(issue.symbol)}/</strong>
        ${issue.heard?`<small>${ar?'الصَّوْتُ الْمَسْمُوعُ':'Son entendu'} <b dir="ltr">/${esc(issue.heard)}/</b></small>`:
          `<small>${ar?'صَوْتٌ غَيْرُ وَاضِحٍ':'Son peu distinct'}</small>`}</span>
        <button type="button" class="secondary" data-oral-sound="${index}">${icon('volume')}
          ${ar?'اِسْتَمِعْ بِبُطْء':'Écouter le son lentement'}</button></li>`).join('')}</ul>`;
      $$('[data-oral-sound]',soundFeedback).forEach((button,index)=>{
        button.onclick=()=>{
          if(!valid(token))return;
          const issue=issues[index];
          if(soundURL)URL.revokeObjectURL(soundURL);
          soundURL=URL.createObjectURL(waveSegment(primary,issue.start,issue.end));
          soundClip.src=soundURL;
          soundClip.preservesPitch=true;
          soundClip.playbackRate=.7;
          soundClip.play().catch(()=>{});
        };
      });
    } catch {
      if(valid(token))soundFeedback.textContent=ar?'تَعَذَّرَ تَحْلِيلُ الأَصْوَاتِ. حَاوِلْ مَرَّةً أُخْرَى.':'Analyse des sons indisponible. Réessaie ou compare ta prise au modèle.';
    } finally {
      if(valid(token))analyze.disabled=false;
    }
  }
  if (analyze) analyze.onclick=analyzeSounds;
  function grade(text,recognized=false) {
    const entered = text.trim();
    if (!entered) {
      status.textContent = ar?'لَمْ أَتَمَكَّنْ مِنْ سَمَاعِ جُمْلَةٍ. حَاوِلْ مَرَّةً أُخْرَى.':'Aucune phrase reconnue. Rapproche-toi du micro et réessaie.';
      return;
    }
    let checks = intro ? checkIntroduction(entered) : age ? ageAnswerFeedback(entered) : null;
    if(letter) {
      const target=normalizedSpeechWords(letter);
      const heard=normalizedSpeechWords(entered);
      const ok=heard.slice(-target.length).join(' ')===target.join(' ');
      checks=[{ok,model:model.text,
        fr:ok?`Mot reconnu · ${letter}`:`Répète le mot « ${letter} ».`,
        ar:ok?`تعرّف الموقع على الكلمة · ${letter}`:`كرّر الكلمة «${letter}».`}];
    }
    const differences = checks ? [] : oralDifference(model.text,entered,recognized);
    const pass = checks ? checks.every(item=>item.ok) : differences.length===0;
    result.innerHTML = `<section class="oral-result ${pass?'passed':''}" role="status">
      <strong>${recognized ? (ar?'مَا سَمِعَهُ الْمَوْقِعُ':'Ce que le site a entendu') : (ar?'مَا كَتَبْتَهُ':'Ta réponse écrite')}</strong>
      <p lang="de" dir="ltr">${esc(entered)}</p>
      ${recognized&&intro&&!pass?`<p class="oral-feedback-note">${ar?'قَدْ لَا يَتَعَرَّفُ الْمِيكْرُوفُونُ عَلَى بَعْضِ الأَسْمَاءِ. يُمْكِنُكَ مُقَارَنَةُ التَّسْجِيلِ أَوْ مُرَاجَعَةُ جُمْلَتِكَ كِتَابَةً.':'La reconnaissance peut manquer un prénom ou une ville. Tu peux réécouter ta prise ou vérifier la phrase par écrit.'}</p>`:''}
      ${checks?'<ul>'+checks.map(item=>`<li>${icon(item.ok?'check':'repeat')} ${esc(ar?item.ar:item.fr)}
        ${item.ok?'':`<em lang="de" dir="ltr">${esc(item.model)}</em>${age?'':`<button type="button" data-oral-review="${esc(item.model)}">${ar?'اِسْتَمِعْ':'Écouter'}</button>`}`}</li>`).join('')+'</ul>':
        differences.length?'<ul>'+differences.slice(0,4).map(item=>`<li>
          ${item.heard ? `<del lang="de" dir="ltr">${esc(item.heard)}</del>` : ''}
          ${item.wanted ? `<strong lang="de" dir="ltr">${esc(item.wanted)}</strong>` : (ar?'كَلِمَةٌ زَائِدَة':'Mot ajouté')}</li>`).join('')+
          `</ul><button type="button" class="secondary" data-oral-review="${esc(model.text)}" data-oral-slow>${icon('volume')} ${ar?'اِسْتَمِعْ بِبُطْء':'Réécouter lentement'}</button>`:''}
      ${pass ? `<strong>${ar?'أَحْسَنْتَ.':'Bien joué !'}</strong>`:
        `<button type="button" class="secondary" data-oral-retry>${icon('mic')} ${ar?'حَاوِلْ مَرَّةً أُخْرَى':'Réessayer'}</button>`}
    </section>`;
    if (pass) markPractice();
  }
  async function recognize(blob,token) {
    try {
      const pcm = await lessonPCM(blob);
      if (closed||token!==generation) return;
      analysis = new AbortController();
      const request = {method:'POST',headers:{'Content-Type':'application/octet-stream'},
        body:pcm,signal:analysis.signal,credentials:'include'};
      let response=await fetch('/api/speech',request);
      if ((response.status===404||response.status===405)&&location.port==='8780') {
        response=await fetch('http://'+location.hostname+':8781/api/speech',request);
      }
      const answer = await response.json();
      if (!response.ok) throw Error(answer.error);
      if (closed||token!==generation) return;
      status.textContent='';
      grade(answer.text,true);
    } catch (error) {
      if (!closed&&token===generation&&error.name!=='AbortError') {
        status.textContent=ar?'تَعَذَّرَ تَحْلِيلُ الصَّوْتِ. اسْتَمِعْ لِتَسْجِيلِكَ أَوْ أَعِدِ الْمُحَاوَلَةَ.':
          'Impossible d’analyser cette prise pour le moment. Réécoute-la ou réessaie.';
      }
    }
  }
  async function start() {
    if (session?.state==='recording') { session.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder||!window.OfflineAudioContext) {
      status.textContent=ar?'الْمِيكْرُوفُونُ غَيْرُ مُتَاحٍ فِي هَذَا الْمُتَصَفِّحِ.':'Le micro est indisponible dans ce navigateur. Tu peux répondre par écrit.';
      return;
    }
    const token=++generation;
    analysis?.abort();
    resetSounds();
    result.replaceChildren();
    control.disabled=true;
    stopOtherMedia(null);
    try {
      const capture=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
      if (closed||token!==generation) { capture.getTracks().forEach(track=>track.stop()); return; }
      stream=capture;
      stopOtherMedia(null);
      const recorder = new MediaRecorder(stream);
      session=recorder;
      const chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onerror=()=>{release();micText(ar?'حَاوِلْ مَرَّةً أُخْرَى':'Réessayer au micro');};
      recorder.onstop=()=>{
        release();
        if (closed||token!==generation) return;
        micText(ar?'سَجِّلْ مَرَّةً أُخْرَى':'Refaire ma prise');
        if (!chunks.length) { grade('',true);return; }
        recording=new Blob(chunks,{type:recorder.mimeType});
        if(recordingURL)URL.revokeObjectURL(recordingURL);
        recordingURL=URL.createObjectURL(recording);
        take.src=recordingURL;
        take.hidden=false;
        status.textContent=ar?'جَارٍ تَحْلِيلُ الصَّوْتِ…':'Analyse de ta prise…';
        if (soundPanel) soundPanel.hidden=false;
        recognize(recording,token);
      };
      recorder.start();
      onRecordingStart?.();
      micText(ar?'أَوْقِفِ التَّسْجِيلَ':'Arrêter et corriger');
      status.textContent=ar?'الْمِيكْرُوفُونُ مَفْتُوحٌ. تَكَلَّمْ بِالْأَلْمَانِيَّةِ.':'Micro ouvert. Parle en allemand.';
      limit=setTimeout(()=>{if(recorder.state==='recording')recorder.stop();},43000);
    } catch {
      release();
      if (!closed) status.textContent=ar?'الْمِيكْرُوفُونُ غَيْرُ مُتَاحٍ. يُمْكِنُكَ الإِجَابَةُ كِتَابَةً.':'Micro indisponible. Tu peux répondre par écrit.';
    } finally {
      if (!closed) control.disabled=false;
    }
  }
  function play(text,slow=false) {
    if (session?.state==='recording') return;
    const wanted = l.interactiveModels.find(item=>item.text===text);
    if(wanted)playExample(wanted,slow);
    else speak(text);
  }
  control.onclick=start;
  const replayModel=$('[data-oral-model]',card);
  if(replayModel)replayModel.onclick=()=>play(model.text);
  card.addEventListener('click',event=>{
    const review=event.target.closest('[data-oral-review]');
    if(review)play(review.dataset.oralReview,review.hasAttribute('data-oral-slow'));
    if(event.target.closest('[data-oral-retry]'))control.click();
  });
  $('[data-oral-type]',card).onsubmit=event=>{
    event.preventDefault();
    if(session?.state==='recording')return;
    generation++;
    analysis?.abort();
    resetSounds();
    status.textContent='';
    grade($('input',event.target).value);
  };
  return ()=>{
    closed=true;
    analysis?.abort();
    if (session?.state==='recording') session.stop();
    release();
    resetSounds();
    if (recordingURL) URL.revokeObjectURL(recordingURL);
  };
}
