import type { Metadata, Viewport } from "next";
import { Tektur, Onest, JetBrains_Mono } from "next/font/google";
import Toasts from "@/components/Toasts";
import { ThemeProvider } from "@/components/ThemeProvider";
import { HOLIDAY_SCRIPT } from "@/lib/holidays";
import "./globals.css";
import { addressForPeople } from "@/lib/app-url";

// Ө and Ү live in the cyrillic-ext subset. Without it Mongolian text falls back to another font.
// Many display fonts lack these two letters even in that subset: check them before changing Tektur.
const tektur = Tektur({
  variable: "--font-tektur",
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
});

const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  preload: false,
});

// The picture of a shared link needs a whole address
const site = addressForPeople();

export const metadata: Metadata = {
  metadataBase: site ? new URL(site) : null,
  title: {
    default: "SIDEQUEST: утсаа тавь, найзуудтайгаа тогло",
    template: "%s | SIDEQUEST",
  },
  description: "Өдөр бүр нэг бодит даалгавар. Найзуудтайгаа хийж, зургаар батлуулж, долоо хоногийн боссыг унага.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SIDEQUEST",
  },
  icons: {
    icon: [
      { url: "/icons/icon-96.png", sizes: "96x96", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: { siteName: "SIDEQUEST", type: "website", locale: "mn_MN" },
  twitter: { card: "summary_large_image" },
  applicationName: "SIDEQUEST",
  keywords: ["sidequest", "daily quests", "friends", "trivia", "challenge", "XP"],
  creator: "SIDEQUEST",
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "msapplication-TileColor": "#0B0A12",
    "msapplication-tap-highlight": "no",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B0A12",
  viewportFit: "cover",
};

const themeScript = `
(function(){
  try {
    var t = localStorage.getItem('theme');
    if (!t || t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
    var a = localStorage.getItem('accent');
    if (a) document.documentElement.dataset.accent = a;
  } catch(e) {}
})();
`;

const swScript = `
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(function(reg) {
      // Check for updates whenever the page becomes visible
      document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'visible') reg.update();
      });
      // If a new SW is installed and a controller exists, force its activation
      reg.addEventListener('updatefound', function() {
        var nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', function() {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            nw.postMessage('SKIP_WAITING');
          }
        });
      });
    });
    // When the active SW changes, reload once to load fresh bundles.
    // Not on the first visit: there is no old bundle, and a reload would clear a half-filled form.
    var reloaded = !navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function() {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
  });
}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="mn"
      className={`${tektur.variable} ${onest.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <meta name="format-detection" content="telephone=no" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: HOLIDAY_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: swScript }} />
      </head>
      <body className="min-h-dvh flex flex-col overscroll-none">
        <ThemeProvider>
          {children}
          <Toasts />
        </ThemeProvider>
      </body>
    </html>
  );
}
