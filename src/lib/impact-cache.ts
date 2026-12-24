import { unstable_cache } from "next/cache";
import { getImpact } from "@/lib/impact";

/** The public numbers, counted at most once an hour. Raise the number in the key when the shape of `Impact` changes. */
export const cachedImpact = unstable_cache(() => getImpact(), ["impact-3"], { revalidate: 3600 });
