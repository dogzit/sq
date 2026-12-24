import type { Metadata } from "next";
import { googleOn } from "@/lib/google";
import RegisterForm from "./RegisterForm";

export const metadata: Metadata = { title: "Бүртгүүлэх" };

export default function RegisterPage() {
  return <RegisterForm google={googleOn()} />;
}
