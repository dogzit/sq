import type { Metadata } from "next";

// The page itself runs in the browser, and only the server can name the tab
export const metadata: Metadata = { title: "Нууц үг сэргээх" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
