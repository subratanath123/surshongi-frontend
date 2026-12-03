"use client";

import { type DragEvent, useEffect, useRef, useState } from "react";
import { ImagePlus, Music, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { uploadAudioFile } from "@/lib/community-store";

type Kind = "image" | "audio";

type Pending = {
  id: string;
  preview: string;
  name: string;
  progress: number;
  failed: boolean;
};

function newId() {
  return crypto.randomUUID();
}

function accepts(kind: Kind, file: File) {
  if (kind === "image") return file.type.startsWith("image/");
  return file.type.startsWith("audio/") || file.type === "" || file.type === "application/octet-stream" || file.type === "video/mp4";
}

function ProgressVeil({ progress, failed }: { progress: number; failed: boolean }) {
  const t = useTranslations("Upload");
  const percent = Math.round(progress * 100);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 text-white">
      {failed ? (
        <p className="px-4 text-center text-sm font-semibold">{t("failed")}</p>
      ) : (
        <>
          <p className="text-sm font-semibold">{t("uploading", { percent })}</p>
          <div className="h-1.5 w-2/3 max-w-56 overflow-hidden rounded-full bg-white/30">
            <div className="h-full rounded-full bg-white transition-[width] duration-200" style={{ width: `${percent}%` }} />
          </div>
        </>
      )}
    </div>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("Upload");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("remove")}
      className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-white/95 text-[#0B184D] shadow hover:bg-white"
    >
      <X className="size-4" aria-hidden />
    </button>
  );
}

function useDrop(onFiles: (files: File[]) => void) {
  const [over, setOver] = useState(false);
  return {
    over,
    handlers: {
      onDragOver: (event: DragEvent) => {
        event.preventDefault();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        setOver(false);
        onFiles(Array.from(event.dataTransfer.files));
      },
    },
  };
}

