/** Teams looked up at the same time */
const WORKERS = 8;

/** Do the same for many teams, a few at a time. */
export async function eachOf<T>(items: T[], work: (item: T) => Promise<void>) {
  const queue = items.values();
  const worker = async () => {
    for (const item of queue) {
      // One team that fails must not take the reminder from the others
      await work(item).catch((e) => console.error("[jobs]", e instanceof Error ? e.message : e));
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, worker));
}
