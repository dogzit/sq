import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SIGNUP, openPerson } from "@/lib/google";
import RegisterForm from "../RegisterForm";

export const metadata: Metadata = { title: "Бүртгүүлэх", robots: { index: false } };

/** Google has told who it is. What is left: a player name, the birth date, the terms and maybe a parent. */
export default async function GoogleRegisterPage() {
  const person = await openPerson((await cookies()).get(SIGNUP.name)?.value);
  if (!person) redirect("/register");
  return <RegisterForm google={false} person={{ email: person.email, name: person.name, from: "google" }} />;
}
