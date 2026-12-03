import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GroupForm } from "@/components/groups/group-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Collective");
  return { title: t("newTitle") };
}

export default function NewGroupPage() {
  return <GroupForm />;
}
