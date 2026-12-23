/**
 * The seeded medals and shop items have English texts in the database. They are shown in Mongolian here.
 * The key is the English text, so a text that an admin rewrites in the panel is shown as written.
 */
const MEDALS: Record<string, string> = {
  "First Steps": "Анхны алхам",
  "Complete your first quest": "Анхны quest-ээ биелүүл",
  "Lucky Seven": "Азтай долоо",
  "Maintain a 7-day streak": "7 хоног дараалан ир",
  "Month Warrior": "Сарын дайчин",
  "Maintain a 30-day streak": "30 хоног дараалан ир",
  "Social Butterfly": "Нийтэч эрвээхэй",
  "Join 3 different lobbies": "3 өөр багт элс",
  Voter: "Саналч",
  "Cast 10 votes on submissions": "Найзуудынхаа зурагт 10 санал өг",
  "Jury Duty": "Шүүгч",
  "Cast 50 votes on submissions": "Найзуудынхаа зурагт 50 санал өг",
  "Big Spender": "Гар татдаггүй",
  "Spend 1000 coins total in the shop": "Дэлгүүрт нийт 1000 coin зарцуул",
  "Level 10": "10-р түвшин",
  "Reach level 10": "10-р түвшинд хүр",
  "Emergency Hero": "Яаралтай баатар",
  "Complete an emergency quest": "Яаралтай quest биелүүл",
  "Trivia King": "Мэдлэгийн хаан",
  // The live database still has the first text
  "Get 100% on a trivia game": "Асуулт хариултад 10 удаа зөв хариул",
  "Answer 10 trivia questions correctly": "Асуулт хариултад 10 удаа зөв хариул",
  "Profile Complete": "Бүрэн профайл",
  "Complete your full profile (birthday, interests, bio)": "Төрсөн өдөр, сонирхол, танилцуулгаа бүгдийг бөглө",
};

/** Names of shop items stay as they are: a title is worn exactly as it was bought. */
const SHOP: Record<string, string> = {
  "For those who quest after midnight": "Шөнө дундаас хойш quest хийдэг хүнд",
  "Always connecting people": "Хүмүүсийг холбож явдаг нэгэнд",
  "Old school gamer vibes": "Хуучны тоглоомын сүнстэй нэгэнд",
  "For the funniest in the lobby": "Багийн хамгийн хөгжилтэйд",
  "Fastest quest completer": "Quest-ийг хамгийн түрүүнд дуусгагчид",
  "A mysterious dark title": "Нууцлаг, харанхуй цол",
  "Solo quest legend": "Ганцаараа quest хийдэг домогт",
  "The legendary neon title for true questers": "Жинхэнэ quest-чдын домогт цол",
  "Trivia and brain games champion": "Асуулт, оюуны тоглоомын аваргад",
  "First to complete every quest": "Quest бүрийг түрүүлж хийдэг хүнд",
  "Never breaks a streak": "Дарааллаа хэзээ ч тасалдаггүй хүнд",
  "The ultimate cyberpunk flex": "Хамгийн өндөр цол",
  "Grant a friend +25% XP for 24 hours": "Найзынхаа XP-г 24 цаг +25% болго",
  "Grant a friend +50% XP for 24 hours": "Найзынхаа XP-г 24 цаг +50% болго",
  "Grant a friend +75% XP for 24 hours": "Найзынхаа XP-г 24 цаг +75% болго",
  "Reduce an enemy's XP by 15% for 24 hours": "Өрсөлдөгчийнхөө XP-г 24 цаг 15% бууруул",
  "Reduce an enemy's XP by 25% for 24 hours": "Өрсөлдөгчийнхөө XP-г 24 цаг 25% бууруул",
  "Reduce an enemy's XP by 50% for 24 hours": "Өрсөлдөгчийнхөө XP-г 24 цаг 50% бууруул",
  "Boost your own XP by +15% for 12 hours": "Өөрийнхөө XP-г 12 цаг +15% болго",
  "Boost your own XP by +30% for 24 hours": "Өөрийнхөө XP-г 24 цаг +30% болго",
  "Boost your own XP by +50% for 24 hours": "Өөрийнхөө XP-г 24 цаг +50% болго",
  "Swap an unwanted daily quest for a new one": "Таалагдаагүй өдрийн quest-ээ шинээр соль",
  "Reroll and guarantee a HARD+ quest with bonus XP": "Quest-ээ соль. Хэцүү, илүү XP-тэй нь гарцаагүй ирнэ",
  "Glowing neon circle around your avatar": "Зургийг чинь тойрсон гэрэлтэгч цагираг",
  "Burning flame border": "Дүрэлзсэн галан хүрээ",
  "Frosty ice crystal border": "Мөсөн талст хүрээ",
  "Cosmic swirling galaxy effect": "Эргэлдэх галактик",
  "Pulsating violet aura from the void": "Лугших нил ягаан туяа",
  "Heartbeat-glowing ring of phoenix flame": "Зүрх шиг лугших галт шувууны цагираг",
  "Crackling electric border that flickers like a storm": "Шуурга шиг анивчих цахилгаан хүрээ",
  "Ancient dragon-scale border": "Эртний лууны хайрсан хүрээ",
  "Spinning prism with floating sparkles": "Эргэлдэх болор, хөвөх оч",
  "Sun-and-eclipse halo rotating endlessly": "Зогсолтгүй эргэх нар хиртэлтийн цагираг",
  "Living aurora-borealis ring": "Амьд мэт хөдлөх туйлын туяа",
  "Slowly cycling rainbow hue — the ultimate flex": "Аажим солигдох солонгон өнгө",
  "Galaxy-rainbow spin with deep cosmic glow": "Сансрын туяатай эргэх солонго",
};

export const medalText = (text: string) => MEDALS[text] ?? text;
export const shopText = (text: string) => SHOP[text] ?? text;
