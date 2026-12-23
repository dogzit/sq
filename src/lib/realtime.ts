import { pushTo, userChannel, matchChannel } from "@/lib/pusher-server";

/** Push a real-time event to a single user. */
export function pushToUser(userId: string, event: string, payload: unknown): void {
  pushTo(userChannel(userId), event, payload);
}

/** Push a real-time event to both players of a match. */
export function pushToMatch(matchId: string, event: string, payload: unknown): void {
  pushTo(matchChannel(matchId), event, payload);
}

/** Push the same event to many users. Pusher takes at most 100 channels per call. */
export function pushToUsers(userIds: string[], event: string, payload: unknown): void {
  for (let i = 0; i < userIds.length; i += 100) {
    pushTo(userIds.slice(i, i + 100).map(userChannel), event, payload);
  }
}
