"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import CityOfLights from "@/components/city/CityOfLights";
import { nextCityStep } from "@/lib/city-rules";
import { useCity } from "@/lib/swr";

/** The common goal on the first page: how far the city is, and what lights up next. */
export default function CityCard() {
  const { city } = useCity();
  if (!city) return null;
  const { total, mine } = city;
  const next = nextCityStep(total);
  const title = total === 0 ? "Хот харанхуй байна" : next ? `Хотод ${total} цонх асжээ` : "Хот бүхэлдээ гэрэлтлээ!";
  return (
    <Link href="/city" className="press block overflow-hidden rounded-[1.5rem] border border-border bg-[#080716] text-white">
      <div className="relative z-10 flex items-start gap-3 px-5 pt-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-black leading-tight tnum">{title}</h2>
          <p className="mt-1 text-[13px] font-medium leading-snug tnum">
            {total === 0 ? "Сайн үйл бүр нэг цонх асаана. Эхнийхийг нь чи асаа." : next ? `Сайн үйл бүр нэг цонх. Дахиад ${next.at - total} цонхонд ${next.mn} гэрэлтэнэ` : "1,000 сайн үйлийг бид хамтдаа хийсэн"}
          </p>
        </div>
        <ChevronRight size={20} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
      </div>
      <CityOfLights total={total} mine={mine} label="Шөнийн Улаанбаатар" className="-mt-9 block w-full" />
    </Link>
  );
}
