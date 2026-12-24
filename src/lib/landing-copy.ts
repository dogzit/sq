export type Lang = "mn" | "en";

export function readLang(value: string | string[] | undefined): Lang {
  return value === "en" ? "en" : "mn";
}

export const COPY = {
  mn: {
    login: "Нэвтрэх",
    start: "Багаа цуглуулах",
    title: "Утсаа тавь. Найзуудтайгаа boss-ыг ял.",
    lead: "SideQuest өдөр бүр багт чинь бодит амьдралын quest өгнө. Хийсэн quest бүр чинь чамайг дэлгэцэнд барьдаг мангасыг цохино.",
    tapHint: "Boss-ыг дарж үз",
    taps: ["Ганцхан видео үзчих. Ганцхан...", "Ммм, товшилт! Баярлалаа.", "Дахиад! Дэлгэц товших бүрд би томордог.", "Чи намайг тэжээж байна шүү дээ.", "Намайг ганцхан бодит амьдрал л гэмтээнэ. Битгий мэдээрэй!"],
    howTitle: "Нэг өдөр ингэж өнгөрнө",
    steps: [
      { title: "Өглөө шинэ quest ирнэ", text: "AI тухайн өдрийн цаг агаар, гараг, баярт тааруулж зохионо. -28° хүйтэнд гадаа гүй гэхгүй." },
      { title: "Хийгээд зургаа ав", text: "Зөвхөн өнөөдөр авсан зураг болно. Зураг шүүх хиймэл оюун байхгүй, найзууд чинь өөрсдөө батална." },
      { title: "Boss цохиулна", text: "Багийн бүх quest нэг boss-ын амийг хасна. Долоо хоногт амжвал бүгд шагналтай, амжихгүй бол шинэ boss ирнэ." },
    ],
    stamp: "БАТАЛСАН",
    pillarsTitle: "Таван чиглэл, өдөр бүр өөр",
    numbersTitle: "Бодитоор хийсэн",
    numbers: (q: number, h: number, d: number) => [`${q} quest хийж дууссан`, `ойролцоогоор ${h} цаг дэлгэцээс хол`, `${d} хүн оролцсон`],
    numbersLink: "Эдгээр тоо хаанаас гардаг вэ?",
    rulesTitle: "Бидний баримталдаг дүрэм",
    rules: [
      "Coin, XP-г мөнгөөр зарахгүй. Ялахын тулд хийх л хэрэгтэй.",
      "Дуусдаггүй лент байхгүй. Өдрийн quest дуусвал апп чамайг явуулна.",
      "Байршил чинь өөрөө асаасан үед л, зөвхөн багт чинь харагдана.",
    ],
    endTitle: "Boss хүлээж байна. Чи бол хүлээлгэ.",
    help: "Тусламж",
    terms: "Нөхцөл",
    privacy: "Нууцлал",
    impact: "Нөлөө",
    teacher: "Багш уу? Нэг кодоор ангиараа ороорой",
    weather: "Цаг агаар: MET Norway (CC BY 4.0)",
    otherLang: "English",
  },
  en: {
    login: "Log in",
    start: "Gather your crew",
    title: "Put the phone down. Beat the boss with your friends.",
    lead: "Every day SideQuest gives your group real things to do. Each one you finish hurts the monster that wants you to keep scrolling.",
    tapHint: "Try tapping the boss",
    taps: ["Just one more video. Just one...", "Mmm, a tap! Thank you.", "Again! I grow with every tap on a screen.", "You do know you are feeding me?", "Only real life can hurt me. Please never find out!"],
    howTitle: "How a day goes",
    steps: [
      { title: "New quests every morning", text: "An AI writes them for that day's weather, weekday and holidays. At -28° it will not send you out for a run." },
      { title: "Do it, take a photo", text: "Only photos taken today count. No machine judges them. Your friends do." },
      { title: "The boss takes the hit", text: "Every quest in the group drains one shared health bar. Beat it within the week and everyone earns a reward." },
    ],
    stamp: "APPROVED",
    pillarsTitle: "Five directions, different every day",
    numbersTitle: "Done for real",
    numbers: (q: number, h: number, d: number) => [`${q} quests completed`, `about ${h} hours away from the feed`, `${d} people took part`],
    numbersLink: "Where do these numbers come from?",
    rulesTitle: "Rules we keep",
    rules: [
      "Coins and XP are never sold for money. The only way to win is to do things.",
      "There is no endless feed. When today's quests are done, the app lets you go.",
      "Your location shows only while you turn it on, and only to your own group.",
    ],
    endTitle: "The boss is waiting. Keep it waiting.",
    help: "Help",
    terms: "Terms (Mongolian)",
    privacy: "Privacy (Mongolian)",
    impact: "Impact",
    teacher: "A teacher? Bring your whole class with one code (Mongolian)",
    weather: "Weather: MET Norway (CC BY 4.0)",
    otherLang: "Монгол",
  },
} as const;
