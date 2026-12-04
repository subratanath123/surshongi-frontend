"use client";

import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { EventPost } from "@/components/events/event-post";
import { Button } from "@/components/ui/button";
import { SessionSpinner } from "@/components/ui/session-spinner";
import { Link } from "@/i18n/navigation";
import { apiUrl } from "@/lib/api-base";
import { useCurrentUser, useSessionReady } from "@/lib/community-store";
import type { LiveEvent } from "@/lib/db-types";

export function EventsScreen() {
  const t = useTranslations("Events");
  const user = useCurrentUser();
  const ready = useSessionReady();
  const [events, setEvents] = useState<LiveEvent[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [previous, setPrevious] = useState<Array<string | null>>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [place, setPlace] = useState<{ lat: number; lng: number } | null>(null);
  const [located, setLocated] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPlace({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocated(true);
      },
      () => setLocated(true),
      { enableHighAccuracy: false, maximumAge: 120000, timeout: 4000 },
    );
  }, []);

  useEffect(() => {
    if (!located && navigator.geolocation) return;
    const params = new URLSearchParams({ limit: "10" });
    if (applied) params.set("q", applied);
    if (place) {
      params.set("lat", String(place.lat));
      params.set("lng", String(place.lng));
    }
    if (cursor) params.set("cursor", cursor);
    let cancelled = false;
    void fetch(apiUrl(`/community-events?${params}`), { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { events?: LiveEvent[]; next?: string | null } | null) => {
        if (cancelled) return;
        setEvents(Array.isArray(data?.events) ? data.events : []);
        setNextCursor(data?.next ?? null);
      })
      .catch(() => {
        if (!cancelled) setEvents([]);
      });
    return () => {
      cancelled = true;
    };
  }, [applied, place, cursor, located]);

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-28">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-[#0B184D] sm:text-3xl">{t("title")}</h1>
        {ready ? (
          <Link
            href={user ? "/events/new" : "/register"}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#0D8BFF] px-3.5 text-sm font-semibold whitespace-nowrap text-white"
          >
            <Plus className="size-4" aria-hidden />
            {t("addShort")}
          </Link>
        ) : (
          <span className="grid h-9 w-24 place-items-center">
            <SessionSpinner />
          </span>
        )}
      </div>

      <form
        role="search"
        className="mt-4 flex h-11 items-center gap-2 rounded-full border border-border bg-white pr-1 pl-4 focus-within:border-[#0D8BFF]"
        onSubmit={(event) => {
          event.preventDefault();
          setPrevious([]);
          setCursor(null);
          setEvents(null);
          setApplied(query.trim());
        }}
      >
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("search")}
          aria-label={t("search")}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
        <button type="submit" className="h-9 shrink-0 rounded-full bg-[#0D8BFF] px-4 text-sm font-semibold text-white">
          {t("searchButton")}
        </button>
      </form>

      <div className="mt-4 space-y-4">
        {events === null ? (
          <div className="grid h-40 place-items-center rounded-2xl border border-border bg-white" role="status">
            <SessionSpinner className="size-6" />
          </div>
        ) : events.length === 0 ? (
          <p className="rounded-2xl border border-border bg-white p-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          events.map((event) => <EventPost key={event.id} event={event} />)
        )}
      </div>

      {previous.length > 0 || nextCursor ? (
        <div className="mt-4 flex justify-between gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={previous.length === 0}
            onClick={() => {
              const stack = [...previous];
              const prev = stack.pop() ?? null;
              setPrevious(stack);
              setEvents(null);
              setCursor(prev);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            {t("prev")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!nextCursor}
            onClick={() => {
              if (!nextCursor) return;
              setPrevious((stack) => [...stack, cursor]);
              setEvents(null);
              setCursor(nextCursor);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            {t("next")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function EventDetailScreen({ eventId }: { eventId: string }) {
  const t = useTranslations("Events");
  const [event, setEvent] = useState<LiveEvent | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    void fetch(apiUrl(`/community-events?id=${encodeURIComponent(eventId)}`), { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { events?: LiveEvent[] } | null) => {
        if (!cancelled) setEvent(data?.events?.[0] ?? null);
      })
      .catch(() => {
        if (!cancelled) setEvent(null);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-28">
      <Link href="/events" className="inline-flex items-center gap-1 text-sm font-semibold text-[#0D8BFF]">
        ← {t("allEvents")}
      </Link>
      <div className="mt-3">
        {event === undefined ? (
          <div className="grid h-60 place-items-center rounded-2xl border border-border bg-white" role="status">
            <SessionSpinner className="size-6" />
          </div>
        ) : event === null ? (
          <p className="rounded-2xl border border-border bg-white p-6 text-center text-sm text-muted-foreground">{t("notFound")}</p>
        ) : (
          <EventPost event={event} expanded />
        )}
      </div>
    </div>
  );
}
