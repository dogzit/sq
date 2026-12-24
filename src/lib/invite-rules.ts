// Two friends of whom one brought the other. Safe for client and server.
//
// - Every link and QR code of a team of friends carries a mark of the member who sends it.
// - When somebody signs up with it and gets the first team quest approved, both get the same frame.
//   Once each: a second friend brings nothing more, so nobody has a reason to send the link to strangers.
// - Families and classes have no such mark. A teacher does not collect friends.

/** A thing of shop-catalog.ts that nobody can buy */
export const INVITE_FRAME = "friend-bracelet";

/** The random end of a user id. It says nothing by itself: only together with the code of a team it finds a member. */
export const inviteMark = (userId: string) => userId.slice(-8);
export const INVITE_MARK = /^[a-z0-9]{8}$/;

/** "?join=ABC234&by=k3f0a9zq" keeps the team and the friend in the address while somebody signs up or in. */
export const joinQuery = (code: string, by = "") => (code ? `?join=${code}${by && `&by=${by}`}` : "");
