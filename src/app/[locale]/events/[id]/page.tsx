import { Suspense } from "react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";
import { EventDetailScreen } from "@/components/events/events-screen";

const PLACEHOLDER_ID = "_";

export function generateStaticParams() {
  return [{ id: PLACEHOLDER_ID }];
}

async function getEventTitle(id: string) {
  "use cache";
  cacheLife("minutes");
  if (id === PLACEHOLDER_ID) return null;
  try {
    const backend = (process.env.BACKEND_URL ?? "http://localhost:8080").replace(/\/$/, "");
    const res = await fetch(`${backend}/community-events?id=${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { events?: { title?: string }[] };
    return data.events?.[0]?.title ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const t = await getTranslations("Events");
  return { title: (await getEventTitle(id)) ?? t("title") };
}

async function EventLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EventDetailScreen eventId={id} />;
}

export default function EventPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <EventLoader params={params} />
    </Suspense>
  );
}
