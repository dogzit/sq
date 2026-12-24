/**
 * Everything the shop sells. `prisma/seed.ts` writes this list to the database, and the app reads
 * from it how a title looks when it is worn. Prices suit a player who earns about 60 to 100 coins a day:
 * COMMON 2 to 4 days, RARE about a week, EPIC two weeks, LEGENDARY a month or more.
 */
export type ItemType = "TITLE" | "AVATAR_FRAME" | "XP_BOOST" | "BUFF" | "DEBUFF" | "QUEST_REROLL";
export type Rarity = "COMMON" | "RARE" | "EPIC" | "LEGENDARY";

export interface CatalogItem {
  name: string;
  description: string;
  /** 0 for the things that only an event (`rewards` in events.ts), a contest (`PRIZES` in contest-rules.ts) or the city (`CITY_STEPS` in city-rules.ts) gives. The shop does not sell them. */
  price: number;
  itemType: ItemType;
  /** TITLE: the worn text. AVATAR_FRAME: a key of FRAME_COLORS, for two people without the "-l" or "-r" at its end. XP items: the multiplier. Reroll: "1" or "hard". */
  value: string;
  iconEmoji: string;
  rarity: Rarity;
  /** How long an XP item works. */
  durationHours?: number;
}

const title = (value: string, iconEmoji: string, rarity: Rarity, price: number, description: string): CatalogItem => ({
  name: value, value, iconEmoji, rarity, price, description, itemType: "TITLE",
});