/** One photo or one audio file. Shows the local file at once and swaps in the saved URL when the upload ends. */
export function MediaDrop({
  kind,
  value,
  onChange,
  onBusy,
  label,
}: {
  kind: Kind;
  value: string;
  onChange: (url: string) => void;
  onBusy?: (busy: boolean) => void;
  label?: string;
}) {
  const t = useTranslations("Upload");
  const [pending, setPending] = useState<Pending | null>(null);
  const lastFile = useRef<File | null>(null);

  useEffect(() => () => {
    if (pending?.preview) URL.revokeObjectURL(pending.preview);
  }, [pending?.preview]);

  async function start(file: File) {
    if (!accepts(kind, file)) return;
    lastFile.current = file;
    const item: Pending = { id: newId(), preview: URL.createObjectURL(file), name: file.name, progress: 0, failed: false };
    setPending(item);
    onBusy?.(true);
    try {
      const saved = await uploadAudioFile(file, (progress) =>
        setPending((current) => (current?.id === item.id ? { ...current, progress } : current)),
      );
      onChange(saved.url);
      setPending((current) => (current?.id === item.id ? null : current));
    } catch {
      setPending((current) => (current?.id === item.id ? { ...current, failed: true } : current));
    } finally {
      onBusy?.(false);
    }
  }

  const drop = useDrop((files) => {
    if (files[0]) void start(files[0]);
  });

  function clear() {
    setPending(null);
    onChange("");
  }

  const shown = pending?.preview || value;
  const picker = (
    <input
      type="file"
      accept={kind === "image" ? "image/*" : "audio/*"}
      className="sr-only"
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void start(file);
      }}
    />
  );

  if (shown && kind === "image") {
    return (
      <div className="relative overflow-hidden rounded-xl border border-border bg-[#f0f2f5]">
        <img src={shown} alt="" className="max-h-96 w-full object-cover" />
        {pending ? <ProgressVeil progress={pending.progress} failed={pending.failed} /> : null}
        {pending?.failed ? (
          <button type="button" className="absolute inset-0" aria-label={t("retry")} onClick={() => lastFile.current && void start(lastFile.current)} />
        ) : null}
        <RemoveButton onClick={clear} />
      </div>
    );
  }

  if (shown && kind === "audio") {
    return (
      <div className="relative overflow-hidden rounded-xl border border-border bg-[#f0f2f5] p-4 pr-12">
        <p className="flex items-center gap-2 truncate text-sm font-semibold text-[#0B184D]">
          <Music className="size-4 shrink-0 text-[#0D8BFF]" aria-hidden />
          <span className="truncate">{pending?.name ?? t("audioReady")}</span>
        </p>
        <audio src={shown} controls className="mt-3 w-full" />
        {pending ? (
          <div className="mt-3">
            {pending.failed ? (
              <button type="button" className="text-sm font-semibold text-destructive" onClick={() => lastFile.current && void start(lastFile.current)}>
                {t("failed")}
              </button>
            ) : (
              <>
                <p className="text-xs font-semibold text-[#0B184D]">{t("uploading", { percent: Math.round(pending.progress * 100) })}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-[#0D8BFF] transition-[width] duration-200" style={{ width: `${Math.round(pending.progress * 100)}%` }} />
                </div>
              </>
            )}
          </div>
        ) : null}
        <RemoveButton onClick={clear} />
      </div>
    );
  }

  return (
    <label
      {...drop.handlers}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
        drop.over ? "border-[#0D8BFF] bg-[#E7F3FF]" : "border-border bg-[#f7f8fa] hover:bg-[#f0f2f5]"
      }`}
    >
      <span className="grid size-11 place-items-center rounded-full bg-[#e4e6eb] text-[#0B184D]">
        {kind === "image" ? <ImagePlus className="size-5" aria-hidden /> : <Music className="size-5" aria-hidden />}
      </span>
      <span className="text-sm font-semibold text-[#0B184D]">{label ?? (kind === "image" ? t("addPhoto") : t("addAudio"))}</span>
      <span className="text-xs text-muted-foreground">{t("dragHint")}</span>
      {picker}
    </label>
  );
}

/** Several photos in a Facebook-style grid. Each tile shows its own progress. */
export function PhotoGridDrop({
  value,
  onChange,
  onBusy,
  max = 6,
  label,
}: {
  value: string[];
  onChange: (next: string[] | ((current: string[]) => string[])) => void;
  onBusy?: (busy: boolean) => void;
  max?: number;
  label?: string;
}) {
  const t = useTranslations("Upload");
  const [pending, setPending] = useState<Pending[]>([]);
  const active = useRef(0);

  async function startOne(file: File) {
    const item: Pending = { id: newId(), preview: URL.createObjectURL(file), name: file.name, progress: 0, failed: false };
    setPending((list) => [...list, item]);
    active.current += 1;
    onBusy?.(true);
    try {
      const saved = await uploadAudioFile(file, (progress) =>
        setPending((list) => list.map((row) => (row.id === item.id ? { ...row, progress } : row))),
      );
      onChange((current) => (current.length < max ? [...current, saved.url] : current));
      setPending((list) => list.filter((row) => row.id !== item.id));
      URL.revokeObjectURL(item.preview);
    } catch {
      setPending((list) => list.map((row) => (row.id === item.id ? { ...row, failed: true } : row)));
    } finally {
      active.current -= 1;
      if (active.current === 0) onBusy?.(false);
    }
  }

  function add(files: File[]) {
    const room = max - value.length - pending.filter((row) => !row.failed).length;
    for (const file of files.filter((item) => item.type.startsWith("image/")).slice(0, Math.max(0, room))) {
      void startOne(file);
    }
  }

  const drop = useDrop(add);
  const total = value.length + pending.length;
  const tiles = [
    ...value.map((src) => ({ key: src, src, pending: null as Pending | null })),
    ...pending.map((row) => ({ key: row.id, src: row.preview, pending: row })),
  ];

  const picker = (
    <input
      type="file"
      accept="image/*"
      multiple
      className="sr-only"
      onChange={(event) => {
        const files = event.target.files ? Array.from(event.target.files) : [];
        event.target.value = "";
        add(files);
      }}
    />
  );

  if (tiles.length === 0) {
    return (
      <label
        {...drop.handlers}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
          drop.over ? "border-[#0D8BFF] bg-[#E7F3FF]" : "border-border bg-[#f7f8fa] hover:bg-[#f0f2f5]"
        }`}
      >
        <span className="grid size-11 place-items-center rounded-full bg-[#e4e6eb] text-[#0B184D]">
          <ImagePlus className="size-5" aria-hidden />
        </span>
        <span className="text-sm font-semibold text-[#0B184D]">{label ?? t("addPhotos")}</span>
        <span className="text-xs text-muted-foreground">{t("dragHint")}</span>
        {picker}
      </label>
    );
  }

  return (
    <div {...drop.handlers} className={`rounded-xl ${drop.over ? "ring-2 ring-[#0D8BFF]" : ""}`}>
      <ul className={`grid gap-1.5 overflow-hidden rounded-xl ${tiles.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
        {tiles.map((tile, index) => (
          <li
            key={tile.key}
            className={`relative overflow-hidden bg-[#f0f2f5] ${
              tiles.length === 1 ? "aspect-[16/10]" : tiles.length === 3 && index === 0 ? "col-span-2 aspect-[16/9]" : "aspect-square"
            }`}
          >
            <img src={tile.src} alt="" className="h-full w-full object-cover" />
            {tile.pending ? <ProgressVeil progress={tile.pending.progress} failed={tile.pending.failed} /> : null}
            <RemoveButton
              onClick={() => {
                if (tile.pending) setPending((list) => list.filter((row) => row.id !== tile.pending!.id));
                else onChange((current) => current.filter((src) => src !== tile.src));
              }}
            />
          </li>
        ))}
      </ul>
      {total < max ? (
        <label className="mt-2 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#e4e6eb] px-4 text-sm font-semibold text-[#0B184D] hover:bg-[#d8dadf]">
          <Plus className="size-4" aria-hidden />
          {t("addMore")}
          {picker}
        </label>
      ) : null}
    </div>
  );
}
