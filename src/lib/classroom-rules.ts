// A classroom is a team that a grown-up answers for. Forty minors who did not choose each other need
// other rules than ten friends. Safe for client and server.
//
// - Its teacher opens it, and an admin checks that the class is real. Until then it has the size of a
//   team and is in no ranking. When the last teacher leaves, the class closes.
// - No chat and no map.
// - Its photos stay in the class: not in the feed of friends, not on profiles.
// - Its teacher can take down every photo and every comment in it, and alone knows the code.
// - Being in one class connects nobody: a teacher cannot find or befriend a student through it,
//   and classmates cannot use shop items on each other.
// - A few classmates are asked to look at each photo, not all forty.
// - Its quests are written by hand, and extra ones come from the teacher.

/** People in a team of friends */
export const TEAM_SIZE = 10;
/** People in a class that an admin has checked */
export const CLASS_SIZE = 45;
/** Older people come in by the invitation of the teacher only. The code hangs on a wall. */
export const OLDEST_BY_CODE = 19;
/** Classmates who are told about one photo */
export const JURY = 8;

export const NO_CHAT = "Ангийн багт чат байхгүй";
export const NO_MAP = "Энэ баг газрын зураг дээр гарахгүй";
export const TEACHER_ONLY = "Ангид үүнийг зөвхөн багш хийнэ";

/** What people in a class call the one who leads it */
export const LEADER_NAMES = {
  TEAM: { OWNER: "Ахлагч", ADMIN: "Туслах ахлагч" },
  FAMILY: { OWNER: "Ахлагч", ADMIN: "Туслах ахлагч" },
  CLASSROOM: { OWNER: "Багш", ADMIN: "Туслах багш" },
} as const;
export type TeamKind = keyof typeof LEADER_NAMES;

/** Name of a family team until somebody writes a better one. The rules of these teams are in `family.ts`. */
export const FAMILY_NAME = "Манай гэр бүл";
