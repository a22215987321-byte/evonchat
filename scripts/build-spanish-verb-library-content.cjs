/*
 * Authored, sentence-specific content. This build-only script stores the reviewed
 * analyses and UTF-16 offsets in JSON; the application never guesses annotations.
 * Token DSL: surface~contextual Traditional Chinese meaning~part-of-speech.
 * v/s/c = indicative/subjunctive/imperative; f = nonfinite form.
 * Span token indexes are zero-based, inclusive at both ends in this author file.
 */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const cards = [];
const e = (translation, words, structures = [], note) => ({ translation, words, structures, note });
const st = (from, to, label, explanation, extra = {}) => ({ from, to, label, explanation, ...extra });
const card = (level, verbId, slug, title, meaning, note, examples) => cards.push({ level, verbId, slug, title, meaning, note, examples });

// A1: personal information, location, everyday needs and familiar activities.
card('A1','ser','identity','介紹身分與職業','是；介紹一個人的身分','ser 用來介紹身分或職業；職業前通常不加不定冠詞。',[
  e('我是老師。','Soy~是~v:ser:presente:yo profesor~老師~n .~句號~z'),
  e('露西亞是墨西哥人。','Lucía~露西亞，人名~x es~是~v:ser:presente:elEllaUsted mexicana~墨西哥人；陰性國籍形容詞~a .~句號~z'),
]);
card('A1','estar','location','說明人或物的位置','在；表示所在位置','estar＋地點表示人或物在哪裡。',[
  e('我在家。','Estoy~在~v:estar:presente:yo en~在~p casa~家~n .~句號~z'),
  e('鑰匙在桌上。','Las~這些；陰性複數定冠詞~d llaves~鑰匙~n están~在~v:estar:presente:ellosEllasUstedes sobre~在……上面~p la~這張；陰性單數定冠詞~d mesa~桌子~n .~句號~z'),
]);
card('A1','tener','possession','表達擁有','有；擁有某物','tener 的主詞是擁有者，後面接擁有的事物。',[
  e('我有一輛腳踏車。','Tengo~有~v:tener:presente:yo una~一輛~d bicicleta~腳踏車~n .~句號~z'),
  e('我姐姐有兩隻貓。','Mi~我的~d hermana~姐姐或妹妹；本句譯為姐姐~n tiene~有~v:tener:presente:elEllaUsted dos~兩~d gatos~貓~n .~句號~z'),
]);
card('A1','haber','existence','用 hay 表示存在','有；某處存在人或物','hay 是 haber 的非人稱存在用法；後面的名詞是複數時仍用 hay。',[
  e('廣場上有一家咖啡店。','Hay~有；非人稱存在用法~v:haber:presente:elEllaUsted una~一家~d cafetería~咖啡店~n en~在~p la~這個；陰性單數定冠詞~d plaza~廣場~n .~句號~z'),
  e('包包裡有三本書。','Hay~有；非人稱存在用法~v:haber:presente:elEllaUsted tres~三~d libros~書~n en~在……裡~p la~這個；陰性單數定冠詞~d bolsa~袋子；本句指包包~n .~句號~z'),
]);
card('A1','llamarse','name','介紹姓名','名叫；稱作','me、te 等代詞和動詞一起構成 llamarse，表示名叫。',[
  e('我叫安娜。','Me~與llamo搭配，指主詞我~r llamo~名叫~v:llamarse:presente:yo Ana~安娜，人名~x .~句號~z',[st(0,1,'llamarse','me llamo 是 llamarse 的第一人稱單數，表示「我叫」。',{lemma:'llamarse'})]),
  e('你叫巴勃羅。','Te~與llamas搭配，指主詞你~r llamas~名叫~v:llamarse:presente:tu Pablo~巴勃羅，人名~x .~句號~z',[st(0,1,'llamarse','te 和 llamas 的主詞都是 tú。',{lemma:'llamarse'})]),
]);
card('A1','vivir','residence','介紹居住地','住在','vivir en＋地點用來介紹居住地。',[
  e('我住在馬德里。','Vivo~居住~v:vivir:presente:yo en~在~p Madrid~馬德里，城市名~x .~句號~z'),
  e('我們住在海邊。','Vivimos~居住~v:vivir:presente:nosotros cerca~在附近~b del~de與el的縮合，接「海」~u mar~海~n .~句號~z',[st(1,3,'cerca de＋地點','cerca del mar 表示在海的附近；del＝de＋el。')]),
]);
card('A1','hablar','languages','介紹會說的語言','說；使用某種語言','hablar 後面可以直接接語言名稱。',[
  e('我說西班牙語。','Hablo~說~v:hablar:presente:yo español~西班牙語~n .~句號~z'),
  e('我的朋友們說中文。','Mis~我的；複數~d amigos~朋友們~n hablan~說~v:hablar:presente:ellosEllasUstedes chino~中文~n .~句號~z'),
]);
card('A1','estudiar','subjects','談學習科目','學習；念書','estudiar 後面可以直接接學習科目。',[
  e('我在學音樂。','Estudio~學習~v:estudiar:presente:yo música~音樂~n .~句號~z'),
  e('卡洛斯在大學念歷史。','Carlos~卡洛斯，人名~x estudia~學習~v:estudiar:presente:elEllaUsted historia~歷史~n en~在~p la~該；陰性單數定冠詞~d universidad~大學~n .~句號~z'),
]);
card('A1','trabajar','workplace','介紹工作地點','工作','trabajar en＋場所用來介紹在哪裡工作。',[
  e('我在一家醫院工作。','Trabajo~工作~v:trabajar:presente:yo en~在~p un~一家~d hospital~醫院~n .~句號~z'),
  e('我爸爸在家工作。','Mi~我的~d padre~爸爸~n trabaja~工作~v:trabajar:presente:elEllaUsted en~在~p casa~家~n .~句號~z'),
]);
card('A1','comer','food','談平常吃的食物','吃','用現在式介紹平常的飲食習慣。',[
  e('我每天吃水果。','Como~吃~v:comer:presente:yo fruta~水果~n todos~每一；與los_días合用~d los~這些；複數定冠詞~d días~日子；整組表示每天~n .~句號~z',[st(2,4,'todos los días','todos los días 是「每天」，用來說明習慣。')]),
  e('我們星期天吃米飯。','Comemos~吃~v:comer:presente:nosotros arroz~米飯~n los~每逢；與星期名稱合用~d domingos~星期天；複數表示每個星期天~n .~句號~z'),
]);
card('A1','beber','drinks','談飲料與飲水習慣','喝','beber 後面接所喝的飲品。',[
  e('我喝水。','Bebo~喝~v:beber:presente:yo agua~水~n .~句號~z'),
  e('艾蓮娜早餐喝茶。','Elena~艾蓮娜，人名~x bebe~喝~v:beber:presente:elEllaUsted té~茶~n en~在……時~p el~該；陽性單數定冠詞~d desayuno~早餐~n .~句號~z'),
]);
card('A1','querer','want-item','表達想要的東西','想要','querer＋名詞表示想要某樣東西。',[
  e('我想要一杯咖啡。','Quiero~想要~v:querer:presente:yo un~一杯~d café~咖啡~n .~句號~z'),
  e('孩子們想要冰淇淋。','Los~這些；陽性複數定冠詞~d niños~孩子們~n quieren~想要~v:querer:presente:ellosEllasUstedes helado~冰淇淋~n .~句號~z'),
]);
card('A1','poder','simple-ability','表達能不能做某事','能；可以','poder＋不定式表示能力或可能性；第二個動詞保持不定式。',[
  e('我今天可以去。','Puedo~可以~v:poder:presente:yo ir~去~f:ir:infinitivo hoy~今天~b .~句號~z',[st(0,1,'poder＋不定式','puedo 表示可以，ir 保持不定式。')]),
  e('我弟弟不能來。','Mi~我的~d hermano~哥哥或弟弟；本句譯為弟弟~n no~不~b puede~能夠~v:poder:presente:elEllaUsted venir~來~f:venir:infinitivo .~句號~z',[st(3,4,'poder＋不定式','puede venir 表示能來；no 否定整個意思。')]),
]);
card('A1','ir','destination','說明要去的地方','去；前往','ir a＋地點表示前往；a＋el 縮合成 al。',[
  e('我去市場。','Voy~去~v:ir:presente:yo al~a與el的縮合，表示前往~u mercado~市場~n .~句號~z',[st(0,2,'ir a＋地點','voy al mercado 表示我去市場，al＝a＋el。')]),
  e('我們坐公車去學校。','Vamos~去~v:ir:presente:nosotros a~到；前往~p la~這所；陰性單數定冠詞~d escuela~學校~n en~搭乘；引出交通方式~p autobús~公車~n .~句號~z'),
]);
card('A1','venir','origin','說明從哪裡來','來；朝說話者所在處移動','venir de＋地點表示從某處來。',[
  e('我從辦公室過來。','Vengo~來~v:venir:presente:yo de~從~p la~這間；陰性單數定冠詞~d oficina~辦公室~n .~句號~z'),
  e('安娜從公園過來。','Ana~安娜，人名~x viene~來~v:venir:presente:elEllaUsted del~de與el的縮合，表示從~u parque~公園~n .~句號~z'),
]);
card('A1','hacer','activities','談日常活動','做；從事活動','hacer 可以和運動、作業等名詞搭配。',[
  e('我星期一做運動。','Hago~做；從事~v:hacer:presente:yo deporte~運動~n los~每逢；與星期名稱合用~d lunes~星期一~n .~句號~z'),
  e('路易斯下午寫作業。','Luis~路易斯，人名~x hace~做；本句指寫~v:hacer:presente:elEllaUsted los~該；陽性複數定冠詞~d deberes~作業~n por~在；與la_tarde合用~p la~該；陰性單數定冠詞~d tarde~下午~n .~句號~z'),
]);
card('A1','gustar','likes','表達喜好','喜歡；使某人喜愛','gustar 的文法主詞是喜歡的事物；單數用 gusta，複數用 gustan。',[
  e('我喜歡音樂。','Me~對我而言；表示喜歡的人~r gusta~使人喜歡；主詞是音樂~v:gustar:presente:elEllaUsted la~該；陰性單數定冠詞~d música~音樂~n .~句號~z',[st(0,3,'me gusta＋單數名詞','música 是文法主詞，me 指喜歡音樂的人。')]),
  e('你喜歡蘋果。','Te~對你而言；表示喜歡的人~r gustan~使人喜歡；配合複數主詞~v:gustar:presente:ellosEllasUstedes las~該；陰性複數定冠詞~d manzanas~蘋果；複數~n .~句號~z',[st(0,3,'te gustan＋複數名詞','manzanas 是複數主詞，所以用 gustan。')]),
]);
card('A1','necesitar','needs','表達生活所需','需要','necesitar＋名詞表示需要的人、物或協助。',[
  e('我需要幫忙。','Necesito~需要~v:necesitar:presente:yo ayuda~幫助~n .~句號~z'),
  e('我們需要一張地圖。','Necesitamos~需要~v:necesitar:presente:nosotros un~一張~d mapa~地圖~n .~句號~z'),
]);
card('A1','comprar','shopping','談日常購物','買','comprar 後面接購買的物品，en 可引出購物場所。',[
  e('我在麵包店買麵包。','Compro~買~v:comprar:presente:yo pan~麵包~n en~在~p la~該；陰性單數定冠詞~d panadería~麵包店~n .~句號~z'),
  e('瑪麗亞買一件紅色襯衫。','María~瑪麗亞，人名~x compra~買~v:comprar:presente:elEllaUsted una~一件~d camisa~襯衫~n roja~紅色的；配合陰性名詞~a .~句號~z'),
]);
card('A1','levantarse','routine','介紹起床時間','起床；起身','levantarse 表示自己起床；反身代詞隨主詞改變。',[
  e('我七點起床。','Me~反身代詞，指我自己~r levanto~起床~v:levantarse:presente:yo a~在；引出時間~p las~用於鐘點前的陰性複數冠詞~d siete~七點~d .~句號~z',[st(0,1,'me levanto','me 與 levanto 組成 levantarse 的第一人稱單數。',{lemma:'levantarse'})]),
  e('我們每天早起。','Nos~反身代詞，指我們自己~r levantamos~起床~v:levantarse:presente:nosotros temprano~早~b todos~每一；與los_días合用~d los~該；陽性複數定冠詞~d días~日子；整組表示每天~n .~句號~z',[st(0,1,'nos levantamos','nos 與 levantamos 組成 levantarse 的第一人稱複數。',{lemma:'levantarse'})]),
]);

