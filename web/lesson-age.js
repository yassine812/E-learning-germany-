'use strict';

const ageLessonId = 'A1.1-s2-l11';
const ageLessonParts = [ageLessonId,'A1.1-s2-l12'];
const isAgeLesson = l => ageLessonParts.includes(l.id);
const ageEpisode = 'https://learngerman.dw.com/en/was-machst-du-hier/l-37278679';
const ageFilm = 'https://tvdownloaddw-a.akamaihd.net/Events/mp4/nicosweg/A1_E3_L1_F13_hd.mp4';
const agePoster = 'https://static.dw.com/image/37397377_806.jpg';
const ageDialogue = {title:'Was machst du hier?',source:ageFilm,url:ageEpisode,poster:agePoster,start:53.03,end:56.48};

function ageExplanationHTML(ar) {
  return `<section class="age-explanation">
    <h3>${ar?'كيف تسأل عن العمر؟':'Demander et donner son âge'}</h3>
    <p>${ar?'في أول حديث مع زميل جديد، اسأله عن عمره. استعمل صيغة الاحترام عند مخاطبة شخص لا تعرفه جيدًا.':'Tu fais connaissance avec un camarade. Choisis la formule selon que tu le tutoies ou que tu le vouvoies.'}</p>
    <dl class="age-patterns">
      <div><dt>${ar?'مع زميل':'Tu tutoies'}</dt><dd lang="de" dir="ltr">Wie alt <strong>bist du</strong>?</dd></div>
      <div><dt>${ar?'بصيغة الاحترام':'Tu vouvoies'}</dt><dd lang="de" dir="ltr">Wie alt <strong>sind Sie</strong>?</dd></div>
    </dl>
    <div class="age-reply">
      <h4>${ar?'كيف تجيب؟':'Pour répondre'}</h4>
      <p lang="de" dir="ltr"><strong>Ich bin</strong> zweiundzwanzig Jahre alt.</p>
      <p>${ar?'عمري اثنتان وعشرون سنة. قل «ich bin» ثم العمر. في العدد ٢٢ يأتي «اثنان» قبل «عشرين».':'J’ai vingt-deux ans. En allemand, tu dis ich bin (« je suis »), puis ton âge. Dans 22, tu entends zwei (2) avant zwanzig (20).'} </p>
    </div>
  </section>`;
}

function ageVideoHTML(dialogue, ar, withTranscript=true) {
  const transcript=withTranscript?`<details class="age-transcript"><summary>${ar?'النص والترجمة':'Transcription et traduction'}</summary>
    <dl><div><dt>Sebastian</dt><dd lang="de" dir="ltr">Und wie alt bist du?</dd><dd>${ar?'وكم عمرك؟':'Et quel âge as-tu ?'}</dd></div>
    <div><dt>Nico</dt><dd lang="de" dir="ltr">Ich bin zweiundzwanzig Jahre alt. Und du?</dd><dd>${ar?'عمري اثنتان وعشرون سنة. وأنت؟':'J’ai vingt-deux ans. Et toi ?'}</dd></div></dl>
  </details>`:'';
  return recordedDialogueHTML(dialogue,ar,transcript,{guided:withTranscript});
}

function ageExerciseHTML(dialogue, ar) {
  return `<section class="age-exercise">
    <h3>${ar?'تمرين استماع':'Exercice d’écoute'}</h3>
    <p>${ar?'استمع إلى نيكو ثم اختر عمره.':'Écoute la réponse de Nico puis choisis son âge.'}</p>
    ${ageVideoHTML(dialogue,ar,false)}
    <form data-age-answer>
      <fieldset><legend lang="de" dir="ltr">Wie alt ist Nico?</legend>
      <div class="age-options">${[20,22,32].map(n=>`<label><input required type="radio" name="age" value="${n}"><bdi>${n} ${ar?'سنة':'ans'}</bdi></label>`).join('')}</div></fieldset>
      <button class="primary" type="submit">${ar?'تحقّق من إجابتي':'Vérifier ma réponse'}</button>
    </form>
    <p data-age-result class="age-feedback" role="status" hidden></p>
  </section>`;
}

const ageUnits=['null','eins','zwei','drei','vier','fuenf','sechs','sieben','acht','neun'];
const ageTeens=['zehn','elf','zwoelf','dreizehn','vierzehn','fuenfzehn','sechzehn','siebzehn','achtzehn','neunzehn'];
const ageTens=['zwanzig','dreissig','vierzig','fuenfzig','sechzig','siebzig','achtzig','neunzig'];

function ageNumber(word) {
  if(/^\d{1,3}$/u.test(word))return Number(word)<=120;
  if([...ageUnits,'ein',...ageTeens,...ageTens].includes(word))return true;
  return (word==='hundert'||word==='einhundert')||
    ['ein',...ageUnits.slice(2)].some(unit=>ageTens.some(ten=>word===unit+'und'+ten));
}

function checkAgeAnswer(text) {
  const spoken=normalizedSpeechWords(text);
  const words=spoken.slice(-2).join(' ')==='und du' ? spoken.slice(0,-2) : spoken;
  const age=words[2];
  const form=words[0]==='ich'&&words[1]==='bin';
  const number=Boolean(age&&ageNumber(age));
  const ending=age==='1'||age==='eins'||age==='ein' ? 'jahr' : 'jahre';
  const complete=words.length===3||(words.length===5&&words[3]===ending&&words[4]==='alt');
  return {form,number,complete};
}

function ageAnswerFeedback(text) {
  const {form,number,complete}=checkAgeAnswer(text);
  return [
    {ok:form,fr:form?'Tu as utilisé ich bin.':'Pour dire ton âge, commence par ich bin.',ar:form?'استعملت الصيغة الصحيحة.':'ابدأ إجابتك بـ «ich bin».',model:'Ich bin …'},
    {ok:number,fr:number?'L’âge est indiqué.':'Ajoute un âge après ich bin.',ar:number?'ذكرت العمر.':'أضف العمر بعد «ich bin».',model:'Ich bin zweiundzwanzig.'},
    {ok:complete,fr:complete?'La fin de la phrase convient.':'Après le nombre, tu peux terminer par Jahre alt.',ar:complete?'نهاية الجملة صحيحة.':'يمكنك أن تختم بـ «Jahre alt» بعد العدد.',model:'Ich bin zweiundzwanzig Jahre alt.'}
  ];
}
