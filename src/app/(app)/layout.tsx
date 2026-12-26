import AccentGuard from "@/components/AccentGuard";
import AppFrame from "@/components/AppFrame";
import BottomNav from "@/components/BottomNav";
import ConfirmHost from "@/components/Confirm";
import ConsentGate from "@/components/ConsentGate";
import InstallPrompt from "@/components/InstallPrompt";
import ProfileCompleteModal from "@/components/ProfileCompleteModal";
import BirthdayPopup from "@/components/BirthdayPopup";
import RealtimeProvider from "@/components/RealtimeProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConsentGate>
    <div className="flex flex-col min-h-dvh">
      <AppFrame>{children}</AppFrame>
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
