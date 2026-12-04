"use client";

import { useSyncExternalStore } from "react";
import { apiUrl } from "@/lib/api-base";
import { createSeedDatabase } from "@/lib/db-seed";
import type { ChatMessage, CommunityDatabase, DbUser } from "@/lib/db-types";

export type OpenChatWindow = {
  musicianId: string;
  minimized: boolean;
  /** Post the next message should quote, set when Message is clicked on a post. */
  postId?: string;
};

type ClientStoreState = {
  db: CommunityDatabase;
  currentUserId: string | null;
  ssoConfigured: boolean;
  googleClientId: string;
  chatWindows: OpenChatWindow[];
  hydrated: boolean;
  /** In-flight saves, so buttons can spin while the API catches up. */
  pendingKeys: string[];
};

const legacySessionKey = "sur_session_user_id";
const chatWindowsKey = "sur_open_chat_windows";
const storeEvent = "sur-community-store";
const POLL_INTERVAL_MS = 1500;

let state: ClientStoreState = {
  db: createSeedDatabase(),
  currentUserId: null,
  ssoConfigured: false,
  googleClientId: "",
  chatWindows: [],
  hydrated: false,
  pendingKeys: [],
};

let lastDbJson = "";
let pollTimer: ReturnType<typeof setInterval> | null = null;
let pollingInFlight = false;

const serverSnapshot: ClientStoreState = state;

function emit() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(storeEvent));
  }
}

function applyIncomingDatabase(nextDb: CommunityDatabase) {
  if (!nextDb || !Array.isArray(nextDb.users)) return;

  const nextJson = JSON.stringify(nextDb);
  const changed = nextJson !== lastDbJson;
  lastDbJson = nextJson;

  if (changed || !state.hydrated) {
    state = { ...state, db: nextDb, hydrated: true };
    emit();
  }
}

async function pollCommunityDatabase() {
  if (typeof window === "undefined" || pollingInFlight) return;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return;

  pollingInFlight = true;
  try {
    const res = await fetch(apiUrl("/community-data"), { cache: "no-store" });
    if (!res.ok) return;
    const db = (await res.json()) as CommunityDatabase;
    // A slow poll must not undo a follow or preference the user just toggled.
    if (state.pendingKeys.length > 0) return;
    applyIncomingDatabase(db);
  } catch {
    // ignore transient poll errors
  } finally {
    pollingInFlight = false;
  }
}

function startPolling() {
  if (typeof window === "undefined" || pollTimer !== null) return;
  pollTimer = setInterval(() => {
    void pollCommunityDatabase();
  }, POLL_INTERVAL_MS);

  window.addEventListener("focus", () => {
    void pollCommunityDatabase();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void pollCommunityDatabase();
    }
  });
}

let fetchStarted = false;

function ensureHydrated() {
  if (typeof window === "undefined" || fetchStarted) return;
  fetchStarted = true;
  const savedChatsRaw = window.localStorage.getItem(chatWindowsKey);
  let savedChats: OpenChatWindow[] = [];
  if (savedChatsRaw) {
    try {
      const parsed = JSON.parse(savedChatsRaw) as OpenChatWindow[];
      if (Array.isArray(parsed)) savedChats = parsed;
    } catch {
      savedChats = [];
    }
  }
  state = {
    ...state,
    chatWindows: savedChats,
  };

  void Promise.all([
    fetch(apiUrl("/community-data"), { cache: "no-store" }).then((res) => res.json()),
    fetch(apiUrl("/auth/session"), { cache: "no-store" }).then((res) => res.json()),
  ])
    .then(
      ([db, session]: [
        CommunityDatabase,
        { user: DbUser | null; ssoConfigured: boolean; googleClientId?: string },
      ]) => {
        const resolvedUserId = session?.user?.id ?? null;

        state = {
          ...state,
          currentUserId: resolvedUserId,
          ssoConfigured: Boolean(session?.ssoConfigured),
          googleClientId: session?.googleClientId ?? "",
          hydrated: true,
        };
        window.localStorage.removeItem(legacySessionKey);
        applyIncomingDatabase(db);
        startPolling();
      },
    )
    .catch(() => {
      state = { ...state, hydrated: true };
      emit();
      startPolling();
    });
}

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(storeEvent, callback);
  if (!fetchStarted) {
    queueMicrotask(() => {
      ensureHydrated();
      emit();
    });
  }
  return () => window.removeEventListener(storeEvent, callback);
}

