"use client";

import Link from "next/link";
import { Field } from "@/components/auth/AuthScreen";
import { ADULT_AGE, MIN_AGE, PARENT_CONSENT } from "@/lib/legal";
import { ageFromBirthDate } from "@/lib/mongolia-time";

export interface ConsentForm {
  birthDate: string;
  guardianEmail: string;
  agree: boolean;
}
export const EMPTY_CONSENT: ConsentForm = { birthDate: "", guardianEmail: "", agree: false };

/** Age, a parent's address under 18, and the agreement. The same at sign-up and for older accounts. */
export default function ConsentFields({ value, onChange, askBirthDate = true, askParent = true }: {
  value: ConsentForm;
  onChange: (next: ConsentForm) => void;
  askBirthDate?: boolean;
  /** False for somebody who has named a parent already, or never has to */
  askParent?: boolean;
}) {
  const age = value.birthDate ? ageFromBirthDate(new Date(value.birthDate)) : null;
  const needsParent = PARENT_CONSENT.on && askParent && age !== null && age >= MIN_AGE && age < ADULT_AGE;
  return (
    <>
      {askBirthDate && (
        <Field
          label="Төрсөн өдөр"
          type="date"
          value={value.birthDate}
          onChange={(e) => onChange({ ...value, birthDate: e.target.value })}
          required
          autoComplete="bday"
          max={new Date().toISOString().slice(0, 10)}
          style={{ colorScheme: "dark" }}
          hint="Бусдад харагдахгүй. Дараа өөрчлөхгүй тул зөв бичээрэй."
        />
      )}
      {age !== null && age < MIN_AGE && (
        <p role="alert" className="rounded-xl bg-[#FF7AB2] px-4 py-3 font-semibold text-[#2B0716]">SIDEQUEST {MIN_AGE} наснаас дээш хүнд зориулагдсан.</p>
      )}
      {needsParent && (
        <Field
          label="Ээж, аав эсвэл асран хамгаалагчийн имэйл"
          type="email"
          value={value.guardianEmail}
          onChange={(e) => onChange({ ...value, guardianEmail: e.target.value })}
          required
          autoComplete="off"
          placeholder="eej@email.com"
          hint="18 нас хүрээгүй бол тэдний зөвшөөрөл хэрэгтэй. Бид нэг захидал явуулна."
        />
      )}
      <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
        <input
          type="checkbox"
          required
          checked={value.agree}
          onChange={(e) => onChange({ ...value, agree: e.target.checked })}
          className="mt-0.5 h-6 w-6 flex-shrink-0 accent-[#C8FF3D]"
        />
        <span>
          <Link href="/terms" target="_blank" className="font-semibold underline underline-offset-4">Үйлчилгээний нөхцөл</Link>,{" "}
          <Link href="/privacy" target="_blank" className="font-semibold underline underline-offset-4">нууцлалын бодлогыг</Link> уншсан, зөвшөөрч байна.
        </span>
      </label>
    </>
  );
}
