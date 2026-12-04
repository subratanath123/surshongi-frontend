"use client";

import { useEffect, useState } from "react";
import { ChevronRight, MapPin, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { apiUrl } from "@/lib/api-base";
import { SessionSpinner } from "@/components/ui/session-spinner";
import { useCurrentUser, useSessionReady } from "@/lib/community-store";
import type { LiveEvent } from "@/lib/db-types";

export function whenLabel(iso: string, locale: string) {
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
        <li key={event.id} className="relative h-44 w-64 shrink-0 overflow-hidden rounded-xl border border-border bg-[#0B184D] shadow-sm">
          <EventFace event={event} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B184D] via-[#0B184D]/25 to-transparent" />
          <Link
            href={`/events/${event.id}`}
            className="relative flex h-full flex-col justify-end space-y-1 p-3 text-white outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-[#0D8BFF] focus-visible:ring-inset"
          >
            <p className="text-xs font-semibold">{whenLabel(event.startsAt, locale)}</p>
            <p className="line-clamp-2 text-sm font-semibold">{event.title}</p>
            <p className="flex items-center gap-1 text-xs text-white/85">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{event.placeName}</span>
            </p>
            {typeof event.distanceKm === "number" ? (
              <p className="text-xs text-white/80">{t("km", { km: event.distanceKm })}</p>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function mapSrc(event: LiveEvent) {
  return `https://www.openstreetmap.org/export/embed.html?bbox=${event.lng - 0.02}%2C${event.lat - 0.015}%2C${event.lng + 0.02}%2C${event.lat + 0.015}&layer=mapnik&marker=${event.lat}%2C${event.lng}`;
}

export function EventFace({ event }: { event: LiveEvent }) {
  if (event.coverUrl) {
    return <img src={event.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />;
  }
  return <iframe title={event.placeName} tabIndex={-1} className="pointer-events-none absolute inset-0 h-full w-full border-0" src={mapSrc(event)} />;
}

export function NearbyEvents() {
  const t = useTranslations("Events");
  const user = useCurrentUser();
  const ready = useSessionReady();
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
      <div className="flex items-center justify-between gap-2">
        <h2 id="nearby-events-heading" className="font-display text-lg font-bold whitespace-nowrap text-[#0B184D] sm:text-xl">
          {t("nearby")}
        </h2>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {ready ? (
            <Link
              href={user ? "/events/new" : "/register"}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-[#0D8BFF] px-3 text-[13px] font-semibold whitespace-nowrap text-white sm:h-9 sm:px-3.5 sm:text-sm"
            >
              <Plus className="size-4" aria-hidden />
              {t("addShort")}
            </Link>
          ) : (
            <span className="grid h-8 w-24 place-items-center sm:h-9">
              <SessionSpinner />
            </span>
          )}
          <Link
            href="/events"
            className="inline-flex h-8 items-center rounded-full border border-border bg-white pr-2 pl-3 text-[13px] font-semibold whitespace-nowrap text-[#0D8BFF] hover:border-[#0D8BFF] sm:h-9 sm:pl-3.5 sm:text-sm"
          >
            {t("seeAll")}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
      {events.length === 0 ? (
        <p className="mt-3 rounded-xl border border-border bg-white p-4 text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <EventCards events={events} />
      )}
    </section>
  );
}
