"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { EventMap } from "@/components/events/event-map";
import { MediaDrop, PhotoGridDrop } from "@/components/media/media-drop";
import { RichTextField } from "@/components/media/rich-text";
import { Button } from "@/components/ui/button";
import { SessionSpinner } from "@/components/ui/session-spinner";
import { Link, useRouter } from "@/i18n/navigation";
import { useActingAs } from "@/lib/acting-as";
import { mutateCommunity, useCommunityStore, useCurrentUser } from "@/lib/community-store";

export function EventCreateScreen() {
  const t = useTranslations("Events");
  const router = useRouter();
  const user = useCurrentUser();
  const actingAs = useActingAs();
  const { db, hydrated } = useCommunityStore();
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

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setPlace({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setPlace(null),
      { enableHighAccuracy: false, maximumAge: 120000, timeout: 4000 },
    );
  }, []);

  const hostName = actingAs ? db.users.find((host) => host.id === actingAs)?.name ?? user?.name : user?.name;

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
      const result = await mutateCommunity<{ eventId?: string; error?: string }>({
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
      router.push(result.eventId ? `/events/${result.eventId}` : "/events");
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : t("actionFailed"));
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-28">
      <Link href="/events" className="inline-flex items-center gap-1 text-sm font-semibold text-[#0D8BFF]">
        <ArrowLeft className="size-4" aria-hidden />
        {t("allEvents")}
      </Link>
      <h1 className="mt-2 font-display text-3xl font-bold text-[#0B184D]">{t("create")}</h1>
      {!hydrated ? (
        <div className="mt-4 flex h-24 items-center justify-center rounded-2xl border border-border bg-white" role="status">
          <SessionSpinner className="size-6" />
        </div>
      ) : user ? (
        <form onSubmit={(event) => void publish(event)} className="mt-4 space-y-3 rounded-2xl border border-border bg-white p-4 shadow-sm">
          <p className="text-sm text-muted-foreground">{t("who", { name: hostName ?? "" })}</p>
          <div>
            <p className="text-xs font-semibold text-[#0B184D]">{t("cover")}</p>
            <p className="mt-0.5 mb-2 text-xs text-muted-foreground">{t("coverHint")}</p>
            <MediaDrop kind="image" value={cover} onChange={setCover} onBusy={setUploadingCover} label={t("coverButton")} />
          </div>
          <label className="block text-xs font-semibold text-[#0B184D]">
            {t("name")}
            <span className="ml-0.5 text-destructive" aria-hidden>*</span>
            <input required value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm font-normal" />
          </label>
          <RichTextField value={text} onChange={setText} rows={5} placeholder={t("about")} />
          <div>
            <p className="text-xs font-semibold text-[#0B184D]">{t("photos")}</p>
            <p className="mt-0.5 mb-2 text-xs font-normal text-muted-foreground">{t("photosHint")}</p>
            <PhotoGridDrop value={photos} onChange={setPhotos} onBusy={setUploadingPhotos} label={t("photosButton")} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#0B184D]">
              {t("when")}
              <span className="ml-0.5 text-destructive" aria-hidden>*</span>
              <input required type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm font-normal" />
            </label>
            <label className="block text-xs font-semibold text-[#0B184D]">
              {t("place")}
              <span className="ml-0.5 text-destructive" aria-hidden>*</span>
              <input required value={placeName} onChange={(event) => setPlaceName(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm font-normal" />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">{t("pin")}</p>
          <EventMap
            lat={pin?.lat ?? place?.lat ?? null}
            lng={pin?.lng ?? place?.lng ?? null}
            onPick={(lat, lng) => setPin({ lat, lng })}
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
          <Link href="/register" className="font-semibold text-[#0D8BFF]">
            {t("signIn")}
          </Link>
        </p>
      )}
    </div>
  );
}
