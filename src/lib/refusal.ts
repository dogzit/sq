/** Something a player may not do now, with the words for them. `userRoute` turns it into an answer. */
export class Refusal extends Error {
  constructor(message: string, readonly status = 409) {
    super(message);
  }
}
