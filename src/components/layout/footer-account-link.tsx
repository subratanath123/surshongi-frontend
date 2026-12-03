"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCurrentUser } from "@/lib/community-store";

export function FooterAccountLink() {
  const nav = useTranslations("Nav");
  const user = useCurrentUser();

  return (
    <Link href="/register" className="text-white/70 hover:text-white">
      {user ? nav("editProfile") : nav("register")}
    </Link>
  );
}
