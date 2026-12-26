"use client";

import Link from "next/link";
import { useHoliday } from "@/lib/holiday-dress";
import HolidayScene from "./HolidayScene";

/** Days on which people give each other something: a team can do it in secret */
const GIVING = ["newyear", "heart", "women", "men"];

/** On the first page, only while there is a holiday */
export default function HolidayCard() {
  const holiday = useHoliday();
  if (!holiday) return null;
  return (
    <HolidayScene key={holiday.id} holiday={holiday}>
      <span className="-my-1 flex flex-wrap gap-x-5">
        <Link href={`/holidays/card?day=${holiday.id}`} className="press inline-flex min-h-11 items-center text-[14px] font-bold underline underline-offset-4">Мэндчилгээ</Link>
        {GIVING.includes(holiday.id)
          ? <Link href="/secret" className="press inline-flex min-h-11 items-center text-[14px] font-bold underline underline-offset-4">Нууц найз</Link>
          : <Link href="/holidays" className="press inline-flex min-h-11 items-center text-[14px] font-bold underline underline-offset-4">Бүх баяр</Link>}
      </span>
    </HolidayScene>
  );
}
