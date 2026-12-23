"use client";

import { useEffect } from "react";
import { currentAccent, setAccent } from "@/lib/accent";
import { useUser } from "@/lib/swr";

/** The Plus colour goes back to lime when Plus ends. */
export default function AccentGuard() {
  const { user } = useUser();
  useEffect(() => {
    if (user && !user.plusActive && currentAccent() !== "lime") setAccent("lime");
  }, [user]);
  return null;
}
