import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SALYUT_SIGNUP, openSalyutSignup } from "@/lib/salyut";
import RegisterForm from "../RegisterForm";

export const metadata: Metadata = { title: "Бүртгүүлэх", robots: { index: false } };

/** Salyut has told who it is. What is left: a player name, the birth date, the terms and maybe a parent. */
export default async function SalyutRegisterPage() {
  const person = await openSalyutSignup((await cookies()).get(SALYUT_SIGNUP.name)?.value);
  if (!person) redirect("/register");
  return <RegisterForm google={false} person={{ email: person.email, name: person.name, from: "salyut" }} />;
}