function getSnapshot() {
  return state;
}

function getServerSnapshot() {
  return serverSnapshot;
}

export function useCommunityStore() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useCurrentUser(): DbUser | null {
  const { db, currentUserId } = useCommunityStore();
  if (!currentUserId) return null;
  return db.users.find((u) => u.id === currentUserId) ?? null;
}

/** False until the first session check returns, so the UI does not flash the signed-out view. */
export function useSessionReady() {
  return useCommunityStore().hydrated;
}

export function useFollowBusy(musicianId: string) {
  const { pendingKeys } = useCommunityStore();
  return pendingKeys.includes(`follow:${musicianId}`);
}

export function usePrefsBusy() {
  const { pendingKeys } = useCommunityStore();
  return pendingKeys.includes("prefs");
}

export function useSaveBusy() {
  const { pendingKeys } = useCommunityStore();
  return pendingKeys.length > 0;
}

function saveChatWindows(next: OpenChatWindow[]) {
  state = { ...state, chatWindows: next };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(chatWindowsKey, JSON.stringify(next));
  }
  emit();
}

export function openChatWindow(musicianId: string, postId?: string) {
  if (state.currentUserId && musicianId === state.currentUserId) {
    return;
  }
  const exists = state.chatWindows.some((w) => w.musicianId === musicianId);
  const next = exists
    ? state.chatWindows.map((w) =>
        w.musicianId === musicianId
          ? { ...w, minimized: false, postId: postId ?? w.postId }
          : w,
      )
    : [...state.chatWindows.slice(-2), { musicianId, minimized: false, postId }];
  saveChatWindows(next);
}

export function clearChatPostRef(musicianId: string) {
  const next = state.chatWindows.map((w) =>
    w.musicianId === musicianId ? { ...w, postId: undefined } : w,
  );
  saveChatWindows(next);
}

export function toggleMinimizeChatWindow(musicianId: string) {
  const next = state.chatWindows.map((w) =>
    w.musicianId === musicianId ? { ...w, minimized: !w.minimized } : w,
  );
  saveChatWindows(next);
}

export function closeChatWindow(musicianId: string) {
  const next = state.chatWindows.filter((w) => w.musicianId !== musicianId);
  saveChatWindows(next);
}

/** Signing in only happens server-side through Google; this is used to sign out. */
export async function setSessionUser(userId: null) {
  state = { ...state, currentUserId: userId, chatWindows: [] };
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(chatWindowsKey);
    await fetch(apiUrl("/auth/session"), { method: "DELETE" });
    const res = await fetch(apiUrl("/community-data"), { cache: "no-store" });
    if (res.ok) applyIncomingDatabase((await res.json()) as CommunityDatabase);
  }
  emit();
}

export function applyAuthenticatedUser(db: CommunityDatabase, user: DbUser) {
  state = {
    ...state,
    currentUserId: user.id,
    hydrated: true,
  };
  applyIncomingDatabase(db);
}

