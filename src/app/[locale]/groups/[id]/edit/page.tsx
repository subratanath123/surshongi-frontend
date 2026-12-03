import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GroupForm } from "@/components/groups/group-form";

export function generateStaticParams() {
  return [{ id: "_" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Collective");
  return { title: t("edit") };
}

async function EditLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GroupForm groupId={id} />;
}

export default function EditGroupPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <EditLoader params={params} />
    </Suspense>
  );
}