// A2: completed events, plans, everyday instructions and familiar descriptions.
card('A2','ser','past-identity','介紹過去某段時間的身分','曾是；回顧已結束的身分','以有明確界線的過去時段談身分，用簡單過去式；此處 fui 的原形是 ser。',[
  e('我去年是班長。','Fui~曾是~v:ser:preterito:yo delegado~代表；本句指班長~n de~的~p clase~班級~n el~該；陽性單數冠詞~d año~年~n pasado~去年的；修飾año~a .~句號~z'),
  e('安娜在那次旅行中當我們的導遊。','Ana~安娜，人名~x fue~曾是；本句指擔任~v:ser:preterito:elEllaUsted nuestra~我們的~d guía~導遊~n durante~在……期間~p el~那次；陽性單數定冠詞~d viaje~旅行~n .~句號~z'),
]);
card('A2','estar','progressive','描述正在進行的動作','正在；estar＋副動詞','estar＋副動詞表示正在進行；副動詞本身不是一般人稱時態。',[
  e('我正在圖書館念書。','Estoy~正在；進行結構的助動詞~v:estar:presente:yo estudiando~念書；副動詞~f:estudiar:gerundio en~在~p la~該；陰性單數定冠詞~d biblioteca~圖書館~n .~句號~z',[st(0,1,'estar＋副動詞','estoy estudiando 表示正在念書；estudiando 是副動詞。',{lemma:'estudiar'})]),
  e('孩子們正在廚房吃飯。','Los~這些；陽性複數定冠詞~d niños~孩子們~n están~正在；進行結構的助動詞~v:estar:presente:ellosEllasUstedes comiendo~吃；副動詞~f:comer:gerundio en~在~p la~該；陰性單數定冠詞~d cocina~廚房~n .~句號~z',[st(2,3,'estar＋副動詞','están comiendo 表示孩子們正在吃飯。',{lemma:'comer'})]),
]);
card('A2','tener','obligation','說明必須做的事','必須；tener que＋不定式','tener que＋不定式表達義務或實際需要。',[
  e('我明天必須工作。','Tengo~必須；與que搭配~v:tener:presente:yo que~連接tener與不定式，構成必須~k trabajar~工作~f:trabajar:infinitivo mañana~明天~b .~句號~z',[st(0,2,'tener que＋不定式','tengo que trabajar 表示我必須工作。')]),
  e('我們必須買車票。','Tenemos~必須；與que搭配~v:tener:presente:nosotros que~連接tener與不定式，構成必須~k comprar~買~f:comprar:infinitivo los~該；陽性複數定冠詞~d billetes~票；本句指車票~n .~句號~z',[st(0,2,'tener que＋不定式','tenemos que comprar 表示我們必須購買。')]),
]);
card('A2','haber','perfect-auxiliary','用 haber 組成現在完成式','助動詞；連接分詞表示已完成','haber 的現在式＋分詞構成現在完成式；分詞本身沒有獨立人稱。',[
  e('我今天吃了米飯。','Hoy~今天~b he~現在完成式的助動詞~v:haber:presente:yo comido~吃；分詞~f:comer:participio arroz~米飯~n .~句號~z',[st(1,2,'comer・直陳式現在完成式','he 是 haber 的現在式；comido 是 comer 的分詞；整組才是現在完成式。',{lemma:'comer',grammar:{moodId:'indicativo',tenseId:'perfecto',personId:'yo',number:'singular'}})]),
  e('我們這星期去過博物館。','Esta~這個~d semana~星期~n hemos~現在完成式的助動詞~v:haber:presente:nosotros visitado~參觀；分詞~f:visitar:participio el~該；陽性單數定冠詞~d museo~博物館~n .~句號~z',[st(2,3,'visitar・直陳式現在完成式','hemos visitado 是第一人稱複數的現在完成式；visitado 本身是分詞。',{lemma:'visitar',grammar:{moodId:'indicativo',tenseId:'perfecto',personId:'nosotros',number:'plural'}})]),
]);
card('A2','ir','near-future','表達計畫與近期安排','打算；ir a＋不定式','ir a＋不定式表示計畫或將來；不定式本身不是簡單未來式。',[
  e('我今晚打算念書。','Voy~打算；與a和不定式搭配~v:ir:presente:yo a~連接ir與不定式~p estudiar~念書~f:estudiar:infinitivo esta~今天這個~d noche~晚上~n .~句號~z',[st(0,2,'ir a＋不定式','voy a estudiar 表示計畫；voy 是現在式，estudiar 是不定式。',{lemma:'estudiar'})]),
  e('我們星期六打算煮飯。','Vamos~打算；與a和不定式搭配~v:ir:presente:nosotros a~連接ir與不定式~p cocinar~煮飯~f:cocinar:infinitivo el~即將到來的；用在星期前~d sábado~星期六~n .~句號~z',[st(0,2,'ir a＋不定式','vamos a cocinar 表示我們的計畫。',{lemma:'cocinar'})]),
]);
card('A2','venir','past-visit','談已發生的到訪','來過；敘述一次到訪','venir 的簡單過去式可敘述已結束的到訪。',[
  e('我昨天來這裡。','Ayer~昨天~b vine~來~v:venir:preterito:yo aquí~這裡~b .~句號~z'),
  e('我的表親們星期五來吃晚餐。','Mis~我的；複數~d primos~堂表兄弟姊妹；本句統稱表親~n vinieron~來~v:venir:preterito:ellosEllasUstedes a~為了；引出來訪目的~p cenar~吃晚餐~f:cenar:infinitivo el~該；星期前的冠詞~d viernes~星期五~n .~句號~z',[st(2,4,'venir a＋不定式','vinieron a cenar 表示他們來的目的是吃晚餐。')]),
]);
card('A2','querer','own-intention','表達自己想做的事','想做；querer＋不定式','兩個動作由同一個人做時，用 querer＋不定式。',[
  e('我想學西班牙語。','Quiero~想要~v:querer:presente:yo aprender~學習~f:aprender:infinitivo español~西班牙語~n .~句號~z',[st(0,1,'querer＋不定式','想要和學習的人都是我，所以 aprender 用不定式。')]),
  e('我們今年夏天想旅行。','Queremos~想要~v:querer:presente:nosotros viajar~旅行~f:viajar:infinitivo este~這個~d verano~夏天~n .~句號~z',[st(0,1,'querer＋不定式','想要和旅行的人都是我們。')]),
]);
card('A2','hacer','past-activity','敘述已完成的活動','做了；敘述一次經歷','hacer 的簡單過去式 hice、hizo 等使用不規則詞幹。',[
  e('我昨天做了一個蛋糕。','Ayer~昨天~b hice~做了~v:hacer:preterito:yo un~一個~d pastel~蛋糕~n .~句號~z'),
  e('我們星期天去了一趟郊遊。','Hicimos~做了；與excursión搭配表示去郊遊~v:hacer:preterito:nosotros una~一次~d excursión~郊遊~n el~該；星期前的冠詞~d domingo~星期天~n .~句號~z'),
]);
card('A2','comer','past-meal','敘述已結束的一餐','吃了；談過去的一餐','用明確的過去時間和簡單過去式，敘述已結束的一餐。',[
  e('我昨天在那家餐廳吃了魚。','Ayer~昨天~b comí~吃了~v:comer:preterito:yo pescado~魚肉~n en~在~p el~那家；陽性單數定冠詞~d restaurante~餐廳~n .~句號~z'),
  e('孩子們上星期六在公園吃了三明治。','Los~這些；陽性複數定冠詞~d niños~孩子們~n comieron~吃了~v:comer:preterito:ellosEllasUstedes bocadillos~三明治~n en~在~p el~該；陽性單數定冠詞~d parque~公園~n el~該；陽性單數定冠詞~d sábado~星期六~n pasado~上一個；修飾sábado~a .~句號~z'),
]);
card('A2','conocer','first-meeting','談初次認識某人','認識了；初次見面','conocer 的簡單過去式常表示初次認識；特定的人前用 a。',[
  e('我在學校認識了瑪塔。','Conocí~認識了~v:conocer:preterito:yo a~引出特定人物的直接受詞~p Marta~瑪塔，人名~x en~在~p la~該；陰性單數定冠詞~d escuela~學校~n .~句號~z'),
  e('我們昨天認識了新來的鄰居。','Ayer~昨天~b conocimos~認識了~v:conocer:preterito:nosotros al~a與el的縮合，a引出人物受詞~u nuevo~新來的~a vecino~鄰居~n .~句號~z'),
]);
card('A2','saber','knowledge-skill','區分知道資訊與會做','知道；會某項技能','saber＋名詞表示知道資訊；saber＋不定式表示學會的技能。',[
  e('我知道你的地址。','Sé~知道~v:saber:presente:yo tu~你的；無重音的所有格~d dirección~地址~n .~句號~z'),
  e('我妹妹會游泳。','Mi~我的~d hermana~姐姐或妹妹；本句譯為妹妹~n sabe~會；具備學到的技能~v:saber:presente:elEllaUsted nadar~游泳~f:nadar:infinitivo .~句號~z',[st(2,3,'saber＋不定式','sabe nadar 表示懂得怎麼游泳。')]),
]);
card('A2','pedir','ordering','在餐廳點餐','點；請店家提供','pedir 可表示向店家點餐，後面接想要的餐點。',[
  e('我點一份沙拉。','Pido~點；請店家提供~v:pedir:presente:yo una~一份~d ensalada~沙拉~n .~句號~z'),
  e('我們昨晚點了兩份披薩。','Anoche~昨晚~b pedimos~點了~v:pedir:preterito:nosotros dos~兩份~d pizzas~披薩~n .~句號~z'),
]);
card('A2','dar','giving','敘述贈送物品','給；送給','dar＋物品＋a＋接受者，表示把東西給某人。',[
  e('我送了一本書給安娜。','Di~給了；本句指贈送~v:dar:preterito:yo un~一本~d libro~書~n a~給；引出接受者~p Ana~安娜，人名~x .~句號~z'),
  e('老師給了我們一些地圖。','La~這位；陰性單數定冠詞~d profesora~女老師~n nos~給我們；間接受詞~r dio~給了~v:dar:preterito:elEllaUsted unos~一些~d mapas~地圖~n .~句號~z'),
]);
card('A2','decir','simple-instruction','用簡短命令請對方說話','說；請對方說出','對 tú 的肯定命令式是 di；不要與 dar 的過去式 di 混淆。',[
  e('請說出你的名字。','Di~說出；對tú的肯定命令~c:decir:afirmativo:tu tu~你的~d nombre~名字~n ,~逗號~z por~與favor構成請~p favor~與por構成禮貌用語~n .~句號~z',[st(4,5,'por favor','por favor 是固定禮貌用語「請」。')]),
  e('請說實話。','Di~說出；對tú的肯定命令~c:decir:afirmativo:tu la~該；陰性單數定冠詞~d verdad~實話；真相~n .~句號~z'),
]);
card('A2','poner','placing','描述放置物品','放；擺放','poner＋物品＋地點，說明把東西放在哪裡。',[
  e('我把杯子放在桌上。','Pongo~放~v:poner:presente:yo los~這些；陽性複數定冠詞~d vasos~玻璃杯~n sobre~在……上面~p la~該；陰性單數定冠詞~d mesa~桌子~n .~句號~z'),
  e('安娜昨天把書放進包包裡。','Ayer~昨天~b Ana~安娜，人名~x puso~放了~v:poner:preterito:elEllaUsted los~這些；陽性複數定冠詞~d libros~書~n en~在……裡~p la~該；陰性單數定冠詞~d bolsa~包包~n .~句號~z'),
]);
card('A2','salir','outings','談外出與出發時間','外出；離開某處','salir 可表示外出，salir de＋場所表示從那裡離開。',[
  e('我們昨天和朋友出去了。','Ayer~昨天~b salimos~外出了~v:salir:preterito:nosotros con~和~p amigos~朋友~n .~句號~z'),
  e('火車從馬德里出發。','El~這班；陽性單數定冠詞~d tren~火車~n sale~出發~v:salir:presente:elEllaUsted de~從~p Madrid~馬德里~x .~句號~z'),
]);
card('A2','volver','return','描述返回某處','回去；回來','volver a＋地點表示返回；後面是地點，不是不定式。',[
  e('我六點回家。','Vuelvo~回去~v:volver:presente:yo a~到；引出目的地~p casa~家~n a~在；引出時間~p las~鐘點前的陰性複數冠詞~d seis~六點~d .~句號~z'),
  e('我們昨天下午回到了旅館。','Ayer~昨天~b volvimos~返回了~v:volver:preterito:nosotros al~a與el的縮合，表示回到~u hotel~旅館~n por~在；與la_tarde合用~p la~該；陰性單數定冠詞~d tarde~下午~n .~句號~z'),
]);
card('A2','irse','departure','用 irse 表示離開','離開；著重出發或離去','irse 是代詞動詞，強調離開；不要把代詞省略成相同的 ir 用法。',[
  e('我現在要走了。','Me~與voy構成irse，指主詞我~r voy~離開~v:irse:presente:yo ahora~現在~b .~句號~z',[st(0,1,'irse','me voy 表示我要離開，和 ir a＋目的地的焦點不同。',{lemma:'irse'})]),
  e('我們昨晚十點就離開了。','Anoche~昨晚~b nos~與fuimos構成irse，指我們~r fuimos~離開了~v:irse:preterito:nosotros a~在；引出時間~p las~鐘點前的陰性複數冠詞~d diez~十點~d .~句號~z',[st(1,2,'irse','nos fuimos 是 irse 的第一人稱複數簡單過去式。',{lemma:'irse'})]),
]);
card('A2','acostarse','bedtime','談上床睡覺的習慣','上床睡覺','acostarse 的代詞要配合主詞，現在式部分人稱有 o→ue 的變化。',[
  e('我星期天很早就上床睡覺。','Me~反身代詞，指我自己~r acuesto~上床睡覺~v:acostarse:presente:yo temprano~早~b los~每逢；與星期名稱合用~d domingos~星期天~n .~句號~z',[st(0,1,'acostarse','me acuesto 表示我自己上床睡覺。',{lemma:'acostarse'})]),
  e('孩子們九點上床睡覺。','Los~這些；陽性複數定冠詞~d niños~孩子們~n se~反身代詞，指孩子們自己~r acuestan~上床睡覺~v:acostarse:presente:ellosEllasUstedes a~在；引出時間~p las~鐘點前的陰性複數冠詞~d nueve~九點~d .~句號~z',[st(2,3,'acostarse','se acuestan 的 se 配合第三人稱複數主詞。',{lemma:'acostarse'})]),
]);
card('A2','cerrar','result-state','理解 cerrado 表示關閉狀態','關閉；cerrado 作形容詞','cerrado 在 estar 後描述狀態時作形容詞，配合名詞的性數，不是過去時態。',[
  e('門是關著的。','La~這扇；陰性單數定冠詞~d puerta~門~n está~處於某種狀態~v:estar:presente:elEllaUsted cerrada~關著的；源自cerrar的陰性形容詞~a:cerrar:participio .~句號~z',[st(2,3,'estar＋分詞形容詞','cerrada 描述 puerta 的狀態，配合陰性單數；不是 haber＋分詞的複合時態。',{lemma:'cerrar'})]),
  e('商店今天都關著。','Las~這些；陰性複數定冠詞~d tiendas~商店~n están~處於某種狀態~v:estar:presente:ellosEllasUstedes cerradas~關著的；源自cerrar的陰性複數形容詞~a:cerrar:participio hoy~今天~b .~句號~z',[st(2,3,'estar＋分詞形容詞','cerradas 配合 tiendas 的陰性複數，描述關門的狀態。',{lemma:'cerrar'})]),
]);

