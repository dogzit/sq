import type { Metadata } from "next";
import { googleOn } from "@/lib/google";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Нэвтрэх" };

export default function LoginPage() {
  return <LoginForm google={googleOn()} />;
}