export async function mutateCommunity<T = { db: CommunityDatabase; user?: DbUser }>(
  payload: Record<string, unknown>,
): Promise<T> {
  let previousDb: CommunityDatabase | null = null;
  let pendingKey = "save";

  if (
    payload.action === "toggleFollow" &&
    typeof payload.followerId === "string" &&
    typeof payload.musicianId === "string"
  ) {
    pendingKey = `follow:${payload.musicianId}`;
    previousDb = state.db;
    const followerId = payload.followerId;
    const musicianId = payload.musicianId;
    const list = [...(state.db.follows[followerId] ?? [])];
    const index = list.indexOf(musicianId);
    if (index >= 0) list.splice(index, 1);
    else list.push(musicianId);
    state = {
      ...state,
      db: { ...state.db, follows: { ...state.db.follows, [followerId]: list } },
    };
  } else if (payload.action === "updateFeedPreferences" && Array.isArray(payload.preferences)) {
    pendingKey = "prefs";
    previousDb = state.db;
    const userId = state.currentUserId;
    const preferences = payload.preferences.filter((item): item is string => typeof item === "string");
    if (userId) {
      state = {
        ...state,
        db: {
          ...state.db,
          users: state.db.users.map((user) =>
            user.id === userId ? { ...user, feedPreferences: preferences } : user,
          ),
        },
      };
    }
  } else if (
    payload.action === "sendMessage" &&
    typeof payload.fromId === "string" &&
    typeof payload.toId === "string" &&
    (typeof payload.text === "string" ||
      typeof payload.attachmentUrl === "string" ||
      typeof payload.postId === "string")
  ) {
    pendingKey = "";
    const attachmentUrl =
      typeof payload.attachmentUrl === "string" ? payload.attachmentUrl : undefined;
    const attachmentKind =
      payload.attachmentKind === "video" || payload.attachmentKind === "audio"
        ? payload.attachmentKind
        : undefined;
    const attachmentName =
      typeof payload.attachmentName === "string" ? payload.attachmentName : undefined;
    const rawText = typeof payload.text === "string" ? payload.text.trim() : "";
    const optimisticMsg: ChatMessage = {
      id: `opt-${Date.now().toString(36)}`,
      fromId: payload.fromId,
      toId: payload.toId,
      text:
        rawText ||
        (attachmentUrl
          ? `📎 ${attachmentKind === "video" ? "Video" : "Audio"}: ${attachmentName ?? "attachment"}`
          : ""),
      attachmentUrl,
      attachmentKind,
      attachmentName,
      postId: typeof payload.postId === "string" ? payload.postId : undefined,
      createdAt: new Date().toISOString(),
    };
    state = {
      ...state,
      db: {
        ...state.db,
        messages: [...state.db.messages, optimisticMsg],
      },
    };
  }

  if (pendingKey && !state.pendingKeys.includes(pendingKey)) {
    state = { ...state, pendingKeys: [...state.pendingKeys, pendingKey] };
  }
  emit();
  const startedAt = Date.now();

  try {
    const res = await fetch(apiUrl("/community-data"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const text = await res.text();
    let data: T & { db?: CommunityDatabase; user?: DbUser; error?: string };
    try {
      data = JSON.parse(text) as T & { db?: CommunityDatabase; user?: DbUser; error?: string };
    } catch {
      throw new Error(res.ok ? "Could not read the server response." : `Could not save (${res.status}).`);
    }
    if (!res.ok) {
      if (previousDb) {
        state = { ...state, db: previousDb };
        previousDb = null;
        emit();
      }
      if (!data.error) throw new Error(`Could not save (${res.status}).`);
      return data;
    }
    if (data.db) {
      applyIncomingDatabase(data.db);
    }
    return data;
  } catch (err) {
    if (previousDb) {
      state = { ...state, db: previousDb };
      emit();
    }
    throw err;
  } finally {
    if (pendingKey && state.pendingKeys.includes(pendingKey)) {
      const remain = 450 - (Date.now() - startedAt);
      if (remain > 0) await new Promise((resolve) => setTimeout(resolve, remain));
      state = { ...state, pendingKeys: state.pendingKeys.filter((key) => key !== pendingKey) };
      emit();
    }
  }
}

/** Under nginx's default 1 MB body limit on the API host. */
const UPLOAD_PIECE_BYTES = 900 * 1024;
/** Backend caps: 40 pieces of at most 4 MB, 60 MB in total. */
const UPLOAD_MAX_PIECES = 40;
const UPLOAD_MAX_BYTES = 60 * 1024 * 1024;

export class UploadError extends Error {
  constructor(
    message: string,
    readonly tooLarge = false,
  ) {
    super(message);
  }
}

const PHOTO_MAX_EDGE = 2048;

/** Re-encodes big photos as JPEG so phone camera shots upload quickly and fit the size limits. */
async function shrinkPhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type) || file.size <= UPLOAD_PIECE_BYTES) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const attempts: [number, number][] = [
      [PHOTO_MAX_EDGE, 0.85],
      [PHOTO_MAX_EDGE, 0.72],
      [1600, 0.75],
      [1280, 0.7],
    ];
    let best: Blob | null = null;
    for (const [edge, quality] of attempts) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (!blob) return file;
      best = blob;
      if (blob.size <= UPLOAD_PIECE_BYTES) break;
    }
    if (!best || best.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([best], name, { type: "image/jpeg", lastModified: Date.now() });
  } finally {
    bitmap.close();
  }
}