// B1: wishes, advice, supported opinions and connected accounts of experience.
card('B1','querer','wish-other','希望另一個人做某事','希望；querer que＋虛擬式','想要的人與執行動作的人不同時，用 querer que＋虛擬式。',[
  e('我希望你明天來。','Quiero~想要；希望~v:querer:presente:yo que~連詞，引出希望的內容；不需單獨直譯~k vengas~來~s:venir:presente:tu mañana~明天~b .~句號~z',[st(0,2,'querer que＋虛擬式','這裡用 querer que＋虛擬式，表達希望另一個人做某事。')]),
  e('我們希望孩子們多讀一點書。','Queremos~希望~v:querer:presente:nosotros que~引出希望的內容~k los~這些；陽性複數定冠詞~d niños~孩子們~n lean~閱讀~s:leer:presente:ellosEllasUstedes más~更多~b .~句號~z',[st(0,4,'querer que＋虛擬式','我們希望孩子們做某事，因此 lean 用虛擬式。')]),
]);
card('B1','esperar','hope','表達對未來的期望','希望；esperar que＋虛擬式','esperar que＋虛擬式表達期待，從句不是已確認的事實。',[
  e('我希望你旅途愉快。','Espero~希望~v:esperar:presente:yo que~引出期望的內容~k tengas~有；本句與viaje搭配~s:tener:presente:tu buen~好的；bueno在陽性單數名詞前的形式~a viaje~旅程~n .~句號~z',[st(0,2,'esperar que＋虛擬式','tengas 用虛擬式，表示對對方旅程的祝願。')]),
  e('我們希望公車很快就到。','Esperamos~希望~v:esperar:presente:nosotros que~引出期望的內容~k el~這班；陽性單數定冠詞~d autobús~公車~n llegue~抵達~s:llegar:presente:elEllaUsted pronto~很快~b .~句號~z',[st(0,4,'esperar que＋虛擬式','公車抵達是期望的事件，所以用 llegue。')]),
]);
card('B1','recomendar','advice','建議別人採取行動','建議；recomendar que＋虛擬式','向另一個人提出建議時，可用 recomendar que＋虛擬式。',[
  e('我建議你多休息。','Te~向你；間接受詞~r recomiendo~建議~v:recomendar:presente:yo que~引出建議的內容~k descanses~休息~s:descansar:presente:tu más~更多~b .~句號~z',[st(1,3,'recomendar que＋虛擬式','建議由對方執行，所以 descanses 用虛擬式。')]),
  e('導遊建議我們去參觀市場。','La~這位；陰性單數定冠詞~d guía~導遊~n recomienda~建議~v:recomendar:presente:elEllaUsted que~引出建議的內容~k visitemos~參觀~s:visitar:presente:nosotros el~該；陽性單數定冠詞~d mercado~市場~n .~句號~z',[st(2,4,'recomendar que＋虛擬式','導遊提出建議，visitemos 的主詞是我們。')]),
]);
card('B1','pedir','request-action','請別人做一件事','請求；pedir que＋虛擬式','pedir que＋虛擬式提出請求；間接受詞可指出請求的對象。',[
  e('我請你關上門。','Te~向你；請求的對象~r pido~請求~v:pedir:presente:yo que~引出請求的內容~k cierres~關上~s:cerrar:presente:tu la~這扇；陰性單數定冠詞~d puerta~門~n .~句號~z',[st(1,3,'pedir que＋虛擬式','我請對方做事，cierres 的主詞是 tú。')]),
  e('老師請我們小聲說話。','La~這位；陰性單數定冠詞~d profesora~女老師~n pide~請求~v:pedir:presente:elEllaUsted que~引出請求的內容~k hablemos~說話~s:hablar:presente:nosotros bajo~小聲地~b .~句號~z',[st(2,4,'pedir que＋虛擬式','hablemos 是第一人稱複數虛擬式，表達老師的請求。')]),
]);
card('B1','decir','attached-pronouns','辨識命令式附著代詞','告訴；肯定命令式與雙代詞','肯定命令式的代詞接在動詞後；dímelo 的重音符號保留原來的重讀位置。',[
  e('現在就告訴我。','Dímelo~把這件事告訴我；di＋me＋lo~c:decir:afirmativo:tu ahora~現在~b .~句號~z',[st(0,0,'di＋me＋lo','di 是 decir 對 tú 的肯定命令；me 指告訴我，lo 指那件事；合寫為 dímelo。',{lemma:'decir'})]),
  e('請親口告訴他。','Díselo~把這件事告訴他；di＋se＋lo~c:decir:afirmativo:tu en~以；與persona構成固定搭配~p persona~本人；此處表示當面~n .~句號~z',[st(0,0,'di＋se＋lo','se 是間接受詞 le 在 lo 前的替代形式，本句指他；lo 指要說的事情。',{lemma:'decir'}),st(1,2,'en persona','en persona 表示本人到場、親自或當面。')]),
]);
card('B1','creer','supported-opinion','表達並說明看法','認為；creer que＋直陳式','肯定的 creer que 通常用直陳式陳述自己的看法。',[
  e('我覺得這條路比較安全。','Creo~認為~v:creer:presente:yo que~引出所認為的內容~k este~這條~d camino~道路~n es~是~v:ser:presente:elEllaUsted más~更~b seguro~安全的~a .~句號~z',[st(0,4,'creer que＋直陳式','此句肯定地表達看法，所以用直陳式 es。')]),
  e('我們認為博物館值得一看，因為它介紹了這座城市的歷史。','Creemos~認為~v:creer:presente:nosotros que~引出所認為的內容~k el~這座；陽性單數定冠詞~d museo~博物館~n es~是~v:ser:presente:elEllaUsted interesante~有趣的；本句譯為值得一看~a porque~因為~k explica~介紹；解說~v:explicar:presente:elEllaUsted la~該；陰性單數定冠詞~d historia~歷史~n de~的~p la~這座；陰性單數定冠詞~d ciudad~城市~n .~句號~z',[st(0,5,'creer que＋直陳式','es 陳述看法；porque 引出支持這個看法的理由。')]),
]);
card('B1','pensar','considered-opinion','說明想法與理由','認為；pensar que＋直陳式','pensar que 可引出自己的判斷，再用 porque 說明理由。',[
  e('我認為火車比較方便，因為它比較早到。','Pienso~認為~v:pensar:presente:yo que~引出想法~k el~該；陽性單數定冠詞~d tren~火車~n es~是~v:ser:presente:elEllaUsted más~更~b cómodo~方便舒適的~a porque~因為~k llega~抵達~v:llegar:presente:elEllaUsted antes~更早~b .~句號~z'),
  e('我們認為這門課很有用，因為我們每天都在練習。','Pensamos~認為~v:pensar:presente:nosotros que~引出想法~k el~這門；陽性單數定冠詞~d curso~課程~n es~是~v:ser:presente:elEllaUsted útil~有用的~a porque~因為~k practicamos~練習~v:practicar:presente:nosotros cada~每一~d día~天~n .~句號~z'),
]);
card('B1','parecer','impression','表達印象與推測','似乎；parecer que＋直陳式','parece que 表示根據觀察得到的印象，從句用直陳式。',[
  e('看來餐廳今天沒有營業。','Parece~似乎；看來~v:parecer:presente:elEllaUsted que~引出觀察所得的印象~k el~這家；陽性單數定冠詞~d restaurante~餐廳~n está~處於某種狀態~v:estar:presente:elEllaUsted cerrado~關著的；本句指沒有營業~a:cerrar:participio hoy~今天~b .~句號~z',[st(0,5,'parece que＋直陳式','parece que 引出印象；cerrado 是描述狀態的形容詞。')]),
  e('看來孩子們已經到了。','Parece~似乎；看來~v:parecer:presente:elEllaUsted que~引出觀察所得的印象~k los~這些；陽性複數定冠詞~d niños~孩子們~n ya~已經~b han~現在完成式的助動詞~v:haber:presente:ellosEllasUstedes llegado~抵達；分詞~f:llegar:participio .~句號~z',[st(5,6,'llegar・直陳式現在完成式','han llegado 整組是第三人稱複數現在完成式。',{lemma:'llegar',grammar:{moodId:'indicativo',tenseId:'perfecto',personId:'ellosEllasUstedes',number:'plural'}})]),
]);
card('B1','haber','past-existence','描述過去的環境與事件','有；過去的非人稱存在用法','había 描述背景；hubo 敘述已結束的發生事件；兩者都不隨後面的複數名詞變成複數。',[
  e('以前我家那條街上有三家商店。','Antes~以前~b había~有；非人稱存在用法~v:haber:imperfecto:elEllaUsted tres~三家~d tiendas~商店~n en~在~p mi~我的~d calle~街道~n .~句號~z'),
  e('昨晚廣場上有一場音樂會。','Anoche~昨晚~b hubo~有；發生了，非人稱用法~v:haber:preterito:elEllaUsted un~一場~d concierto~音樂會~n en~在~p la~該；陰性單數定冠詞~d plaza~廣場~n .~句號~z'),
]);
card('B1','ser','past-background','在回憶中描述人與地方','以前是；描述過去背景','未完成過去式 era 等用來描寫過去背景，不特別指出結束界線。',[
  e('小時候，我很害羞。','Cuando~當……的時候~k era~是；描述兒時背景~v:ser:imperfecto:yo niño~小孩~n ,~逗號~z era~是；描述當時性格~v:ser:imperfecto:yo muy~很~b tímido~害羞的~a .~句號~z'),
  e('我讀書的那時候，這個村莊很安靜。','El~這個；陽性單數定冠詞~d pueblo~村莊~n era~是；描述過去背景~v:ser:imperfecto:elEllaUsted tranquilo~安靜的~a cuando~當……的時候~k yo~我；明示主詞~r estudiaba~念書；描述當時情況~v:estudiar:imperfecto:yo allí~那裡~b .~句號~z'),
]);
card('B1','estar','past-setting','交代故事中的位置與狀態','當時在；描述過去狀態','用 estaba 等未完成過去式交代背景，再以簡單過去式敘述發生的事件。',[
  e('你來的時候，我正在廚房。','Estaba~當時在~v:estar:imperfecto:yo en~在~p la~該；陰性單數定冠詞~d cocina~廚房~n cuando~當……的時候~k llegaste~抵達了~v:llegar:preterito:tu .~句號~z'),
  e('我們很累，所以回家了。','Estábamos~處於某種狀態~v:estar:imperfecto:nosotros cansados~疲倦的~a ,~逗號~z por~與eso構成因此~p eso~那件事；此處指前述原因~r volvimos~回去了~v:volver:preterito:nosotros a~到~p casa~家~n .~句號~z',[st(3,4,'por eso','por eso 表示因此，引出前述狀態所造成的結果。')]),
]);
card('B1','tener','past-circumstance','回顧過去的生活情況','當時有；描述過去情況','tenía 等未完成過去式可介紹敘事背景或過去一段時期的擁有情況。',[
  e('住在那個村子時，我有一輛舊腳踏車。','Tenía~當時有~v:tener:imperfecto:yo una~一輛~d bicicleta~腳踏車~n vieja~舊的~a cuando~當……的時候~k vivía~居住~v:vivir:imperfecto:yo en~在~p el~那個；陽性單數定冠詞~d pueblo~村莊~n .~句號~z'),
  e('以前我們時間比較多，所以每天都會一起做飯。','Antes~以前~b teníamos~有~v:tener:imperfecto:nosotros más~更多的~d tiempo~時間~n y~而且；連接相關敘述~k cocinábamos~做飯；過去的習慣~v:cocinar:imperfecto:nosotros juntos~一起；與複數主詞我們配合的形容詞~a cada~每一~d día~天~n .~句號~z'),
]);
card('B1','hacer','weather-narrative','在敘事中交代天氣','天氣……；hacer 的非人稱用法','hacer 表示天氣時使用第三人稱單數；hacía 交代當時的天氣背景。',[
  e('我們出門時天氣很冷。','Hacía~天氣是；非人稱天氣用法~v:hacer:imperfecto:elEllaUsted frío~寒冷~n cuando~當……的時候~k salimos~出門了~v:salir:preterito:nosotros de~從~p casa~家~n .~句號~z'),
  e('天氣很好，所以我們去了海灘。','Hacía~天氣是；非人稱天氣用法~v:hacer:imperfecto:elEllaUsted buen~好的~a tiempo~天氣~n ,~逗號~z por~與eso構成因此~p eso~那件事；此處指天氣好~r fuimos~去了~v:ir:preterito:nosotros a~到~p la~該；陰性單數定冠詞~d playa~海灘~n .~句號~z',[st(0,2,'hacer＋天氣表達','hacía buen tiempo 描述背景；fuimos a la playa 中 fuimos 的原形是 ir。')]),
]);
card('B1','ir','past-habit','談過去反覆進行的活動','以前常去；過去的習慣','iba、íbamos 等未完成過去式用來描述過去反覆的活動。',[
  e('住在馬德里時，我每個星期六都去市場。','Iba~以前常去~v:ir:imperfecto:yo al~a與el的縮合，表示前往~u mercado~市場~n cada~每個~d sábado~星期六~n cuando~當……的時候~k vivía~居住~v:vivir:imperfecto:yo en~在~p Madrid~馬德里~x .~句號~z'),
  e('以前我們走路去學校，因為我們住得很近。','Antes~以前~b íbamos~常去~v:ir:imperfecto:nosotros a~到~p la~該；陰性單數定冠詞~d escuela~學校~n a~以；與pie構成步行~p pie~腳；此處為固定搭配~n porque~因為~k vivíamos~居住~v:vivir:imperfecto:nosotros cerca~附近~b .~句號~z',[st(5,6,'a pie','a pie 表示步行，不是一般的身體部位描述。')]),
]);
card('B1','venir','future-commitment','承諾之後會來','將會來；簡單未來式','venir 的簡單未來式使用 vendr- 詞幹，可表達承諾或確定的安排。',[
  e('我明天會來幫你。','Vendré~將會來~v:venir:futuro:yo mañana~明天~b para~為了；引出目的~p ayudarte~幫助你；ayudar＋te~f:ayudar:infinitivo .~句號~z',[st(2,3,'para＋不定式','para ayudarte 表示前來的目的；te 附著在不定式 ayudar 後。')]),
  e('我們會帶著地圖來，就可以一起規劃路線。','Vendremos~將會來~v:venir:futuro:nosotros con~帶著~p los~這些；陽性複數定冠詞~d mapas~地圖~n y~而且；連接兩個安排~k podremos~將能夠~v:poder:futuro:nosotros preparar~規劃；準備~f:preparar:infinitivo la~該；陰性單數定冠詞~d ruta~路線~n juntos~一起；與複數主詞我們配合的形容詞~a .~句號~z',[st(5,6,'poder＋不定式','podremos 是未來式，preparar 仍是不定式。')]),
]);
card('B1','poder','polite-request','用條件式禮貌請求','能否；podría／podrías＋不定式','poder 的條件式可以緩和請求語氣；並非一定要有條件子句。',[
  e('你能再說一次地址嗎？','¿~問句起始符號~z Podrías~能否；禮貌請求~v:poder:condicional:tu repetir~重複；再說一次~f:repetir:infinitivo la~該；陰性單數定冠詞~d dirección~地址~n ?~問句結束符號~z',[st(1,2,'poder・條件式＋不定式','podrías 對 tú 提出禮貌請求，repetir 保持不定式。')]),
  e('您可以開窗嗎？這裡很熱。','¿~問句起始符號~z Podría~能否；對usted的禮貌請求~v:poder:condicional:elEllaUsted abrir~打開~f:abrir:infinitivo la~這扇；陰性單數定冠詞~d ventana~窗戶~n ?~問句結束符號~z Hace~天氣是；非人稱用法~v:hacer:presente:elEllaUsted calor~炎熱~n aquí~這裡~b .~句號~z',[st(1,2,'poder・條件式＋不定式','此句以 usted 為對象，podría 使用文法第三人稱單數。')]),
]);
card('B1','deber','advice-conditional','用條件式提出建議','應該；debería＋不定式','debería 等條件式可提出較委婉的建議。',[
  e('你應該先查時刻表，因為星期天火車班次較少。','Deberías~應該；較委婉的建議~v:deber:condicional:tu consultar~查詢~f:consultar:infinitivo el~該；陽性單數定冠詞~d horario~時刻表~n porque~因為~k los~每逢；星期前的複數冠詞~d domingos~星期天~n hay~有；非人稱存在用法~v:haber:presente:elEllaUsted menos~較少的~d trenes~火車；本句指班次~n .~句號~z',[st(0,1,'deber・條件式＋不定式','deberías consultar 提出建議；hay 說明班次的存在情況。')]),
  e('我們應該早點出發，以免上班遲到。','Deberíamos~應該；提出共同建議~v:deber:condicional:nosotros salir~出發~f:salir:infinitivo antes~更早~b para~為了~p no~不~b llegar~抵達~f:llegar:infinitivo tarde~遲；晚~b al~a與el的縮合，表示到~u trabajo~工作地點~n .~句號~z',[st(0,1,'deber・條件式＋不定式','deberíamos salir 表示我們最好出發。'),st(3,8,'para no＋不定式','para no llegar tarde al trabajo 表示避免上班遲到的目的。')]),
]);
card('B1','seguir','continuing','表達動作持續進行','繼續；seguir＋副動詞','seguir＋副動詞表示先前已開始的動作仍然持續。',[
  e('我還在同一所學校學西班牙語。','Sigo~仍然；繼續~v:seguir:presente:yo estudiando~學習；副動詞~f:estudiar:gerundio español~西班牙語~n en~在~p la~該；陰性單數定冠詞~d misma~同一個的~a escuela~學校~n .~句號~z',[st(0,1,'seguir＋副動詞','sigo estudiando 表示學習這件事持續進行。')]),
  e('雖然下著雨，我們仍繼續走向車站。','Seguimos~繼續~v:seguir:presente:nosotros caminando~走路；副動詞~f:caminar:gerundio hacia~朝向~p la~該；陰性單數定冠詞~d estación~車站~n aunque~雖然；引出已知事實~k llueve~下雨；非人稱天氣動詞~v:llover:presente:elEllaUsted .~句號~z',[st(0,1,'seguir＋副動詞','seguimos caminando 表示繼續走；aunque llueve 以直陳式陳述實際天氣。')]),
]);
card('B1','volver','repeat-action','說明某個動作再次發生','再次；volver a＋不定式','volver a＋不定式表示再做一次；不同於 volver a＋地點的返回。',[
  e('我再讀了一次信，因為有一句話我看不懂。','Volví~再次；與a及不定式搭配~v:volver:preterito:yo a~連接volver與不定式~p leer~閱讀~f:leer:infinitivo la~這封；陰性單數定冠詞~d carta~信~n porque~因為~k no~不~b entendía~理解；當時的狀態~v:entender:imperfecto:yo una~一個~d frase~句子~n .~句號~z',[st(0,2,'volver a＋不定式','volví a leer 表示又讀了一次；leer 仍是不定式。')]),
  e('路易斯不在家，所以我明天會再打電話。','Luis~路易斯，人名~x no~不~b está~在~v:estar:presente:elEllaUsted en~在~p casa~家~n ,~逗號~z así~這樣；與que構成所以~b que~與así構成所以~k volveré~將會再次~v:volver:futuro:yo a~連接volver與不定式~p llamar~打電話~f:llamar:infinitivo mañana~明天~b .~句號~z',[st(6,7,'así que','así que 引出前面情況的結果或後續安排。'),st(8,10,'volver a＋不定式','volveré a llamar 表示將再打一次電話。')]),
]);
card('B1','dejar','stop-action','描述停止某個習慣或活動','不再；dejar de＋不定式','dejar de＋不定式表示停止做某事，後面的動詞保持不定式。',[
  e('我去年不再喝咖啡了，現在睡得比較好。','Dejé~停止；不再~v:dejar:preterito:yo de~連接dejar與不定式~p beber~喝~f:beber:infinitivo café~咖啡~n el~該；陽性單數定冠詞~d año~年~n pasado~上一個；修飾año~a y~而且~k ahora~現在~b duermo~睡覺~v:dormir:presente:yo mejor~更好~b .~句號~z',[st(0,2,'dejar de＋不定式','dejé de beber 表示已停止喝；beber 本身是不定式。')]),
  e('下起雨來的時候，孩子們就不再玩了。','Los~這些；陽性複數定冠詞~d niños~孩子們~n dejaron~停止~v:dejar:preterito:ellosEllasUstedes de~連接dejar與不定式~p jugar~玩耍~f:jugar:infinitivo cuando~當……的時候~k empezó~開始~v:empezar:preterito:elEllaUsted a~連接empezar與不定式~p llover~下雨~f:llover:infinitivo .~句號~z',[st(2,4,'dejar de＋不定式','dejaron de jugar 表示停止玩耍。'),st(6,8,'empezar a＋不定式','empezó a llover 表示開始下雨；llover 是非人稱動詞的不定式。')]),
]);

