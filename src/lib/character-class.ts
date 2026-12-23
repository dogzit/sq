export type CharacterClassKey = "TANK" | "MAGE" | "CLOWN";

export const CLASS_INFO: Record<CharacterClassKey, { emoji: string; mn: string; hint: string }> = {
  TANK: { emoji: "🛡️", mn: "Танк", hint: "Спорт, гадаа" },
  MAGE: { emoji: "🔮", mn: "Маг", hint: "Мэдлэг, trivia" },
  CLOWN: { emoji: "🤡", mn: "Клоун", hint: "Хошин, нийгмийн" },
};

export const CLASS_KEYS = Object.keys(CLASS_INFO) as CharacterClassKey[];
