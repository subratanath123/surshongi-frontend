"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, ShieldCheck, UserMinus, UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { UserAvatar } from "@/components/profile/user-avatar";
import { pick } from "@/data/catalog";
import { accountKindOf } from "@/lib/account-kind";
import { ADMIN_EMAIL, isAdminEmail } from "@/lib/admin";
import { apiUrl } from "@/lib/api-base";
import { useCommunityStore } from "@/lib/community-store";

type AdminRow = { id: string; name: string; email?: string; avatarUrl?: string };

export function AdminManager() {
  const t = useTranslations("Activity");
  const locale = useLocale();
  const { db } = useCommunityStore();
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    void fetch(apiUrl("/community-activity?view=admins"), { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { admins: [] }))
      .then((data: { admins?: AdminRow[] }) => {
        if (alive) setAdmins(Array.isArray(data.admins) ? data.admins : []);
      })
      .catch(() => {
        if (alive) setAdmins([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const adminIds = useMemo(() => new Set((admins ?? []).map((row) => row.id)), [admins]);
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length < 2) return [];
    return db.users
      .filter(
        (person) =>
          !person.ownerId && accountKindOf(person) !== "group" && !adminIds.has(person.id) && !isAdminEmail(person.email),
      )
      .filter((person) =>
        [person.name, person.nameBn, person.city, person.cityBn].filter(Boolean).join(" ").toLowerCase().includes(needle),
      )
      .slice(0, 6);
  }, [adminIds, db.users, query]);

  async function setAdmin(userId: string, admin: boolean) {
    setBusy(userId);
    setError("");
    try {
      const res = await fetch(apiUrl("/community-activity"), {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ userId, admin }),
      });
      const data = (await res.json().catch(() => ({}))) as { admins?: AdminRow[]; error?: string; message?: string };
      if (!res.ok) throw new Error(data.error || data.message || t("adminFailed"));
      setAdmins(Array.isArray(data.admins) ? data.admins : []);
      if (admin) setQuery("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("adminFailed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-[#0B184D]">
        <ShieldCheck className="size-4 text-[#0D8BFF]" aria-hidden />
        {t("admins")}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">{t("adminsLead")}</p>

      <ul className="mt-4 flex flex-wrap gap-2">
        <li className="inline-flex items-center gap-2 rounded-full border border-[#0D8BFF]/30 bg-[#E7F3FF] py-1 pr-3 pl-1">
          <span className="grid size-7 place-items-center rounded-full bg-[#0D8BFF] text-white">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          <span className="text-sm font-semibold text-[#0B184D]">{ADMIN_EMAIL}</span>
          <span className="text-[11px] font-semibold text-[#0D8BFF]">{t("mainAdmin")}</span>
        </li>
        {admins === null ? (
          <li className="h-9 w-40 animate-pulse rounded-full bg-[#EEF2F7]" />
        ) : (
          admins.map((row) => (
            <li key={row.id} className="inline-flex items-center gap-2 rounded-full border border-border bg-white py-1 pr-1 pl-1">
              <UserAvatar src={row.avatarUrl} name={row.name} className="size-7" textClassName="text-xs" />
              <span className="min-w-0">
                <span className="block max-w-40 truncate text-sm font-semibold text-[#0B184D]">{row.name}</span>
                {row.email ? <span className="block max-w-40 truncate text-[11px] text-muted-foreground">{row.email}</span> : null}
              </span>
              <button
                type="button"
                disabled={busy === row.id}
                onClick={() => void setAdmin(row.id, false)}
                className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[#C2185B] hover:bg-[#FF2D7A]/10 disabled:opacity-60"
              >
                {busy === row.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <UserMinus className="size-3.5" aria-hidden />}
                {t("removeAdmin")}
              </button>
            </li>
          ))
        )}
      </ul>

      <div className="mt-4 flex items-center gap-2 rounded-full border border-border bg-white px-4 focus-within:border-[#0D8BFF]">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("findPerson")}
          aria-label={t("findPerson")}
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
      </div>
      {matches.length > 0 ? (
        <ul className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border">
          {matches.map((person) => (
            <li key={person.id} className="flex items-center gap-3 px-3 py-2">
              <UserAvatar src={person.avatarUrl} name={person.name} className="size-9" textClassName="text-sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[#0B184D]">{pick(locale, person.nameBn || person.name, person.name)}</span>
                <span className="block truncate text-xs text-muted-foreground">{pick(locale, person.cityBn || person.city, person.city)}</span>
              </span>
              <button
                type="button"
                disabled={busy === person.id}
                onClick={() => void setAdmin(person.id, true)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#0D8BFF] px-3 text-xs font-semibold text-white hover:bg-[#0B7AE0] disabled:opacity-60"
              >
                {busy === person.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <UserPlus className="size-3.5" aria-hidden />}
                {t("makeAdmin")}
              </button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 ? (
        <p className="mt-2 px-1 text-xs text-muted-foreground">{t("noPersonFound")}</p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  );
}
