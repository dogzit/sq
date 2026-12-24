import { useSyncExternalStore } from "react";

// Which browser is this? Only for the browser itself: on the server there is no navigator.

export const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && "ontouchend" in document);

/** Opened from the icon on the home screen */
export const isStandalone = () =>
  !!window.matchMedia?.("(display-mode: standalone)").matches ||
  // iOS Safari
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** The small browser inside another app. "; wv)" is every one of them on Android. */
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Messenger|musical_ly|Bytedance|Snapchat|MicroMessenger| Line\/|; wv\)/;

/** Android can hand a page over to Chrome. An iPhone cannot, so there people need the steps. */
export const chromeLink = (url: string) => `intent://${url.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;end`;

export type Browser = "ios" | "in-app-ios" | "in-app-android" | null;

function detect(): Browser {
  if (IN_APP.test(navigator.userAgent)) return isIos() ? "in-app-ios" : "in-app-android";
  return isIos() && !isStandalone() ? "ios" : null;
}

const never = () => () => {};
/** A browser where people need help to install the app or to get notifications. Null everywhere else and on the server. */
export const useBrowser = (): Browser => useSyncExternalStore(never, detect, () => null);
