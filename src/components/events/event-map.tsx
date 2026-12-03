"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

type PlaceHit = { place_id: number; display_name: string; lat: string; lon: string };

type LeafletMap = {
  setView: (center: [number, number], zoom: number) => void;
  on: (event: string, handler: (event: { latlng: { lat: number; lng: number } }) => void) => void;
  remove: () => void;
};

type LeafletMarker = { setLatLng: (latlng: [number, number]) => void; addTo: (map: LeafletMap) => LeafletMarker };

type Leaflet = {
  map: (el: HTMLElement) => LeafletMap;
  tileLayer: (url: string, options: { attribution: string }) => { addTo: (map: LeafletMap) => void };
  marker: (latlng: [number, number], options: { icon: unknown }) => LeafletMarker;
  divIcon: (options: { className: string; html: string; iconSize: [number, number]; iconAnchor: [number, number] }) => unknown;
};

const DHAKA: [number, number] = [23.8103, 90.4125];
let loading: Promise<Leaflet> | null = null;

function loadLeaflet(): Promise<Leaflet> {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const existing = (window as unknown as { L?: Leaflet }).L;
    if (existing) {
      resolve(existing);
      return;
    }
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(css);
    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => resolve((window as unknown as { L: Leaflet }).L);
    script.onerror = () => reject(new Error("Map failed to load"));
    document.body.appendChild(script);
  });
  return loading;
}

export function EventMap({
  lat,
  lng,
  onPick,
  onPlace,
}: {
  lat: number | null;
  lng: number | null;
  onPick: (lat: number, lng: number) => void;
  onPlace?: (name: string) => void;
}) {
  const t = useTranslations("Events");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PlaceHit[] | null>(null);
  const [finding, setFinding] = useState(false);
  const node = useRef<HTMLDivElement>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  useEffect(() => {
    const el = node.current;
    if (!el) return;
    let map: LeafletMap | null = null;
    let marker: LeafletMarker | null = null;
    let cancelled = false;
    const startLat = lat;
    const startLng = lng;
    void loadLeaflet().then((L) => {
      if (cancelled || !node.current) return;
      const center: [number, number] = startLat != null && startLng != null ? [startLat, startLng] : DHAKA;
      map = L.map(node.current);
      map.setView(center, startLat != null ? 14 : 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
      }).addTo(map);
      const icon = L.divIcon({
        className: "",
        html: '<div style="width:18px;height:18px;border-radius:99px;background:#0D8BFF;border:3px solid #fff;box-shadow:0 0 0 2px #0D8BFF"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      const place = (next: [number, number]) => {
        if (!map) return;
        if (!marker) marker = L.marker(next, { icon }).addTo(map);
        else marker.setLatLng(next);
        map.setView(next, 14);
      };
      if (startLat != null && startLng != null) place([startLat, startLng]);
      map.on("click", (event) => {
        place([event.latlng.lat, event.latlng.lng]);
        onPickRef.current(event.latlng.lat, event.latlng.lng);
      });
      (node.current as HTMLDivElement & { placePin?: (next: [number, number]) => void }).placePin = place;
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
    // The map is created once. Later location updates call placePin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const place = (node.current as HTMLDivElement & { placePin?: (next: [number, number]) => void } | null)?.placePin;
    if (lat != null && lng != null) place?.([lat, lng]);
  }, [lat, lng]);

  async function find() {
    const text = query.trim();
    if (text.length < 2) return;
    setFinding(true);
    try {
      const params = new URLSearchParams({ q: text, format: "json", limit: "5", "accept-language": locale === "bn" ? "bn,en" : "en" });
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
      setHits(res.ok ? ((await res.json()) as PlaceHit[]) : []);
    } catch {
      setHits([]);
    } finally {
      setFinding(false);
    }
  }

  function choose(hit: PlaceHit) {
    const nextLat = Number(hit.lat);
    const nextLng = Number(hit.lon);
    if (!Number.isFinite(nextLat) || !Number.isFinite(nextLng)) return;
    onPick(nextLat, nextLng);
    onPlace?.(hit.display_name.split(",").slice(0, 3).join(",").trim());
    setHits(null);
  }

  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    void find();
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onKey}
              placeholder={t("findPlace")}
              aria-label={t("findPlace")}
              className="h-11 w-full rounded-lg border border-border pr-3 pl-9 text-sm outline-none focus-visible:border-[#0D8BFF]"
            />
          </div>
          <button
            type="button"
            onClick={() => void find()}
            disabled={finding || query.trim().length < 2}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-[#0D8BFF] px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {finding ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
            {t("findButton")}
          </button>
        </div>
        {hits ? (
          <ul className="absolute inset-x-0 top-full z-[1100] mt-1 overflow-hidden rounded-lg border border-border bg-white shadow-lg">
            {hits.length === 0 ? (
              <li className="px-3 py-2.5 text-sm text-muted-foreground">{t("noPlace")}</li>
            ) : (
              hits.map((hit) => (
                <li key={hit.place_id}>
                  <button
                    type="button"
                    onClick={() => choose(hit)}
                    className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm text-[#0B184D] hover:bg-[#f0f2f5]"
                  >
                    <MapPin className="mt-0.5 size-4 shrink-0 text-[#0D8BFF]" aria-hidden />
                    <span className="line-clamp-2">{hit.display_name}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>
      <div ref={node} className="h-64 w-full overflow-hidden rounded-xl border border-border" />
    </div>
  );
}
