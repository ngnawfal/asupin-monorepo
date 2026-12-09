"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/** GrabFood catalogue is now unified inside LokaMakan (`/lokamakan`). */
export default function GrabFoodRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/lokamakan");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4faf7] text-emerald-800 gap-2 text-sm">
      <Loader2 className="h-5 w-5 animate-spin text-[#1b7a56]" />
      <span>Membuka LokaMakan...</span>
    </div>
  );
}
