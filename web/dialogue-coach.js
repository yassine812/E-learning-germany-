'use strict';

// Patterns are tested against the words actually heard in the current excerpt.
const dialogueNotes = [
  [/wie alt bist du|wie alt sind sie/iu,'Wie alt bist du?', 'Pour demander l’âge, ouvre avec « wie alt ». Avec une personne que tu vouvoies, dis « Wie alt sind Sie? ».', 'للسؤال عن العمر ابدأ بـ «wie alt». وعند مخاطبة شخص بصيغة الاحترام قل «Wie alt sind Sie?».'],
  [/\bjahre alt\b/iu,'… Jahre alt', 'En allemand, on dit « ich bin » avant l’âge. Essaie avec ton âge', 'في الألمانية تُستعمل «ich bin» قبل العمر. جرّب الصيغة مع عمرك.'],
  [/\bwie heißt du\b|\bwie heißen sie\b|\bich heiße\b/iu,'heißen', '« Ich heiße … » sert à donner ton prénom. Pour le demander à un camarade, dis « Wie heißt du? ».', 'نقول «Ich heiße …» لذكر الاسم. ولسؤال زميل عن اسمه قل «Wie heißt du?».'],
  [/\bwoher kommst du\b|\bkomme aus\b|\bkommen sie aus\b/iu,'Woher? · aus', '« Woher? » demande l’origine. La réponse introduit le pays ou la ville avec « aus ».', 'تسأل «Woher?» عن بلد أو مكان الأصل. في الإجابة ضع «aus» قبل اسم البلد أو المدينة.'],
  [/\bwo wohnst du\b|\bwohne in\b|\bwohnen sie\b/iu,'in + Ort', 'Pour dire où tu habites, enchaîne « ich wohne », « in » puis le nom de la ville.', 'لتقول أين تسكن، قل «ich wohne» ثم «in» واسم المدينة.'],
  [/\bwie geht(?:’s|'s| es)\b/iu,'Wie geht’s?', '« Geht’s » est la forme courte de « geht es ». Tu peux répondre simplement « Gut, danke. »', '«Geht’s» اختصار لـ «geht es». يمكنك أن تجيب ببساطة «Gut, danke.».'],
  [/\bpfund\b/iu,'ein Pfund = 500 g', 'Au marché, « ein Pfund » fait un demi-kilo. « Ein Pfund Tomaten » veut donc dire 500 grammes de tomates.', 'في السوق «ein Pfund» تعني نصف كيلو. أي إنّ «ein Pfund Tomaten» تساوي ٥٠٠ غرام من الطماطم.'],
  [/\bich hätte gern(?:e)?\b/iu,'Ich hätte gern …', 'C’est une manière polie de commander. Ajoute ce que tu veux prendre après « gern ».', 'هذه صيغة مهذّبة للطلب. ضع اسم ما تريد بعد «gern».'],
  [/\b(?:ich möchte|möchten sie|was möchtest du)\b/iu,'möchte / möchten', '« Möchte » adoucit la demande. Tu peux ajouter un nom ou mettre un verbe à l’infinitif à la fin.', 'تجعل «möchte» الطلب ألطف. بعدها يمكنك ذكر اسم الشيء أو وضع فعل في المصدر في آخر الجملة.'],
  [/\b(?:was kostet|wie viel kostet|wie viel kosten|was kosten)\b/iu,'kosten', 'On dit « Was kostet …? » pour un objet et « Was kosten …? » pour plusieurs objets.', 'لسؤال عن ثمن شيء واحد قل «Was kostet …?»، ولعدة أشياء قل «Was kosten …?».'],
  [/\b(?:zahlen|bezahlen|rechnung)\b/iu,'Die Rechnung, bitte.', 'Pour demander l’addition au restaurant, tu peux dire « Die Rechnung, bitte. »', 'لطلب الفاتورة في المطعم، قل «Die Rechnung, bitte.».'],
  [/\bwie viel\b|\bwie viele\b/iu,'wie viel · wie viele', 'Avec une quantité comme le prix ou le poids, on emploie « wie viel ». « Wie viele » sert à compter des choses.', 'تُستعمل «wie viel» للكميّات مثل الثمن أو الوزن، و«wie viele» لعدّ الأشياء.'],
  [/\b(?:ein kilo|ein halbes kilo|zweihundert gramm|ein liter)\b/iu,'Kilo · Gramm · Liter', 'Dans une commande, annonce la quantité avant le produit, comme « ein Kilo Kartoffeln ».', 'عند الطلب، اذكر الكميّة قبل المنتج، مثل «ein Kilo Kartoffeln» أي كيلو بطاطا.'],
  [/\b(?:sonst noch etwas|sonst noch was)\b/iu,'Sonst noch etwas?', 'Le vendeur demande s’il te faut autre chose. Si tu as fini, dis « Nein, danke. »', 'يسألك البائع إن كنت تريد شيئًا آخر. إذا انتهيت، قل «Nein, danke.».'],
  [/\b(?:mögen|ich mag|du magst|er mag|sie mag)\b/iu,'mögen', '« Ich mag » se combine avec une chose que tu aimes. Pour parler d’une activité, essaie « Ich koche gern. »', 'بعد «Ich mag» اذكر شيئًا تحبّه. وعند الحديث عن نشاط جرّب «Ich koche gern» أي أحبّ الطبخ.'],
  [/\b(?:lieber|am liebsten)\b/iu,'gern → lieber → am liebsten', '« Lieber » compare deux préférences. « Am liebsten » indique celle qui arrive en premier.', 'تُستعمل «lieber» للمقارنة بين اختيارين و«am liebsten» لذكر الاختيار المفضّل على الإطلاق.'],
  [/\b(?:fahren sie|gehen sie|geradeaus|links ab|rechts ab|an der ampel)\b/iu,'geradeaus · links · rechts', 'Repère d’abord le point de repère, par exemple « an der Ampel ». Ensuite, écoute la direction.', 'انتبه أوّلًا إلى المكان المذكور، مثل «an der Ampel» عند إشارة المرور، ثم إلى الاتجاه.'],
  [/\b(?:einsteigen|aussteigen|umsteigen|abfahrt|bahnsteig|gleis)\b/iu,'einsteigen · aussteigen · umsteigen', '« Einsteigen » veut dire monter, « aussteigen » descendre et « umsteigen » changer de train ou de bus.', '«Einsteigen» للصعود، و«aussteigen» للنزول، و«umsteigen» لتغيير القطار أو الحافلة.'],
  [/\b(?:wohin|wo ist|wo sind|wie komme ich)\b/iu,'Wo? · Wohin?', '« Wo? » situe un endroit ou une personne. « Wohin? » demande la destination d’un déplacement.', 'تسأل «Wo?» عن المكان، بينما تسأل «Wohin?» عن وجهة الحركة.'],
  [/\b(?:dreiviertel|viertel nach|viertel vor|halb (?:eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf))\b/iu,'halb acht', 'Avec « halb », l’allemand annonce l’heure qui vient. « Halb acht » veut dire 7 h 30.', 'مع «halb» يُذكر رقم الساعة التالية. «Halb acht» تعني السابعة والنصف.'],
  [/\b(?:um (?:acht|neun|zehn|elf|zwölf|\d+)|wie spät|uhr)\b/iu,'um + Uhrzeit', 'Pour l’heure d’un rendez-vous, utilise « um », par exemple « um acht Uhr ».', 'لذكر وقت الموعد استعمل «um»، مثل «um acht Uhr» في الساعة الثامنة.'],
  [/\b(?:am montag|am dienstag|am mittwoch|am donnerstag|am freitag|am samstag|am sonntag|am wochenende)\b/iu,'am + Tag', 'Les jours et le week-end prennent « am ». Si le moment vient en premier, le verbe se place juste après, comme « Am Montag arbeite ich. »', 'مع أيام الأسبوع وعطلة نهاية الأسبوع استعمل «am». إذا بدأت بذكر اليوم، يأتي الفعل بعده، مثل «Am Montag arbeite ich.».'],
  [/\b(?:hast du zeit|haben sie zeit|morgen zeit)\b/iu,'Hast du Zeit?', '« Zeit haben » signifie être disponible. Ajoute le moment, comme dans « Hast du morgen Zeit? ».', '«Zeit haben» تعني أن يكون لديك وقت. يمكنك إضافة الوقت، مثل «Hast du morgen Zeit?» أي هل أنت متفرّغ غدًا؟'],
  [/\b(?:arbeite als|arbeitest du als|arbeiten sie als|mein beruf|von beruf)\b/iu,'als + Beruf', 'Pour dire ton métier après « ich arbeite », ajoute « als » puis le nom du métier.', 'لذكر مهنتك بعد «ich arbeite»، أضف «als» ثم اسم المهنة.'],
  [/\b(?:ich kann|kannst du|können sie)\b/iu,'können + Infinitiv', '« Kann » exprime une capacité ou une possibilité. L’autre verbe se place à la fin, à l’infinitif, comme dans « Ich kann helfen. »', 'تعبّر «kann» عن القدرة أو الإمكان. يأتي الفعل الثاني في المصدر في آخر الجملة، مثل «Ich kann helfen.».'],
  [/\b(?:du musst|ich muss|er muss|sie muss|wir müssen|sie müssen)\b/iu,'müssen + Infinitiv', '« Müssen » indique une obligation. Dans « Ich muss losgehen », l’action à faire vient à la fin.', 'تدل «müssen» على الضرورة. في «Ich muss losgehen» يأتي الفعل المطلوب في آخر الجملة.'],
  [/\b(?:du sollst|ich soll|sie sollen|wir sollen|soll ich)\b/iu,'sollen + Infinitiv', '« Sollen » rapporte souvent une consigne donnée par quelqu’un. Le verbe de l’action se place à la fin.', 'تُنقل بـ «sollen» غالبًا تعليمات أو نصيحة من شخص آخر. يأتي فعل العمل المطلوب في آخر الجملة.'],
  [/\b(?:ich habe|du hast|wir haben|er hat|sie hat)\b.{0,80}\b(?:gemacht|gegessen|getrunken|gekauft|gesehen|gespielt|gearbeitet|gefunden|gesagt|gelernt|gehört)\b/iu,'haben + Partizip', 'Pour raconter un événement passé à l’oral, repère « haben » au début et le participe vers la fin.', 'عند سرد حدث في الماضي، انتبه إلى «haben» قرب بداية الجملة وإلى اسم المفعول في آخرها.'],
  [/\b(?:ich bin|er ist|sie ist|wir sind)\b.{0,65}\b(?:gewesen|gefahren|gekommen|gegangen|gereist|geblieben)\b/iu,'sein + Partizip', 'Plusieurs verbes de déplacement forment le passé avec « sein », comme « Ich bin gefahren. »', 'تأخذ أفعال حركة كثيرة «sein» في الماضي المركّب، مثل «Ich bin gefahren.».'],
  [/\bweil\b/iu,'weil …', '« Weil » donne la raison. Dans cette partie de la phrase, le verbe conjugué se place à la fin.', 'تقدّم «weil» السبب. في الجملة التي تبدأ بها يأتي الفعل المصَرَّف في الآخر.'],
  [/\bdass\b/iu,'dass …', '« Dass » introduit ce qu’on dit, pense ou sait. Écoute le verbe conjugué à la fin de cette partie.', 'تُدخل «dass» ما يقوله أو يفكّر فيه أو يعرفه الشخص. انتبه إلى الفعل المصَرَّف في آخر هذه الجملة.'],
  [/\b(?:als ich|früher|damals)\b/iu,'früher · damals', '« Früher » situe l’action autrefois, « damals » renvoie à une période passée déjà évoquée.', '«Früher» تعني في الماضي، و«damals» تشير إلى الفترة الماضية التي يدور حولها الكلام.'],
  [/\b(?:tut weh|tun weh|schmerzen)\b/iu,'wehtun', 'On dit « Mein Kopf tut weh. » Avec deux yeux ou deux pieds, le pluriel donne « tun weh ».', 'نقول «Mein Kopf tut weh» بمعنى رأسي يؤلمني. وفي الجمع نقول «tun weh».'],
  [/\b(?:ich brauche|du brauchst|sie brauchen)\b/iu,'brauchen', '« Brauchen » exprime un besoin. Pour nommer une chose dont tu as besoin, essaie la structure « Ich brauche einen … » avec un nom masculin.', 'تعبّر «brauchen» عن الحاجة. مع اسم مذكّر لشيء تحتاجه يمكنك استعمال «Ich brauche einen …».'],
  [/\b(?:gehört mir|gehört dir|wem gehört)\b/iu,'wem · mir · dir', 'Avec « gehören », pose la question « Wem? ». Réponds avec « mir » pour dire que l’objet t’appartient.', 'مع «gehören» يكون السؤال «Wem?» أي لمن؟ استخدم «mir» في الإجابة لتقول إن الشيء لك.'],
  [/\b(?:ein roter|einen roten|ein schwarzer|einen schwarzen|eine rote|einen kleinen|eine kleine|frische|frischen|einen großen|eine große)\b/iu,'Artikel + Adjektiv', 'Repère la terminaison entre l’article et le nom. Par exemple, « ein roter Apfel » devient « einen roten Apfel » après « ich kaufe ».', 'لاحظ نهاية الصفة بين الأداة والاسم. مثلًا «ein roter Apfel» تصبح «einen roten Apfel» بعد «ich kaufe».'],
  [/\b(?:ich habe kein|es gibt kein|wir haben kein|keinen|keine)\b/iu,'kein · keine · keinen', '« Kein » sert à nier un nom. Compare « Ich habe einen Stift » et « Ich habe keinen Stift. »', 'تُستعمل «kein» لنفي الاسم. قارن «Ich habe einen Stift» بـ «Ich habe keinen Stift.».'],
  [/\b(?:es gibt|gibt es)\b/iu,'es gibt', 'Pour dire ce qu’on trouve quelque part, utilise « es gibt » suivi du nom. Pour poser la question, commence par « Gibt es …? ».', 'لذكر ما يوجد في مكان ما استعمل «es gibt» ثم الاسم. وللسؤال ابدأ بـ «Gibt es …?».'],
  [/\b(?:auf den|in den|unter den|neben den|an die wand)\b/iu,'Wohin? · auf den …', 'Pour placer quelque chose, pose la question « Wohin? ». Compare « auf den Tisch legen » et « auf dem Tisch liegen ».', 'لوضع شيء في مكان اسأل «Wohin?». قارن «auf den Tisch legen» بمعنى وضعه على الطاولة و«auf dem Tisch liegen» بمعنى كونه فوقها.'],
  [/\b(?:auf dem|unter dem|neben dem|in der wohnung|im zimmer)\b/iu,'Wo? · auf dem …', 'Pour situer un objet qui est déjà en place, la question est « Wo? ». Exemple « Das Buch liegt auf dem Tisch. »', 'لتحديد موضع شيء موجود بالفعل اسأل «Wo?». مثال «Das Buch liegt auf dem Tisch» أي الكتاب فوق الطاولة.'],
  [/\b(?:guten morgen|guten tag|guten abend|auf wiedersehen|tschüss)\b/iu,'Guten Tag! · Tschüss!', 'Pour saluer en journée, « Guten Tag! » convient aussi avec quelqu’un que tu vouvoies. « Tschüss! » sert à prendre congé dans un registre familier.', 'للتحية نهارًا، «Guten Tag!» مناسبة حتى مع من تخاطبه باحترام. وتُستعمل «Tschüss!» للوداع بأسلوب غير رسمي.'],
  [/\b(?:herzlichen glückwunsch|alles gute)\b/iu,'Herzlichen Glückwunsch!', '« Herzlichen Glückwunsch! » sert à féliciter quelqu’un. Pour un anniversaire, tu peux aussi dire « Alles Gute zum Geburtstag! »', 'تُستعمل «Herzlichen Glückwunsch!» للتهنئة. وفي عيد الميلاد يمكنك قول «Alles Gute zum Geburtstag!».'],
  [/\b(?:wetter|sonnig|bewölkt|es regnet|es schneit)\b/iu,'Es regnet. · Es schneit.', 'Avec des verbes météo comme « regnen », la phrase commence par « es », comme dans « Es regnet heute. »', 'مع أفعال الطقس مثل «regnen»، تبدأ الجملة بـ «es»، مثل «Es regnet heute» أي تمطر اليوم.'],
  [/\b(?:geschenk|schenken|ich schenke|du schenkst)\b/iu,'jemandem etwas schenken', 'Dans « Ich schenke dir ein Buch », « dir » indique la personne qui reçoit et « ein Buch » le cadeau.', 'في «Ich schenke dir ein Buch» تدل «dir» على متلقّي الهدية و«ein Buch» على الهدية نفسها.'],
  [/\b(?:zimmer|miete|mieten|wohnung|vermieter)\b/iu,'Zimmer · Wohnung', '« Zimmer » désigne une pièce ou une chambre. « Wohnung » désigne le logement entier.', 'تعني «Zimmer» غرفة، أمّا «Wohnung» فتعني الشقّة كاملة.'],
  [/\b(?:lieblings\w+|am besten|besser als|größer als|kleiner als)\b/iu,'Lieblings- · als', '« Lieblings- » se colle devant un nom pour dire « préféré ». Pour comparer avec « besser » ou « größer », on utilise « als ».', 'تلتصق «Lieblings-» بالاسم وتدل على الشيء المفضّل. ومع «besser» أو «größer» استعمل «als» للمقارنة.'],
  [/\b(?:mein vater|meine mutter|meine tante|mein bruder|meine eltern|meine familie|meine schwester)\b/iu,'mein · meine', 'Devant « Vater » on dit « mein », devant « Mutter » ou le pluriel « Eltern » on dit « meine ».', 'قبل «Vater» نقول «mein»، وقبل «Mutter» أو الجمع «Eltern» نقول «meine».'],
  [/\b(?:was ist das|das ist|das sind)\b/iu,'Das ist … · Das sind …', 'Pour montrer une chose, dis « Das ist … ». Pour plusieurs choses, dis « Das sind … ».', 'للإشارة إلى شيء واحد، قل «Das ist …». وللإشارة إلى عدّة أشياء، قل «Das sind …».'],
  [/\b(?:einverstanden|keine ahnung|kein problem)\b/iu,'Kein Problem! · Einverstanden!', '« Kein Problem! » rassure quelqu’un. « Einverstanden! » sert à accepter une proposition.', '«Kein Problem!» تعني لا مشكلة. و«Einverstanden!» تعني موافق على الاقتراح.'],
  [/\b(?:welche sprachen|ich spreche|sprichst du)\b/iu,'Ich spreche …', 'Pour nommer une langue, place-la directement après « ich spreche ». « Ein bisschen Deutsch » veut dire « un peu d’allemand ».', 'اذكر اسم اللغة مباشرةً بعد «ich spreche». وتعبير «ein bisschen Deutsch» يعني قليلًا من الألمانية.'],
  [/\b(?:kommt aus|komme aus)\b/iu,'kommen aus', '« Kommt aus » indique d’où vient la personne. Si tu parles de toi, dis « ich komme aus ».', 'تدل «kommt aus» على بلد أو مكان أصل الشخص. وعندما تتحدّث عن نفسك قل «ich komme aus».'],
  [/\btelefonnummer\b|\b(?:dreimal|zweimal)\b/iu,'Die Telefonnummer ist …', 'Pour dicter ton numéro, tu peux lire chaque chiffre séparément. « Zweimal die Drei » veut dire qu’il faut noter deux fois le chiffre 3.', 'لإملاء رقم هاتفك يمكنك نطق كل رقم وحده. تعني «zweimal die Drei» كتابة الرقم ٣ مرّتين.'],
  [/\b(?:hausnummer|adresse)\b/iu,'Straße · Hausnummer', 'Quand on te demande l’adresse, nomme la rue, puis le numéro. Tu peux épeler le nom de la rue si nécessaire.', 'عندما يسألك أحد عن العنوان اذكر اسم الشارع ثم رقم المبنى. يمكنك تهجئة اسم الشارع عند الحاجة.'],
  [/\bwie heißt das\b/iu,'Wie heißt das auf Deutsch?', 'Si tu ne connais pas un mot, montre l’objet et demande « Wie heißt das auf Deutsch? » Répète le nom avec son article.', 'إذا لم تعرف الكلمة، أشر إلى الشيء واسأل «Wie heißt das auf Deutsch?». كرّر الاسم مع أداته.'],
  [/\b(?:einen bruder|drei tanten|zwei söhne|meine großeltern)\b/iu,'eine Tante · drei Tanten', 'Après un nombre supérieur à un, écoute le pluriel du nom. Compare « eine Tante » et « drei Tanten ».', 'بعد عدد أكبر من واحد انتبه إلى صيغة الجمع. قارن «eine Tante» أي عمّة واحدة و«drei Tanten» أي ثلاث عمّات.'],
  [/\b(?:mit dem bus|mit dem zug|mit der u-bahn|mit der straßenbahn|zu fuß)\b/iu,'mit dem Bus · zu Fuß', 'Pour dire comment tu te déplaces, utilise « mit dem Bus » ou « mit der Bahn ». Pour la marche, l’expression est « zu Fuß ».', 'لذكر وسيلة التنقّل قل «mit dem Bus» بالحافلة أو «mit der Bahn» بالقطار. أمّا مشيًا فنقول «zu Fuß».'],
  [/\b(?:nach hause|zu hause|von zu hause)\b/iu,'nach Hause · zu Hause', '« Nach Hause » indique qu’on rentre chez soi. « Zu Hause » indique qu’on y est déjà.', 'تدلّ «nach Hause» على التوجّه إلى البيت. أمّا «zu Hause» فتعني أنّك موجود في البيت بالفعل.'],
  [/\b(?:warst du|wie war|war schon|waren schon|wart schon)\b/iu,'war · wart · waren', '« War » est le passé de « ist ». Compare « Er war in Berlin », « Ihr wart in Berlin » et « Wir waren in Berlin ».', '«War» هي صيغة الماضي من «ist». قارن «Er war in Berlin» و«Ihr wart in Berlin» و«Wir waren in Berlin».'],
  [/\b(?:links|rechts|hinter dem|unter der|im regal|im schrank)\b/iu,'Wo ist es?', 'Cette indication situe l’objet. « Hinter » veut dire derrière, « unter » sous et « im » dans. Rejoue la phrase et repère l’endroit exact.', 'تحدّد العبارة مكان الشيء. «Hinter» تعني خلف و«unter» تحت و«im» داخل. أعد الجملة وحدّد المكان.'],
  [/\b(?:nebenjob|bewerbungsgespräch|beruflich|kollegen)\b/iu,'Nebenjob · Beruf', '« Nebenjob » désigne un travail d’appoint. « Beruf » désigne le métier que tu exerces.', '«Nebenjob» تعني عملًا إضافيًّا. أمّا «Beruf» فتعني المهنة التي تمارسها.'],
  [/\b(?:viel zu|zu groß|zu klein|zu teuer)\b/iu,'zu + Adjektiv', 'Devant un adjectif, « zu » indique un excès. « Viel zu groß » renforce l’idée que l’objet est beaucoup trop grand.', 'قبل الصفة تدلّ «zu» على الزيادة عن الحدّ. وتعني «viel zu groß» أنّ الشيء أكبر من اللازم بكثير.'],
  [/\bwie oft\b/iu,'Wie oft?', '« Wie oft? » demande la fréquence. Tu peux répondre « täglich », « einmal pro Woche » ou « selten ».', 'تسأل «Wie oft?» عن عدد مرّات حدوث الشيء. يمكنك أن تجيب «täglich» يوميًّا أو «einmal pro Woche» مرّة أسبوعيًّا أو «selten» نادرًا.'],
  [/\b(?:vermisse|vermisst|vermissen)\b/iu,'etwas vermissen', '« Ich vermisse den Strand » veut dire que la plage me manque déjà. En allemand, on commence par la personne qui éprouve ce manque.', 'تعني «Ich vermisse den Strand» أنّني أشتاق إلى الشاطئ. وفي الألمانية تبدأ الجملة هنا بالشخص الذي يشتاق.'],
  [/\b(?:mich beschweren|sich beschweren|unzufrieden)\b/iu,'Ich möchte mich beschweren.', 'Pour commencer une réclamation, dis « Ich möchte mich beschweren. » Indique ensuite le problème concret.', 'لبدء شكوى قل «Ich möchte mich beschweren.» ثم اذكر المشكلة بالتحديد.']
];

const letterNotes = {
  A:['Écoute le A seul, puis retrouve-le au début de « Ananas ». Ouvre la bouche et garde la langue basse.', 'اسمع A وحدها، ثم انتبه إلى صوتها في بداية «Ananas». افتح الفم وأبقِ اللسان منخفضًا.'],
  B:['Le nom de la lettre est [beː]. Dans « Ball », on entend seulement [b] avant la voyelle. Ferme les lèvres, puis ouvre-les d’un coup.', 'اسم الحرف [beː]. في «Ball» نسمع [b] وحدها قبل حركة الفتح. أطبق شفتيك ثم افتحهما بسرعة.'],
  C:['Dans « Cent », le C sonne [ts], comme un t suivi d’un s. Dans « Computer », il sonne [k].', 'في «Cent» يُنطق C مثل [ts]، أي t ثم s. وفي «Computer» يُنطق [k].'],
  D:['Dis le nom [deː], puis « Dino ». Dans le mot, la lettre donne [d], sans le « é » du nom.', 'قل اسم الحرف [deː]، ثم «Dino». داخل الكلمة ننطق [d] من دون الحركة التي نسمعها في اسم الحرف.'],
  E:['Tiens le son [eː] quand tu dis le nom de la lettre. Puis compare avec le e bref de « Bett ».', 'أطل صوت [eː] في اسم الحرف. ثم قارنه بـ e القصيرة في «Bett».'],
  F:['Pour [f], rapproche la lèvre inférieure des dents du haut. Écoute le début de « Fisch ».', 'لنطق [f] قرّب الشفة السفلى من الأسنان العليا. استمع إلى بداية «Fisch».'],
  G:['Dans « Garten », le G se prononce [ɡ]. Écoute l’attaque du mot puis répète-la sans dire le nom [ɡeː].', 'يُنطق G في «Garten» [ɡ]. كرّر بداية الكلمة من دون أن تضيف الحركة الطويلة في اسم الحرف [ɡeː].'],
  H:['Au début de « Haus », laisse passer un peu d’air sur [h].', 'في أوّل «Haus»، أخرج قليلًا من الهواء لنطق [h].'],
  I:['Écoute le [iː] long dans « Igel ». Garde les lèvres légèrement écartées.', 'استمع إلى [iː] الطويلة في «Igel». أبقِ الشفتين متباعدتين قليلًا.'],
  J:['Le J allemand de « Jacke » sonne [j], comme le y de « yoga ».', 'صوت J في «Jacke» هو [j]، قريب من الياء في «يوغا».'],
  K:['Après le nom de la lettre [kaː], écoute le [k] seul au début de « Koffer ».', 'بعد اسم الحرف [kaː] استمع إلى [k] وحدها في بداية «Koffer».'],
  L:['Écoute le [l] au début de « Lampe ». La pointe de la langue touche derrière les dents du haut.', 'اسمع [l] في بداية «Lampe». يلمس طرف اللسان الموضع خلف الأسنان العليا.'],
  M:['Pour [m], ferme les lèvres et garde la voix, comme au début de « Maus ».', 'لنطق [m] أطبق الشفتين وواصل إخراج الصوت، كما في بداية «Maus».'],
  N:['Écoute [n] dans « Nase ». Les lèvres restent ouvertes et la pointe de la langue touche derrière les dents du haut.', 'استمع إلى [n] في «Nase». تبقى الشفتان مفتوحتين ويلمس طرف اللسان ما خلف الأسنان العليا.'],
  O:['Compare le o long de « Ofen » et le o bref de « offen ». Dans les deux cas, arrondis légèrement les lèvres.', 'قارن o الطويلة في «Ofen» بـ o القصيرة في «offen». دوّر الشفتين قليلًا في الحالتين.'],
  P:['Écoute [p] au début de « Papier ». Pars les lèvres fermées, puis ouvre-les sans faire vibrer la voix avant la voyelle.', 'اسمع [p] أوّل «Papier». أطبق الشفتين ثم افتحهما دون اهتزاز الصوت قبل الحركة.'],
  QU:['Dans « Quelle », « qu » se prononce [kv]. Enchaîne les deux sons sans ajouter de voyelle.', 'في «Quelle» تُنطق «qu» [kv]. صِل الصوتين من دون إضافة حركة بينهما.'],
  R:['Écoute le R au début de « Rose », puis le R à la fin de « Tür ». Ils peuvent sonner différemment.', 'قارن R في أوّل «Rose» وR في آخر «Tür». قد يختلف الصوت بين الموضعين.'],
  S:['Écoute le S de « Sonne » [z], puis celui de « Bus » [s]. Pour [z], la voix vibre.', 'اسمع S في «Sonne» بصوت [z]، ثم في «Bus» بصوت [s]. يصاحب [z] اهتزاز في الصوت.'],
  T:['Le nom de la lettre est [teː]. Dans « Tisch », prononce seulement [t] avant le reste du mot.', 'اسم الحرف [teː]. في «Tisch» انطق [t] فقط قبل باقي الكلمة.'],
  U:['Écoute le [uː] long de « Uhr ». Arrondis les lèvres et tiens la voyelle.', 'اسمع [uː] الطويلة في «Uhr». دوّر الشفتين وأطل الصوت.'],
  V:['Compare « Vater » [f] et « Video » [v]. La même lettre peut représenter l’un de ces deux sons.', 'قارن «Vater» بصوت [f] و«Video» بصوت [v]. قد يدل الحرف نفسه على أحد الصوتين.'],
  W:['Le W de « Wasser » donne [v], comme dans le mot français « vélo ».', 'صوت W في «Wasser» هو [v]. ضع الشفة السفلى على الأسنان العليا مع اهتزاز الصوت.'],
  X:['Écoute le milieu de « Taxi ». La lettre X représente ici [ks], deux sons prononcés à la suite.', 'اسمع وسط «Taxi». يمثّل X هنا صوتين متتاليين [ks].'],
  Y:['Le nom de la lettre est « Ypsilon ». Dans « Handy », la lettre finale sonne [i], tandis que dans « Yoga », elle sonne [j].', 'اسم الحرف «Ypsilon». في آخر «Handy» يُنطق [i]، وفي بداية «Yoga» يُنطق [j].'],
  Z:['Au début de « Zeit », enchaîne [t] et [s] en un seul son [ts].', 'في بداية «Zeit» صِل [t] و[s] في صوت واحد [ts].'],
  Ä:['Dans « Käse », écoute le son de Ä. Il est proche du « è » français, ici plus long.', 'استمع إلى Ä في «Käse». يشبه [ɛ] في نطق شائع ويُمدّ في هذه الكلمة.'],
  Ö:['Pour Ö, arrondis tes lèvres et essaie le son de « schön ». Il ressemble au « eu » de « deux ».', 'لنطق Ö دوّر شفتيك وجرّب الصوت في «schön». حافظ على اللسان للأمام.'],
  Ü:['Pour Ü, mets la langue comme pour [i] et arrondis les lèvres sans reculer la langue. Écoute « Tür ».', 'لنطق Ü ضع اللسان كما في [i] ودوّر الشفتين من دون إرجاع اللسان. استمع إلى «Tür».'],
  ß:['Le signe ß se lit [s], comme dans « Straße ». Son nom est « Eszett ».', 'يُنطق ß مثل [s]، كما في «Straße». اسم هذا الحرف «Eszett».'],
  AU:['Dans « Haus », le son part de [a] et glisse vers [ʊ]. Prononce le groupe « au » dans une seule syllabe.', 'في «Haus» يبدأ الصوت من [a] وينتقل إلى [ʊ]. انطق «au» في مقطع واحد.'],
  EI:['Dans « mein », « ei » se prononce [aɪ]. Commence par [a] puis glisse vers [ɪ].', 'في «mein» تُنطق «ei» [aɪ]. ابدأ بـ [a] ثم انتقل إلى [ɪ].'],
  IE:['« Ie » se prononce généralement [iː], comme dans « Liebe ». Tiens le [i] sans ajouter de voyelle.', 'تُنطق «ie» عادة [iː]، مثل «Liebe». أطل [i] من دون إضافة حركة أخرى.'],
  EU:['Dans « heute », « eu » donne [ɔʏ]. Commence avec les lèvres rondes, puis avance la langue.', 'في «heute» تُنطق «eu» [ɔʏ]. ابدأ بشفتين مستديرتين ثم حرّك اللسان للأمام.'],
  SCH:['Les trois lettres de « sch » donnent un seul son [ʃ], comme le début de « Schule ».', 'تعطي حروف «sch» صوتًا واحدًا [ʃ]، مثل الشين في بداية «Schule».'],
  SP:['En début de mot, « sp » se prononce souvent [ʃp], comme dans « spielen ».', 'في أول الكلمة تُنطق «sp» غالبًا [ʃp]، كما في «spielen».'],
  ST:['En début de mot, « st » se prononce souvent [ʃt], comme dans « Stadt ».', 'في أول الكلمة تُنطق «st» غالبًا [ʃt]، كما في «Stadt».'],
  CH:['Compare « ich » [ç] et « Bach » [x]. Dans « ich », le son se forme plus en avant dans la bouche.', 'قارن «ich» [ç] بـ «Bach» [x]. في «ich» يتكوّن الصوت في موضع أقرب إلى مقدّمة الفم.']
};

const filmedLetterNotes = {
  A:[/ananas/iu,'A · Ananas','« Die Ananas » veut dire « l’ananas ». Écoute le premier A, puis répète les trois syllabes « A-na-nas ».', '«Die Ananas» تعني الأناناس. اسمع أوّل A ثم كرّر المقاطع الثلاثة «A-na-nas».'],
  B:[/banane/iu,'B · Banane','Dans « Banane », dis seulement [b] avant « a ». Puis répète « Ba-na-ne » en trois syllabes.', 'في «Banane» انطق [b] وحدها قبل «a». ثم كرّر «Ba-na-ne» في ثلاثة مقاطع.'],
  D:[/dose/iu,'D · Dose','« Die Dose » veut dire « la boîte ». Écoute bien le début [d] du mot, puis répète « Do-se ».', 'تعني «die Dose» العلبة. اسمع [d] في بداية الكلمة ثم كرّر «Do-se».']
};

function coachingStops(cues, dialogue, end, practice) {
  if(!cues.length)return [];
  if(dialogue.kind==='pronunciation'){
    const letter=dialogue.title;
    const note=letterNotes[letter]||letterNotes[letter.toUpperCase()]||[
      'Écoute d’abord le nom de la lettre. Puis répète le mot sous la vidéo et compare le premier son avec le nom de la lettre.',
      'استمع أوّلًا إلى اسم الحرف. ثم كرّر الكلمة أسفل الفيديو وقارن صوتها الأوّل باسم الحرف.'
    ];
    const cue=cues.find(row=>/^(?:und )?jetzt du\b|^wiederhole\b/iu.test(row[2]))||cues.find(row=>/^heute\b/iu.test(row[2]))||cues[0];
    const point={cue,at:Math.min(end??Infinity,cue[1]),word:letter,fr:note[0],ar:note[1]};
    const example=filmedLetterNotes[letter];
    const wordCue=example&&cues.find(row=>row[0]>point.at+6&&example[0].test(row[2]));
    return wordCue?[point,{cue:wordCue,at:wordCue[1],word:example[1],fr:example[2],ar:example[3]}]:[point];
  }
  const found=[];
  const used=new Set();
  const candidates=cues.map(cue=>({cue,index:dialogueNotes.findIndex(([pattern])=>pattern.test(cue[2]))}))
    .filter(candidate=>candidate.index>=0).sort((a,b)=>a.index-b.index||a.cue[0]-b.cue[0]);
  for(const {cue,index} of candidates) {
    const at=Math.min(end??Infinity,cue[1]);
    if(used.has(index)||found.some(stop=>Math.abs(stop.at-at)<6))continue;
    used.add(index);
    const note=dialogueNotes[index];
    found.push({cue,at,word:note[1],fr:note[2],ar:note[3]});
    if(found.length===2)break;
  }
  if(found.length)return found.sort((a,b)=>a.at-b.at);
  const cue=cues.toSorted((a,b)=>Math.min(b[2].length,90)-Math.min(a[2].length,90))[0];
  return [{cue,at:Math.min(end??Infinity,cue[1]),word:practice?.text,fr:practice?.fr,ar:practice?.ar,practice:true}];
}
