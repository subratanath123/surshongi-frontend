import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { EventCreateScreen } from "@/components/events/event-create";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Events");
  return { title: t("create") };
}

export default function NewEventPage() {
  return <EventCreateScreen />;
}
