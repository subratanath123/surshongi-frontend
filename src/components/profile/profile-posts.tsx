"use client";

import { useState } from "react";
import { ChevronDown, FileText, Heart, ImageIcon, Music, Pencil, Play } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AudioPlayer } from "@/components/media/audio-player";
import { RichText } from "@/components/media/rich-text";
import { YoutubePlayer } from "@/components/media/youtube-player";
import { PostEditForm } from "@/components/posts/post-form";
import { pick } from "@/data/catalog";
import { useRouter } from "@/i18n/navigation";
import { mutateCommunity, useCommunityStore } from "@/lib/community-store";
import type { CommunityPost, PostCategory } from "@/lib/db-types";
import { formatNumber, formatPostTime } from "@/lib/format";

export function ProfilePosts({
  posts,
  canManage,
  categories,
  activeUserId,
}: {
  posts: CommunityPost[];
  canManage: boolean;
  categories: PostCategory[];
  activeUserId: string | null;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="mt-3 space-y-3">
      {posts.map((post) =>
        canManage && editingId === post.id ? (
          <PostEditForm
            key={post.id}
            post={post}
            categories={categories}
            onDone={() => setEditingId(null)}
            className="rounded-xl border border-primary/40 bg-card p-4 sm:p-5"
          />
        ) : (
          <PostRow
            key={post.id}
            post={post}
            open={openId === post.id}
            onToggle={() => setOpenId((current) => (current === post.id ? null : post.id))}
            onEdit={canManage ? () => setEditingId(post.id) : undefined}
            activeUserId={activeUserId}
          />
        ),
      )}
    </div>
  );
}

function PostRow({
  post,
  open,
  onToggle,
  onEdit,
  activeUserId,
}: {
  post: CommunityPost;
  open: boolean;
  onToggle: () => void;
  onEdit?: () => void;
  activeUserId: string | null;
}) {
  const t = useTranslations("Home");
  const locale = useLocale();
  const router = useRouter();
  const { hydrated } = useCommunityStore();
  const title = pick(locale, post.titleBn, post.title);
  const text = pick(locale, post.textBn, post.text);
  const loved = activeUserId ? post.lovedBy.includes(activeUserId) : false;
  const label =
    post.category === "gear"
      ? `${t("categories.gear")} · ${t(post.listing === "buy" ? "listingBuy" : "listingSell")}`
      : post.roleTag
        ? `${t(`categories.${post.category}`)} · ${t(`roles.${post.roleTag}`)}`
        : t(`categories.${post.category}`);
  const time = formatPostTime(post.createdAt, locale, hydrated);
  const hasMedia = Boolean(post.imageUrl || post.youtubeId || post.audioSrc);

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex gap-3 p-3 sm:gap-4 sm:p-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={title}
          className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-border sm:size-28"
        >
          <Thumbnail post={post} />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 truncate text-xs font-medium text-primary">
              {label}
              {time ? <span className="text-muted-foreground"> · {time}</span> : null}
            </p>
            <div className="flex shrink-0 items-center gap-2">
              {post.priceBdt ? (
                <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                  ৳{formatNumber(post.priceBdt, locale)}
                </span>
              ) : null}
              {onEdit ? (
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary hover:text-primary"
                >
                  <Pencil className="size-3" />
                  {t("editPost")}
                </button>
              ) : null}
            </div>
          </div>

          <button type="button" onClick={onToggle} className="mt-1 block w-full text-left">
            <h3 className="line-clamp-2 font-semibold leading-snug break-words text-[#0B184D]">{title}</h3>
          </button>
          <RichText
            text={text}
            className={`mt-1 space-y-1 text-sm break-words text-muted-foreground ${open ? "" : "line-clamp-2"}`}
          />

          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              aria-pressed={loved}
              onClick={() => {
                if (!activeUserId) {
                  router.push("/register");
                  return;
                }
                void mutateCommunity({ action: "toggleLove", postId: post.id, userId: activeUserId });
              }}
              className={
                loved
                  ? "inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                  : "inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1 text-xs text-muted-foreground"
              }
            >
              <Heart className="size-3.5" fill={loved ? "currentColor" : "none"} />
              {formatNumber(post.loves, locale)}
            </button>
            <button
              type="button"
              onClick={onToggle}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-[#0B184D] hover:bg-secondary"
            >
              {open ? t("seeLess") : t("seeMore")}
              <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {open && hasMedia ? (
        <div className="space-y-3 border-t border-border bg-[#F7F9FC] p-3 sm:p-4">
          {post.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.imageUrl} alt={title} className="max-h-96 w-full rounded-lg object-contain" />
          ) : null}
          {post.youtubeId ? (
            <div className="overflow-hidden rounded-lg">
              <YoutubePlayer videoId={post.youtubeId} title={title} />
            </div>
          ) : null}
          {post.audioSrc ? <AudioPlayer src={post.audioSrc} title={title} /> : null}
        </div>
      ) : null}
    </article>
  );
}

function Thumbnail({ post }: { post: CommunityPost }) {
  const t = useTranslations("Home");
  const image = post.imageUrl || (post.youtubeId ? `https://i.ytimg.com/vi/${post.youtubeId}/mqdefault.jpg` : "");
  const badge = post.youtubeId
    ? { icon: <Play className="size-3" fill="currentColor" />, text: t("mediaVideo") }
    : post.audioSrc
      ? { icon: <Music className="size-3" />, text: t("mediaAudio") }
      : post.imageUrl
        ? { icon: <ImageIcon className="size-3" />, text: t("mediaPhoto") }
        : null;

  return (
    <>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : post.audioSrc ? (
        <span className="absolute inset-0 flex items-end justify-center gap-0.5 bg-gradient-to-br from-[#0B184D] to-[#7A00FF] p-3" aria-hidden>
          {[10, 18, 13, 24, 16, 28, 12, 20, 9].map((height, index) => (
            <span key={index} className="w-1 rounded-full bg-white/85" style={{ height }} />
          ))}
        </span>
      ) : (
        <span className="absolute inset-0 grid place-items-center bg-[#E7F3FF] text-[#0D8BFF]" aria-hidden>
          <FileText className="size-7" />
        </span>
      )}
      {post.youtubeId ? (
        <span className="absolute inset-0 grid place-items-center" aria-hidden>
          <span className="grid size-8 place-items-center rounded-full bg-black/60 text-white">
            <Play className="size-4" fill="currentColor" />
          </span>
        </span>
      ) : null}
      {badge ? (
        <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">
          {badge.icon}
          {badge.text}
        </span>
      ) : null}
    </>
  );
}
