"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { apiUrl } from "@/lib/api-base";
import type { LiveEvent } from "@/lib/db-types";

function whenLabel(iso: string, locale: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function EventCards({ events }: { events: LiveEvent[] }) {
  const t = useTranslations("Events");
  const locale = useLocale();
  if (events.length === 0) return null;
  return (
    <ul className="mt-3 flex gap-3 overflow-x-auto pb-1">
      {events.map((event) => (
        <li key={event.id} className="w-64 shrink-0 overflow-hidden rounded-xl border border-border bg-white shadow-sm">
          <iframe
            title={event.placeName}
            className="h-28 w-full border-0"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${event.lng - 0.02}%2C${event.lat - 0.015}%2C${event.lng + 0.02}%2C${event.lat + 0.015}&layer=mapnik&marker=${event.lat}%2C${event.lng}`}
          />
          <div className="space-y-1 p-3">
            <p className="text-xs font-semibold text-[#0D8BFF]">{whenLabel(event.startsAt, locale)}</p>
            <p className="line-clamp-2 text-sm font-semibold text-[#0B184D]">{event.title}</p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{event.placeName}</span>
            </p>
            {typeof event.distanceKm === "number" ? (
              <p className="text-xs text-muted-foreground">{t("km", { km: event.distanceKm })}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function NearbyEvents() {
  const t = useTranslations("Events");
  const [events, setEvents] = useState<LiveEvent[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load(lat?: number, lng?: number) {
      const params = new URLSearchParams({ limit: "8" });
      if (lat != null && lng != null) {
        params.set("lat", String(lat));
        params.set("lng", String(lng));
      }
      const res = await fetch(apiUrl(`/community-events?${params}`), { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { events?: LiveEvent[] };
      if (!cancelled) setEvents(Array.isArray(data.events) ? data.events : []);
    }
    if (!navigator.geolocation) {
      void load();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => void load(pos.coords.latitude, pos.coords.longitude),
      () => void load(),
      { enableHighAccuracy: false, maximumAge: 120000, timeout: 4000 },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="mt-4" aria-labelledby="nearby-events-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="nearby-events-heading" className="font-display text-xl font-bold text-[#0B184D]">
          {t("nearby")}
        </h2>
        <Link href="/events" className="text-sm font-semibold text-[#0D8BFF]">
          {t("more")}
        </Link>
      </div>
      {events.length === 0 ? (
        <p className="mt-3 rounded-xl border border-border bg-white p-4 text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <EventCards events={events} />
      )}
    </section>
  );
}
