"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { EventMap } from "@/components/events/event-map";
import { EventPosts } from "@/components/events/nearby-events";
import { MediaDrop, PhotoGridDrop } from "@/components/media/media-drop";
import { RichTextField } from "@/components/media/rich-text";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useActingAs } from "@/lib/acting-as";
import { apiUrl } from "@/lib/api-base";
import { SessionSpinner } from "@/components/ui/session-spinner";
import { mutateCommunity, useCommunityStore, useCurrentUser } from "@/lib/community-store";
import type { LiveEvent } from "@/lib/db-types";

export function EventsScreen() {
  const t = useTranslations("Events");
  const user = useCurrentUser();
  const actingAs = useActingAs();
  const { db, hydrated } = useCommunityStore();
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [previous, setPrevious] = useState<Array<string | null>>([]);
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [place, setPlace] = useState<{ lat: number; lng: number } | null>(null);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [placeName, setPlaceName] = useState("");
  const [when, setWhen] = useState("");
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [cover, setCover] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const uploading = uploadingCover || uploadingPhotos;
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setPlace({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setPlace(null),
      { enableHighAccuracy: false, maximumAge: 120000, timeout: 4000 },
    );
  }, []);

  const [nextCursor, setNextCursor] = useState<string | null>(null);
  useEffect(() => {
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
        if (cancelled || !data) return;
        setEvents(Array.isArray(data.events) ? data.events : []);
        setNextCursor(data.next ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [applied, place, cursor, reload]);

  const hosts = db.users.filter(
    (person) => person.ownerId === user?.id || (user && person.memberIds?.includes(user.id)),
  );

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    if (!pin || !when) {
      setError(t("pin"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await mutateCommunity<{ error?: string }>({
        action: "createEvent",
        hostId: actingAs || user.id,
        title: title.trim(),
        text: text.trim(),
        placeName: placeName.trim(),
        coverUrl: cover || undefined,
        imageUrls: photos,
        lat: pin.lat,
        lng: pin.lng,
        startsAt: new Date(when).toISOString(),
      });
      if (result.error) throw new Error(result.error);
      setTitle("");
      setText("");
      setPlaceName("");
      setWhen("");
      setCover("");
      setPhotos([]);
      setCursor(null);
      setPrevious([]);
      setReload((value) => value + 1);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : t("empty"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-[#0B184D]">{t("title")}</h1>
        <Link href="/" className="text-sm font-semibold text-[#0D8BFF]">
          SurShongi
        </Link>
      </div>
      {!hydrated ? (
        <div className="mt-4 flex h-24 items-center justify-center rounded-2xl border border-border bg-white" role="status">
          <SessionSpinner className="size-6" />
        </div>
      ) : user ? (
        <form id="new" onSubmit={(event) => void publish(event)} className="mt-4 space-y-3 rounded-2xl border border-border bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold text-[#0B184D]">{t("create")}</h2>
          <p className="text-sm text-muted-foreground">{t("who", { name: actingAs ? hosts.find((host) => host.id === actingAs)?.name ?? user.name : user.name })}</p>
          <div>
            <p className="text-xs font-semibold text-[#0B184D]">{t("cover")}</p>
            <p className="mt-0.5 mb-2 text-xs text-muted-foreground">{t("coverHint")}</p>
            <MediaDrop kind="image" value={cover} onChange={setCover} onBusy={setUploadingCover} label={t("coverButton")} />
          </div>
          <input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("name")} className="h-11 w-full rounded-lg border border-border px-3 text-sm" />
          <RichTextField value={text} onChange={setText} rows={5} placeholder={t("about")} />
          <div>
            <p className="text-xs font-semibold text-[#0B184D]">{t("photos")}</p>
            <p className="mt-0.5 mb-2 text-xs font-normal text-muted-foreground">{t("photosHint")}</p>
            <PhotoGridDrop value={photos} onChange={setPhotos} onBusy={setUploadingPhotos} label={t("photosButton")} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#0B184D]">
              {t("when")}
              <input required type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm font-normal" />
            </label>
            <label className="block text-xs font-semibold text-[#0B184D]">
              {t("place")}
              <input required value={placeName} onChange={(event) => setPlaceName(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm font-normal" />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">{t("pin")}</p>
          <EventMap lat={pin?.lat ?? place?.lat ?? null} lng={pin?.lng ?? place?.lng ?? null} onPick={(lat, lng) => setPin({ lat, lng })}
            onPlace={(name) => setPlaceName((current) => current.trim() || name.slice(0, 120))}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                navigator.geolocation?.getCurrentPosition((pos) => {
                  const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                  setPin(next);
                  setPlace(next);
                });
              }}
            >
              {t("locate")}
            </Button>
            <Button type="submit" disabled={saving || uploading}>
              {saving || uploading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {t("publish")}
            </Button>
          </div>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </form>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          <Link href="/register" className="font-semibold text-[#0D8BFF]">{t("signIn")}</Link>
        </p>
      )}
      <form
        className="mt-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setPrevious([]);
          setCursor(null);
          setApplied(query.trim());
        }}
      >
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("search")}
          className="h-11 min-w-0 flex-1 rounded-lg border border-border px-3 text-sm outline-none focus-visible:border-[#0D8BFF]"
        />
        <Button type="submit">{t("search")}</Button>
      </form>
      <div className="mt-4">
        {events.length === 0 ? <p className="text-sm text-muted-foreground">{t("empty")}</p> : <EventPosts events={events} />}
      </div>
      <div className="mt-4 flex gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={previous.length === 0}
          onClick={() => {
            const stack = [...previous];
            const prev = stack.pop() ?? null;
            setPrevious(stack);
            setCursor(prev);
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
            setCursor(nextCursor);
          }}
        >
          {t("next")}
        </Button>
      </div>
    </div>
  );
}
