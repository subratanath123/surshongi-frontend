"use client";

import { FormEvent, useRef, useState } from "react";
import { CheckCircle2, CircleSlash, Loader2, MapPin, MessageCircle, SendHorizontal, Share2, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { EventFace, whenLabel } from "@/components/events/nearby-events";
import { timeAgo } from "@/components/layout/header-inbox";
import { RichText } from "@/components/media/rich-text";
import { UserAvatar } from "@/components/profile/user-avatar";
import { pick } from "@/data/catalog";
import { Link, useRouter } from "@/i18n/navigation";
import { mutateCommunity, useCommunityStore, useCurrentUser } from "@/lib/community-store";
import type { EventPerson, EventReaction, EventRsvp, LiveEvent } from "@/lib/db-types";

export const REACTIONS: { type: EventReaction; emoji: string }[] = [
  { type: "like", emoji: "👍" },
  { type: "love", emoji: "❤️" },
  { type: "haha", emoji: "😆" },
  { type: "wow", emoji: "😮" },
  { type: "sad", emoji: "😢" },
  { type: "angry", emoji: "😡" },
];

const emojiFor = (type: EventReaction) => REACTIONS.find((item) => item.type === type)?.emoji ?? "👍";

const RSVP: { status: EventRsvp; icon: typeof CheckCircle2 }[] = [
  { status: "going", icon: CheckCircle2 },
  { status: "interested", icon: Star },
  { status: "notGoing", icon: CircleSlash },
];

function DateChip({ iso, locale }: { iso: string; locale: string }) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const tag = locale === "bn" ? "bn-BD" : "en-GB";
  return (
    <span className="grid w-12 shrink-0 overflow-hidden rounded-lg bg-white text-center shadow-md">
      <span className="bg-[#FF2D7A] py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
        {new Intl.DateTimeFormat(tag, { month: "short" }).format(date)}
      </span>
      <span className="py-0.5 text-lg leading-tight font-bold text-[#0B184D]">
        {new Intl.DateTimeFormat(tag, { day: "numeric" }).format(date)}
      </span>
    </span>
  );
}

