"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Legacy /tenang route — now unified inside /kondisi?tab=napas. */
export default function TenangRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/kondisi?tab=napas");
  }, [router]);
  return null;
}
