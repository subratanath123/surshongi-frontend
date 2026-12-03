"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { CountBadge, InboxPanel, NoticeRow, useDismiss } from "@/components/layout/header-inbox";
import { SessionSpinner } from "@/components/ui/session-spinner";
import { mutateCommunity, useCommunityStore, useCurrentUser, useSessionReady } from "@/lib/community-store";
import { firebaseConfig, firebaseVapidKey } from "@/lib/firebase-public";

let listening = false;

async function savePushToken() {
  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const { getApp, getApps, initializeApp } = await import("firebase/app");
  const { getMessaging, getToken, onMessage } = await import("firebase/messaging");
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const messaging = getMessaging(app);
  if (!listening) {
    listening = true;
    onMessage(messaging, (payload) => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) return;
      const title = payload.notification?.title || payload.data?.title || "SurShongi";
      const body = payload.notification?.body || payload.data?.body || "";
      new Notification(title, { body, icon: "/icons/icon-192.png" });
    });
  }
  const token = await getToken(messaging, {
    vapidKey: firebaseVapidKey,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error("missing token");
  if (localStorage.getItem("sur-push-token") === token) return;
  const saved = await mutateCommunity<{ error?: string }>({ action: "savePushToken", token });
  if (saved.error) throw new Error(saved.error);
  localStorage.setItem("sur-push-token", token);
}

export function MessageAlerts() {
  const t = useTranslations("Pwa");
  const inbox = useTranslations("Inbox");
  const router = useRouter();
  const user = useCurrentUser();
  const ready = useSessionReady();
  const { db } = useCommunityStore();
  const [permission, setPermission] = useState<NotificationPermission | "unknown">("unknown");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const on = permission === "granted" && !failed;
  const ref = useDismiss(open, () => setOpen(false));

  useEffect(() => {
    if ("Notification" in window) setPermission(Notification.permission);
  }, []);

  useEffect(() => {
    if (!user?.id || permission !== "granted") return;
    if (!("serviceWorker" in navigator) || !("Notification" in window)) return;
    void savePushToken().then(() => setFailed(false)).catch(() => setFailed(true));
  }, [user?.id, permission]);

  function enable() {
    if (!("Notification" in window)) return;
    setBusy(true);
    void Notification.requestPermission()
      .then((result) => {
        setPermission(result);
        if (result === "granted") return savePushToken().then(() => setFailed(false));
      })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  }

  const notices = db.notifications ?? [];
  const unread = notices.filter((notice) => !notice.read).length;

  function toggle() {
    if (!user) {
      router.push("/register");
      return;
    }
    const next = !open;
    setOpen(next);
    if (next && unread > 0) void mutateCommunity({ action: "markNotificationsRead" });
  }

  if (!ready) {
    return (
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-white" role="status" aria-label={inbox("notifications")}>
        <SessionSpinner />
      </span>
    );
  }

  return (
    <div ref={ref} className="relative z-50">
      <button
        type="button"
        aria-label={inbox("notifications")}
        aria-expanded={open}
        onClick={toggle}
        className={`relative inline-flex size-10 shrink-0 items-center justify-center rounded-lg border bg-white text-[#0B184D] hover:border-[#0D8BFF] ${open ? "border-[#0D8BFF]" : "border-border"}`}
      >
        <Bell className="size-5" aria-hidden />
        <CountBadge count={unread} />
      </button>
      {open && user ? (
        <InboxPanel title={inbox("notifications")}>
          {notices.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">{inbox("noNotifications")}</p>
          ) : (
            notices.map((notice) => <NoticeRow key={notice.id} notice={notice} onOpen={() => setOpen(false)} />)
          )}
          <div className="mx-4 mt-2 flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              {on ? <BellRing className="size-4 text-[#0D8BFF]" aria-hidden /> : <BellOff className="size-4" aria-hidden />}
              {permission === "denied" ? t("notifyBlocked") : failed ? t("notifyFailed") : on ? t("notifyReady") : t("notify")}
            </span>
            {permission === "denied" || on ? null : (
              <button
                type="button"
                disabled={busy}
                onClick={enable}
                className="h-8 shrink-0 rounded-lg bg-[#0D8BFF] px-3 font-semibold text-white disabled:opacity-60"
              >
                {t("notifyOn")}
              </button>
            )}
          </div>
        </InboxPanel>
      ) : null}
    </div>
  );
}
