"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { UserAvatar } from "@/components/profile/user-avatar";
import { pick } from "@/data/catalog";
import { Link } from "@/i18n/navigation";
import { mutateCommunity, useCommunityStore, useCurrentUser } from "@/lib/community-store";
import type { AppNotice, DbUser } from "@/lib/db-types";

export function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

export function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#FF2D7A] px-1 text-[11px] font-bold text-white ring-2 ring-white">
      {count > 9 ? "9+" : count}
    </span>
  );
}

export function InboxPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="absolute top-12 right-0 z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-border bg-white shadow-xl">
      <p className="px-4 pt-3 pb-2 text-lg font-bold text-[#0B184D]">{title}</p>
      <div className="max-h-[70vh] overflow-y-auto pb-2">{children}</div>
    </div>
  );
}

export function timeAgo(iso: string, locale: string) {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const format = new Intl.RelativeTimeFormat(locale === "bn" ? "bn-BD" : "en", { numeric: "auto", style: "short" });
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  }
  return format.format(0, "minute");
}

/** Group invitations waiting for the signed-in person, like friend requests. */
export function RequestsButton() {
  const t = useTranslations("Inbox");
  const locale = useLocale();
  const user = useCurrentUser();
  const { db } = useCommunityStore();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const ref = useDismiss(open, () => setOpen(false));

  if (!user) return null;
  const invites = db.users.filter((group) => group.invitedIds?.includes(user.id));

  async function answer(group: DbUser, accept: boolean) {
    setBusy(group.id);
    setError("");
    try {
      const result = await mutateCommunity<{ error?: string }>({ action: "answerGroupInvite", groupId: group.id, accept });
      if (result.error) setError(result.error);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "…");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div ref={ref} className="relative z-50">
      <button
        type="button"
        aria-label={t("requests")}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`relative inline-flex size-10 shrink-0 items-center justify-center rounded-lg border bg-white text-[#0B184D] hover:border-[#0D8BFF] ${open ? "border-[#0D8BFF]" : "border-border"}`}
      >
        <UserPlus className="size-5" aria-hidden />
        <CountBadge count={invites.length} />
      </button>
      {open ? (
        <InboxPanel title={t("requests")}>
          {invites.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t("noRequests")}</p>
          ) : (
            invites.map((group) => {
              const owner = db.users.find((person) => person.id === group.ownerId);
              const groupName = pick(locale, group.nameBn, group.name);
              return (
                <div key={group.id} className="flex gap-3 px-4 py-2.5 hover:bg-[#f7f8fa]">
                  <Link href={`/u/${group.id}`} onClick={() => setOpen(false)} className="shrink-0">
                    <UserAvatar src={group.avatarUrl} name={groupName} className="size-14" textClassName="text-lg" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug text-[#0B184D]">
                      {t.rich("inviteText", {
                        owner: owner ? pick(locale, owner.nameBn, owner.name) : t("someone"),
                        group: groupName,
                        b: (chunks) => <strong className="font-semibold">{chunks}</strong>,
                      })}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {group.accountKind === "agency" ? t("kindAgency") : t("kindGroup")} · {pick(locale, group.cityBn, group.city)}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        disabled={busy === group.id}
                        onClick={() => void answer(group, true)}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0D8BFF] text-sm font-semibold text-white disabled:opacity-60"
                      >
                        {busy === group.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                        {t("confirm")}
                      </button>
                      <button
                        type="button"
                        disabled={busy === group.id}
                        onClick={() => void answer(group, false)}
                        className="h-9 flex-1 rounded-lg bg-[#e4e6eb] text-sm font-semibold text-[#0B184D] hover:bg-[#d8dadf] disabled:opacity-60"
                      >
                        {t("decline")}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {error ? <p className="px-4 pb-2 text-xs font-medium text-destructive">{error}</p> : null}
        </InboxPanel>
      ) : null}
    </div>
  );
}

export function NoticeRow({ notice, onOpen }: { notice: AppNotice; onOpen: () => void }) {
  const t = useTranslations("Inbox");
  const locale = useLocale();
  const { db } = useCommunityStore();
  const actor = db.users.find((person) => person.id === notice.actorId);
  const name = actor ? pick(locale, actor.nameBn, actor.name) : t("someone");
  const bold = (chunks: ReactNode) => <strong className="font-semibold">{chunks}</strong>;
  let text: ReactNode;
  let href = actor ? `/u/${actor.id}` : "/";
  if (notice.kind === "love") {
    const post = db.posts.find((item) => item.id === notice.targetId);
    text = t.rich("loved", { name, title: post ? pick(locale, post.titleBn, post.title) : "", b: bold });
    if (post) href = `/u/${post.musicianId}`;
  } else if (notice.kind === "eventGoing" || notice.kind === "eventComment") {
    text = t.rich(notice.kind, { name, b: bold });
    href = `/events/${notice.targetId}`;
  } else if (notice.kind === "inviteAccepted") {
    const group = db.users.find((person) => person.id === notice.targetId);
    text = t.rich("joined", { name, group: group ? pick(locale, group.nameBn, group.name) : "", b: bold });
    href = `/u/${notice.targetId}`;
  } else {
    text = t.rich("followed", { name, b: bold });
  }

  return (
    <Link href={href} onClick={onOpen} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#f7f8fa]">
      <UserAvatar src={actor?.avatarUrl} name={name} className="size-12" textClassName="text-base" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug text-[#0B184D]">{text}</span>
        <span className={`mt-0.5 block text-xs ${notice.read ? "text-muted-foreground" : "font-semibold text-[#0D8BFF]"}`}>{timeAgo(notice.createdAt, locale)}</span>
      </span>
      {notice.read ? null : <span className="size-3 shrink-0 rounded-full bg-[#0D8BFF]" aria-hidden />}
    </Link>
  );
}