const meanings = {
  ser:'是；身分與特徵',estar:'在；處於某種狀態',tener:'有；擁有',haber:'有；存在；複合時態助動詞',llamarse:'名叫',vivir:'居住；生活',hablar:'說話',estudiar:'學習；念書',trabajar:'工作',comer:'吃',beber:'喝',querer:'想要；希望',poder:'能；可以',ir:'去；前往',venir:'來',hacer:'做；天氣表達',gustar:'使人喜歡',necesitar:'需要',comprar:'購買',levantarse:'起床；起身',conocer:'認識；熟悉',saber:'知道；會',pedir:'請求；點餐',dar:'給',decir:'說；告訴',poner:'放；擺放',salir:'外出；離開',volver:'返回；再次',irse:'離開；離去',acostarse:'上床睡覺',cerrar:'關閉',esperar:'希望；等待',recomendar:'建議；推薦',creer:'相信；認為',pensar:'想；認為',parecer:'似乎；看來',deber:'應該；負有義務',seguir:'繼續；跟隨',dejar:'留下；停止',visitar:'參觀；拜訪',cocinar:'煮飯；烹調',cenar:'吃晚餐',aprender:'學習',viajar:'旅行',nadar:'游泳',leer:'閱讀',llegar:'抵達',descansar:'休息',explicar:'解說；介紹',practicar:'練習',ayudar:'幫助',preparar:'準備',repetir:'重複',abrir:'打開',consultar:'查詢；諮詢',caminar:'步行',llover:'下雨',entender:'理解',llamar:'打電話；呼叫',dormir:'睡覺',jugar:'玩耍',empezar:'開始',
};
const pos = {v:'動詞',s:'動詞',c:'動詞',f:'動詞',n:'名詞',d:'限定詞',r:'代詞',a:'形容詞',b:'副詞',k:'連詞',p:'介系詞',x:'專有名詞',u:'縮合詞',z:'標點符號'};
const persons = new Set(['yo','tu','elEllaUsted','nosotros','vosotros','ellosEllasUstedes','usted','ustedes']);
const number = personId => ['nosotros','vosotros','ellosEllasUstedes','ustedes'].includes(personId) ? 'plural' : 'singular';
const PCIC = {
  A1:'https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_a1-a2.htm',
  A2:'https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_a1-a2.htm',
  B1:'https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_b1-b2.htm',
};
const contractionParts = (token) => {
  const prefix = token.surface.toLowerCase() === 'al' ? 'a' : 'de';
  // The el morpheme is represented by the final l in the fused surface.
  return [
    {start:token.start,end:token.end-1,surface:token.surface.slice(0,-1),normalized:prefix,meaning:prefix==='a'?'介系詞a；依本句表示到達方向或引出人物受詞':'介系詞de；依本句表示來源或從屬關係',pos:'介系詞'},
    {start:token.end-1,end:token.end,surface:token.surface.slice(-1),normalized:'el',meaning:'陽性單數定冠詞el；縮合後只呈現l',pos:'限定詞'},
  ];
};
const attachedParts = (token) => {
  if (/^d[íi](me|se)lo$/i.test(token.surface)) return [
    {start:token.start,end:token.start+2,surface:token.surface.slice(0,2),normalized:'di',meaning:'說；decir對tú的肯定命令式',pos:'動詞',lemma:'decir',grammar:{...token.grammar}},
    {start:token.start+2,end:token.start+4,surface:token.surface.slice(2,4),normalized:token.surface.slice(2,4),meaning:/melo$/i.test(token.surface)?'向我；間接受詞':'向他；le在lo前改為se；間接受詞',pos:'代詞'},
    {start:token.start+4,end:token.end,surface:token.surface.slice(4),normalized:'lo',meaning:'那件事；直接受詞',pos:'代詞'},
  ];
  if (token.surface === 'ayudarte') return [
    {start:token.start,end:token.end-2,surface:'ayudar',normalized:'ayudar',meaning:'幫助；不定式',pos:'動詞',lemma:'ayudar',grammar:{...token.grammar}},
    {start:token.end-2,end:token.end,surface:'te',normalized:'te',meaning:'你；幫助的對象，直接受詞',pos:'代詞'},
  ];
  return null;
};

