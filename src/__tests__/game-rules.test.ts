import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ageFromBirthDate,
  isBirthdayOn,
  mongoliaDateKey,
  mongoliaEndOfDay,
  mongoliaStartOfDay,
  previousDateKey,
} from "@/lib/mongolia-time";
import { effectMultiplier, questCoinReward, streakMultiplier, updateStreak } from "@/lib/economy";
import { expiredVotePercentage, statusFromVotes } from "@/lib/submissions";
import { applyMove, initState, timeoutWinner, viewForPlayer, type GameState } from "@/lib/games-engine";
import { isOurCloudinaryUrl } from "@/lib/media-url";
import { notificationHref } from "@/lib/notification-links";
import { isCamping } from "@/lib/safe-mode";
import { liveStreak, streakAlive } from "@/lib/streak";

describe("mongolia-time", () => {
  it("changes day at 16:00 UTC", () => {
    expect(mongoliaDateKey(new Date("2026-06-01T15:59:59Z"))).toBe("2026-06-01");
    expect(mongoliaDateKey(new Date("2026-06-01T16:00:00Z"))).toBe("2026-06-02");
  });

  it("knows the previous day across months and years", () => {
    expect(previousDateKey("2026-03-01")).toBe("2026-02-28");
    expect(previousDateKey("2026-01-01")).toBe("2025-12-31");
  });

  it("gives matching day limits", () => {
    const noon = new Date("2026-06-01T04:00:00Z");
    expect(mongoliaStartOfDay(noon).toISOString()).toBe("2026-05-31T16:00:00.000Z");
    expect(mongoliaEndOfDay(noon).toISOString()).toBe("2026-06-01T15:59:59.999Z");
  });

  it("counts age by the Mongolian calendar", () => {
    const born = new Date("2000-06-02T00:00:00Z");
    expect(ageFromBirthDate(born, new Date("2026-06-01T15:00:00Z"))).toBe(25);
    expect(ageFromBirthDate(born, new Date("2026-06-01T17:00:00Z"))).toBe(26);
    expect(ageFromBirthDate(null)).toBeNull();
  });

  it("moves a 29 February birthday to the 28th in other years", () => {
    const born = new Date("2004-02-29T00:00:00Z");
    expect(isBirthdayOn(born, "2028-02-29")).toBe(true);
    expect(isBirthdayOn(born, "2028-02-28")).toBe(false);
    expect(isBirthdayOn(born, "2026-02-28")).toBe(true);
    expect(isBirthdayOn(born, "2026-03-01")).toBe(false);
  });
});

describe("streak", () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date("2026-06-10T03:00:00Z") }));
  afterEach(() => vi.useRealTimers());
  const day = (key: string) => new Date(`${key}T00:00:00Z`);

  it("starts, continues, holds and resets", () => {
    expect(updateStreak(0, null).newStreak).toBe(1);
    expect(updateStreak(4, day("2026-06-09")).newStreak).toBe(5);
    expect(updateStreak(4, day("2026-06-10")).newStreak).toBe(4);
    expect(updateStreak(4, day("2026-06-08")).newStreak).toBe(1);
  });

  it("shows a streak only while it can still go on", () => {
    const now = new Date("2026-12-24T04:00:00Z");
    const on = (day: string | null) => day && new Date(`${day}T00:00:00Z`);
    expect(["2026-12-24", "2026-12-23", "2026-12-22", null].map((d) => streakAlive(on(d) as Date | null, now))).toEqual([true, true, false, false]);
    expect(liveStreak({ streak: 9, lastStreakDate: on("2026-12-23") as Date }, now)).toBe(9);
    expect(liveStreak({ streak: 9, lastStreakDate: on("2026-12-20") as Date }, now)).toBe(0);
  });

  it("counts the strongest boost and the strongest prank, never a pile of them", () => {
    const e = (...m: number[]) => m.map((multiplier) => ({ multiplier }));
    expect(effectMultiplier(e())).toBe(1);
    expect(effectMultiplier(e(1.15, 1.5, 1.25))).toBeCloseTo(1.5);
    expect(effectMultiplier(e(1.5, 0.5, 0.75))).toBeCloseTo(0.75);
  });

  it("caps the bonus at 30%", () => {
    expect(streakMultiplier(10)).toBeCloseTo(1.1);
    expect(streakMultiplier(400)).toBeCloseTo(1.3);
  });
});

