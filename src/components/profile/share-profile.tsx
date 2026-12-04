"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, Link2, Mail, MessageCircle, Phone, Send, Share2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { UserAvatar } from "@/components/profile/user-avatar";

type Target = {
  key: string;
  label: string;
  color: string;
  glyph: ReactNode;
  href: string;
};

export function ShareProfile({
  profileId,
  name,
  headline,
  avatarUrl,
  className = "",
}: {
  profileId: string;
  name: string;
  headline: string;
  avatarUrl?: string;
  className?: string;
}) {
  const t = useTranslations("Share");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [mobile, setMobile] = useState(false);
  const [native, setNative] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function show() {
    setUrl(`${window.location.origin}${locale === "bn" ? "/bn" : ""}/u/${encodeURIComponent(profileId)}`);
    setMobile(/android|iphone|ipad|mobile/i.test(navigator.userAgent));
    setNative(typeof navigator.share === "function");
    setCopied(false);
    setOpen(true);
  }

  const message = t("message", { name });
  const u = encodeURIComponent(url);
  const m = encodeURIComponent(message);
  const targets: Target[] = [
    {
      key: "facebook",
      label: "Facebook",
      color: "#1877F2",
      glyph: <span className="font-sans text-2xl leading-none font-black">f</span>,
      href: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    },
    ...(mobile
      ? [
          {
            key: "messenger",
            label: "Messenger",
            color: "#A033FF",
            glyph: <MessageCircle className="size-5" aria-hidden />,
            href: `fb-messenger://share/?link=${u}`,
          },
        ]
      : []),
    {
      key: "whatsapp",
      label: "WhatsApp",
      color: "#25D366",
      glyph: <Phone className="size-5" aria-hidden />,
      href: `https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`,
    },
    {
      key: "x",
      label: "X",
      color: "#000000",
      glyph: <span className="text-xl leading-none font-bold">𝕏</span>,
      href: `https://twitter.com/intent/tweet?text=${m}&url=${u}`,
    },
    {
      key: "telegram",
      label: "Telegram",
      color: "#229ED9",
      glyph: <Send className="size-5" aria-hidden />,
      href: `https://t.me/share/url?url=${u}&text=${m}`,
    },
    {
      key: "linkedin",
      label: "LinkedIn",
      color: "#0A66C2",
      glyph: <span className="font-sans text-lg leading-none font-bold">in</span>,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    },
    {
      key: "email",
      label: t("email"),
      color: "#64748B",
      glyph: <Mail className="size-5" aria-hidden />,
      href: `mailto:?subject=${m}&body=${encodeURIComponent(`${message}\n${url}`)}`,
    },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function shareNative() {
    try {
      await navigator.share({ title: name, text: message, url });
      setOpen(false);
    } catch {
      /* closed by the person */
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        className={`inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-white px-3.5 text-xs font-semibold text-[#0B184D] hover:border-[#0D8BFF] hover:text-[#0D8BFF] ${className}`}
      >
        <Share2 className="size-3.5" aria-hidden />
        {t("share")}
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0B184D]/40 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={t("title")}
        >
          <button type="button" className="absolute inset-0 cursor-default" aria-label={t("close")} onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#0B184D]">{t("title")}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{t("lead")}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e4e6eb] text-[#0B184D]"
                aria-label={t("close")}
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-border bg-[#F7F9FC] p-3">
              <UserAvatar src={avatarUrl} name={name} className="size-12" textClassName="text-base" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-[#0B184D]">{name}</p>
                <p className="truncate text-xs text-muted-foreground">{headline}</p>
                <p className="truncate font-mono text-[11px] text-[#0D8BFF]">{url.replace(/^https?:\/\//, "")}</p>
              </div>
            </div>

            <ul className="mt-5 grid grid-cols-4 gap-x-2 gap-y-4">
              {targets.map((target) => (
                <li key={target.key}>
                  <a
                    href={target.href}
                    target={target.key === "email" || target.key === "messenger" ? undefined : "_blank"}
                    rel="noopener noreferrer"
                    onClick={() => window.setTimeout(() => setOpen(false), 300)}
                    className="group flex flex-col items-center gap-1.5 text-center"
                  >
                    <span
                      className="grid size-12 place-items-center rounded-full text-white shadow-sm transition-transform group-hover:-translate-y-0.5 group-hover:shadow-md"
                      style={{ backgroundColor: target.color }}
                    >
                      {target.glyph}
                    </span>
                    <span className="text-[11px] font-medium text-[#0B184D]">{target.label}</span>
                  </a>
                </li>
              ))}
              {native ? (
                <li>
                  <button type="button" onClick={() => void shareNative()} className="group flex w-full flex-col items-center gap-1.5 text-center">
                    <span className="grid size-12 place-items-center rounded-full bg-[#E7F3FF] text-[#0D8BFF] shadow-sm transition-transform group-hover:-translate-y-0.5">
                      <Share2 className="size-5" aria-hidden />
                    </span>
                    <span className="text-[11px] font-medium text-[#0B184D]">{t("more")}</span>
                  </button>
                </li>
              ) : null}
            </ul>

            <div className="mt-5 flex items-center gap-2 rounded-full border border-border bg-white p-1 pl-4">
              <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <input
                readOnly
                value={url}
                aria-label={t("link")}
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 bg-transparent text-sm text-[#0B184D] outline-none"
              />
              <button
                type="button"
                onClick={() => void copy()}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white transition-colors ${
                  copied ? "bg-emerald-500" : "bg-[#0D8BFF] hover:bg-[#0B7AE0]"
                }`}
              >
                {copied ? <Check className="size-4" aria-hidden /> : null}
                {copied ? t("copied") : t("copy")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
