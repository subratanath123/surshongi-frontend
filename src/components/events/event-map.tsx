"use client";

import { useEffect, useRef } from "react";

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
}: {
  lat: number | null;
  lng: number | null;
  onPick: (lat: number, lng: number) => void;
}) {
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

  return <div ref={node} className="h-64 w-full overflow-hidden rounded-xl border border-border" />;
}
