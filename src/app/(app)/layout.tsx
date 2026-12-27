import type { Metadata } from "next";
import AccentGuard from "@/components/AccentGuard";
import AppFrame from "@/components/AppFrame";
import BottomNav from "@/components/BottomNav";
import ConfirmHost from "@/components/Confirm";
import ConsentGate from "@/components/ConsentGate";
import HolidayLife from "@/components/holiday/HolidayLife";
import InstallPrompt from "@/components/InstallPrompt";
import ProfileCompleteModal from "@/components/ProfileCompleteModal";
import BirthdayPopup from "@/components/BirthdayPopup";
import RealtimeProvider from "@/components/RealtimeProvider";

/** Every page in here names its tab itself, in `TopBar`. The common name would stand before it and win. */
export const metadata: Metadata = { title: null };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConsentGate>
    <div className="relative flex flex-col min-h-app">
      <AppFrame>{children}</AppFrame>
      <HolidayLife />
      <InstallPrompt />
      <BottomNav />
      <ProfileCompleteModal />
      <BirthdayPopup />
      <RealtimeProvider />
      <AccentGuard />
      <ConfirmHost />
    </div>
    </ConsentGate>
  );
}
