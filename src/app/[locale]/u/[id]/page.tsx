import { Suspense } from "react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";
import { ProfileScreen } from "@/components/profile/profile-screen";

const PLACEHOLDER_ID = "_";

type PublicProfile = {
  name?: string;
  nameBn?: string;
  accountKind?: string;
  city?: string;
  bio?: string;
  avatarUrl?: string;
  coverUrl?: string;
  roles?: string[];
  instruments?: string[];
};

export function generateStaticParams() {
  return [{ id: PLACEHOLDER_ID }];
}

async function getPublicProfile(id: string): Promise<PublicProfile | null> {
  "use cache";
  const profile = await fetchPublicProfile(id);
  if (profile) cacheLife("minutes");
  else cacheLife("seconds");
  return profile;
}

async function fetchPublicProfile(id: string): Promise<PublicProfile | null> {
  if (id === PLACEHOLDER_ID) return null;
  try {
    const backend = (process.env.BACKEND_URL ?? "http://localhost:8080").replace(/\/$/, "");
    const res = await fetch(`${backend}/api/users/${encodeURIComponent(id)}/public`);
    if (!res.ok) return null;
    const data = (await res.json()) as PublicProfile;
    return data.name ? data : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; locale: string }>;
}): Promise<Metadata> {
  const { id, locale } = await params;
  const t = await getTranslations("Share");
  const profile = await getPublicProfile(id);
  if (!profile?.name) return { title: (await getTranslations("Profile"))("title") };

  const name = locale === "bn" && profile.nameBn ? profile.nameBn : profile.name;
  const skills = (profile.instruments ?? []).slice(0, 3).join(", ");
  const tagline = [skills, profile.city].filter(Boolean).join(" · ");
  const description = [tagline, profile.bio].filter(Boolean).join(" — ") || t("previewFallback", { name });
  const title = t("previewTitle", { name });
  const path = `${locale === "bn" ? "/bn" : ""}/u/${encodeURIComponent(id)}`;
  const image = profile.coverUrl || profile.avatarUrl;

  return {
    title: name,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: "profile",
      siteName: t("siteName"),
      locale: locale === "bn" ? "bn_BD" : "en_US",
      ...(image ? { images: [{ url: image, alt: name }] } : {}),
    },
    twitter: {
      card: profile.coverUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

async function ProfileLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProfileScreen musicianId={id} />;
}

export default function ProfilePage({ params }: { params: Promise<{ id: string; locale: string }> }) {
  return (
    <Suspense fallback={null}>
      <ProfileLoader params={params} />
    </Suspense>
  );
}
