"use client";

import PairHome from "@/components/pair/PairHome";
import PairStart from "@/components/pair/PairStart";
import TopBar from "@/components/TopBar";
import { usePair } from "@/lib/swr";

export default function PairPage() {
  const { pair, single, isError, mutate } = usePair();
  if (pair) return <PairHome pair={pair} refresh={mutate} />;
  if (single) return <PairStart single={single} refresh={mutate} />;
  return (
    <>
      <TopBar title="Хос" showBack />
      {isError ? (
        <div className="px-4 py-16 text-center">
          <p className="text-muted-foreground">Уншиж чадсангүй.</p>
          <button onClick={() => mutate()} className="btn-game mt-4">Дахин оролдох</button>
        </div>
      ) : (
        <div className="skeleton-shimmer h-[26rem]" />
      )}
    </>
  );
}
