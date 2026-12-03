"use client";

import { FormEvent, useState } from "react";
import { Pencil, Search, Trash2, UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Link, useRouter } from "@/i18n/navigation";
import { pick } from "@/data/catalog";
import { setActingAs, useActingAs } from "@/lib/acting-as";
import { mutateCommunity, useCommunityStore, useCurrentUser } from "@/lib/community-store";
import type { DbUser } from "@/lib/db-types";

function GroupEditor({ profile, onClose }: { profile: DbUser; onClose: () => void }) {
  const t = useTranslations("Collective");
  const router = useRouter();
  const me = useCurrentUser();
  const actingAs = useActingAs();
  const [kind, setKind] = useState<"group" | "agency">(profile.accountKind === "agency" ? "agency" : "group");
  const [name, setName] = useState(profile.name);
  const [city, setCity] = useState(profile.city);
  const [bio, setBio] = useState(profile.bio);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await mutateCommunity<{ error?: string }>({
        action: "updateGroup",
        groupId: profile.id,
        kind,
        name: name.trim(),
        city: city.trim(),
        bio: bio.trim(),
      });
      if (result.error) throw new Error(result.error);
      onClose();
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "…");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setSaving(true);
    setError("");
    try {
      const result = await mutateCommunity<{ error?: string }>({ action: "deleteGroup", groupId: profile.id });
      if (result.error) throw new Error(result.error);
      if (actingAs === profile.id) setActingAs(null);
      router.push(me ? `/u/${me.id}` : "/");
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "…");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void save(event)} className="mt-3 space-y-2 rounded-xl border border-border bg-[#f7f8fa] p-3">
      <p className="text-xs font-semibold text-[#0B184D]">{t("kindLabel")}</p>
      <div className="flex gap-2">
        {(["group", "agency"] as const).map((choice) => (
          <button
            key={choice}
            type="button"
            aria-pressed={kind === choice}
            onClick={() => setKind(choice)}
            className={kind === choice ? "rounded-full bg-[#0B184D] px-3 py-1 text-xs font-semibold text-white" : "rounded-full border border-border bg-white px-3 py-1 text-xs"}
          >
            {choice === "group" ? t("kindGroup") : t("kindAgency")}
          </button>
        ))}
      </div>
      <input required value={name} onChange={(event) => setName(event.target.value)} placeholder={t("name")} className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm" />
      <input required value={city} onChange={(event) => setCity(event.target.value)} placeholder={t("city")} className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm" />
      <textarea required minLength={20} value={bio} onChange={(event) => setBio(event.target.value)} placeholder={t("bio")} rows={3} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm" />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {confirming ? (
          <span className="flex flex-wrap items-center gap-2 text-xs text-destructive">
            {t("deleteConfirm")}
            <button type="button" disabled={saving} onClick={() => void remove()} className="rounded-full bg-destructive px-3 py-1 font-semibold text-white disabled:opacity-60">
              {t("deleteYes")}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="font-semibold text-muted-foreground">
              {t("cancel")}
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-destructive">
            <Trash2 className="size-3.5" aria-hidden />
            {t("delete")}
          </button>
        )}
        <span className="flex gap-2">
          <button type="button" onClick={onClose} className="h-9 rounded-lg px-3 text-sm font-semibold text-muted-foreground">
            {t("cancel")}
          </button>
          <button type="submit" disabled={saving} className="h-9 rounded-lg bg-[#0D8BFF] px-4 text-sm font-semibold text-white disabled:opacity-60">
            {t("saveChanges")}
          </button>
        </span>
      </div>
    </form>
  );
}

export function GroupRoster({ profile }: { profile: DbUser }) {
  const t = useTranslations("Collective");
  const locale = useLocale();
  const me = useCurrentUser();
  const { db } = useCommunityStore();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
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

  async function add(person: DbUser) {
    setError("");
    setQuery("");
    try {
      const result = await mutateCommunity<{ error?: string }>({ action: "addGroupMember", groupId: profile.id, memberId: person.id });
      if (result.error) setError(result.error);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "…");
    }
  }

  return (
    <section className="mt-4 rounded-xl border border-border bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[#0B184D]">
          {t("members")} · {members.length + (owner ? 1 : 0)}
        </h2>
        {isOwner && !editing ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#e4e6eb] px-3 text-xs font-semibold text-[#0B184D] hover:bg-[#d8dadf]"
          >
            <Pencil className="size-3.5" aria-hidden />
            {t("edit")}
          </button>
        ) : null}
      </div>
      {editing ? <GroupEditor profile={profile} onClose={() => setEditing(false)} /> : null}
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {owner ? (
          <li className="flex items-center gap-2 rounded-lg bg-[#f7f8fa] p-2">
            <Link href={`/u/${owner.id}`} className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-[#0B184D]">
              <UserAvatar src={owner.avatarUrl} name={pick(locale, owner.nameBn, owner.name)} className="size-9" textClassName="text-xs" />
              <span className="truncate">{pick(locale, owner.nameBn, owner.name)}</span>
            </Link>
            <span className="rounded-full bg-[#E7F3FF] px-2 py-0.5 text-[11px] font-semibold text-[#0D8BFF]">{t("owner")}</span>
          </li>
        ) : null}
        {members.map((member) => (
          <li key={member.id} className="flex items-center gap-2 rounded-lg bg-[#f7f8fa] p-2">
            <Link href={`/u/${member.id}`} className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-[#0B184D]">
              <UserAvatar src={member.avatarUrl} name={pick(locale, member.nameBn, member.name)} className="size-9" textClassName="text-xs" />
              <span className="truncate">{pick(locale, member.nameBn, member.name)}</span>
            </Link>
            {isOwner ? (
              <button
                type="button"
                className="text-xs font-semibold text-muted-foreground hover:text-destructive"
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
        <div className="mt-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#0B184D]">
            <UserPlus className="size-4 text-[#0D8BFF]" aria-hidden />
            {t("add")}
          </p>
          <div className="relative mt-1.5">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("addHint")}
              className="h-10 w-full rounded-lg border border-border pr-3 pl-9 text-sm outline-none focus-visible:border-[#0D8BFF]"
            />
          </div>
          {query.trim().length >= 2 ? (
            <ul className="mt-2 overflow-hidden rounded-lg border border-border">
              {matches.length === 0 ? (
                <li className="px-3 py-2 text-sm text-muted-foreground">{t("noMatch")}</li>
              ) : (
                matches.map((person) => (
                  <li key={person.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[#f0f2f5]"
                      onClick={() => void add(person)}
                    >
                      <UserAvatar src={person.avatarUrl} name={person.name} className="size-7" textClassName="text-[10px]" />
                      <span className="flex-1">{pick(locale, person.nameBn, person.name)}</span>
                      <span className="text-xs font-semibold text-[#0D8BFF]">{t("addShort")}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          ) : null}
          {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
