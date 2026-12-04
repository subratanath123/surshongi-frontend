"use client";

import { FormEvent, ReactNode, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { MediaDrop } from "@/components/media/media-drop";
import { RichTextField } from "@/components/media/rich-text";
import { Button } from "@/components/ui/button";
import type { Role } from "@/data/catalog";
import { mutateCommunity } from "@/lib/community-store";
import type { CommunityPost, PostCategory } from "@/lib/db-types";
import { youtubeIdFromUrl } from "@/lib/youtube";

export const POST_ROLES: Role[] = ["vocalist", "guitarist", "percussion", "flute", "producer", "lyricist"];
export const POST_CATEGORIES: PostCategory[] = ["offering", "collab", "work", "gear"];
export const MEMBER_POST_CATEGORIES: PostCategory[] = ["collab", "gear"];

export const EMPTY_DRAFT: PostDraft = {
  category: "offering",
  listing: "sell",
  role: "guitarist",
  title: "",
  text: "",
  price: "",
  youtube: "",
  audio: "",
  image: "",
};

export type PostDraft = {
  category: PostCategory;
  listing: "sell" | "buy";
  role: Role;
  title: string;
  text: string;
  price: string;
  youtube: string;
  audio: string;
  image: string;
};

export function draftFromPost(post: CommunityPost): PostDraft {
  return {
    category: post.category,
    listing: post.listing === "buy" ? "buy" : "sell",
    role: post.roleTag || "guitarist",
    title: post.title,
    text: post.text,
    price: post.priceBdt ? String(post.priceBdt) : "",
    youtube: post.youtubeId ? `https://www.youtube.com/watch?v=${post.youtubeId}` : "",
    audio: post.audioSrc ?? "",
    image: post.imageUrl ?? "",
  };
}

/** The post fields shared by createPost and updatePost. */
export function postPayload(draft: PostDraft) {
  const gear = draft.category === "gear";
  const price = Number(draft.price.replace(/[^\d]/g, ""));
  return {
    category: draft.category,
    listing: gear ? draft.listing : undefined,
    imageUrl: gear && draft.listing === "sell" && draft.image ? draft.image : undefined,
    roleTag: gear ? "" : draft.role,
    title: draft.title.trim(),
    text: draft.text.trim(),
    priceBdt: Number.isFinite(price) && price > 0 ? price : undefined,
    youtubeId: youtubeIdFromUrl(draft.youtube) || undefined,
    audioSrc: gear ? undefined : draft.audio.trim() || undefined,
  };
}

type Result = string | void;

export function PostEditForm({
  post,
  categories,
  onDone,
  className,
}: {
  post: CommunityPost;
  categories: PostCategory[];
  onDone: () => void;
  className?: string;
}) {
  const t = useTranslations("Home");
  return (
    <PostForm
      initial={draftFromPost(post)}
      categories={categories}
      submitLabel={t("saveChanges")}
      className={className}
      header={<p className="text-sm font-semibold text-[#0B184D]">{t("editPostTitle")}</p>}
      onCancel={onDone}
      onSubmit={async (draft) => {
        const result = await mutateCommunity<{ error?: string; db?: unknown }>({
          action: "updatePost",
          postId: post.id,
          ...postPayload(draft),
        });
        if (result.error || !result.db) return result.error || t("savePostFailed");
        onDone();
      }}
      onDelete={async () => {
        const result = await mutateCommunity<{ error?: string; db?: unknown }>({
          action: "deletePost",
          postId: post.id,
        });
        if (result.error || !result.db) return result.error || t("deletePostFailed");
        onDone();
      }}
    />
  );
}

export function PostForm({
  initial,
  categories,
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
  header,
  notice,
  className = "",
}: {
  initial: PostDraft;
  categories: PostCategory[];
  submitLabel: string;
  /** Resolves to an error message when saving failed. */
  onSubmit: (draft: PostDraft) => Promise<Result>;
  onCancel: () => void;
  onDelete?: () => Promise<Result>;
  header?: ReactNode;
  notice?: ReactNode;
  className?: string;
}) {
  const t = useTranslations("Home");
  const [draft, setDraft] = useState<PostDraft>(() => ({
    ...initial,
    category: categories.includes(initial.category) ? initial.category : categories[0],
  }));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof PostDraft>(key: K, value: PostDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const gear = draft.category === "gear";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.text.trim()) {
      setError(t("postRequired"));
      return;
    }
    if (draft.youtube.trim() && !youtubeIdFromUrl(draft.youtube)) {
      setError(t("badYoutube"));
      return;
    }
    setError("");
    setSaving(true);
    try {
      const failure = await onSubmit(draft);
      if (failure) setError(failure);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("savePostFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!onDelete || !window.confirm(t("deletePostConfirm"))) return;
    setError("");
    setDeleting(true);
    try {
      const failure = await onDelete();
      if (failure) setError(failure);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("deletePostFailed"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className={className}>
      {header}

      <div
        className={`mt-4 grid gap-2 ${categories.length <= 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}
        role="group"
        aria-label={t("composerTitle")}
      >
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={draft.category === cat}
            onClick={() => set("category", cat)}
            className={
              draft.category === cat
                ? "rounded-lg bg-primary px-2 py-2 text-xs font-semibold text-white"
                : "rounded-lg border border-border bg-white px-2 py-2 text-xs font-medium text-[#0B184D] hover:border-[#0D8BFF]"
            }
          >
            {t(`categories.${cat}`)}
          </button>
        ))}
      </div>

      {gear ? (
        <div className="mt-3">
          <div className="flex flex-wrap gap-2">
            {(["sell", "buy"] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={draft.listing === choice}
                onClick={() => {
                  set("listing", choice);
                  if (choice === "buy") set("image", "");
                }}
                className={
                  draft.listing === choice
                    ? "rounded-full bg-[#0B184D] px-3 py-1 text-xs font-semibold text-white"
                    : "rounded-full border border-border bg-white px-3 py-1 text-xs text-[#0B184D]"
                }
              >
                {t(choice === "sell" ? "listingSell" : "listingBuy")}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("gearHint")}</p>
          {draft.listing === "sell" ? (
            <div className="mt-3">
              <MediaDrop kind="image" value={draft.image} onChange={(value) => set("image", value)} onBusy={setUploading} label={t("gearPhoto")} />
            </div>
          ) : null}
        </div>
      ) : (
        <fieldset className="mt-4">
          <legend className="text-xs font-semibold text-[#0B184D]">{t("fieldRole")}</legend>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {POST_ROLES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={draft.role === r}
                onClick={() => set("role", r)}
                className={
                  draft.role === r
                    ? "rounded-full bg-[#222325] px-3 py-1 text-xs font-semibold text-white"
                    : "rounded-full border border-border bg-white px-3 py-1 text-xs text-[#404145] hover:border-[#222325]"
                }
              >
                {t(`roles.${r}`)}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <label className="mt-4 block">
        <span className="text-xs font-semibold text-[#0B184D]">{t("fieldTitle")}</span>
        <input
          value={draft.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder={t("postTitlePlaceholder")}
          className="mt-1.5 h-11 w-full rounded-lg border border-border bg-white px-3 text-sm text-[#0B184D] outline-none placeholder:text-[#95979d] focus-visible:border-[#0D8BFF] focus-visible:ring-2 focus-visible:ring-[#0D8BFF]/30"
        />
      </label>

      <div className="mt-3">
        <span className="text-xs font-semibold text-[#0B184D]">{t("fieldBody")}</span>
        <RichTextField value={draft.text} onChange={(value) => set("text", value)} placeholder={t("postBodyPlaceholder")} rows={5} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold text-[#0B184D]">
            {gear && draft.listing === "buy" ? t("listingBuy") : t("fieldPrice")}{" "}
            <span className="font-normal text-muted-foreground">({t("optional")})</span>
          </span>
          <span className="mt-1.5 flex h-11 items-center rounded-lg border border-border bg-white focus-within:border-[#0D8BFF] focus-within:ring-2 focus-within:ring-[#0D8BFF]/30">
            <span className="pl-3 text-sm text-muted-foreground">৳</span>
            <input
              value={draft.price}
              onChange={(e) => set("price", e.target.value.replace(/[^\d]/g, ""))}
              placeholder="3000"
              inputMode="numeric"
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm outline-none"
            />
          </span>
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-[#0B184D]">
            {t("fieldYoutube")} <span className="font-normal text-muted-foreground">({t("optional")})</span>
            {gear ? <span className="mt-0.5 block font-normal text-muted-foreground">{t("gearVideo")}</span> : null}
          </span>
          <input
            value={draft.youtube}
            onChange={(e) => set("youtube", e.target.value)}
            placeholder="https://youtube.com/watch?v="
            className="mt-1.5 h-11 w-full rounded-lg border border-border bg-white px-3 text-sm outline-none placeholder:text-[#95979d] focus-visible:border-[#0D8BFF] focus-visible:ring-2 focus-visible:ring-[#0D8BFF]/30"
          />
        </label>
      </div>

      {gear ? null : (
        <div className="mt-3">
          <p className="text-xs font-semibold text-[#0B184D]">
            {t("fieldAudio")} <span className="font-normal text-muted-foreground">({t("optional")})</span>
          </p>
          <div className="mt-1.5">
            <MediaDrop kind="audio" value={draft.audio} onChange={(value) => set("audio", value)} onBusy={setUploading} label={t("uploadAudio")} />
          </div>
        </div>
      )}

      {notice}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        {onDelete ? (
          <button
            type="button"
            disabled={deleting || saving}
            onClick={() => void remove()}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-60"
          >
            {deleting ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Trash2 className="size-3.5" aria-hidden />}
            {t("deletePost")}
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="submit" size="sm" disabled={uploading || saving || deleting}>
            {uploading || saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