type UploadReply = {
  url?: string;
  name?: string;
  kind?: "image" | "audio" | "video";
  error?: string;
  received?: number;
};

function postUpload(formData: FormData, onSent?: (bytes: number) => void): Promise<UploadReply> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", apiUrl("/community-upload"));
    if (onSent) xhr.upload.onprogress = (event) => onSent(event.loaded);
    xhr.onerror = () => reject(new UploadError("Upload failed"));
    xhr.onload = () => {
      let data: UploadReply = {};
      try {
        data = JSON.parse(xhr.responseText) as UploadReply;
      } catch {
        data = {};
      }
      if (xhr.status === 413) reject(new UploadError(data.error || "File is too large", true));
      else if (xhr.status < 200 || xhr.status >= 300) reject(new UploadError(data.error || "Upload failed"));
      else resolve(data);
    };
    xhr.send(formData);
  });
}

/** `onProgress` receives 0..1 as bytes leave the browser. */
export async function uploadAudioFile(
  original: File,
  onProgress?: (fraction: number) => void,
): Promise<{ url: string; name: string; kind?: "image" | "audio" | "video" }> {
  const file = await shrinkPhoto(original);
  if (file.size > UPLOAD_MAX_BYTES) throw new UploadError("File is too large (max 60 MB).", true);
  const report = (sent: number) => onProgress?.(file.size > 0 ? Math.min(1, sent / file.size) : 1);
  if (file.size <= UPLOAD_PIECE_BYTES) {
    const formData = new FormData();
    formData.append("file", file);
    const data = await postUpload(formData, onProgress ? (bytes) => report(Math.min(bytes, file.size)) : undefined);
    if (!data.url) throw new UploadError(data.error || "Upload failed");
    return { url: data.url, name: data.name || file.name, kind: data.kind };
  }

  const uploadId = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  const pieceBytes = Math.max(UPLOAD_PIECE_BYTES, Math.ceil(file.size / UPLOAD_MAX_PIECES));
  const chunkCount = Math.ceil(file.size / pieceBytes);
  let saved: { url?: string; name?: string; kind?: "image" | "audio" | "video" } = {};
  for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex += 1) {
    const start = chunkIndex * pieceBytes;
    const piece = file.slice(start, Math.min(file.size, start + pieceBytes), file.type);
    const formData = new FormData();
    formData.append("file", piece, file.name);
    formData.append("uploadId", uploadId);
    formData.append("chunkIndex", String(chunkIndex));
    formData.append("chunkCount", String(chunkCount));
    formData.append("filename", file.name);
    if (file.type) formData.append("contentType", file.type);
    const data = await postUpload(
      formData,
      onProgress ? (bytes) => report(start + Math.min(bytes, piece.size)) : undefined,
    );
    if (chunkIndex < chunkCount - 1 && typeof data.received !== "number") {
      throw new UploadError("Upload failed");
    }
    saved = data;
  }
  if (!saved.url) throw new UploadError("Upload failed");
  return { url: saved.url, name: saved.name || file.name, kind: saved.kind };
}