export const SHOP_ITEMS: CatalogItem[] = [
  title("Шөнийн шувуу", "🦉", "COMMON", 200, "Бүгд унтсан хойно сэргэдэг хүнд"),
  title("Бүгдийн найз", "🦋", "COMMON", 250, "Коридорт таньдаггүй хүн нь байхгүй"),
  title("Пиксел баатар", "🎮", "COMMON", 250, "Хуучны тоглоомын сүнстэй нэгэнд"),
  title("Мемийн хаан", "😎", "COMMON", 300, "Багийн чатыг ганцаараа амьдруулдаг"),
  title("Салхи", "💨", "COMMON", 300, "Quest-ийг хамгийн түрүүнд дуусгадаг"),
  title("Сүүдэр", "🌑", "RARE", 500, "Чимээгүй ирээд quest хийчихээд алга болдог"),
  title("Ганц чоно", "🐺", "RARE", 550, "Ганцаараа ч сүрэг шиг хүчтэй"),
  title("Оюуны аварга", "🧩", "RARE", 600, "Асуулт бүрийн хариуг мэддэг"),
  title("Анхдагч", "🧭", "RARE", 650, "Хэний ч яваагүй газраар явдаг"),
  title("Quest-ийн эзэн", "👑", "RARE", 700, "Quest үлдээдэггүй хүнд"),
  title("Төмөр зориг", "🛡️", "EPIC", 1200, "Дарааллаа хэзээ ч тасалдаггүй"),
  title("Скролл ялагч", "⚡", "LEGENDARY", 3000, "Утас нь биш, өөрөө удирддаг"),
  title("Өвлийн баатар", "❄️", "LEGENDARY", 0, "2027 оны шинэ жилийн таван quest-ийг бүгдийг хийсэн"),
  title("Битүү цатгалан", "🥟", "LEGENDARY", 0, "2027 оны Цагаан сарын таван quest-ийг бүгдийг хийсэн"),
  title("Халуун сэтгэл", "💌", "LEGENDARY", 0, "2027 оны Зүрхний долоо хоногийн таван quest-ийг бүгдийг хийсэн"),
  title("Босс унагагч", "⚔️", "EPIC", 0, "Ангиудын тэмцээнд дөрвөн боссыг унагахад тусалсан"),
  title("Гэрэл асаагч", "💡", "EPIC", 0, "Гэрэлт хотод сайн үйлээрээ цонх асаасан"),

  { name: "Сүүтэй цай", description: "Аягалаад уу. Бага зэрэг сэргээнэ", price: 120, itemType: "XP_BOOST", value: "1.15", iconEmoji: "🍵", rarity: "COMMON", durationHours: 12 },
  { name: "Бууз", description: "Арван бууз идсэн хүн шиг хүчтэй болно", price: 300, itemType: "XP_BOOST", value: "1.30", iconEmoji: "🥟", rarity: "RARE", durationHours: 24 },
  { name: "Хорхог", description: "Халуун чулуутай нь. Хамгийн их хүч өгнө", price: 700, itemType: "XP_BOOST", value: "1.50", iconEmoji: "🍖", rarity: "EPIC", durationHours: 24 },

  { name: "Тав!", description: "Найзынхаа алгыг таш. Урам орно", price: 120, itemType: "BUFF", value: "1.25", iconEmoji: "🖐️", rarity: "COMMON", durationHours: 24 },
  { name: "Далавч", description: "Найздаа далавч зүүж өг", price: 300, itemType: "BUFF", value: "1.50", iconEmoji: "🪽", rarity: "RARE", durationHours: 24 },
  { name: "Пуужин", description: "Найзаа шууд сансарт илгээ", price: 600, itemType: "BUFF", value: "1.75", iconEmoji: "🚀", rarity: "EPIC", durationHours: 24 },

  { name: "Цасан бөмбөг", description: "Ар нуруунд нь онох нь хамгийн сайхан", price: 80, itemType: "DEBUFF", value: "0.85", iconEmoji: "❄️", rarity: "COMMON", durationHours: 6 },
  { name: "Банана хальс", description: "Замд нь чимээгүй тавиад хүлээ", price: 180, itemType: "DEBUFF", value: "0.75", iconEmoji: "🍌", rarity: "RARE", durationHours: 12 },
  { name: "Бор үүл", description: "Толгой дээр нь үүл дагаж явна", price: 400, itemType: "DEBUFF", value: "0.50", iconEmoji: "🌧️", rarity: "EPIC", durationHours: 12 },

  { name: "Шоо", description: "Таалагдаагүй quest-ээ шоо хаяж соль", price: 100, itemType: "QUEST_REROLL", value: "1", iconEmoji: "🎲", rarity: "COMMON" },
  { name: "Алтан шоо", description: "Хэцүү, шагнал ихтэй quest гарцаагүй буулгана", price: 250, itemType: "QUEST_REROLL", value: "hard", iconEmoji: "🎰", rarity: "RARE" },

  { name: "Неон цагираг", description: "Гурван өнгийн неон гэрэл тойрон эргэнэ", price: 300, itemType: "AVATAR_FRAME", value: "neon-ring", iconEmoji: "💚", rarity: "COMMON" },
  { name: "Муур", description: "Чихээ хөдөлгөнө, сарвуугаараа барина", price: 350, itemType: "AVATAR_FRAME", value: "cat-ears", iconEmoji: "🐱", rarity: "COMMON" },
  { name: "Салиа", description: "Толгой дээр чинь жижигхэн найз суучихна", price: 400, itemType: "AVATAR_FRAME", value: "slime-drip", iconEmoji: "🟢", rarity: "COMMON" },
  { name: "Пиксел тоглоом", description: "Гурван амь, нэг зоос, нэг сүнс", price: 600, itemType: "AVATAR_FRAME", value: "pixel-quest", iconEmoji: "👾", rarity: "RARE" },
  { name: "Чихэвч", description: "Доор нь хөгжим чинь үсэрнэ", price: 650, itemType: "AVATAR_FRAME", value: "headphones", iconEmoji: "🎧", rarity: "RARE" },
  { name: "Галан дөл", description: "Дээшээ дүрэлзэх гурван өнгийн дөл", price: 700, itemType: "AVATAR_FRAME", value: "fire-frame", iconEmoji: "🔥", rarity: "RARE" },
  { name: "Гүйлсний цэцэг", description: "Хавар хамгийн түрүүнд цэцэглэдэг мөчир", price: 750, itemType: "AVATAR_FRAME", value: "blossom", iconEmoji: "🌸", rarity: "RARE" },
  { name: "Мөсөн титэм", description: "Хөвсгөлийн мөсөөр хийсэн титэм", price: 800, itemType: "AVATAR_FRAME", value: "ice-crown", iconEmoji: "❄️", rarity: "RARE" },
  { name: "Акулын ам", description: "Чамайг бараг залгичихсан", price: 1100, itemType: "AVATAR_FRAME", value: "shark-bite", iconEmoji: "🦈", rarity: "EPIC" },
  { name: "Чөтгөр", description: "Эвэр, далавч, бас сүүлтэй", price: 1200, itemType: "AVATAR_FRAME", value: "devil-horns", iconEmoji: "😈", rarity: "EPIC" },
  { name: "Сахиусан", description: "Гэгээн цагираг, цагаан далавч", price: 1200, itemType: "AVATAR_FRAME", value: "angel-halo", iconEmoji: "😇", rarity: "EPIC" },
  { name: "Галактик", description: "Мананцар дундуур хөвөх сансрын нисгэгч", price: 1300, itemType: "AVATAR_FRAME", value: "galaxy-border", iconEmoji: "🌌", rarity: "EPIC" },
  { name: "Хар нүх", description: "Гэрлийг хүртэл сордог эргүүлэг", price: 1400, itemType: "AVATAR_FRAME", value: "void-pulse", iconEmoji: "🟣", rarity: "EPIC" },
  { name: "Галт шувуу", description: "Хоёр талдаа дэвэх алтан далавч", price: 1500, itemType: "AVATAR_FRAME", value: "phoenix-pulse", iconEmoji: "🦅", rarity: "EPIC" },
  { name: "Аянга", description: "Толгой дээр чинь аянга буулгадаг үүл", price: 1600, itemType: "AVATAR_FRAME", value: "lightning-flicker", iconEmoji: "⚡", rarity: "EPIC" },
  { name: "Баатрын дуулга", description: "Улаан цацагтай дуулга, хоёр сэлэм", price: 2800, itemType: "AVATAR_FRAME", value: "hero-helm", iconEmoji: "⚔️", rarity: "LEGENDARY" },
  { name: "Алтан луу", description: "Чамайг ороож хамгаалах луу", price: 3000, itemType: "AVATAR_FRAME", value: "dragon-frame", iconEmoji: "🐉", rarity: "LEGENDARY" },
  { name: "Очир алмаз", description: "Арван хоёр чулуу, оройд нь нэг том", price: 3200, itemType: "AVATAR_FRAME", value: "diamond-sparkle", iconEmoji: "💎", rarity: "LEGENDARY" },
  { name: "Нар хиртэлт", description: "Хар нарны ард гарах алтан туяа", price: 3400, itemType: "AVATAR_FRAME", value: "eclipse-spin", iconEmoji: "🌗", rarity: "LEGENDARY" },
  { name: "Туйлын туяа", description: "Тайгын дээгүүр бүжиглэх ногоон гэрэл", price: 3600, itemType: "AVATAR_FRAME", value: "aurora-spin", iconEmoji: "🌠", rarity: "LEGENDARY" },
  { name: "Хагас зүрх", description: "Зэрэгцэхэд нэг бүтэн зүрх болно", price: 500, itemType: "AVATAR_FRAME", value: "pair-heart", iconEmoji: "💗", rarity: "RARE" },
  { name: "Нар, сар", description: "Нэг нь өдөр, нөгөө нь шөнө", price: 900, itemType: "AVATAR_FRAME", value: "pair-sky", iconEmoji: "🌞", rarity: "RARE" },
  { name: "Хоёр муур", description: "Сүүлээрээ хамтдаа зүрх зурна", price: 1400, itemType: "AVATAR_FRAME", value: "pair-cats", iconEmoji: "🐈", rarity: "EPIC" },
  { name: "Солонго", description: "Борооны дараах солонго, хоёр үүлтэй", price: 3800, itemType: "AVATAR_FRAME", value: "rainbow-pulse", iconEmoji: "🌈", rarity: "LEGENDARY" },
  { name: "Шинэ жил 2027", description: "Гэрэлт гирлянд, цасан хүн, нэг бэлэг. Дахиж гарахгүй", price: 0, itemType: "AVATAR_FRAME", value: "newyear-2027", iconEmoji: "🎄", rarity: "LEGENDARY" },
  { name: "Цагаан сар 2027", description: "Хөх хадаг, таван үе боов, нэг хурга. Дахиж гарахгүй", price: 0, itemType: "AVATAR_FRAME", value: "tsagaansar-2027", iconEmoji: "🐑", rarity: "LEGENDARY" },
  { name: "Захидал 2027", description: "Дугтуйны судалтай цагираг, лац, шуудангийн тагтаа. Дахиж гарахгүй", price: 0, itemType: "AVATAR_FRAME", value: "heart-2027", iconEmoji: "💌", rarity: "LEGENDARY" },
  { name: "Аварга", description: "Алтан лавр, хөх хадаг, цом. Ангиудын тэмцээнд түрүүлсэн", price: 0, itemType: "AVATAR_FRAME", value: "champion", iconEmoji: "🏆", rarity: "LEGENDARY" },
  { name: "Гэрэлт хот", description: "Чамайг тойрсон бяцхан хот. 1,000 цонхыг хамт асаасан", price: 0, itemType: "AVATAR_FRAME", value: "city-lights", iconEmoji: "🌃", rarity: "LEGENDARY" },
  { name: "Найзын бугуйвч", description: "Гараар сүлжсэн, дөрвөн үсэгтэй. Урьсан найзтайгаа хоёулаа авна", price: 0, itemType: "AVATAR_FRAME", value: "friend-bracelet", iconEmoji: "🧶", rarity: "EPIC" },
  { name: "Нарны аймаг", description: "Гараг бүр өөрийн замаар эргэнэ", price: 4500, itemType: "AVATAR_FRAME", value: "cosmic-rainbow", iconEmoji: "🪐", rarity: "LEGENDARY" },
];

