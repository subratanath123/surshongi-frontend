"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Link } from "@/i18n/navigation";
import { pick } from "@/data/catalog";
import { mutateCommunity, useCommunityStore, useCurrentUser } from "@/lib/community-store";
import type { DbUser } from "@/lib/db-types";

export function GroupRoster({ profile }: { profile: DbUser }) {
  const t = useTranslations("Collective");
  const locale = useLocale();
  const me = useCurrentUser();
  const { db } = useCommunityStore();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  if (!profile.ownerId) return null;
  const owner = db.users.find((person) => person.id === profile.ownerId);
  const members = (profile.memberIds ?? [])
    .map((id) => db.users.find((person) => person.id === id))
    .filter((person): person is DbUser => Boolean(person));
  const isOwner = me?.id === profile.ownerId;
  const matches = query.trim().length < 2
    ? []
    : db.users
        .filter((person) => !person.ownerId && person.id !== profile.ownerId && !profile.memberIds?.includes(person.id))
        .filter((person) => {
          const name = `${person.name} ${person.nameBn}`.toLowerCase();
          return name.includes(query.trim().toLowerCase());
        })
        .slice(0, 5);

  return (
    <section className="mt-4 rounded-xl border border-border bg-white p-4">
      <h2 className="text-sm font-bold text-[#0B184D]">{t("members")}</h2>
      <ul className="mt-3 flex flex-wrap gap-3">
        {owner ? (
          <li>
            <Link href={`/u/${owner.id}`} className="flex items-center gap-2 text-sm font-semibold text-[#0B184D]">
              <UserAvatar src={owner.avatarUrl} name={pick(locale, owner.nameBn, owner.name)} className="size-9" textClassName="text-xs" />
              <span>{pick(locale, owner.nameBn, owner.name)} · {t("owner")}</span>
            </Link>
          </li>
        ) : null}
        {members.map((member) => (
          <li key={member.id} className="flex items-center gap-2">
            <Link href={`/u/${member.id}`} className="flex items-center gap-2 text-sm font-semibold text-[#0B184D]">
              <UserAvatar src={member.avatarUrl} name={pick(locale, member.nameBn, member.name)} className="size-9" textClassName="text-xs" />
              {pick(locale, member.nameBn, member.name)}
            </Link>
            {isOwner ? (
              <button
                type="button"
                className="text-xs font-semibold text-muted-foreground"
                onClick={() => {
                  void mutateCommunity({ action: "removeGroupMember", groupId: profile.id, memberId: member.id });
                }}
              >
                {t("remove")}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {members.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">{t("empty")}</p> : null}
      {isOwner ? (
        <div className="mt-3">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("add")}
            className="h-10 w-full rounded-lg border border-border px-3 text-sm"
          />
          {matches.length > 0 ? (
            <ul className="mt-2 overflow-hidden rounded-lg border border-border">
              {matches.map((person) => (
                <li key={person.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[#f0f2f5]"
                    onClick={() => {
                      setError("");
                      void mutateCommunity({ action: "addGroupMember", groupId: profile.id, memberId: person.id }).catch((ex: unknown) => {
                        setError(ex instanceof Error ? ex.message : "…");
                      });
                      setQuery("");
                    }}
                  >
                    <UserAvatar src={person.avatarUrl} name={person.name} className="size-7" textClassName="text-[10px]" />
                    {pick(locale, person.nameBn, person.name)}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
