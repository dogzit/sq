import Boss from "@/components/boss/Boss";

export default function Loading() {
  return (
    <div className="flex min-h-app items-center justify-center" role="status" aria-label="Ачаалж байна">
      <Boss id="SCROLL" className="h-32 w-32" />
    </div>
  );
}