const TITLES = new Map(SHOP_ITEMS.filter((i) => i.itemType === "TITLE").map((i) => [i.value, i]));

/** How a worn title looks. A title that an admin made up is shown as a common one. */
export const titleLook = (value: string): { rarity: Rarity; emoji: string | null } => ({
  rarity: TITLES.get(value)?.rarity ?? "COMMON",
  emoji: TITLES.get(value)?.iconEmoji ?? null,
});

/** The main colour of each frame. The map draws only a ring of it, the rest of the app draws the whole frame. */
export const FRAME_COLORS: Record<string, string> = {
  "neon-ring": "#C8FF3D",
  "fire-frame": "#FF7A1A",
  "ice-crown": "#8FE6FF",
  "galaxy-border": "#8E6BFF",
  "void-pulse": "#C04BFF",
  "phoenix-pulse": "#FFB03A",
  "lightning-flicker": "#5BE1FF",
  "dragon-frame": "#F0B92E",
  "diamond-sparkle": "#DDF1FF",
  "eclipse-spin": "#FFD45C",
  "aurora-spin": "#3DFFA2",
  "rainbow-pulse": "#FF7AB2",
  "cosmic-rainbow": "#7C8CFF",
  "cat-ears": "#FF9F45",
  "slime-drip": "#4FD96B",
  "headphones": "#6B4DFF",
  "blossom": "#FFB0CF",
  "pixel-quest": "#3DD9FF",
  "shark-bite": "#5B9BDB",
  "devil-horns": "#E0193F",
  "angel-halo": "#FFE27A",
  "hero-helm": "#FFC83D",
  "newyear-2027": "#2FBF71",
  "tsagaansar-2027": "#2E8BFF",
  "heart-2027": "#FF6FA8",
  "champion": "#FFC83D",
  "city-lights": "#FFB84D",
  "friend-bracelet": "#FF5C9E",
  "pair-heart-l": "#FF3D8B",
  "pair-heart-r": "#FF6BA6",
  "pair-sky-l": "#FFC83D",
  "pair-sky-r": "#7C8CFF",
  "pair-cats-l": "#FF9F45",
  "pair-cats-r": "#8E93B8",
};

/** "+30%" or "−25%" */
export const effectPercent = (multiplier: number | string) => {
  const p = Math.round((Number(multiplier) - 1) * 100);
  return `${p < 0 ? "−" : "+"}${Math.abs(p)}%`;
};

/** "5 цаг 12 мин" until the date, or null when it has passed */
export function timeLeft(until: string | Date, now = Date.now()): string | null {
  const min = Math.ceil((new Date(until).getTime() - now) / 60_000);
  if (min <= 0) return null;
  const h = Math.floor(min / 60);
  return h ? `${h} цаг${min % 60 ? ` ${min % 60} мин` : ""}` : `${min} мин`;
}
