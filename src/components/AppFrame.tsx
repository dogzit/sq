"use client";

import { usePathname } from "next/navigation";
import SideColumn from "@/components/SideColumn";
import SideNav from "@/components/SideNav";

/** These pages fill a computer screen with columns of their own. All others get the common one at the right. */
const OWN_COLUMNS = [
  /^\/(dashboard|map|shop|profile)$/,
  /^\/users\/./,
  /^\/lobbies\/[^/]+$/,
  /^\/games\/[^/]+$/,
  /^\/quests\/(?!mine$|for-me$)[^/]+$/,
  /^\/trivia\/create$/,
];

/** On a phone only the page itself. On a computer the menu at the left, the page, and what goes on today at the right. */
export default function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // The admin area brings its own menu
  if (pathname.startsWith("/admin")) return <main className="flex-1 pb-28 lg:pb-12">{children}</main>;

  const alone = OWN_COLUMNS.some((page) => page.test(pathname));
  return (
    <>
      {/* The menu has about twenty links. Whoever uses the keyboard can jump over them. */}
      <a href="#main" className="sr-only max-lg:hidden focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-xl focus:bg-volt focus:px-4 focus:py-3 focus:font-bold focus:text-ink">Цэсийг алгасах</a>
      <SideNav />
      <div className="group/frame flex flex-1 lg:pl-60 xl:pl-64 print:pl-0">
        <div className={`mx-auto flex min-w-0 flex-1 ${pathname === "/map" ? "" : "max-w-[82rem]"}`}>
          <main id="main" tabIndex={-1} className={`min-w-0 flex-1 ${pathname === "/map" ? "pb-[3.55rem] lg:pb-0" : "pb-28 lg:pb-16"}`}>{children}</main>
          {!alone && <SideColumn />}
        </div>
      </div>
    </>
  );
}