const EXAMPLES = [];
const USAGES = cards.map(c => {
  const usageId = `${c.level.toLowerCase()}-${c.verbId}-${c.slug}`;
  const exampleIds = c.examples.map((draft, index) => {
    const id = `${usageId}-${index+1}`;
    let text = '';
    const tokens = draft.words.normalize('NFC').split(/\s+/).map(spec => {
      const [surface, meaning, code] = spec.split('~');
      if (!surface || !meaning || !code) throw new Error(`Invalid token ${spec} in ${id}`);
      const [kind, lemma, tenseId, personId] = code.split(':');
      if (!pos[kind]) throw new Error(`Unknown part of speech ${code}`);
      const space = text.length && !/^[.,?!:;]$/.test(surface) && !/[¿¡]$/.test(text) ? ' ' : '';
      text += space;
      const start = text.length;
      text += surface;
      const token = {start,end:text.length,surface,meaning:meaning.replaceAll('_',' '),pos:pos[kind]};
      if (lemma) token.lemma = lemma;
      if ('vsc'.includes(kind)) {
        if (!persons.has(personId)) throw new Error(`Missing person in ${spec}`);
        token.grammar = {moodId:{v:'indicativo',s:'subjuntivo',c:'imperativo'}[kind],tenseId,personId,number:number(personId)};
      } else if (kind === 'f') token.grammar = {moodId:'impersonal',tenseId,nonfinite:tenseId};
      else if (kind === 'a' && lemma) token.derivation = {lemma,form:'participio',use:'adjetivo'};
      if (lemma === c.verbId) token.target = true;
      if (kind === 'u') token.parts = contractionParts(token);
      const parts = attachedParts(token);
      if (parts) token.parts = parts;
      if (lemma === 'haber' && /^(hay|había|hubo)$/i.test(surface)) token.grammar.impersonal = true;
      if (lemma === 'hacer' && /^(hace|hacía)$/i.test(surface) && /(?:frío|calor|tiempo)~/.test(draft.words)) token.grammar.impersonal = true;
      if (lemma === 'llover') token.grammar.impersonal = true;
      return token;
    });
    const structures = draft.structures.map(({from,to,...rest}) => ({start:tokens[from].start,end:tokens[to].end,...rest}));
    EXAMPLES.push({id,usageId,text,translation:draft.translation,level:c.level,tokens,structures,note:draft.note||c.note});
    return id;
  });
  return {id:usageId,verbId:c.verbId,level:c.level,title:c.title,meaning:c.meaning,reference:{label:`PCIC ${c.level} 學習建議`,url:PCIC[c.level],section:c.level==='B1'?'文法9、12、15；敘事、願望與請求':'文法9、12；個人資訊、日常需要與經驗',status:'建議分級；官方全文維護中，未完成逐欄全文核對'},exampleIds};
});
const lemmas = [...new Set([...cards.map(c=>c.verbId),...EXAMPLES.flatMap(e=>e.tokens.map(t=>t.lemma).filter(Boolean))])];
const VERBS = lemmas.map(lemma => {
  if (!meanings[lemma]) throw new Error(`Missing lemma meaning: ${lemma}`);
  return {id:lemma,lemma,meaning:meanings[lemma],pronominal:['llamarse','levantarse','irse','acostarse'].includes(lemma),conjugationSource:'EVONCHAT 共用西語變位資料',hasLearningCard:cards.some(c=>c.verbId===lemma)};
});
const CONTENT_METADATA = {
  version:1,language:'es',translationLanguage:'zh-Hant',offsetConvention:'NFC UTF-16，start包含、end不包含',
  levelDisclaimer:'級別為參考 PCIC 編排的學習建議；每級20張是產品規劃，並非 CEFR、PCIC 或 DELE 官方配額。',
  authorship:'由AI協助編寫原創例句與逐詞草稿；在開發過程逐句核對語法、語境詞義、繁體中文、分級與標註，再以獨立測試及代理審查交叉檢查。未經西語教師或專業編輯校審。',
  reviewStatus:'開發內容核對；非專業校審',
  referenceAccess:'2026-11-09：三個指定PCIC頁面轉向官方維護頁，無法直接閱讀雙欄全文。分級不表示已逐條獲官方認證；B1希望句型另與UNED官方B1課綱交叉核對，未將僅屬B2的虛擬式用法納入本批。',
  sources:[
    {label:'PCIC 詞彙累計與搭配說明',url:'https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/08_nociones_generales_introduccion.htm'},
    {label:'PCIC A1–A2 文法',url:PCIC.A1},{label:'PCIC B1–B2 文法',url:PCIC.B1},
    {label:'UNED 官方西語B1課綱（2017–2018），願望與現在虛擬式交叉核對',url:'https://contenido.uned.es/cuid/oferta_idiomas/guias_2018/espanol_intermedio_b1_online_2018.pdf'},
    {label:'Instituto Cervantes，PCIC正字法分級說明（附著代詞與重音）',url:'https://cvc.cervantes.es/ensenanza/biblioteca_ele/sicele/sicele03/009_diez.htm'},
  ],
  counts:{usages:USAGES.length,examples:EXAMPLES.length,uniqueCardVerbs:new Set(USAGES.map(u=>u.verbId)).size,uniqueAnnotatedVerbs:VERBS.length},
};
const output = path.join(root,'data','spanish-verb-library.json');
fs.writeFileSync(output,JSON.stringify({VERBS,USAGES,EXAMPLES,CONTENT_METADATA},null,2)+'\n','utf8');
console.log(JSON.stringify({output,...CONTENT_METADATA.counts}));
