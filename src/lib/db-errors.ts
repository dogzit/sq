function hasCode(e: unknown, code: string): boolean {
  return typeof e === "object" && e !== null && "code" in e && (e as { code: unknown }).code === code;
}

/** Another row already has this unique value. */
export const isUniqueViolation = (e: unknown) => hasCode(e, "P2002");

/** The row to update or delete does not exist. */
export const isNotFound = (e: unknown) => hasCode(e, "P2025");
