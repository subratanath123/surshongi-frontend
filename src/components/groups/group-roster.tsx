"use client";

import { useState } from "react";
import { Clock, Crown, Loader2, LogOut, Search, UserMinus, UserPlus, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Link } from "@/i18n/navigation";
import { pick } from "@/data/catalog";
import { roleLabelKey } from "@/lib/account-kind";
import { mutateCommunity, useCommunityStore, useCurrentUser } from "@/lib/community-store";
import type { DbUser } from "@/lib/db-types";

function MemberCard({
  person,
  badge,
  onRemove,
  removing,
}: {
  person: DbUser;
  badge?: string;
  onRemove?: () => void;
  removing?: boolean;
}) {
  const t = useTranslations("Collective");
  const home = useTranslations("Home");
  const locale = useLocale();
  const name = pick(locale, person.nameBn, person.name);
  const city = pick(locale, person.cityBn, person.city);

  return (
    <li className="flex items-center gap-3 rounded-xl border border-border bg-white p-3 transition-shadow hover:shadow-md">
      <Link href={`/u/${person.id}`} className="shrink-0">
        <UserAvatar src={person.avatarUrl} name={name} className="size-14" textClassName="text-lg" verified={person.selfieVerified} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <Link href={`/u/${person.id}`} className="truncate text-[15px] font-semibold text-[#0B184D] hover:underline">
            {name}
          </Link>
          {badge ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E7F3FF] px-2 py-0.5 text-[11px] font-semibold text-[#0D8BFF]">
              {badge === t("owner") ? <Crown className="size-3" aria-hidden /> : null}
              {badge}
            </span>
          ) : null}
        </div>
        <p className="truncate text-[13px] text-muted-foreground">
          {[home(roleLabelKey(person)), city].filter(Boolean).join(" · ")}
        </p>
        <Link href={`/u/${person.id}`} className="text-xs font-semibold text-[#0D8BFF] hover:underline">
          {t("viewProfile")}
        </Link>
      </div>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          disabled={removing}
          title={t("remove")}
          aria-label={`${t("remove")} ${name}`}
          className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
        >
          {removing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserMinus className="size-4" aria-hidden />}
        </button>
      ) : null}
    </li>
  );
}

