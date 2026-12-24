"use client";

import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import TownOptions from "@/components/TownOptions";
import { buzz } from "@/lib/haptics";
import { fetchJson, useUser, useWeather } from "@/lib/swr";
import { townOf } from "@/lib/towns";

/** The temperature on the scene. A tap opens the list of towns, because not everybody lives in the capital. */
export default function WeatherChip() {
  const { user, mutate } = useUser();
  const { weather } = useWeather();
  if (!user || !weather) return null;
  const town = townOf(user.town);

  async function choose(id: string) {
    buzz(12);
    try {
      await fetchJson("/api/user/town", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ town: id }) });
      await mutate();
      toast.success("Хадгаллаа. Маргаашаас quest чинь энэ газарт тохирно");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Сүлжээний алдаа");
    }
  }

  return (
    <label title="Цаг агаарын мэдээ: MET Norway, CC BY 4.0" className="press relative rounded-2xl bg-black/45 px-2.5 py-1 text-right leading-tight backdrop-blur-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#C8FF3D]">
      <span className="flex items-center justify-end gap-1 whitespace-nowrap">
        {town.name} <span className="tnum">{weather.now > 0 ? "+" : ""}{weather.now}°</span>
        <ChevronDown size={13} aria-hidden="true" className="-mr-0.5" />
      </span>
      <span className="block text-[10px] font-normal text-white/75">MET Norway</span>
      <select aria-label="Амьдардаг газраа сонгох" value={town.id} onChange={(e) => choose(e.target.value)} className="absolute -inset-x-1 -inset-y-1.5 cursor-pointer opacity-0">
        <TownOptions />
      </select>
    </label>
  );
}
