import type { Pillar } from "@/lib/pillars";

export interface PoolQuest {
  title: string;
  description: string;
  pillar: Pillar;
  difficulty: "EASY" | "MEDIUM" | "HARD" | "LEGENDARY";
  minutes: number;
  outdoor: boolean;
  bonusClass: "TANK" | "MAGE" | "CLOWN" | "NONE";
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
  { title: "🚌 Нэг буудал эрт", description: "Автобуснаас нэг буудлын өмнө бууж, үлдсэн замаа алх. Замд харсан хамгийн сонин зүйлээ зураг ав.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 20, outdoor: true, bonusClass: "TANK" },
  { title: "🏔️ Оргилын зураг", description: "Ойролцоох толгой, гүүр, давхрын хамгийн өндөр цэгт гарч, хотоо доороо үлдээсэн зураг ав.", pillar: "MOVE", difficulty: "HARD", minutes: 60, outdoor: true, bonusClass: "TANK" },
  { title: "🤸 Багийн 100", description: "Баг нийлээд нийт 100 суулт хий. Хэн хэдийг хийснээ цаасан дээр бичиж хамт зургаа ав.", pillar: "MOVE", difficulty: "HARD", minutes: 25, outdoor: false, bonusClass: "TANK" },
  { title: "🪞 Толин тусгал", description: "Найзтайгаа 2 минут толь бол: нэг нь хөдөлнө, нөгөө нь яг давтана. Хамгийн сонин мөчөө бичлэг хий.", pillar: "MOVE", difficulty: "EASY", minutes: 5, outdoor: false, bonusClass: "CLOWN" },
  { title: "🗑️ Цаасан гурван оноо", description: "Цаасаар бөмбөг хийгээд 3 метрээс саванд 10 удаа шид. Оноогоо цаасан дээр бичээд зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "🪜 500 шат", description: "Өнөөдөр нийтдээ 500 шат өгс. Давхар бүрийг цаасан дээр тэмдэглээд сүүлчийн шатан дээрээ зургаа ав.", pillar: "MOVE", difficulty: "HARD", minutes: 40, outdoor: false, bonusClass: "TANK" },
  { title: "👟 10 000 алхам", description: "Өнөөдөр 10 000 алхам алх. Алхам тоологчийнхоо зургийг орой илгээ.", pillar: "MOVE", difficulty: "HARD", minutes: 90, outdoor: true, bonusClass: "TANK" },
  { title: "🏆 Багийн олимп", description: "Таван төрөлтэй багийн олимп зохио: цаасан онгоц шидэх, аяга өрөх гэх мэт. Медалиа өөрсдөө хийж, шагнал гардуулах зургаа ав.", pillar: "MOVE", difficulty: "LEGENDARY", minutes: 90, outdoor: false, bonusClass: "TANK" },

  // CREATE
  { title: "🍳 Хөргөгчний шинжлэх ухаан", description: "Хөргөгчинд байгаа ердөө 3 зүйлээр урьд хийж үзээгүй хоол зохио. Нэрийг нь өөрөө өг.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 40, outdoor: false, bonusClass: "NONE" },
  { title: "✍️ Зүүн гарын зураач", description: "Зонхилдоггүй гараараа найзынхаа хөргийг 5 минутад зур. Зурагтай нь хамт нэг кадрт оруул.", pillar: "CREATE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "📰 Ангийн сонин", description: "Өнөөдрийн 3 мэдээг нэг хуудас цаасан дээр гараар бич. Гарчиг нь шуугиантай, агуулга нь үнэн байх ёстой.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "🎶 Гал тогооны хамтлаг", description: "Гэрийн зүйлсээр цохилт гаргаж 20 секундийн ая тогло. Багаараа бол илүү чанга.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🧵 Хоёр дахь амьдрал", description: "Хаях гэж байсан нэг зүйлээр хэрэгтэй эсвэл гоё зүйл хий. Өмнөх, дараах байдлыг нь зэрэгцүүл.", pillar: "CREATE", difficulty: "HARD", minutes: 45, outdoor: false, bonusClass: "MAGE" },
  { title: "📸 Нэг өнгийн ан", description: "Нэг өнгө сонгоод тэр өнгөтэй 6 зүйл олж нэг дор өрж зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "⛄ Цасан дүр", description: "Цасаар хүн биш, өөр амьтан эсвэл баатар бүтээ. Найзууд чинь юу болохыг таах ёстой.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 10, outdoor: true, bonusClass: "NONE" },

  { title: "✈️ Онгоцны уралдаан", description: "Гурван өөр загварын цаасан онгоц нугалаад аль нь хамгийн хол нисэхийг шалга. Ялагчаа зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🎨 Нэг зураг, олон гар", description: "Нэг цаасан дээр бүгд ээлжлэн зур. Юу зурж байгаагаа хэлж болохгүй. Гарсан бүтээлээ илгээ.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎤 Багийн сүлд дуу", description: "Багийнхаа тухай 4 мөр дуу зохиогоод хамтдаа дуул. Бичлэг хийгээд үгийг нь тайлбарт бич.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎥 Нэг минутын кино", description: "Эхлэл, асуудал, төгсгөлтэй 1 минутын кино хий. Дор хаяж 3 хүн тоглоно. Багийнхаа зургийг ав.", pillar: "CREATE", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "CLOWN" },
  { title: "🖼️ Бяцхан үзэсгэлэн", description: "Баг нийлээд дор хаяж 8 бүтээлтэй үзэсгэлэн гарга: зураг, шүлэг, гар урлал. Ханан дээрх бүтээлүүдээ зураг ав.", pillar: "CREATE", difficulty: "LEGENDARY", minutes: 120, outdoor: false, bonusClass: "MAGE" },

  // CONNECT
  { title: "📵 Утасгүй хоол", description: "Гэр бүл эсвэл найзуудтайгаа нэг хоолоо утасгүй ид. Бүх утсыг ширээний голд овоолж зураг ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 30, outdoor: false, bonusClass: "NONE" },
  { title: "👵 Өвөө эмээгийн нууц", description: "Ахмад хүнээс 16 настай байхдаа юу хийдэг байсныг нь асуу. Хамгийн гайхсан зүйлээ зургийн хамт бич.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "CLOWN" },
  { title: "♟️ Ширээний тулаан", description: "Шатар, хөзөр, шагай аль нэгээр нүүр тулж тогло. Ялагч, ялагдагч хоёр нэг зурагт.", pillar: "CONNECT", difficulty: "EASY", minutes: 30, outdoor: false, bonusClass: "MAGE" },
  { title: "☎️ Жинхэнэ дуудлага", description: "Удаан яриагүй хүн рүүгээ чат биш, дуудлага хийж 5 минут ярь. Ярианы дараах царайгаа зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🫂 Гурван сайн үг", description: "Гурван өөр хүнд тус бүрд нь үнэн сайн үг нүүр тулж хэл. Нэгнийх нь инээмсэглэлийг зөвшөөрөлтэйгөөр зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎬 Гэр бүлийн дахин зураг", description: "Хуучин гэр бүлийн зургаа олоод яг тэр байрлалаар дахин ав. Хоёуланг нь зэрэгцүүл.", pillar: "CONNECT", difficulty: "HARD", minutes: 40, outdoor: false, bonusClass: "CLOWN" },
  { title: "🌙 Багийн гурван цаг", description: "Баг бүрэн цуглаж 3 цагийг дэлгэцгүй өнгөрөө. Эхэлсэн, дууссан цагаа бичээд хамтын зургаа ав.", pillar: "CONNECT", difficulty: "LEGENDARY", minutes: 180, outdoor: false, bonusClass: "NONE" },

  { title: "🧠 Найзын шалгалт", description: "Өөрийнхөө тухай 5 асуулт зохиогоод найзаа шалга. Хэдийг нь зөв таасныг бичээд хамт зургаа ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "📻 Ээжийн дуртай дуу", description: "Ээж, ааваасаа залуудаа юу сонсдог байсныг нь асуугаад хамт сонс. Дууны нэрийг бичээд хамт зургаа ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "👋 Шинэ танил", description: "Сургуулийнхаа ярьж үзээгүй нэг хүүхэдтэй танилц. Та хоёрт ижил байгаа нэг зүйлийг олоод бич.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🥟 Муухай буузны тэмцээн", description: "Гэр бүл эсвэл найзуудтайгаа хамт бууз чимх. Хамгийн муухайг нь шалгаруулаад эзэнтэй нь зураг ав.", pillar: "CONNECT", difficulty: "HARD", minutes: 90, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎲 Тоглоомын үдэш", description: "Дөрвөөс дээш хүнтэй ширээний тоглоомын үдэш зохион байгуул. Бүх утас нэг сагсанд. Сагс, хүмүүсээ хамт зураг ав.", pillar: "CONNECT", difficulty: "LEGENDARY", minutes: 150, outdoor: false, bonusClass: "MAGE" },

  // KIND
  { title: "🍵 Нууц цай", description: "Гэрийнхэндээ гуйлгахгүйгээр халуун цай аягалж өг. Аягыг нь зураг дээр буулга.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "🧹 Орцны баатар", description: "Орц эсвэл ангийнхаа нэг буланг цэвэрлэ. Өмнөх, дараах хоёр зургийг нэг болго.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "TANK" },
  { title: "💌 Гарын үсэгтэй талархал", description: "Багш, жижүүр, жолооч нэгэнд нь гараар талархлын зурвас бичиж өг. Зурвасаа зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🐦 Өвлийн зоог", description: "Шувуунд будаа, талхны үйрмэг цацаж өг. Хэд ирснийг нь тоолоод зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: true, bonusClass: "NONE" },
  { title: "📚 Нэг цагийн багш", description: "Дүү эсвэл ангийнхаа нэгэнд ойлгодоггүй хичээлийг нь тайлбарлаж өг. Бодсон дэвтрийг нь зураг ав.", pillar: "KIND", difficulty: "HARD", minutes: 45, outdoor: false, bonusClass: "MAGE" },
  { title: "🎁 Өмсөхөө больсон", description: "Багадсан, хэрэглэдэггүй 3 хувцсаа угааж бэлдээд хэрэгтэй хүнд өг. Бэлдсэн уутаа зураг ав.", pillar: "KIND", difficulty: "HARD", minutes: 45, outdoor: false, bonusClass: "NONE" },
  { title: "🦸 Багийн сайн үйлс", description: "Баг нийлж нэг айлд эсвэл сургуульдаа бодит тус хүргэ: цас цэвэрлэх, ном ангилах, юм зөөх. Ажлынхаа үеэр зураг ав.", pillar: "KIND", difficulty: "LEGENDARY", minutes: 90, outdoor: false, bonusClass: "TANK" },

  { title: "🍽️ Чимээгүй туслагч", description: "Гэрийнхээ бүх аяга тавгийг хэн ч хэлээгүй байхад угаа. Өмнөх, дараах хоёр зургийг нэг болго.", pillar: "KIND", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "NONE" },
  { title: "🔄 Ном солилцоо", description: "Уншсан сайн номоо найздаа өгөөд оронд нь нэгийг нь ав. Хоёр номоо хамт зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "📝 Нэргүй захиа", description: "Ангийнхаа гурван хүний ширээн дээр нэргүй, сайхан үгтэй зурвас үлдээ. Тавихаасаа өмнө зурвасуудаа зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "📱 Өвөөгийн утас", description: "Ахмад хүнд утас, компьютерийнх нь нэг асуудлыг шийдэж өг. Юу зассанаа бичээд зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "♻️ Нэг уут хог", description: "Гадаа бээлийтэй нэг уут хог түү. Дүүрсэн уутаа цэвэрхэн газрынхаа хамт зураг ав.", pillar: "KIND", difficulty: "HARD", minutes: 30, outdoor: true, bonusClass: "TANK" },

  // EXPLORE
  { title: "🗺️ Мэдэхгүй гудамж", description: "Гэрийнхээ ойролцоо урьд нь огт орж үзээгүй гудамж, дэлгүүр эсвэл орцоор ор. Нэрийг нь зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 20, outdoor: true, bonusClass: "TANK" },
  { title: "📖 Санамсаргүй хуудас", description: "Гэртээ байгаа, уншиж үзээгүй номыг таамгаар нээж 10 хуудас унш. Таалагдсан өгүүлбэрээ зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "🌌 Одны эрэл", description: "Шөнийн тэнгэрээс нэг одны ордыг нэрээр нь ол. Зураг авч дээр нь зурж харуул.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 10, outdoor: true, bonusClass: "MAGE" },
  { title: "🈶 Таван үг", description: "Чиний огт мэддэггүй хэлний 5 үгийг сурч, найздаа хэлж өг. Цаасан дээр бичээд зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🏛️ Музейн нэг цаг", description: "Музей, номын сан, галерейн аль нэгэнд ор. Хамгийн удаан ширтсэн зүйлийнхээ өмнө зогс.", pillar: "EXPLORE", difficulty: "HARD", minutes: 60, outdoor: false, bonusClass: "MAGE" },
  { title: "🧪 Гал тогооны туршилт", description: "Гэртээ аюулгүй нэг туршилт хий: ус хэдэн минутад хөлдөх, давс мөсийг хэрхэн хайлуулах. Үр дүнгээ бич.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "MAGE" },
  { title: "🎤 Гудамжны ганц асуулт", description: "Таньдаг том хүнээс мэргэжлийнх нь хамгийн хэцүү хэсгийг асуу. Хариултыг нь нэг өгүүлбэрт багтаа.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🚏 Эцсийн буудал", description: "Найзтайгаа нэг чиглэлийн автобусны эцсийн буудал хүртэл яв. Тэнд юу байгааг бусдад харуул.", pillar: "EXPLORE", difficulty: "LEGENDARY", minutes: 120, outdoor: false, bonusClass: "TANK" },
  { title: "👅 Нүдээ боосон амтлагч", description: "Найз чинь нүдийг чинь боогоод 5 өөр зүйл амсуулна. Хэдийг нь таасан бэ? Харшилтай зүйлээ эхлээд хэлээрэй. Царайгаа зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🌇 Нар жаргах минут", description: "Өнөөдөр нар хэдэн цагт жаргахыг таагаад, яг тэр мөчийн зургийг ав. Таасан цагаа бич.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: true, bonusClass: "NONE" },
  { title: "🔤 Монгол бичгээр", description: "Багийнхныхаа нэрийг монгол бичгээр бич. Цаасаа зураг авч, хэнийх нь хамгийн гоё болсныг бич.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "🌡️ Цаг уурч", description: "Өглөө, өдөр, орой гадаа хэдэн градус байгааг тэмдэглээд график зур. Графикаа зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🧭 Газрын зураггүй", description: "Найзтайгаа, газрын зураг харахгүйгээр урьд очиж үзээгүй нэг газар өдрийн цагаар оч. Очсон газраа зураг ав.", pillar: "EXPLORE", difficulty: "HARD", minutes: 60, outdoor: true, bonusClass: "TANK" },
  { title: "🏙️ Хотын таван нууц", description: "Баг нийлээд хотынхоо түүхтэй 5 газарт оч. Газар бүрээс нэг сонин баримт олж бичээд хамт зургаа ав.", pillar: "EXPLORE", difficulty: "LEGENDARY", minutes: 150, outdoor: true, bonusClass: "MAGE" },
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
  opts: { harsh?: boolean; winter?: boolean; avoid?: string[]; pillars?: Pillar[]; solo?: boolean; maxMinutes?: number; hard?: boolean } = {},
): PoolQuest[] {
  const avoid = new Set((opts.avoid ?? []).map(plain));
  const safe = QUEST_POOL.filter((q) => {
    if (opts.hard && q.difficulty !== "HARD" && q.difficulty !== "LEGENDARY") return false;
    if (opts.harsh && q.outdoor && q.minutes > 10) return false;
    if (opts.winter === false && /цас|өвл/i.test(q.title)) return false;
    if (opts.solo && (q.difficulty === "LEGENDARY" || /баг/i.test(`${q.title} ${q.description}`))) return false;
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