export function GroupRoster({ profile }: { profile: DbUser }) {
  const t = useTranslations("Collective");
  const home = useTranslations("Home");
  const locale = useLocale();
  const me = useCurrentUser();
  const { db } = useCommunityStore();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!profile.ownerId) return null;
  const owner = db.users.find((person) => person.id === profile.ownerId);
  const members = (profile.memberIds ?? [])
    .map((id) => db.users.find((person) => person.id === id))
    .filter((person): person is DbUser => Boolean(person));
  const invited = (profile.invitedIds ?? [])
    .map((id) => db.users.find((person) => person.id === id))
    .filter((person): person is DbUser => Boolean(person));
  const isOwner = me?.id === profile.ownerId;
  const isInvited = Boolean(me && profile.invitedIds?.includes(me.id));
  const isMember = Boolean(me && profile.memberIds?.includes(me.id));
  const total = members.length + (owner ? 1 : 0);
  const needle = query.trim().toLowerCase();
  const matches =
    needle.length < 2
      ? []
      : db.users
          .filter(
            (person) =>
              !person.ownerId &&
              person.profileCompleted &&
              person.id !== profile.ownerId &&
              !profile.memberIds?.includes(person.id) &&
              !profile.invitedIds?.includes(person.id),
          )
          .filter((person) => `${person.name} ${person.nameBn}`.toLowerCase().includes(needle))
          .slice(0, 6);

  async function run(id: string, body: Record<string, unknown>) {
    setError("");
    setBusyId(id);
    try {
      const result = await mutateCommunity<{ error?: string }>({ groupId: profile.id, ...body });
      if (result.error) setError(result.error);
      else if (body.action === "addGroupMember") setQuery("");
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "…");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mt-4 rounded-xl border border-border bg-[#f7f8fa] p-5" aria-labelledby="team-heading">
      {isInvited ? (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#0D8BFF]/40 bg-[#E7F3FF] p-4">
          <UserPlus className="size-5 shrink-0 text-[#0D8BFF]" aria-hidden />
          <p className="min-w-0 flex-1 text-sm text-[#0B184D]">
            {t("invitedYou", { owner: owner ? pick(locale, owner.nameBn, owner.name) : "", group: pick(locale, profile.nameBn, profile.name) })}
          </p>
          <span className="flex gap-2">
            <button
              type="button"
              disabled={busyId === me!.id}
              onClick={() => void run(me!.id, { action: "answerGroupInvite", accept: true })}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0D8BFF] px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busyId === me!.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {t("confirm")}
            </button>
            <button
              type="button"
              disabled={busyId === me!.id}
              onClick={() => void run(me!.id, { action: "answerGroupInvite", accept: false })}
              className="h-9 rounded-lg bg-white px-4 text-sm font-semibold text-[#0B184D] hover:bg-[#e4e6eb] disabled:opacity-60"
            >
              {t("decline")}
            </button>
          </span>
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <Users className="size-5 text-[#0D8BFF]" aria-hidden />
        <h2 id="team-heading" className="text-lg font-bold text-[#0B184D]">
          {t("team")}
        </h2>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
          {t("teamCount", { count: total })}
        </span>
      </div>

      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {owner ? <MemberCard person={owner} badge={owner.id === me?.id ? `${t("owner")} · ${t("you")}` : t("owner")} /> : null}
        {members.map((member) => (
          <MemberCard
            key={member.id}
            person={member}
            badge={member.id === me?.id ? t("you") : undefined}
            onRemove={isOwner ? () => void run(member.id, { action: "removeGroupMember", memberId: member.id }) : undefined}
            removing={busyId === member.id}
          />
        ))}
      </ul>
      {members.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">{t("empty")}</p> : null}
      {isMember ? (
        <button
          type="button"
          disabled={busyId === me!.id}
          onClick={() => void run(me!.id, { action: "leaveGroup" })}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-destructive disabled:opacity-60"
        >
          <LogOut className="size-3.5" aria-hidden />
          {t("leave")}
        </button>
      ) : null}

      {isOwner && invited.length > 0 ? (
        <div className="mt-5">
          <p className="text-sm font-semibold text-[#0B184D]">{t("pending", { count: invited.length })}</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {invited.map((person) => {
              const name = pick(locale, person.nameBn, person.name);
              return (
                <li key={person.id} className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-white p-3">
                  <UserAvatar src={person.avatarUrl} name={name} className="size-10" textClassName="text-sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#0B184D]">{name}</span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3" aria-hidden />
                      {t("waiting")}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={busyId === person.id}
                    onClick={() => void run(person.id, { action: "removeGroupMember", memberId: person.id })}
                    className="h-8 shrink-0 rounded-lg bg-[#e4e6eb] px-3 text-xs font-semibold text-[#0B184D] hover:bg-[#d8dadf] disabled:opacity-60"
                  >
                    {t("cancelInvite")}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {isOwner ? (
        <div className="mt-5 rounded-xl border border-border bg-white p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-[#0B184D]">
            <UserPlus className="size-4 text-[#0D8BFF]" aria-hidden />
            {t("manageTeam")}
          </p>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("addHint")}
              aria-label={t("add")}
              className="h-11 w-full rounded-lg border border-border bg-[#f7f8fa] pr-3 pl-9 text-sm outline-none focus-visible:border-[#0D8BFF] focus-visible:bg-white"
            />
          </div>
          {needle.length >= 2 ? (
            <ul className="mt-2 divide-y divide-border overflow-hidden rounded-lg border border-border">
              {matches.length === 0 ? (
                <li className="px-3 py-3 text-sm text-muted-foreground">{t("noMatch")}</li>
              ) : (
                matches.map((person) => {
                  const name = pick(locale, person.nameBn, person.name);
                  return (
                    <li key={person.id} className="flex items-center gap-3 px-3 py-2.5">
                      <UserAvatar src={person.avatarUrl} name={name} className="size-10" textClassName="text-sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-[#0B184D]">{name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[home(roleLabelKey(person)), pick(locale, person.cityBn, person.city)].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={busyId === person.id}
                        onClick={() => void run(person.id, { action: "addGroupMember", memberId: person.id })}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0D8BFF] px-3 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {busyId === person.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <UserPlus className="size-3.5" aria-hidden />}
                        {t("invite")}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          ) : null}
          {error ? <p className="mt-2 text-xs font-medium text-destructive">{error}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