export function EventPost({ event: initial, expanded = false }: { event: LiveEvent; expanded?: boolean }) {
  const t = useTranslations("Events");
  const locale = useLocale();
  const router = useRouter();
  const me = useCurrentUser();
  const { db } = useCommunityStore();
  const [event, setEvent] = useState(initial);
  const [showComments, setShowComments] = useState(expanded);
  const [showAll, setShowAll] = useState(expanded);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [picker, setPicker] = useState(false);
  const [notice, setNotice] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);

  const going = event.goingIds ?? [];
  const interested = event.interestedIds ?? [];
  const reactions = event.reactions ?? [];
  const comments = event.comments ?? [];
  const people = event.people ?? {};
  const myRsvp: EventRsvp | null = !me
    ? null
    : going.includes(me.id)
      ? "going"
      : interested.includes(me.id)
        ? "interested"
        : event.notGoingIds?.includes(me.id)
          ? "notGoing"
          : null;
  const myReaction = me ? reactions.find((item) => item.userId === me.id)?.type ?? null : null;
  const topReactions = REACTIONS.filter((item) => reactions.some((reaction) => reaction.type === item.type))
    .sort((a, b) => reactions.filter((r) => r.type === b.type).length - reactions.filter((r) => r.type === a.type).length)
    .slice(0, 3);
  const manages =
    !!me &&
    (event.hostId === me.id ||
      db.users.some((person) => person.id === event.hostId && (person.ownerId === me.id || person.memberIds?.includes(me.id))));
  const nameOf = (person?: EventPerson) => (person ? pick(locale, person.nameBn || person.name, person.name) : t("someone"));
  const host = event.host;
  const href = `/events/${event.id}`;
  const visibleComments = showAll ? comments : comments.slice(-2);

  function requireSignIn() {
    if (me) return true;
    router.push("/register");
    return false;
  }

  async function send(payload: Record<string, unknown>, optimistic?: (current: LiveEvent) => LiveEvent) {
    if (optimistic) setEvent(optimistic);
    try {
      const result = await mutateCommunity<{ event?: LiveEvent; error?: string }>({ eventId: event.id, ...payload });
      if (result.error) throw new Error(result.error);
      if (result.event?.id) setEvent((current) => ({ ...result.event!, distanceKm: current.distanceKm }));
    } catch {
      setEvent(event);
      setNotice(t("actionFailed"));
    }
  }

  function rsvp(status: EventRsvp) {
    if (!requireSignIn() || !me) return;
    const next = myRsvp === status ? null : status;
    void send({ action: "rsvpEvent", status: next ?? "none" }, (current) => {
      const without = (ids?: string[]) => (ids ?? []).filter((id) => id !== me.id);
      return {
        ...current,
        goingIds: next === "going" ? [...without(current.goingIds), me.id] : without(current.goingIds),
        interestedIds: next === "interested" ? [...without(current.interestedIds), me.id] : without(current.interestedIds),
        notGoingIds: next === "notGoing" ? [...without(current.notGoingIds), me.id] : without(current.notGoingIds),
      };
    });
  }

  function react(type: EventReaction | null) {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    setPicker(false);
    if (!requireSignIn() || !me) return;
    void send({ action: "reactEvent", reaction: type ?? "none" }, (current) => ({
      ...current,
      reactions: [
        ...(current.reactions ?? []).filter((item) => item.userId !== me.id),
        ...(type ? [{ userId: me.id, type }] : []),
      ],
    }));
  }

  async function comment(formEvent: FormEvent) {
    formEvent.preventDefault();
    if (!requireSignIn()) return;
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setNotice("");
    try {
      const result = await mutateCommunity<{ event?: LiveEvent; error?: string }>({ action: "commentEvent", eventId: event.id, text });
      if (result.error) throw new Error(result.error);
      if (result.event?.id) setEvent((current) => ({ ...result.event!, distanceKm: current.distanceKm }));
      setDraft("");
      setShowAll(true);
    } catch {
      setNotice(t("actionFailed"));
    } finally {
      setSending(false);
    }
  }

  async function share() {
    const url = `${window.location.origin}${locale === "bn" ? "/bn" : ""}${href}`;
    try {
      if (navigator.share) await navigator.share({ title: event.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setNotice(t("copied"));
      }
    } catch {
      /* closed the share sheet */
    }
  }

  const reactLabel = myReaction ? t(`reaction.${myReaction}`) : t("reaction.like");
  const reactColor =
    myReaction === "like" ? "text-[#0D8BFF]" : myReaction === "love" || myReaction === "angry" ? "text-[#FF2D7A]" : myReaction ? "text-amber-500" : "text-[#65676B]";

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <header className="flex items-center gap-3 px-4 pt-3 pb-2">
        {host ? (
          <Link href={`/u/${host.id}`} className="shrink-0">
            <UserAvatar src={host.avatarUrl} name={nameOf(host)} className="size-10" textClassName="text-sm" />
          </Link>
        ) : null}
        <div className="min-w-0 flex-1">
          {host ? (
            <Link href={`/u/${host.id}`} className="block truncate text-sm font-semibold text-[#0B184D] hover:underline">
              {nameOf(host)}
            </Link>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {t("createdEvent")} · {timeAgo(event.createdAt, locale)}
          </p>
        </div>
      </header>

      <Link href={href} className="relative block h-52 bg-[#0B184D] sm:h-60">
        <EventFace event={event} />
        <span className="absolute inset-0 bg-gradient-to-t from-[#0B184D] via-[#0B184D]/20 to-transparent" />
        <span className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-4 text-white">
          <DateChip iso={event.startsAt} locale={locale} />
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="block text-xs font-semibold text-[#B9E6FF] uppercase">{whenLabel(event.startsAt, locale)}</span>
            <span className="block text-xl leading-tight font-bold">{event.title}</span>
            <span className="flex items-center gap-1 text-sm text-white/85">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{event.placeName}</span>
              {typeof event.distanceKm === "number" ? <span className="shrink-0">· {t("km", { km: event.distanceKm })}</span> : null}
            </span>
          </span>
        </span>
      </Link>

      {event.text ? <RichText text={event.text} className="space-y-1 px-4 pt-3 text-sm text-[#222325]" /> : null}
      {event.imageUrls && event.imageUrls.length > 0 ? (
        <ul className={`mt-3 grid gap-1 ${event.imageUrls.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {event.imageUrls.map((src, index, all) => (
            <li
              key={src}
              className={`overflow-hidden bg-[#f0f2f5] ${
                all.length === 1 ? "aspect-[16/10]" : all.length % 2 === 1 && index === 0 ? "col-span-2 aspect-[16/9]" : "aspect-square"
              }`}
            >
              <img src={src} alt="" className="h-full w-full object-cover" />
            </li>
          ))}
        </ul>
      ) : null}

      <div className="grid grid-cols-3 gap-2 px-4 pt-3">
        {RSVP.map(({ status, icon: Icon }) => {
          const on = myRsvp === status;
          return (
            <button
              key={status}
              type="button"
              aria-pressed={on}
              onClick={() => rsvp(status)}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold transition-colors ${
                on ? "bg-[#0D8BFF] text-white" : "bg-[#E7F3FF] text-[#0D8BFF] hover:bg-[#d5eaff]"
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{t(status)}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2 text-[13px] text-[#65676B]">
        <span className="flex min-w-0 items-center gap-1.5">
          {reactions.length ? (
            <>
              <span className="flex -space-x-1">
                {topReactions.map((item) => (
                  <span key={item.type} className="grid size-5 place-items-center rounded-full bg-white text-[13px] ring-2 ring-white">
                    {item.emoji}
                  </span>
                ))}
              </span>
              <span>{reactions.length}</span>
            </>
          ) : null}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {going.length ? <span>{t("goingCount", { count: going.length })}</span> : null}
          {interested.length ? <span>{t("interestedCount", { count: interested.length })}</span> : null}
          {comments.length ? (
            <button type="button" className="hover:underline" onClick={() => { setShowComments(true); setShowAll(true); }}>
              {t("commentsCount", { count: comments.length })}
            </button>
          ) : null}
        </span>
      </div>

      {going.length ? (
        <div className="flex items-center gap-2 px-4 pb-2">
          <span className="flex -space-x-2">
            {going.slice(0, 6).map((id) => (
              <UserAvatar key={id} src={people[id]?.avatarUrl} name={nameOf(people[id])} className="size-6 ring-2 ring-white" textClassName="text-[10px]" />
            ))}
          </span>
          <span className="truncate text-xs text-[#65676B]">
            {going.length === 1
              ? t("goingOne", { name: nameOf(people[going[0]]) })
              : t("goingMany", { name: nameOf(people[going[0]]), count: going.length - 1 })}
          </span>
        </div>
      ) : null}

      <div className="relative mx-4 grid grid-cols-3 border-t border-border py-1">
        <div
          className="relative"
          onMouseEnter={() => {
            hoverTimer.current = setTimeout(() => setPicker(true), 350);
          }}
          onMouseLeave={() => {
            if (hoverTimer.current) clearTimeout(hoverTimer.current);
            hoverTimer.current = setTimeout(() => setPicker(false), 250);
          }}
        >
          {picker ? (
            <div
              role="menu"
              aria-label={t("react")}
              className="absolute bottom-full left-0 z-20 mb-1 flex gap-0.5 rounded-full border border-border bg-white px-1.5 py-1 shadow-xl"
            >
              {REACTIONS.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  role="menuitem"
                  title={t(`reaction.${item.type}`)}
                  aria-label={t(`reaction.${item.type}`)}
                  onClick={() => react(item.type)}
                  className={`grid size-10 place-items-center rounded-full text-2xl transition-transform hover:-translate-y-1 hover:scale-125 ${
                    myReaction === item.type ? "bg-[#E7F3FF]" : ""
                  }`}
                >
                  {item.emoji}
                </button>
              ))}
            </div>
          ) : null}
          <button
            type="button"
            aria-pressed={!!myReaction}
            onClick={() => {
              if (longPressed.current) {
                longPressed.current = false;
                return;
              }
              react(myReaction ? null : "like");
            }}
            onTouchStart={() => {
              longPressed.current = false;
              pressTimer.current = setTimeout(() => {
                longPressed.current = true;
                setPicker(true);
              }, 450);
            }}
            onTouchEnd={() => {
              if (pressTimer.current) clearTimeout(pressTimer.current);
            }}
            onContextMenu={(e) => e.preventDefault()}
            className={`flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-semibold select-none hover:bg-[#f0f2f5] ${reactColor}`}
          >
            <span className="text-base leading-none" aria-hidden>
              {myReaction ? emojiFor(myReaction) : "👍"}
            </span>
            {reactLabel}
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowComments(true);
            setTimeout(() => inputRef.current?.focus(), 0);
          }}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-[#65676B] hover:bg-[#f0f2f5]"
        >
          <MessageCircle className="size-4" aria-hidden />
          {t("comment")}
        </button>
        <button
          type="button"
          onClick={() => void share()}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-[#65676B] hover:bg-[#f0f2f5]"
        >
          <Share2 className="size-4" aria-hidden />
          {t("share")}
        </button>
      </div>

      {notice ? <p className="px-4 pb-2 text-xs font-medium text-[#0B184D]">{notice}</p> : null}

      {showComments || comments.length ? (
        <div className="space-y-2.5 border-t border-border px-4 pt-3 pb-3">
          {!showAll && comments.length > 2 ? (
            <button type="button" onClick={() => setShowAll(true)} className="text-sm font-semibold text-[#65676B] hover:underline">
              {t("viewAll", { count: comments.length })}
            </button>
          ) : null}
          {visibleComments.map((item) => {
            const author = people[item.userId];
            const canDelete = !!me && (item.userId === me.id || manages);
            return (
              <div key={item.id} className="flex items-start gap-2">
                <Link href={`/u/${item.userId}`} className="shrink-0">
                  <UserAvatar src={author?.avatarUrl} name={nameOf(author)} className="size-8" textClassName="text-xs" />
                </Link>
                <div className="min-w-0">
                  <div className="rounded-2xl bg-[#f0f2f5] px-3 py-2">
                    <Link href={`/u/${item.userId}`} className="block text-[13px] font-semibold text-[#0B184D] hover:underline">
                      {nameOf(author)}
                    </Link>
                    <p className="text-sm break-words whitespace-pre-wrap text-[#222325]">{item.text}</p>
                  </div>
                  <p className="mt-0.5 flex gap-3 px-3 text-xs text-[#65676B]">
                    <span>{timeAgo(item.createdAt, locale)}</span>
                    {canDelete ? (
                      <button
                        type="button"
                        className="font-semibold hover:underline"
                        onClick={() =>
                          void send({ action: "deleteEventComment", commentId: item.id }, (current) => ({
                            ...current,
                            comments: (current.comments ?? []).filter((row) => row.id !== item.id),
                          }))
                        }
                      >
                        {t("deleteComment")}
                      </button>
                    ) : null}
                  </p>
                </div>
              </div>
            );
          })}
          {showComments ? (
            <form onSubmit={(e) => void comment(e)} className="flex items-center gap-2 pt-1">
              <UserAvatar src={me?.avatarUrl} name={me?.name ?? "?"} className="size-8 shrink-0" textClassName="text-xs" />
              <div className="flex h-9 min-w-0 flex-1 items-center rounded-full bg-[#f0f2f5] pr-1 pl-3">
                <input
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onFocus={() => {
                    if (!me) router.push("/register");
                  }}
                  maxLength={1000}
                  placeholder={me ? t("writeComment") : t("signInToJoin")}
                  aria-label={t("writeComment")}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#65676B]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label={t("send")}
                  className="grid size-7 place-items-center rounded-full text-[#0D8BFF] disabled:text-[#bcc0c4]"
                >
                  {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <SendHorizontal className="size-4" aria-hidden />}
                </button>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
