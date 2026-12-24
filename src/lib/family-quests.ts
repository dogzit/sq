import type { PoolQuest } from "@/lib/quest-pool";

/**
 * Quests for a family team: a parent and a child who are home together for an hour in the evening.
 * They speak to both at once, so nobody is called "чи" in them. The long ones come on free days only.
 */
export const FAMILY_QUESTS: PoolQuest[] = [
  // MOVE
  { title: "🌙 Оройн тойрог", description: "Оройн хоолны дараа утсаа гэртээ үлдээгээд хорооллоо хамт нэг тойроорой. Буцаж ирээд хаалганыхаа өмнө зургаа аваарай.", pillar: "MOVE", difficulty: "EASY", minutes: 20, outdoor: true, bonusClass: "TANK" },
  { title: "🎈 Унагаж болохгүй", description: "Агаарын бөмбөлөг эсвэл цаасан бөмбөгийг газар унагалгүй хамт 50 удаа цохиорой. Хамгийн сайн тоогоо бичээд зураг аваарай.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🧘 Унтахын өмнөх сунгалт", description: "Зурагт, утсаа унтраагаад 10 минут хамт сунгаарай. Хүн бүр нэг хөдөлгөөн зааж өгнө. Хамгийн инээдтэйг нь зураг аваарай.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "🏅 Гэрийн олимп", description: "Гэртээ гурван төрөлт олимп зохиогоорой: нэг хөл дээр зогсох, оймс шидэх, шагай няслах. Цаасан медалиа зүүгээд зургаа аваарай.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "CLOWN" },
  { title: "🧹 Арван минутын уралдаан", description: "Хөгжим тавиад 10 минутын дотор хэн илүү олон зүйлийг байранд нь тавихыг уралдаарай. Өмнөх, дараах хоёр зургийг аваарай.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "TANK" },
  { title: "💪 Хамт зөөе", description: "Гэрийн хүнд ажлыг хувааж хийгээрэй: ус, түлш, хог, дэлгүүрийн ачаа. Зөөсөн зүйлтэйгээ хамт зургаа аваарай.", pillar: "MOVE", difficulty: "EASY", minutes: 10, outdoor: true, bonusClass: "TANK" },
  { title: "🚌 Нэг буудлын өмнө", description: "Гэртээ харихдаа нэг буудлын өмнө буугаад үлдсэн замаа хамт алхаарай. Замд анзаарсан нэг сонин зүйлээ зураг аваарай.", pillar: "MOVE", difficulty: "EASY", minutes: 20, outdoor: true, bonusClass: "TANK" },
  { title: "☃️ Гэр бүлийн цасан хүн", description: "Гэр бүлийнхнээ дуурайсан цасан хүн хийгээрэй. Аль нь хэн болохыг нэг хөршөөрөө таалгаад зураг аваарай.", pillar: "MOVE", difficulty: "MEDIUM", minutes: 40, outdoor: true, bonusClass: "CLOWN", season: "өвөл" },
  { title: "🥾 Гэр бүлийн аялал", description: "Ойролцоох уул, ой руу хамт алхаарай. Хоолоо гэрээсээ авч, хогоо буцаагаад авчраарай. Хамгийн хол хүрсэн газраа зургаа аваарай.", pillar: "MOVE", difficulty: "LEGENDARY", minutes: 180, outdoor: true, bonusClass: "TANK" },

  // CREATE
  { title: "🛡️ Гэр бүлийн сүлд", description: "Гэр бүлдээ нэг сүлд зохиогоорой: нэг амьтан, нэг өнгө, нэг үг. Цаасан дээр зурж хаалгандаа наагаад зураг аваарай.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 25, outdoor: false, bonusClass: "MAGE" },
  { title: "🍕 Байгаа бүхнээрээ", description: "Дэлгүүр орохгүй, гэрт байгаа зүйлээр урьд нь хийж үзээгүй хоол хамт зохиогоорой. Нэр өгөөд тавгаа зураг аваарай.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 45, outdoor: false, bonusClass: "NONE" },
  { title: "📺 Гэрийн мэдээ", description: "Энэ долоо хоногт гэрт болсон гурван явдлыг телевизийн мэдээ шиг хөтөлж, нэг минутын бичлэг хийгээрэй. Цаг агаараа мартаж болохгүй.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🙈 Нүдээ аниад зур", description: "Бие биеийнхээ царайг нүдээ аниад нэг минутад зураарай. Аль нь хэн болохыг таагаад, зурсан цаасаа зураг аваарай.", pillar: "CREATE", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🎭 Дүрээ солих орой", description: "Хүүхэд нь эцэг эх, эцэг эх нь хүүхэд болоод өглөө гэрээс гарах үеийг жүжиглээрэй. 30 секунд бичлэг хийгээрэй.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🏡 Арван жилийн дараах гэр", description: "Мөрөөдлийн гэрээ хамт зураарай. Хүн бүр өөрийнхөө өрөөг зурна. Давхар нэмэх үнэгүй. Цаасаа зураг аваарай.", pillar: "CREATE", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "🎵 Манай гэрийн дуулал", description: "Мэддэг дууныхаа нэг бадгийг өөрсдийнхөө тухай болгож сольж бичээрэй. Хамт дуулаад бичлэг хийгээрэй.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "💌 Таван жилийн захидал", description: "Таван жилийн дараах гэр бүлдээ хамт захидал бичээрэй. Дугтуйлж, нээх огноогоо дээр нь бичээд зураг аваарай.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "🪡 Гарын ур", description: "Ахмад нь гараараа хийж чаддаг нэг зүйлээ зааж өгнө: товч хадах, зангилаа зангидах, хуушуур нугалах. Сурсан хүний бүтээлийг зураг аваарай.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "TANK" },
  { title: "🧦 Оймсон театр", description: "Хуучин оймсоор хоёр хүүхэлдэй хийж, гэртээ нэг минутын театр тоглоорой. Тоглолтоо бичлэг болгоорой.", pillar: "CREATE", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "CLOWN" },

  // CONNECT
  { title: "🔮 Бие биеэ таа", description: "Хүн бүр өөрийнхөө тухай гурван асуулт бичнэ: дуртай хоол, айдаг зүйл, мөрөөдөл. Нөгөөх нь хариултыг нь таана. Оноогоо бичээд зураг аваарай.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🎒 Арван таван нас", description: "Ээж, аав 15 настайдаа юуг мөрөөдөж, юунаас айдаг байснаа ярина. Хүүхэд нь одоогийнхоо тухай хэлнэ. Хамт зургаа аваарай.", pillar: "CONNECT", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🗝️ Гурван шинэ асуулт", description: "Бие биеэсээ урьд нь огт асууж байгаагүй гурван зүйл асуугаарай. Хамгийн гайхсан хариултаа бичээд цаасаа зураг аваарай.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
  { title: "🎲 Тэр үеийн тоглоом", description: "Эцэг эх нь багадаа тоглодог байсан тоглоомоо, хүүхэд нь одоо дуртай тоглоомоо зааж өгнө. Хоёуланг нь тоглоод зураг аваарай.", pillar: "CONNECT", difficulty: "MEDIUM", minutes: 40, outdoor: false, bonusClass: "CLOWN" },
  { title: "🍵 Сайхан, хэцүү хоёр мөч", description: "Зурагт, утасгүй хамт цай уугаарай. Хүн бүр өнөөдрийн хамгийн сайхан, хамгийн хэцүү мөчөө хэлнэ. Аягануудаа зураг аваарай.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "☎️ Холын хамаатан", description: "Удаан яриагүй нэг төрөлдөө чанга яригч дээр тавиад хамт залгаарай. 10 минут ярина. Нөгөө утсаараа зургаа аваарай.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "♟️ Дэлгэцгүй тэмцээн", description: "Даам, шатар, шагайгаас нэгийг сонгоод гурван удаа тоглоорой. Оноогоо цаасан дээр тэмдэглэж, ялагчтайгаа зураг аваарай.", pillar: "CONNECT", difficulty: "EASY", minutes: 30, outdoor: false, bonusClass: "MAGE" },
  { title: "👶 Чамайг бага байхад", description: "Эцэг эх нь хүүхдийнхээ бага насны нэг инээдтэй явдлыг, хүүхэд нь санаж байгаа хамгийн эхний зүйлээ ярина. Хуучин зургаа барьж зураг аваарай.", pillar: "CONNECT", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🤫 Үггүй хоол", description: "Оройн хоолны эхний 10 минутад нэг ч үг хэлэхгүй, зөвхөн дохиогоор ярилцаарай. Хамгийн инээдтэй дохиог зураг аваарай.", pillar: "CONNECT", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "CLOWN" },
  { title: "🔌 Дэлгэцгүй орой", description: "Оройн 7 цагаас унтах хүртэл нэг ч дэлгэц асаахгүй. Оронд нь юу хийснээ жагсааж бичээд унтахын өмнө зураг аваарай.", pillar: "CONNECT", difficulty: "HARD", minutes: 150, outdoor: false, bonusClass: "MAGE" },

  // KIND
  { title: "🤲 Нэрээ хэлэхгүй тус", description: "Гэрийнхээ нэг хүний ажлыг түүнд хэлэлгүй хийгээрэй. Хэн хийснийг нь оройн хоолон дээр таалгана. Хийсэн ажлаа зураг аваарай.", pillar: "KIND", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "NONE" },
  { title: "🧓 Ахмад хүндээ тусал", description: "Өвөө, эмээ эсвэл ахмад хөршийнхөө нэг ажлыг хамт хийж өгөөрэй. Зөвшөөрлийг нь аваад хамт зургаа аваарай.", pillar: "KIND", difficulty: "MEDIUM", minutes: 45, outdoor: false, bonusClass: "TANK" },
  { title: "📝 Хөргөгчний талархал", description: "Гэрийнхээ хүн бүрд нэг талархлын үг бичээд хөргөгч, толин дээр наагаарай. Наалтуудаа зураг аваарай.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "🧥 Багадсан хувцас", description: "Багадсан хувцас, уншсан номоо нэг уут болгож ялгаарай. Хэнд өгөхөө хамт шийдээд уутаа зураг аваарай.", pillar: "KIND", difficulty: "MEDIUM", minutes: 40, outdoor: false, bonusClass: "NONE" },
  { title: "🍲 Хөршийн таваг", description: "Хийсэн хоол, боовноосоо хөршдөө хамт аваачиж өгөөрэй. Гарахаасаа өмнө тавгаа зураг аваарай.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "CLOWN" },
  { title: "🐦 Шувууны өвлийн хоол", description: "Хуванцар саваар тэжээлийн сав хийж, цонхны гадна эсвэл хашаандаа шувуунд будаа, үр тариа тавиарай. Саваа зураг аваарай.", pillar: "KIND", difficulty: "MEDIUM", minutes: 20, outdoor: false, bonusClass: "MAGE", season: "өвөл" },
  { title: "🌅 Маргаашийн бэлэг", description: "Маргааш өглөө бие биедээ хэрэг болох нэг зүйлийг өнөө орой бэлдээрэй: хувцас, цүнх, өглөөний цай. Бэлдсэнээ зураг аваарай.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: false, bonusClass: "NONE" },
  { title: "🧤 Орцны баатрууд", description: "Орц, хашааныхаа урд 10 минут хамт цэвэрлээрэй. Өмнөх, дараах хоёр зургийг аваарай.", pillar: "KIND", difficulty: "EASY", minutes: 10, outdoor: true, bonusClass: "TANK" },
  { title: "🎁 Баярын бус бэлэг", description: "Мөнгө зарахгүйгээр бие биедээ гараар нэг жижиг бэлэг хийгээрэй. Солилцож байгаа мөчөө зураг аваарай.", pillar: "KIND", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "MAGE" },
  { title: "🍳 Хүүхдийн ресторан", description: "Өнөөдрийн оройн хоолыг хүүхэд нь удирдаж, эцэг эх нь туслахаар ажиллана. Гараар бичсэн цэс, хоолоо зураг аваарай.", pillar: "KIND", difficulty: "HARD", minutes: 75, outdoor: false, bonusClass: "TANK" },

  // EXPLORE
  { title: "🏘️ Ээж, аавын багын гудамж", description: "Ээж, аавын багадаа тоглодог байсан газар хамт очоорой. Юу өөрчлөгдсөнийг асуугаад тэндээ зургаа аваарай.", pillar: "EXPLORE", difficulty: "HARD", minutes: 90, outdoor: true, bonusClass: "CLOWN" },
  { title: "📚 Ээлжлэн унших", description: "Нэг номын эхний бүлгийг ээлжлэн чангаар уншаарай. Цааш юу болохыг хүн бүр таамаглаад номынхоо хавтсыг зураг аваарай.", pillar: "EXPLORE", difficulty: "EASY", minutes: 20, outdoor: false, bonusClass: "MAGE" },
  { title: "✨ Долоон бурхан", description: "Гараад тэнгэрээс Долоон бурхан одыг хамт олоорой. Хаана байсныг нь цаасан дээр тэмдэглээд зураг аваарай.", pillar: "EXPLORE", difficulty: "EASY", minutes: 10, outdoor: true, bonusClass: "MAGE" },
  { title: "🗺️ Зуны аяллын зам", description: "Зун хамт очих нэг газраа сонгоод замын зургийг нь гараар зураарай. Хэдэн км, юу авч явахаа бичээд зураг аваарай.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 30, outdoor: false, bonusClass: "MAGE" },
  { title: "🏛️ Музейн хагас өдөр", description: "Хамт нэг музей эсвэл номын санд ороорой. Хүн бүр хамгийн гайхсан зүйлээ сонгож, яагаад гэдгээ хэлнэ. Гадаа нь зургаа аваарай.", pillar: "EXPLORE", difficulty: "HARD", minutes: 120, outdoor: false, bonusClass: "MAGE" },
  { title: "👅 Нүдээ боогоод таа", description: "Гэртээ байгаа таван хүнсийг нүдээ боогоод амтаар нь таагаарай. Ээлжилж, оноогоо цаасан дээр бичээд зураг аваарай.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🔧 Эвдэрхий зүйлийн эмч", description: "Гэрт байгаа эвдэрхий нэг зүйлийг хамт засаарай. Цахилгаан, хийн хэрэгсэл хамаарахгүй. Зассан зүйлээ зураг аваарай.", pillar: "EXPLORE", difficulty: "MEDIUM", minutes: 40, outdoor: false, bonusClass: "TANK" },
  { title: "💬 Шинэ үг, хуучин үг", description: "Хүүхэд нь залуусын таван үг, эцэг эх нь мартагдаж байгаа таван үг заана. Утгыг нь бичээд цаасаа зураг аваарай.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "CLOWN" },
  { title: "🧭 Хүүхэд замч", description: "Гадаа гараад замаа зөвхөн хүүхэд нь сонгоно. 20 минут араас нь яваарай. Хүрсэн газраа зураг аваарай.", pillar: "EXPLORE", difficulty: "EASY", minutes: 20, outdoor: true, bonusClass: "TANK" },
  { title: "🥚 Гэрийн эрдэмтэд", description: "Өндөг усанд хөвөх үү, живэх үү? Их давс хийвэл яах вэ? Эхлээд таамаглаад дараа нь туршиж, болсон зүйлийг зураг аваарай.", pillar: "EXPLORE", difficulty: "EASY", minutes: 15, outdoor: false, bonusClass: "MAGE" },
];
