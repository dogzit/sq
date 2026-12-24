import type { Pillar } from "@/lib/pillars";

export interface PoolQuest {
  title: string;
  description: string;
  pillar: Pillar;
  difficulty: "EASY" | "MEDIUM" | "HARD" | "LEGENDARY";
  minutes: number;
  outdoor: boolean;
  bonusClass: "TANK" | "MAGE" | "CLOWN" | "NONE";
  /** Needs the whole team, so nobody gets it alone */
  team?: true;
  /** Needs city buses */
  bus?: true;
  /** Only in this season, as quest-context.ts names it */
  season?: "өвөл" | "зун";
}

/**
 * Hand-written quests. They fill the gap when the AI does not answer,
 * and a few of them show the AI the tone to follow.
 */
export const QUEST_POOL: PoolQuest[] = [
  // MOVE
  { title: "🧊 Мөсөн тэсвэр", description: "Хүйтэн усаар нүүрээ 30 секунд угаагаад яг тэр мөчийн царайгаа зураг дээр буулга.", pillar: "MOVE", difficulty: "EASY", minutes: 5, outdoor: false, bonusClass: "TANK" },
  { title: "🪜 Лифтгүй өдөр", description: "Өнөөдөр лифтээр биш шатаар 5 давхар өгс. Дээд давхрын дугаартай зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "🧱 Ханын хаан", description: "Хананд нуруугаа наан сууж 90 секунд тэс. Хажууд чинь хэн нэгэн секунд тоолж, зургийг чинь авна.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "💃 Дэлгэцгүй бүжиг", description: "Нэг дууг эхнээс нь дуустал зогсолтгүй бүжиглэ. Хамгийн галзуу хөдөлгөөнөө зураг болго.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🚌 Нэг буудал эрт", description: "Автобуснаас нэг буудлын өмнө бууж, үлдсэн замаа алх. Замд харсан хамгийн сонин зүйлээ зураг ав.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 20, outdoor: true, bonusClass: "TANK", bus: true },
  { title: "🏔️ Оргилын зураг", description: "Ойролцоох толгой, гүүр, давхрын хамгийн өндөр цэгт гарч, хотоо доороо үлдээсэн зураг ав.", pillar: "MOVE", difficulty: "HARD", minutes: 60, outdoor: true, bonusClass: "TANK" },
  { title: "🤸 Багийн 100", description: "Баг нийлээд нийт 100 суулт хий. Хэн хэдийг хийснээ цаасан дээр бичиж хамт зургаа ав.", pillar: "MOVE", difficulty: "HARD", minutes: 25, outdoor: false, bonusClass: "TANK", team: true },
  { title: "🪞 Толин тусгал", description: "Найзтайгаа 2 минут толь бол: нэг нь хөдөлнө, нөгөө нь яг давтана. Хамгийн сонин мөчөө бичлэг хий.", pillar: "MOVE", difficulty: "EASY", minutes: 5, outdoor: false, bonusClass: "CLOWN" },
  { title: "🗑️ Цаасан гурван оноо", description: "Цаасаар бөмбөг хийгээд 3 метрээс саванд 10 удаа шид. Оноогоо цаасан дээр бичээд зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "🪜 500 шат", description: "Өнөөдөр нийтдээ 500 шат өгс. Давхар бүрийг цаасан дээр тэмдэглээд сүүлчийн шатан дээрээ зургаа ав.", pillar: "MOVE", difficulty: "HARD", minutes: 40, outdoor: false, bonusClass: "TANK" },
  { title: "👟 10 000 алхам", description: "Өнөөдөр 10 000 алхам алх. Алхам тоологчийнхоо зургийг орой илгээ.", pillar: "MOVE", difficulty: "HARD", minutes: 90, outdoor: true, bonusClass: "TANK" },
  { title: "🏆 Багийн олимп", description: "Таван төрөлтэй багийн олимп зохио: цаасан онгоц шидэх, аяга өрөх гэх мэт. Медалиа өөрсдөө хийж, шагнал гардуулах зургаа ав.", pillar: "MOVE", difficulty: "LEGENDARY", minutes: 90, outdoor: false, bonusClass: "TANK", team: true },
  { title: "🕴️ Планкны тулаан", description: "Найзтайгаа зэрэг планк хий. Нуруу чинь унжвал зогс. Хоёр цагаа бичээд планктай зургаа ав.", pillar: "MOVE", difficulty: "EASY", minutes: 5, outdoor: false, bonusClass: "TANK" },
  { title: "🪢 Дээсний зуу", description: "Дээсээр нийт 100 удаа үсэр. Хэдэн удаа тасалдсанаа бичээд дээстэйгээ зураг ав.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "🥔 Халбага, төмс", description: "Халбаган дээр төмс тавиад өрөөгөө гурав тойр. Хэдэн удаа унагаснаа бичиж, замын дундах зургаа ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🧦 Оймсон хоккей", description: "Оймсоо бөмбөг, шүүрээ цохиур болгоод хоккей тогло. Хаалга, оноогоо хамт зураг ав.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎳 Лонхон боулинг", description: "Хоосон 6 лонх өрөөд бөмбөгөөр 5 удаа өнхрүүл. Оноогоо цаасан дээр бичээд лонхтойгоо зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "🐸 Амьтны алхаа", description: "Баавгай, хавч, нугас, мэлхий болж өрөөний нэг захаас нөгөө зах хүртэл яв. Хамгийн инээдтэйг нь бичлэг хий.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🧘 Таван сунгалт", description: "Утсаа хол тавиад таван өөр сунгалт хий. Аль нь хамгийн хэцүү байсныг бичээд тэр хөдөлгөөнөө зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "⏱️ Арван минут", description: "Үсрэлт, суулт, суниалт, планк: тус бүрийг 45 секунд хийгээд 15 секунд амар. Хоёр тойроод хөлөрсөн царайгаа зураг ав.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "🕺 Хуучны бүжиг", description: "Ээж, аав, эмээ, өвөөгөөсөө залуу насных нь нэг бүжгийг заалга. Хамт бүжиглээд бичлэг хий.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🏀 Арван шидэлт", description: "Сагсны талбай дээр 10 удаа шид. Хэдийг нь оруулснаа бичээд сагстайгаа зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 20, outdoor: true, bonusClass: "TANK" },
  { title: "⚽ Хөөргөлтийн рекорд", description: "Бөмбөгийг газарт унагалгүй хэдэн удаа хөөргөж чадах вэ? Гурав оролдоод рекордоо бич. Нэгийг нь бичлэг хий.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 15, outdoor: true, bonusClass: "TANK" },
  { title: "🌆 Орой хүртэл", description: "Нар жаргахаас өмнө гарч 15 минут хурдан алх. Гарсан, ирсэн цагаа бичээд тэнгэрээ зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 15, outdoor: true, bonusClass: "TANK" },
  { title: "❄️ Цасан бай", description: "Цасаар 10 бөмбөг хийгээд 5 метрээс модны их биеийг онож үз. Хэдийг нь онсноо бичээд зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: true, bonusClass: "TANK", season: "өвөл" },
  { title: "⛸️ Гулгуурын талбай", description: "Гулгуурын талбайд очиж 20 минут гулга. Хэдэн удаа унаснаа шударгаар бичээд зураг ав.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 60, outdoor: true, bonusClass: "TANK", season: "өвөл" },
  { title: "🛷 Чарганы уралдаан", description: "Зам, голоос хол, намхан толгойгоос найзуудтайгаа чаргаар гулга. Хамгийн хол гулгасан хүнээ зураг ав.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 40, outdoor: true, bonusClass: "TANK", season: "өвөл" },
  { title: "🚲 Дугуйн тойрог", description: "Дуулгаа өмсөөд дугуй, скүүтер, тэшүүр аль нэгээр 20 минут яв. Хамгийн хол очсон цэгээ зураг ав.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 30, outdoor: true, bonusClass: "TANK", season: "зун" },
  { title: "🪁 Цаасан шувуу", description: "Гялгар уут, утас, хоёр саваагаар цаасан шувуу хий. Цахилгааны шугамаас хол хөөргөөд агаарт байхад нь зураг ав.", pillar: "MOVE", difficulty: "HARD", minutes: 60, outdoor: true, bonusClass: "CLOWN", season: "зун" },
  { title: "💪 Багийн 200", description: "Баг нийлээд нийт 200 суниалт хий. Өвдөг дээрээ хийсэн ч тооцно. Хэн хэдийг хийснээ бичээд хамт зургаа ав.", pillar: "MOVE", difficulty: "HARD", minutes: 30, outdoor: false, bonusClass: "TANK", team: true },
  { title: "⛰️ Багийн оргил", description: "Баг бүрэн, том хүнтэй хамт ойролцоох нэг ууланд гар. Гарсан, буусан цагаа бичээд оргил дээр зургаа ав.", pillar: "MOVE", difficulty: "LEGENDARY", minutes: 180, outdoor: true, bonusClass: "TANK", team: true },

  // CREATE
  { title: "🍳 Хөргөгчний шинжлэх ухаан", description: "Хөргөгчинд байгаа ердөө 3 зүйлээр урьд хийж үзээгүй хоол зохио. Нэрийг нь өөрөө өгөөд тавгаа зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 40, outdoor: false, bonusClass: "NONE" },
  { title: "✍️ Зүүн гарын зураач", description: "Зонхилдоггүй гараараа найзынхаа хөргийг 5 минутад зур. Зурагтай нь хамт нэг кадрт оруул.", pillar: "CREATE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "📰 Ангийн сонин", description: "Өнөөдрийн 3 мэдээг нэг хуудас цаасан дээр гараар бич. Гарчиг нь шуугиантай, агуулга нь үнэн байх ёстой. Сониноо зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "🎶 Гал тогооны хамтлаг", description: "Гэрийн зүйлсээр цохилт гаргаж 20 секундийн ая тогло. Олуулаа бол илүү чанга. Бичлэг хий.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🧵 Хоёр дахь амьдрал", description: "Хаях гэж байсан нэг зүйлээр хэрэгтэй эсвэл гоё зүйл хий. Өмнөх, дараах хоёр зургийг ав.", pillar: "CREATE", difficulty: "HARD", minutes: 45, outdoor: false, bonusClass: "MAGE" },
  { title: "📸 Нэг өнгийн ан", description: "Нэг өнгө сонгоод тэр өнгөтэй 6 зүйл олж нэг дор өрж зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "⛄ Цасан дүр", description: "Цасаар хүн биш, өөр амьтан эсвэл баатар бүтээгээд зураг ав. Найзууд чинь юу болохыг таах ёстой.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 10, outdoor: true, bonusClass: "NONE", season: "өвөл" },

  { title: "✈️ Онгоцны уралдаан", description: "Гурван өөр загварын цаасан онгоц нугалаад аль нь хамгийн хол нисэхийг шалга. Ялагчаа зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🎨 Нэг зураг, олон гар", description: "Нэг цаасан дээр бүгд ээлжлэн зур. Юу зурж байгаагаа хэлж болохгүй. Гарсан бүтээлээ зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎤 Багийн сүлд дуу", description: "Багийнхаа тухай 4 мөр дуу зохиогоод хамтдаа дуул. Бичлэг хийгээд үгийг нь тайлбарт бич.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "CLOWN", team: true },
  { title: "🎥 Нэг минутын кино", description: "Эхлэл, асуудал, төгсгөлтэй 1 минутын кино хий. Дор хаяж 3 хүн тоглоно. Багийнхаа зургийг ав.", pillar: "CREATE", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "CLOWN", team: true },
  { title: "🖼️ Бяцхан үзэсгэлэн", description: "Баг нийлээд дор хаяж 8 бүтээлтэй үзэсгэлэн гарга: зураг, шүлэг, гар урлал. Ханан дээрх бүтээлүүдээ зураг ав.", pillar: "CREATE", difficulty: "LEGENDARY", minutes: 120, outdoor: false, bonusClass: "MAGE", team: true },
  { title: "📖 Зургаан үгийн түүх", description: "Ердөө зургаан үгтэй түүх зохио. Гараар цэвэрхэн бичээд зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "🔦 Сүүдрийн театр", description: "Гэрлээ унтраагаад гар чийдэнгээр хананд гурван амьтан гарга. Хамгийн төстэйг нь зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🦢 Оригами гурван удаа", description: "Урьд эвхэж үзээгүй нэг оригамиг гурван удаа эвх. Эхнийх, сүүлийнхээ зэрэгцүүлж зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "🪶 Дөрвөн мөр", description: "Өнөөдрийнхөө тухай дөрвөн мөр шүлэг бич. Толгой холбовол бүр гоё. Гараар бичээд зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "📷 Гурван өнцөг", description: "Нэг энгийн зүйлийг гурван өөр өнцгөөс, огт өөр юм шиг зураг ав. Найз чинь юу болохыг таах уу?", pillar: "CREATE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "🥁 Хуруун бит", description: "Ширээ, алга, хоолойгоороо 30 секундийн бит хий. Найзаараа дээр нь ая нэмүүл. Бичлэг хий.", pillar: "CREATE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🗼 Цаасан цамхаг", description: "Зөвхөн цаас, скочоор хамгийн өндөр цамхаг барь. Өөрөө зогсох ёстой. Өндрийг нь хэмжээд хамт зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "🍳 Эхний хоол", description: "Нэг хоолыг эхнээс нь дуустал өөрөө хий. Гэрийнхэндээ амсуулаад өгсөн оноог нь бич. Хоолоо зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 45, outdoor: false, bonusClass: "NONE" },
  { title: "🦸 Баатар бол чи", description: "Өөрийгөө баатар болгож дөрвөн нүдтэй комикс зур. Ер бусын чадвар чинь юу вэ? Комиксоо зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "CLOWN" },
  { title: "🛋️ Өрөөний шинэ төрх", description: "Өрөөнийхөө шинэ зургийг цаасан дээр төлөвлөөд нэг зүйлийг нь яг одоо зөө. Өмнөх, дараах хоёр зургийг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 40, outdoor: false, bonusClass: "NONE" },
  { title: "☕ Цайгаар зурсан зураг", description: "Будаггүйгээр зур: цай, лууван, шороо, нүүрс. Юугаар зурснаа бичээд бүтээлээ зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "🧵 Товчны мастер", description: "Тасарсан товч хад эсвэл цоорсон юм оё. Мэдэхгүй бол гэрийнхнээсээ заалга. Ажлаа зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "NONE" },
  { title: "✉️ Ирээдүйн захиа", description: "Нэг жилийн дараах өөртөө захиа бич: одоо юунд дуртай, юунаас айдаг вэ? Битүүмжлээд нээх огноотой нь зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "🥮 Нэг таваг боорцог", description: "Гэрийнхэнтэйгээ боорцог, гамбир эсвэл жигнэмэг хий. Нэгэнд нь инээдтэй хэлбэр гарга. Тавгаа зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 60, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎲 Өөрийн тоглоом", description: "Цаас, шоо, чулуугаар шинэ тоглоом зохио. Дүрмийг нь таван өгүүлбэрт багтаагаад нэг удаа тогло. Зургаа ав.", pillar: "CREATE", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "MAGE" },
  { title: "🎞️ Хөдөлдөг тоглоом", description: "Тоглоомыг бага багаар хөдөлгөж 20 зураг аваад дараалуулж кино болго. Гол дүрээ зураг ав.", pillar: "CREATE", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "CLOWN" },
  { title: "🌉 Цаасан гүүр", description: "Баг нийлээд цаас, скочоор 50 см урт гүүр барь. Дээр нь хэдэн ном тавьж чадсаныг бичээд зураг ав.", pillar: "CREATE", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "MAGE", team: true },
  { title: "📺 Багийн мэдээ", description: "Баг нийлээд долоо хоногийнхоо мэдээг 2 минутын нэвтрүүлэг болго: хөтлөгч, сурвалжлагч, цаг агаар. Багийнхаа зургийг ав.", pillar: "CREATE", difficulty: "LEGENDARY", minutes: 90, outdoor: false, bonusClass: "CLOWN", team: true },

  // CONNECT
  { title: "📵 Утасгүй хоол", description: "Гэр бүл эсвэл найзуудтайгаа нэг хоолоо утасгүй ид. Бүх утсыг ширээний голд овоолж зураг ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 30, outdoor: false, bonusClass: "NONE" },
  { title: "👵 Өвөө эмээгийн нууц", description: "Ахмад хүнээс 16 настай байхдаа юу хийдэг байсныг нь асуу. Хамгийн гайхсан зүйлээ зургийн хамт бич.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "CLOWN" },
  { title: "♟️ Ширээний тулаан", description: "Шатар, хөзөр, шагай аль нэгээр нүүр тулж тогло. Ялагч, ялагдагч хоёр нэг зурагт.", pillar: "CONNECT", difficulty: "EASY", minutes: 30, outdoor: false, bonusClass: "MAGE" },
  { title: "☎️ Жинхэнэ дуудлага", description: "Удаан яриагүй хүн рүүгээ чат биш, дуудлага хийж 5 минут ярь. Ярианы дараах царайгаа зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🫂 Гурван сайн үг", description: "Гурван өөр хүнд тус бүрд нь үнэн сайн үг нүүр тулж хэл. Нэгнийх нь инээмсэглэлийг зөвшөөрөлтэйгөөр зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎬 Гэр бүлийн дахин зураг", description: "Хуучин гэр бүлийн зургаа олоод яг тэр байрлалаар дахин ав. Хоёуланг нь зэрэгцүүл.", pillar: "CONNECT", difficulty: "HARD", minutes: 40, outdoor: false, bonusClass: "CLOWN" },
  { title: "🌙 Багийн гурван цаг", description: "Баг бүрэн цуглаж 3 цагийг дэлгэцгүй өнгөрөө. Эхэлсэн, дууссан цагаа бичээд хамтын зургаа ав.", pillar: "CONNECT", difficulty: "LEGENDARY", minutes: 180, outdoor: false, bonusClass: "NONE", team: true },

  { title: "🧠 Найзын шалгалт", description: "Өөрийнхөө тухай 5 асуулт зохиогоод найзаа шалга. Хэдийг нь зөв таасныг бичээд хамт зургаа ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "📻 Ээжийн дуртай дуу", description: "Ээж, ааваасаа залуудаа юу сонсдог байсныг нь асуугаад хамт сонс. Дууны нэрийг бичээд хамт зургаа ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "👋 Шинэ танил", description: "Сургуулийнхаа ярьж үзээгүй нэг хүүхэдтэй танилц. Та хоёрт ижил байгаа нэг зүйлийг олж цаасан дээр бичээд зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🥟 Муухай буузны тэмцээн", description: "Гэр бүл эсвэл найзуудтайгаа хамт бууз чимх. Хамгийн муухайг нь шалгаруулаад эзэнтэй нь зураг ав.", pillar: "CONNECT", difficulty: "HARD", minutes: 90, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎲 Тоглоомын үдэш", description: "Дөрвөөс дээш хүнтэй ширээний тоглоомын үдэш зохион байгуул. Бүх утас нэг сагсанд. Сагс, хүмүүсээ хамт зураг ав.", pillar: "CONNECT", difficulty: "LEGENDARY", minutes: 150, outdoor: false, bonusClass: "MAGE" },
  { title: "🙋 Арван асуулт", description: "Гэрийнхнийхээ нэгийг сонгоод арван асуулт асуу. Мэдэхгүй байсан нэг зүйлээ бичээд хамт зургаа ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🃏 Тоглоом заа", description: "Мэддэг нэг тоглоомоо мэдэхгүй хүнд зааж өг. Эхний тоглолтоо хамт зураг ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "🎵 Нэг дуу, хоёр хүн", description: "Найзтайгаа бие биедээ хамгийн дуртай дуугаа сонсго. Яагаад дуртайгаа хэл. Хоёр дууныхаа нэрийг бичээд зураг ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "👯 Ижил хувцас", description: "Найзтайгаа аль болох адилхан хувцасла. Хэдэн хүн анзаарсныг тоолоод хамт зургаа ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🚶 Утасгүй алхалт", description: "Найзтайгаа утсаа цүнхэндээ хийгээд 20 минут алх. Юуны тухай ярьснаа бичээд эцэст нь нэг зураг ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 20, outdoor: true, bonusClass: "NONE" },
  { title: "🎁 Сугалсан найз", description: "Багийнхныхаа нэрийг цаасан дээр бичээд сугал. Гарсан хүнтэйгээ өнөөдөр 15 минут хамт байгаад зургаа ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "CLOWN", team: true },
  { title: "🪑 Хоосон сандал", description: "Завсарлагаанаар ганцаараа сууж байгаа хүүхдийг ширээндээ урь. Юу ярьснаа нэг өгүүлбэрээр бичиж, ширээгээ зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🌳 Ургийн мод", description: "Гэр бүлийнхнээсээ асууж гурван үеийн ургийн модоо зур. Шинээр мэдсэн нэрээ дугуйлаад зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "MAGE" },
  { title: "🎤 Гэрийн караоке", description: "Гэрийнхэн эсвэл найзуудтайгаа гурван дуу дуул. Хамгийн чанга нь хэн байв? Хамт зургаа ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "CLOWN" },
  { title: "📬 Цаасан захиа", description: "Хол байгаа найз, хамаатандаа гараар захиа бичээд хүргүүл. Хаяг харагдахгүй талаас нь зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "NONE" },
  { title: "🧑‍🏫 Багшийн нууц", description: "Багшаасаа хичээлээс гадна юунд дуртайг нь асуу. Хариултыг нь нэг өгүүлбэрээр бичээд цаасаа зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🌃 Гэрэлгүй орой", description: "Гэрийнхэнтэйгээ дэлгэц, гэрлээ унтраагаад гар чийдэнтэй 30 минут түүх ярь. Сүүдэртэй зургаа ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "CLOWN" },
  { title: "🏨 Утасны буудал", description: "Хайрцгаар утсанд «буудал» хий. Гэрийнхнийхээ утсыг тэнд нэг цаг амраа. Буудлаа дүүрэн байхад нь зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 60, outdoor: false, bonusClass: "NONE" },
  { title: "🧩 Нэг эвлүүлэг", description: "Гурваас дээш хүнтэй нэг эвлүүлэг эсвэл кроссворд дуусга. Дууссан ажлаа хамт зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 60, outdoor: false, bonusClass: "MAGE" },
  { title: "🍲 Гэр бүлийн жор", description: "Эмээ, ээж, ааваасаа гэр бүлийнхээ нэг жорыг гараар бичиж аваад хамт хий. Жороо хоолтой нь зураг ав.", pillar: "CONNECT", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "NONE" },
  { title: "🕊️ Эвлэрэл", description: "Дутуу үлдсэн нэг маргаанаа өнөөдөр нүүр тулж шийд. Эхлээд сонс, дараа нь ярь. Хоёр аяга цайгаа зураг ав.", pillar: "CONNECT", difficulty: "HARD", minutes: 30, outdoor: false, bonusClass: "CLOWN" },
  { title: "👪 Гурван үе", description: "Гурван өөр үеийн хүнийг нэг зурагт оруул. Хүн бүрээс нэг зөвлөгөө аваад бич.", pillar: "CONNECT", difficulty: "HARD", minutes: 30, outdoor: false, bonusClass: "CLOWN" },
  { title: "🥪 Хамтын ширээ", description: "Найз бүр гэрээсээ нэг зүйл авчирч хамтын ширээ зас. Хэн юу авчирсныг бичээд ширээгээ зураг ав.", pillar: "CONNECT", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "NONE" },
  { title: "🏫 Завсарлагааны цэнгээн", description: "Баг нийлээд ангидаа шагай, гар барилдаан, цаасан онгоцны тэмцээн зохион байгуул. Ялагчаа зургаар мөнхөл.", pillar: "CONNECT", difficulty: "LEGENDARY", minutes: 90, outdoor: false, bonusClass: "TANK", team: true },

  // KIND
  { title: "🍵 Нууц цай", description: "Гэрийнхэндээ гуйлгахгүйгээр халуун цай аягалж өг. Аягыг нь зураг дээр буулга.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "🧹 Орцны баатар", description: "Орц эсвэл ангийнхаа нэг буланг цэвэрлэ. Өмнөх, дараах хоёр зургийг нэг болго.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "TANK" },
  { title: "💌 Гарын үсэгтэй талархал", description: "Багш, жижүүр, жолооч нэгэнд нь гараар талархлын зурвас бичиж өг. Зурвасаа зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🐦 Өвлийн зоог", description: "Шувуунд будаа, талхны үйрмэг цацаж өг. Хэд ирснийг нь тоолоод зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: true, bonusClass: "NONE", season: "өвөл" },
  { title: "📚 Нэг цагийн багш", description: "Дүү эсвэл ангийнхаа нэгэнд ойлгодоггүй хичээлийг нь тайлбарлаж өг. Бодсон дэвтрийг нь зураг ав.", pillar: "KIND", difficulty: "HARD", minutes: 45, outdoor: false, bonusClass: "MAGE" },
  { title: "🎁 Өмсөхөө больсон", description: "Багадсан, хэрэглэдэггүй 3 хувцсаа угааж бэлдээд хэрэгтэй хүнд өг. Бэлдсэн уутаа зураг ав.", pillar: "KIND", difficulty: "HARD", minutes: 45, outdoor: false, bonusClass: "NONE" },
  { title: "🦸 Багийн сайн үйлс", description: "Баг нийлж нэг айлд эсвэл сургуульдаа бодит тус хүргэ: цас цэвэрлэх, ном ангилах, юм зөөх. Ажлынхаа үеэр зураг ав.", pillar: "KIND", difficulty: "LEGENDARY", minutes: 90, outdoor: false, bonusClass: "TANK", team: true },

  { title: "🍽️ Чимээгүй туслагч", description: "Гэрийнхээ бүх аяга тавгийг хэн ч хэлээгүй байхад угаа. Өмнөх, дараах хоёр зургийг нэг болго.", pillar: "KIND", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "NONE" },
  { title: "🔄 Ном солилцоо", description: "Уншсан сайн номоо найздаа өгөөд оронд нь нэгийг нь ав. Хоёр номоо хамт зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "📝 Нэргүй захиа", description: "Ангийнхаа гурван хүний ширээн дээр нэргүй, сайхан үгтэй зурвас үлдээ. Тавихаасаа өмнө зурвасуудаа зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "📱 Өвөөгийн утас", description: "Ахмад хүнд утас, компьютерийнх нь нэг асуудлыг шийдэж өг. Юу зассанаа бичээд зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "♻️ Нэг уут хог", description: "Гадаа бээлийтэй нэг уут хог түү. Дүүрсэн уутаа цэвэрхэн газрынхаа хамт зураг ав.", pillar: "KIND", difficulty: "HARD", minutes: 30, outdoor: true, bonusClass: "TANK" },
  { title: "🚪 Хаалганы эзэн", description: "Өнөөдөр таван хүнд хаалга барьж өг. Хэд нь баярлалаа гэснийг тоолж бичээд цаасаа зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "🪴 Цэцгийн найз", description: "Ангийнхаа эсвэл гэрийнхээ цэцгийг усалж, навчийг нь арч. Өмнөх, дараах хоёр зургийг ав.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "🛍️ Уутны туслах", description: "Гэрийнхэн, хөрш эсвэл таньдаг хүнийхээ хүнд уутыг зөөж өг. Уутаа зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "🧸 Дүүгийн баатар", description: "Дүү эсвэл бага насны хамаатантайгаа түүний сонгосон тоглоомоор 20 минут тогло. Тоглоомоо зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🐕 Амьтны найз", description: "Гэрийн тэжээвэртээ 15 минут бүтэн анхаарлаа өг: тогло, самна, усыг нь соль. Чинийх биш бол найзынхаа амьтныг асуу. Зургийг нь ав.", pillar: "KIND", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "💺 Суудлаа өг", description: "Автобусанд суудлаа хэрэгтэй хүнд тавьж өг. Зогсож явахдаа юу анзаарснаа бичээд буусан буудлаа зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE", bus: true },
  { title: "🧽 Таван ширээ", description: "Хичээл тарсны дараа ангийнхаа таван ширээг арч, самбарыг цэвэрлэ. Гялалзсан ангиа зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "TANK" },
  { title: "🌱 Нэг мод", description: "Гэр эсвэл сургуулийнхаа нэг мод, бутыг хувинтай усаар усал. Чийгтэй хөрсийг нь зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 15, outdoor: true, bonusClass: "NONE", season: "зун" },
  { title: "🧤 Дулаан хайрцаг", description: "Хэрэглэдэггүй бээлий, малгай, ороолтоо цуглуулж хэрэгтэй хүнд өгөхөөр бэлд. Бэлдсэнээ зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "NONE", season: "өвөл" },
  { title: "📦 Эзнээ олсон юмс", description: "Ангидаа эзэнгүй хэвтсэн зүйлсийг цуглуулж эзнийг нь ол. Хэд нь эзэндээ очсоныг бичээд зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🌟 Далд баатар", description: "Сургуулийнхаа тогооч, цэвэрлэгч, харуул нэгний нэрийг асууж мэдээд баярлалаа гэж хэл. Бичсэн зурвасаа зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "📓 Тасалсан хичээл", description: "Хичээл тасалсан найздаа тэмдэглэлээ өгч, хамгийн хэцүүг нь тайлбарла. Дэвтрээ зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "🗄️ Нэг тавиур", description: "Гэрийнхэн дундаа ашигладаг нэг шүүгээ эсвэл тавиурыг цэгцэл. Өмнөх, дараах хоёр зургийг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "NONE" },
  { title: "🎈 Гэнэтийн баяр", description: "Өнөөдөр хэцүү байгаа нэг хүнд жижиг баяр хий: зурвас, халуун цай, дуу. Юу бэлдсэнээ зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🧊 Гулгаагүй орц", description: "Орцныхоо үүдний цасыг цэвэрлэж, мөсөн дээр нь элс цац. Өмнөх, дараах хоёр зургийг ав.", pillar: "KIND", difficulty: "HARD", minutes: 30, outdoor: true, bonusClass: "TANK", season: "өвөл" },
  { title: "🛠️ Засварчин", description: "Гэртээ эвдэрсэн нэг зүйлийг зас: сандал, ном, тоглоом. Цахилгаантай зүйлд бүү хүр. Өмнөх, дараах хоёр зургийг ав.", pillar: "KIND", difficulty: "HARD", minutes: 45, outdoor: false, bonusClass: "MAGE" },
  { title: "🍛 Оройн хоолны дарга", description: "Ээж, аавынхаа оройн хоолны ажлыг бүхэлд нь өөрөө хий: бэлтгэх, засах, угаах. Ширээгээ зураг ав.", pillar: "KIND", difficulty: "HARD", minutes: 90, outdoor: false, bonusClass: "NONE" },
  { title: "🎨 Ангийн шинэ булан", description: "Баг нийлээд ангийнхаа нэг булан эсвэл самбарыг шинэчил. Багшаасаа зөвшөөрөл ав. Өмнөх, дараах хоёр зургийг ав.", pillar: "KIND", difficulty: "LEGENDARY", minutes: 120, outdoor: false, bonusClass: "TANK", team: true },
  { title: "📚 Багийн номын аян", description: "Баг нийлээд дор хаяж 15 ном цуглуулж, номын сан эсвэл хүүхдийн төвд өг. Номоо өрж зураг ав.", pillar: "KIND", difficulty: "LEGENDARY", minutes: 120, outdoor: false, bonusClass: "MAGE", team: true },

  // EXPLORE
  { title: "🗺️ Мэдэхгүй гудамж", description: "Гэрийнхээ ойролцоо урьд нь огт орж үзээгүй гудамж, дэлгүүр эсвэл орцоор ор. Нэрийг нь зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 20, outdoor: true, bonusClass: "TANK" },
  { title: "📖 Санамсаргүй хуудас", description: "Гэртээ байгаа, уншиж үзээгүй номыг таамгаар нээж 10 хуудас унш. Таалагдсан өгүүлбэрээ зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "🌌 Одны эрэл", description: "Шөнийн тэнгэрээс нэг одны ордыг нэрээр нь ол. Зураг авч дээр нь зурж харуул.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 10, outdoor: true, bonusClass: "MAGE" },
  { title: "🈶 Таван үг", description: "Чиний огт мэддэггүй хэлний 5 үгийг сурч, найздаа хэлж өг. Цаасан дээр бичээд зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🏛️ Музейн нэг цаг", description: "Музей, номын сан, галерейн аль нэгэнд ор. Хамгийн удаан ширтсэн зүйлийнхээ хажууд зургаа ав.", pillar: "EXPLORE", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "MAGE" },
  { title: "🧪 Гал тогооны туршилт", description: "Гэртээ аюулгүй нэг туршилт хий: ус хэдэн минутад хөлдөх, давс мөсийг хэрхэн хайлуулах. Үр дүнгээ бичээд зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "MAGE" },
  { title: "🎤 Ганц хэцүү асуулт", description: "Таньдаг том хүнээс мэргэжлийнх нь хамгийн хэцүү хэсгийг асуу. Хариултыг нь нэг өгүүлбэрт багтааж бичээд цаасаа зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🚏 Эцсийн буудал", description: "Өдрийн цагаар найзтайгаа нэг чиглэлийн автобусны эцсийн буудал хүртэл яв. Тэнд юу байгааг зураг ав.", pillar: "EXPLORE", difficulty: "LEGENDARY", minutes: 120, outdoor: false, bonusClass: "TANK", bus: true },
  { title: "👅 Нүдээ боосон амтлагч", description: "Найз чинь нүдийг чинь боогоод 5 өөр зүйл амсуулна. Хэдийг нь таасан бэ? Харшилтай зүйлээ эхлээд хэлээрэй. Царайгаа зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🌇 Нар жаргах минут", description: "Өнөөдөр нар хэдэн цагт жаргахыг таагаад, яг тэр мөчийн зургийг ав. Таасан цагаа бич.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: true, bonusClass: "NONE" },
  { title: "🔤 Монгол бичгээр", description: "Багийнхныхаа нэрийг монгол бичгээр бич. Цаасаа зураг авч, хэнийх нь хамгийн гоё болсныг бич.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "MAGE", team: true },
  { title: "🌡️ Цаг уурч", description: "Өглөө, өдөр, орой гадаа хэдэн градус байгааг тэмдэглээд график зур. Графикаа зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🧭 Газрын зураггүй", description: "Найзтайгаа, газрын зураг харахгүйгээр урьд очиж үзээгүй нэг газар өдрийн цагаар оч. Очсон газраа зураг ав.", pillar: "EXPLORE", difficulty: "HARD", minutes: 60, outdoor: true, bonusClass: "TANK" },
  { title: "🏙️ Хотын таван нууц", description: "Баг нийлээд хотынхоо түүхтэй 5 газарт оч. Газар бүрээс нэг сонин баримт олж бичээд хамт зургаа ав.", pillar: "EXPLORE", difficulty: "LEGENDARY", minutes: 150, outdoor: true, bonusClass: "MAGE", team: true },
  { title: "🔍 Танил зам, шинэ нүд", description: "Өдөр бүр явдаг замдаа урьд анзаараагүй таван зүйл ол. Хамгийн сониныг нь зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: true, bonusClass: "MAGE" },
  { title: "🗞️ Чиний төрсөн өдөр", description: "Чиний төрсөн өдөр дэлхийд юу болсныг ол. Гурван баримт гараар бичээд зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🏺 Гэрийн музей", description: "Гэртээ байгаа хамгийн хуучин зүйлийг ол. Хэдэн настай, хэнийх байсныг асуугаад зургийн хамт бич.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🧊 Аль нь түрүүлж хөлдөх вэ?", description: "Давстай, давсгүй хоёр аяга усыг зэрэг хөлдөөгчид тавь. Эхлээд таа, дараа нь шалга. Хоёуланг нь зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🎼 Өөр орны дуу", description: "Огт сонсож байгаагүй орны нэг дууг нүдээ аниад дуустал сонс. Юу төсөөлснөө зураад зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "📏 Нүдний баримжаа", description: "Гэрийнхээ таван зүйлийн уртыг эхлээд таагаад дараа нь хэмж. Хамгийн их андуурснаа бичээд хүснэгтээ зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🍜 Амсаж үзээгүй амт", description: "Амьдралдаа амсаж үзээгүй нэг хүнс ид. Аравт хэдэн оноо өгөх вэ? Тавгаа зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "🌙 Өнөө шөнийн сар", description: "Цонхоороо сарыг хараад яг байгаагаар нь зур. Томорч байна уу, багасаж байна уу? Таамгаа бичээд зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "👣 Цасан дээрх мөр", description: "Цасан дээрээс амьтан, шувууны мөр ол. Хэн, хаашаа явсныг таамаглаж бичээд зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: true, bonusClass: "MAGE", season: "өвөл" },
  { title: "🌿 Гурван ургамал", description: "Гадаа гурван өөр ургамал ол. Нэрийг нь ном эсвэл том хүнээс асууж мэдээд гурвууланг нь зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 25, outdoor: true, bonusClass: "MAGE", season: "зун" },
  { title: "🗣️ Нутгийн үг", description: "Өөр аймгийн хүнээс чиний мэдэхгүй таван үг асуу. Утгатай нь бичээд цаасаа зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🗿 Хөшөөний түүх", description: "Ойролцоох нэг хөшөөг хэн, хэзээ, яагаад босгосныг олж мэд. Хөшөөтэйгөө зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 25, outdoor: true, bonusClass: "MAGE" },
  { title: "🧠 Ой санамжийн зам", description: "Санамсаргүй 10 үгийг гэрийнхээ 10 өөр газарт байрлуулж төсөөлөөд цээжил. Хэдийг нь санаснаа бичээд зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "✏️ Цээжээр зурсан зам", description: "Гэрээсээ сургууль хүртэлх замаа цээжээр зур. Дараа нь шалгаад мартсан гурван зүйлээ нэм. Зургаа илгээ.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "📚 Мартагдсан ном", description: "Номын сангийн хамгийн хуучин номуудаас нэгийг сонгоод эхний хуудсыг нь унш. Хавтсыг нь зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 40, outdoor: false, bonusClass: "MAGE" },
  { title: "👷 Мэргэжлийн нэг цаг", description: "Таньдаг том хүнийхээ ажил дээр зөвшөөрөлтэйгөөр очиж юу хийдгийг нь хар. Сурсан нэг зүйлээ бичээд хамт зургаа ав.", pillar: "EXPLORE", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "CLOWN" },
  { title: "📊 Багийн судалгаа", description: "Баг нийлээд нэг асуулт сонгож 20 хүнээс асуу. Жишээ нь: хэдэн цаг унтдаг вэ? Гарсан графикаа зураг ав.", pillar: "EXPLORE", difficulty: "LEGENDARY", minutes: 120, outdoor: false, bonusClass: "MAGE", team: true },
];

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const plain = (title: string) => title.replace(/[^\p{L}\p{N} ]/gu, "").trim().toLowerCase();

/** Pick quests from different pillars that suit the day and were not used lately. */
export function pickFromPool(
  count: number,
  opts: { from?: PoolQuest[]; harsh?: boolean; season?: string; avoid?: string[]; pillars?: Pillar[]; solo?: boolean; apart?: boolean; noBus?: boolean; maxMinutes?: number; hard?: boolean } = {},
): PoolQuest[] {
  const avoid = new Set((opts.avoid ?? []).map(plain));
  const safe = (opts.from ?? QUEST_POOL).filter((q) => {
    if (opts.hard && q.difficulty !== "HARD" && q.difficulty !== "LEGENDARY") return false;
    if (opts.harsh && q.outdoor && q.minutes > 10) return false;
    if (q.season && opts.season && q.season !== opts.season) return false;
    if (opts.solo && (q.team || q.difficulty === "LEGENDARY")) return false;
    if ((opts.apart && q.team) || (opts.noBus && q.bus)) return false;
    return !opts.maxMinutes || q.minutes <= opts.maxMinutes;
  });
  const wanted = safe.filter((q) => !opts.pillars || opts.pillars.includes(q.pillar));
  const fits = wanted.length >= count ? wanted : safe;
  const fresh = shuffle(fits.filter((q) => !avoid.has(plain(q.title))));
  const rest = shuffle(fits.filter((q) => avoid.has(plain(q.title))));
  const picked: PoolQuest[] = [];
  for (const allowRepeat of [false, true]) {
    for (const q of [...fresh, ...rest]) {
      if (picked.length >= count) return picked;
      if (picked.includes(q)) continue;
      if (!allowRepeat && picked.some((p) => p.pillar === q.pillar)) continue;
      picked.push(q);
    }
  }
  return picked;
}
