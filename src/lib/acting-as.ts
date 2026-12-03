"use client";

import { useSyncExternalStore } from "react";

const KEY = "sur-acting-as";
const EVENT = "sur-acting-as";

function read(): string | null {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(KEY);
  return value && value.length > 0 ? value : null;
}

export function setActingAs(groupId: string | null) {
  if (typeof window === "undefined") return;
  if (groupId) window.localStorage.setItem(KEY, groupId);
  else window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

export function useActingAs(): string | null {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener(EVENT, notify);
      window.addEventListener("storage", notify);
      return () => {
        window.removeEventListener(EVENT, notify);
        window.removeEventListener("storage", notify);
      };
    },
    read,
    () => null,
  );
}
