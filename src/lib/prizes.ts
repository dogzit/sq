import type { Tx } from "@/lib/economy";

/**
 * Give a thing that the shop does not sell to everybody in the list who does not have it yet.
 * Returns the people who got it now, or null when the catalogue has no such thing.
 */
export async function givePrize(tx: Tx, value: string, userIds: string[]) {
  // Two approvals can come in the same second. The second one waits here and then sees what the first one gave.
  await tx.$queryRaw`SELECT "id" FROM "ShopItem" WHERE "value" = ${value} FOR UPDATE`;
  const item = await tx.shopItem.findFirst({ where: { value } });
  if (!item) return null;
  const have = new Set((await tx.userShopItem.findMany({ where: { shopItemId: item.id, userId: { in: userIds } }, select: { userId: true } })).map((p) => p.userId));
  const got = userIds.filter((id) => !have.has(id));
  await tx.userShopItem.createMany({ data: got.map((userId) => ({ userId, shopItemId: item.id })) });
  return { item, got };
}
