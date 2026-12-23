export type CharacterClassKey = "TANK" | "MAGE" | "CLOWN";

export const CLASS_INFO: Record<CharacterClassKey, { emoji: string; hint: string }> = {
  TANK: { emoji: "🛡️", hint: "Спорт, гадаа" },
  MAGE: { emoji: "🔮", hint: "Мэдлэг, trivia" },
  CLOWN: { emoji: "🤡", hint: "Хошин, нийгмийн" },
};

export const CLASS_KEYS = Object.keys(CLASS_INFO) as CharacterClassKey[];
