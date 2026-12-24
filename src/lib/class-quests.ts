import type { PoolQuest } from "@/lib/quest-pool";

/**
 * Quests for a school day, for classes only. One student can do each of them in a break or after the
 * lessons, inside the building, with nothing but paper. Never during a lesson.
 */
export const CLASS_QUESTS: PoolQuest[] = [
  // MOVE
  { title: "🪜 Завсарлагааны шат", description: "Завсарлагаанаар сургуулийнхаа доод давхраас дээд давхар хүртэл хоёр удаа өгсөж буу. Сүүлчийн шатан дээр зургаа ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "🏀 Цаасан тэмцээн", description: "Ангийнхаа гурван хүнтэй цаасан бөмбөг саванд шидэх тэмцээн хий. Хүн бүр тав шидэнэ. Оноогоо самбарт бичээд зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🙆 Ширээний сунгалт", description: "Ширээнийхээ хажууд зогсоод хүзүү, мөр, нуруу, бугуйгаа 30 секунд сунга. Нэгийг нь хажуугийн хүндээ зааж өгөөд хамт зургаа ав.", pillar: "MOVE", difficulty: "EASY", minutes: 5, outdoor: false, bonusClass: "TANK" },
  { title: "🚶 Алхаад ярь", description: "Нэг завсарлагааг сууж биш алхаж өнгөрөө. Ангийнхаа нэг хүнтэй коридороо тав тойр. Юу ярьснаа нэг өгүүлбэрээр бичиж зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "⏱️ Сандалгүй завсарлага", description: "Нэг завсарлагааг огт суухгүй өнгөрөө. Хэдэн алхам алхсанаа тоолж, тоогоо цаасан дээр бичээд зураг ав.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },

  // CREATE
  { title: "🖍️ Самбарын бүтээл", description: "Хичээл тарсны дараа самбарт нэг зураг эхэл. Ангийнхан чинь тус бүр нэг зураас нэмнэ. Арчихаасаа өмнө юу болсныг нь зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "💬 Комикс хичээл", description: "Өнөөдөр сурсан нэг зүйлээ гурван зурагтай комикс болгож цаасан дээр зур. Тэр хичээлийн багшид үзүүлээд зураг ав.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "🎵 Томьёоны дуу", description: "Цээжлэх ёстой нэг дүрэм, томьёогоо мэддэг дууныхаа аянд оруул. Ангийнхандаа дуулж өгөөд бичлэг хий.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🔖 Өгүүлбэртэй хавчуурга", description: "Цаасаар хавчуурга хийгээд дээр нь өнөөдөр сонссон хамгийн сайхан өгүүлбэрээ бич. Номондоо хавчуулаад зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "🚪 Хаалганы мэндчилгээ", description: "Ангидаа орж ирсэн хүн бүр инээхээр нэг мэндчилгээ зохиож гараар бич. Багшаасаа зөвшөөрөл аваад хаалгандаа нааж, зураг ав.", pillar: "CREATE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },

  // CONNECT
  { title: "🪑 Өөр ширээ", description: "Өдрийн хоолоо өмнө нь хамт идэж байгаагүй ангийнхаа хүнтэй ид. Мэддэггүй байсан гурван зүйлийг нь асуугаад хамт зургаа ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "👋 Гурван шинэ нэр", description: "Өөр ангийн гурван хүнтэй танилц. Нэр, дуртай зүйлийг нь цаасан дээр бичээд хуудсаа зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎤 Багш сурагч байхдаа", description: "Нэг багшаасаа бидний насанд ямар сурагч байсныг нь асуу. Хамгийн гайхсан хариултаа цаасан дээр бичээд зураг ав.", pillar: "CONNECT", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "📵 Утасгүй завсарлага", description: "Гурав, дөрвүүлээ утсаа нэг дор овоолоод зураг ав. Завсарлага дуустал хэн ч хүрэхгүй.", pillar: "CONNECT", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🔗 Магтаалын гинж", description: "Ангийнхаа нэг хүнд чин сэтгэлийн магтаал хэл. Тэр хүн дараагийн хүнд хэлнэ. Гинж хэдэн хүнд хүрснийг цаасан дээр бичээд зураг ав.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },

  // KIND
  { title: "🧽 Жижүүрийн туслах", description: "Өнөөдрийн жижүүрт самбар арчих, сандал тавихад нь тусал. Цэвэрхэн болсон ангиа зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "🦸 Сургуулийн баатар", description: "Цэвэрлэгч, жижүүр, тогоочийн нэгнийх нь нэрийг асууж, баярлалаа гэж хэл. Түүнд гараар бичиж өгсөн картаа зураг ав.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "📝 Ирээгүй хүний дэвтэр", description: "Өнөөдөр ирээгүй ангийнхандаа нэг хичээлийн тэмдэглэлээ гаргацтай бичиж бэлд. Бэлэн болсон хуудсаа зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "🧠 Арван минутын багш", description: "Сайн мэддэг нэг сэдвээ ойлгоогүй байгаа ангийнхаа хүнд арван минут тайлбарла. Хамт бодсон хуудсаа зураг ав.", pillar: "KIND", difficulty: "MEDIUM", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "🪴 Ангийн цэцэг", description: "Ангийнхаа цэцгийг усалж, навчны тоосыг нь арч. Цэцэггүй бол цонхны тавцангаа цэвэрлэ. Өмнөх, дараах хоёр зургийг ав.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },

  // EXPLORE
  { title: "📖 Таамгийн ном", description: "Сургуулийнхаа номын сангаас нүдээ аниад нэг ном ав. Эхний хоёр хуудсыг уншаад цааш юу болохыг таамагла. Хавтсыг нь зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "❓ Асуугаагүй асуулт", description: "Хичээл дээр ойлгоогүй үлдсэн нэг зүйлээ завсарлагаанаар багшаасаа асуу. Хариуг нь өөрийнхөөрөө бичээд зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "🏛️ Сургуулийн түүх", description: "Сургуулийнхаа хамгийн хуучин цом, гэрэл зураг, эд зүйлийг ол. Хэдэн оных болохыг нь асууж мэдээд зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🔢 Таамаг ба тоо", description: "Сургуулийнхаа шатны гишгүүр, цонх, хаалганы аль нэгийг эхлээд таамаглаад дараа нь тоол. Хоёр тоогоо бичээд зураг ав.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "MAGE" },
  { title: "🗺️ Цээжний зураг", description: "Сургуулийнхаа газрын зургийг цээжээр зур. Дараа нь тойрч үзээд мартсан гурван зүйлээ өөр өнгөөр нэм. Цаасаа зураг ав.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "MAGE" },
];
