"use client";

import { useEffect, useRef } from "react";
import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { apiUrl } from "@/lib/api-base";

const VISITOR_KEY = "sur-visitor";

function visitorId() {
  try {
    const saved = window.localStorage.getItem(VISITOR_KEY);
    if (saved) return saved;
    const fresh = `v${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    window.localStorage.setItem(VISITOR_KEY, fresh);
    return fresh;
  } catch {
    return "";
  }
}

export function ActivityTracker() {
  const pathname = usePathname();
  const locale = useLocale();
  const last = useRef("");

  useEffect(() => {
    if (!pathname || pathname === last.current) return;
    last.current = pathname;
    void fetch(apiUrl("/community-activity"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ path: pathname, visitor: visitorId(), locale }),
      cache: "no-store",
    }).catch(() => {});
  }, [pathname, locale]);

  return null;
}
