/** Page a notification opens. Shared by the notifications page, web push and email. */
export function notificationHref(
  type: string,
  metadata: Record<string, unknown> | null | undefined,
): string | null {
  const m = metadata ?? {};
  const str = (key: string) => (typeof m[key] === "string" ? (m[key] as string) : null);
  const questId = str("questId");
  const lobbyId = str("lobbyId");
  const username = str("username");
  const matchId = str("matchId");

  switch (type) {
    case "game_challenge":
      return "/games";
    case "game_accepted":
    case "game_declined":
    case "game_ended":
      return matchId ? `/games/${matchId}` : "/games";
    case "pair_date":
    case "vote_needed":
    case "vote_approve":
    case "vote_reject":
    case "submission_approved":
    case "submission_rejected":
    case "submission_comment":
    case "submission_removed":
    case "quest_assigned":
      return questId ? `/quests/${questId}` : null;
    case "lobby_invite":
    case "lobby_kicked":
      return "/lobbies";
    case "chat_mention":
    case "chat_reply":
    case "lobby_message":
    case "lobby_owner":
    case "family_opened":
    case "class_approved":
    case "class_rejected":
    case "boss_defeated":
      return lobbyId ? `/lobbies/${lobbyId}` : "/lobbies";
    case "friend_request":
    case "friend_accepted":
    case "invite_friend":
      return username ? `/users/${username}` : "/profile";
    case "secret_start":
    case "secret_drawn":
    case "secret_deed":
    case "secret_parcel":
    case "secret_soon":
    case "secret_shown":
    case "secret_thanks":
    case "secret_off":
      return lobbyId ? `/secret?team=${lobbyId}` : "/secret";
    case "pair_ask":
    case "pair_accepted":
    case "pair_match":
    case "pair_note":
    case "pair_spot":
    case "pair_day":
      return "/pair";
    case "buff_received":
    case "debuff_received":
    case "pair_gift":
    case "invite_prize":
      return "/shop";
    case "achievement_unlocked":
      return "/achievements";
    case "event_start":
    case "event_reward":
      return "/event";
    case "season_end":
      return "/certificate";
    case "city_step":
    case "city_prize":
      return "/city";
    case "contest_new":
    case "contest_start":
    case "contest_end":
      return "/contest";
    case "TRIVIA_APPROVED":
    case "TRIVIA_REJECTED":
      return "/trivia/mine";
    case "TRIVIA_PENDING":
      return "/admin/trivia";
    case "QUEST_TEMPLATE_APPROVED":
      return questId ? `/quests/${questId}` : "/quests/mine";
    case "QUEST_TEMPLATE_REJECTED":
      return "/quests/mine";
    case "QUEST_TEMPLATE_PENDING":
      return "/admin/quest-templates";
    case "report_new":
      return "/admin/reports";
    case "app_error":
      return "/admin";
    case "class_request":
      return "/admin/lobbies";
    case "guardian_granted":
      return lobbyId ? `/lobbies/${lobbyId}` : "/dashboard";
    case "plus_start":
    case "payment":
      return "/plus";
    case "SAFE_MODE_DAILY_XP":
    case "SAFE_MODE_ACTIVATED":
      return "/safe-mode";
    default:
      return null;
  }
}
