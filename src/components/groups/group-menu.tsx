"use client";

import { Check, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { UserAvatar } from "@/components/profile/user-avatar";
import { pick } from "@/data/catalog";
import { Link, useRouter } from "@/i18n/navigation";
import { setActingAs, useActingAs } from "@/lib/acting-as";
import { useCommunityStore, useCurrentUser } from "@/lib/community-store";
import type { DbUser } from "@/lib/db-types";

export function GroupMenu({ onDone }: { onDone: () => void }) {
  const t = useTranslations("Collective");
  const locale = useLocale();
  const router = useRouter();
  const user = useCurrentUser();
  const actingAs = useActingAs();
  const { db } = useCommunityStore();

  if (!user) return null;
  const mine = db.users.filter(
    (person) => person.ownerId === user.id || person.memberIds?.includes(user.id),
  );
  const activeId = mine.some((person) => person.id === actingAs) ? actingAs : null;

  function use(profile: DbUser | null) {
    setActingAs(profile ? profile.id : null);
    onDone();
    router.push(`/u/${profile ? profile.id : user!.id}`);
  }

  const rows: Array<{ profile: DbUser | null; person: DbUser; caption: string }> = [
    { profile: null, person: user, caption: t("personal") },
    ...mine.map((group) => ({
      profile: group,
      person: group,
      caption: `${group.accountKind === "agency" ? t("kindAgency") : t("kindGroup")} · ${group.ownerId === user.id ? t("owner") : t("member")}`,
    })),
  ];

  return (
    <div>
      <p className="px-2 pt-1 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("yourProfiles")}</p>
      {rows.map(({ profile, person, caption }) => {
        const active = (profile?.id ?? null) === activeId;
        return (
          <button
            key={person.id}
            type="button"
            onClick={() => use(profile)}
            className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[#f0f2f5] ${active ? "bg-[#E7F3FF]" : ""}`}
          >
            <UserAvatar src={person.avatarUrl} name={pick(locale, person.nameBn, person.name)} className="size-10" textClassName="text-sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-[#0B184D]">{pick(locale, person.nameBn, person.name)}</span>
              <span className="block truncate text-[13px] text-muted-foreground">{caption}</span>
            </span>
            {active ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0D8BFF] px-2 py-0.5 text-[11px] font-semibold text-white">
                <Check className="size-3" aria-hidden />
                {t("using")}
              </span>
            ) : null}
          </button>
        );
      })}
      {activeId ? <p className="px-2 pt-1 text-xs text-muted-foreground">{t("noChat")}</p> : null}

      <Link
        href="/groups/new"
        onClick={onDone}
        className="mt-1 flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-[#f0f2f5]"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E7F3FF] text-[#0D8BFF]">
          <Users className="size-5" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold text-[#0B184D]">{t("create")}</span>
          <span className="block text-[13px] leading-snug text-muted-foreground">{t("createHint")}</span>
        </span>
      </Link>
    </div>
  );
}