describe("rewards and votes", () => {
  it("pays the quest's own coin reward, or a share of the XP for old quests", () => {
    expect(questCoinReward(100, "HARD", 1, 40)).toBe(40);
    expect(questCoinReward(100, "HARD", 0.5, 40)).toBe(20);
    expect(questCoinReward(100, "HARD", 1, 0)).toBe(40); // 30% of XP + 10
  });

  it("pays a part when the vote window closes without a majority", () => {
    expect(expiredVotePercentage(0, 0)).toBe(0.4);
    expect(expiredVotePercentage(1, 0)).toBe(0.5);
    expect(expiredVotePercentage(1, 1)).toBe(0.5);
    expect(expiredVotePercentage(1, 2)).toBe(0);
  });

  it("decides once half of the other members have voted", () => {
    expect(statusFromVotes({ approveCount: 1, rejectCount: 0 }, 4)).toBe("PENDING");
    expect(statusFromVotes({ approveCount: 2, rejectCount: 0 }, 4)).toBe("APPROVED");
    expect(statusFromVotes({ approveCount: 1, rejectCount: 1 }, 4)).toBe("PENDING"); // a tie waits for one more
    expect(statusFromVotes({ approveCount: 1, rejectCount: 2 }, 4)).toBe("REJECTED");
    expect(statusFromVotes({ approveCount: 1, rejectCount: 0 }, 1)).toBe("APPROVED");
  });
});

describe("games engine", () => {
  const play = (type: "RPS" | "TTT" | "COIN_FLIP", moves: [string, unknown][]) =>
    moves.reduce<GameState | null>(
      (s, [who, move]) => s && applyMove(s, who, move, "host", "guest"),
      initState(type, "host"),
    );

  it("gives a stopped match to the player who was waiting", () => {
    const who = (s: GameState | null) => timeoutWinner(s!, "host", "guest");
    expect(who(play("RPS", []))).toBeNull();
    expect(who(play("RPS", [["guest", "ROCK"]]))).toBe("guest");
    expect(who(play("TTT", []))).toBeNull();
    expect(who(play("TTT", [["host", 0]]))).toBe("host"); // it is the guest's turn
    expect(who(play("RPS", [["guest", "ROCK"], ["host", "PAPER"]]))).toBeNull(); // over already
  });

  it("RPS: finds the winner, a draw, and refuses a second move", () => {
    expect(play("RPS", [["host", "ROCK"], ["guest", "SCISSORS"]])).toMatchObject({ done: true, winnerId: "host" });
    expect(play("RPS", [["guest", "ROCK"], ["host", "ROCK"]])).toMatchObject({ done: true, draw: true });
    expect(play("RPS", [["host", "ROCK"], ["host", "PAPER"]])).toBeNull();
    expect(play("RPS", [["host", "WELL"]])).toBeNull();
  });

  it("RPS: hides the other move until both have played", () => {
    const state = play("RPS", [["host", "ROCK"]])!;
    expect(viewForPlayer(state, "guest")).toMatchObject({ moves: { host: "HIDDEN" } });
    expect(viewForPlayer(state, "host")).toMatchObject({ moves: { host: "ROCK" } });
  });

  it("TTT: keeps turns, refuses bad cells and finds a line", () => {
    expect(play("TTT", [["guest", 0]])).toBeNull();
    expect(play("TTT", [["host", 0], ["guest", 0]])).toBeNull();
    expect(play("TTT", [["host", 1.5]])).toBeNull();
    expect(
      play("TTT", [["host", 0], ["guest", 3], ["host", 1], ["guest", 4], ["host", 2]]),
    ).toMatchObject({ done: true, winnerId: "host" });
  });

  it("COIN_FLIP: only the host picks, and somebody always wins", () => {
    expect(play("COIN_FLIP", [["guest", "HEADS"]])).toBeNull();
    const state = play("COIN_FLIP", [["host", "HEADS"]]);
    expect(state?.done).toBe(true);
    expect(["host", "guest"]).toContain(state?.winnerId);
  });
});

describe("small guards", () => {
  it("accepts media from our own Cloudinary cloud only", () => {
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "ours");
    expect(isOurCloudinaryUrl("https://res.cloudinary.com/ours/image/upload/a.jpg")).toBe(true);
    expect(isOurCloudinaryUrl("https://res.cloudinary.com/other/image/upload/a.jpg")).toBe(false);
    expect(isOurCloudinaryUrl("https://evil.com/res.cloudinary.com/ours/a.jpg")).toBe(false);
    expect(isOurCloudinaryUrl("http://res.cloudinary.com/ours/a.jpg")).toBe(false);
    vi.unstubAllEnvs();
  });

  it("links notifications to their page", () => {
    expect(notificationHref("vote_needed", { questId: "q1" })).toBe("/quests/q1");
    expect(notificationHref("friend_request", { username: "bat" })).toBe("/users/bat");
    expect(notificationHref("unknown_type", null)).toBeNull();
  });

  it("ends camping at the expiry, not when the cron runs", () => {
    const at = (ms: number) => new Date(Date.now() + ms);
    expect(isCamping({ isSafeMode: true, safeModeExpires: at(1000) })).toBe(true);
    expect(isCamping({ isSafeMode: true, safeModeExpires: at(-1000) })).toBe(false);
    expect(isCamping({ isSafeMode: false, safeModeExpires: at(1000) })).toBe(false);
  });
});
