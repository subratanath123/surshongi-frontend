"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Eye,
  LogIn,
  Footprints,
  Layers,
  RefreshCw,
  Route,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AdminManager } from "@/components/activity/admin-manager";
import { isAdminEmail } from "@/lib/admin";
import { apiUrl } from "@/lib/api-base";
import { useCurrentUser } from "@/lib/community-store";
import { formatNumber, localizeDigits } from "@/lib/format";

type ActivityEvent = {
  id: string;
  userId?: string;
  visitor?: string;
  name: string;
  email: string;
  action: "page" | "login" | "logout" | string;
  path: string;
  device?: string;
  createdAt: string;
};

type Stats = {
  days: number;
  totals: { views: number; visitors: number; users: number; logins: number; sessions: number };
  daily: Array<{ date: string; views: number; visitors: number; users: number }>;
  hours: number[];
  pages: Array<{ path: string; views: number; visitors: number }>;
  flows: Array<{ from: string; to: string; count: number }>;
  entries: Array<{ path: string; count: number }>;
  devices: Record<string, number>;
  locales: Record<string, number>;
  users: Array<{ id: string; name: string; email: string; views: number; lastSeen: string; lastPath: string }>;
};

type Journey = { actor: string; name: string; events: ActivityEvent[] | null };

const RANGES = [1, 7, 30, 90] as const;
const PAGE_KEYS: Record<string, string> = {
  "/": "home",
  "/events": "events",
  "/events/:id": "eventDetail",
  "/events/new": "eventNew",
  "/u/:id": "profile",
  "/register": "register",
  "/orders": "orders",
  "/how": "how",
  "/editor": "editor",
  "/activity": "activity",
  "/groups/new": "groupNew",
  "/groups/:id/edit": "groupEdit",
};
const DEVICE_COLORS: Record<string, string> = {
  mobile: "#0D8BFF",
  desktop: "#7A00FF",
  tablet: "#FF2D7A",
  unknown: "#CBD5E1",
};

function normalizePath(path: string) {
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "bn" || parts[0] === "en") parts.shift();
  if (parts.length >= 2 && ["u", "events", "groups"].includes(parts[0]) && parts[1] !== "new") parts[1] = ":id";
  return parts.length ? `/${parts.join("/")}` : "/";
}

export function ActivityScreen() {
  const t = useTranslations("Activity");
  const locale = useLocale();
  const currentUser = useCurrentUser();
  const [days, setDays] = useState<(typeof RANGES)[number]>(7);
  const [stats, setStats] = useState<Stats | null>(null);
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);
  const [denied, setDenied] = useState(false);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [tick, setTick] = useState(0);

  const pageName = useCallback(
    (path: string) => {
      const key = PAGE_KEYS[normalizePath(path)];
      return key ? t(`pageNames.${key}` as "pageNames.home") : path;
    },
    [t],
  );
  const num = useCallback((value: number) => formatNumber(value, locale), [locale]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [statsRes, recentRes] = await Promise.all([
        fetch(apiUrl(`/community-activity?view=stats&days=${days}`), { cache: "no-store" }),
        fetch(apiUrl("/community-activity"), { cache: "no-store" }),
      ]);
      if (!alive) return;
      if (statsRes.status === 401 || statsRes.status === 403) {
        setDenied(true);
        return;
      }
      const nextStats = (await statsRes.json()) as Stats;
      const recent = (await recentRes.json().catch(() => ({}))) as { events?: ActivityEvent[] };
      if (!alive) return;
      setDenied(false);
      setStats(nextStats);
      setEvents(Array.isArray(recent.events) ? recent.events : []);
    })().catch(() => {
      if (alive) setDenied(true);
    });
    return () => {
      alive = false;
    };
  }, [days, tick]);

  async function openJourney(actor: string, name: string) {
    setJourney({ actor, name, events: null });
    const res = await fetch(apiUrl(`/community-activity?view=journey&actor=${encodeURIComponent(actor)}`), {
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as { events?: ActivityEvent[] };
    setJourney((current) =>
      current && current.actor === actor ? { ...current, events: Array.isArray(data.events) ? data.events : [] } : current,
    );
  }

  const loading = !denied && (stats === null || stats.days !== days);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-[#0B184D] sm:text-3xl">{t("title")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("lead")}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full border border-border bg-white p-1" role="group">
            {RANGES.map((range) => (
              <button
                key={range}
                type="button"
                aria-pressed={days === range}
                onClick={() => setDays(range)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  days === range ? "bg-[#0D8BFF] text-white" : "text-[#0B184D] hover:bg-[#E7F3FF]"
                }`}
              >
                {t(`range.${range}` as "range.7")}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setTick((value) => value + 1)}
            className="grid size-10 place-items-center rounded-full bg-[#0D8BFF] text-white"
            aria-label={t("refresh")}
            title={t("refresh")}
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
          </button>
        </div>
      </div>

      {!denied && isAdminEmail(currentUser?.email) ? <AdminManager /> : null}

      {denied ? (
        <p className="mt-6 rounded-xl border border-border bg-white p-6 text-sm text-[#0B184D]">{t("denied")}</p>
      ) : stats === null ? (
        <DashboardSkeleton />
      ) : (
        <div className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Kpi icon={Eye} label={t("kpiViews")} value={num(stats.totals.views)} tone="#0D8BFF" />
            <Kpi icon={Users} label={t("kpiVisitors")} value={num(stats.totals.visitors)} tone="#7A00FF" />
            <Kpi icon={UserCheck} label={t("kpiUsers")} value={num(stats.totals.users)} tone="#FF2D7A" />
            <Kpi icon={Footprints} label={t("kpiSessions")} value={num(stats.totals.sessions)} tone="#0B184D" />
            <Kpi icon={LogIn} label={t("kpiLogins")} value={num(stats.totals.logins)} tone="#10B981" />
            <Kpi
              icon={Layers}
              label={t("kpiDepth")}
              value={
                stats.totals.sessions
                  ? formatNumber(Number((stats.totals.views / stats.totals.sessions).toFixed(1)), locale)
                  : num(0)
              }
              tone="#F59E0B"
            />
          </div>

          {stats.totals.views === 0 ? (
            <p className="mt-6 rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">{t("noData")}</p>
          ) : (
            <>
              <div className="mt-4 grid gap-4 lg:grid-cols-3">
                <Card title={t("trend")} className="lg:col-span-2">
                  <TrendChart daily={stats.daily} locale={locale} viewsLabel={t("views")} visitorsLabel={t("visitors")} />
                </Card>
                <Card title={t("devices")}>
                  <Donut
                    parts={Object.entries(stats.devices).map(([key, value]) => ({
                      label: t(`device.${key in DEVICE_COLORS ? key : "unknown"}` as "device.mobile"),
                      value,
                      color: DEVICE_COLORS[key] ?? DEVICE_COLORS.unknown,
                    }))}
                    locale={locale}
                  />
                  <p className="mt-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("languages")}</p>
                  <SplitBar
                    parts={Object.entries(stats.locales).map(([key, value]) => ({
                      label: t(`language.${key === "bn" || key === "en" ? key : "unknown"}` as "language.bn"),
                      value,
                      color: key === "bn" ? "#0D8BFF" : key === "en" ? "#7A00FF" : "#CBD5E1",
                    }))}
                    locale={locale}
                  />
                </Card>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <Card title={t("topPages")}>
                  <BarList
                    rows={stats.pages.map((page) => ({
                      key: page.path,
                      label: pageName(page.path),
                      hint: page.path,
                      value: page.views,
                      extra: t("peopleCount", { count: page.visitors }),
                    }))}
                    color="#0D8BFF"
                    locale={locale}
                  />
                </Card>
                <Card title={t("hours")}>
                  <HourChart hours={stats.hours} locale={locale} />
                </Card>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-3">
                <Card title={t("flows")} icon={Route} className="lg:col-span-2">
                  {stats.flows.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t("flowsEmpty")}</p>
                  ) : (
                    <FlowList flows={stats.flows} pageName={pageName} locale={locale} />
                  )}
                </Card>
                <Card title={t("entries")}>
                  <BarList
                    rows={stats.entries.map((entry) => ({
                      key: entry.path,
                      label: pageName(entry.path),
                      hint: entry.path,
                      value: entry.count,
                    }))}
                    color="#7A00FF"
                    locale={locale}
                  />
                </Card>
              </div>

              <Card title={t("people")} className="mt-4">
                <div className="-mx-4 overflow-x-auto sm:mx-0">
                  <table className="w-full min-w-[36rem] text-left text-sm">
                    <thead>
                      <tr className="text-xs text-muted-foreground">
                        <th className="px-4 py-2 font-medium sm:px-2">{t("who")}</th>
                        <th className="px-2 py-2 font-medium">{t("kpiViews")}</th>
                        <th className="px-2 py-2 font-medium">{t("lastSeen")}</th>
                        <th className="px-2 py-2 font-medium">{t("where")}</th>
                        <th className="px-2 py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {stats.users.map((person) => {
                        const share = stats.users[0]?.views ? person.views / stats.users[0].views : 0;
                        return (
                          <tr key={person.id} className="hover:bg-[#F7F9FC]">
                            <td className="max-w-[16rem] px-4 py-2.5 sm:px-2">
                              <p className="truncate font-semibold text-[#0B184D]">{person.name || t("guest")}</p>
                              {person.email ? <p className="truncate text-xs text-muted-foreground">{person.email}</p> : null}
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="flex items-center gap-2">
                                <span className="w-8 text-right tabular-nums font-semibold text-[#0B184D]">{num(person.views)}</span>
                                <span className="h-1.5 w-20 overflow-hidden rounded-full bg-[#EEF2F7]">
                                  <span className="block h-full rounded-full bg-[#FF2D7A]" style={{ width: `${Math.max(4, share * 100)}%` }} />
                                </span>
                              </div>
                            </td>
                            <td className="px-2 py-2.5 text-xs text-muted-foreground">{formatWhen(person.lastSeen, locale)}</td>
                            <td className="px-2 py-2.5 text-xs text-[#0B184D]">{pageName(person.lastPath)}</td>
                            <td className="px-2 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => void openJourney(person.id, person.name)}
                                className="inline-flex items-center gap-1 rounded-full bg-[#E7F3FF] px-3 py-1 text-xs font-semibold text-[#0D8BFF] hover:bg-[#0D8BFF] hover:text-white"
                              >
                                <Route className="size-3.5" aria-hidden />
                                {t("journey")}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}

          <Card title={t("recent")} className="mt-4">
            {events === null || events.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("empty")}</p>
            ) : (
              <ul className="-mx-4 max-h-[28rem] divide-y divide-border overflow-y-auto sm:mx-0">
                {events.map((event) => {
                  const actor = event.userId || event.visitor || "";
                  return (
                    <li key={event.id} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[9rem_1fr_7rem_1fr] sm:items-center sm:gap-3 sm:px-2">
                      <time className="text-xs text-muted-foreground" dateTime={event.createdAt}>
                        {formatWhen(event.createdAt, locale)}
                      </time>
                      {actor ? (
                        <button
                          type="button"
                          onClick={() => void openJourney(actor, event.name)}
                          className="min-w-0 truncate text-left text-sm font-semibold text-[#0B184D] hover:text-[#0D8BFF]"
                        >
                          {event.name || t("guest")}
                        </button>
                      ) : (
                        <p className="min-w-0 truncate text-sm font-semibold text-[#0B184D]">{event.name || t("guest")}</p>
                      )}
                      <p className="text-xs">
                        <ActionPill action={event.action} label={label(t, event.action)} />
                      </p>
                      <p className="min-w-0 truncate text-sm text-muted-foreground">
                        {event.action === "page" ? pageName(event.path) : ""}
                        <span className="ml-2 font-mono text-[11px] text-muted-foreground/80">{event.path}</span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {journey ? (
        <JourneyDrawer
          journey={journey}
          title={t("journeyTitle")}
          empty={t("journeyEmpty")}
          closeLabel={t("close")}
          guest={t("guest")}
          pageName={pageName}
          actionLabel={(action) => label(t, action)}
          locale={locale}
          onClose={() => setJourney(null)}
        />
      ) : null}
    </div>
  );
}

function Kpi({
  icon: Icon,
  label: text,
  value,
  tone,
}: {
  icon: typeof Eye;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
      <span className="grid size-9 place-items-center rounded-xl" style={{ backgroundColor: `${tone}14`, color: tone }}>
        <Icon className="size-4.5" aria-hidden />
      </span>
      <p className="mt-3 text-2xl font-bold tabular-nums text-[#0B184D]">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{text}</p>
    </div>
  );
}

function Card({
  title,
  icon: Icon,
  className = "",
  children,
}: {
  title: string;
  icon?: typeof Eye;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5 ${className}`}>
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#0B184D]">
        {Icon ? <Icon className="size-4 text-[#0D8BFF]" aria-hidden /> : null}
        {title}
      </h2>
      {children}
    </section>
  );
}

function TrendChart({
  daily,
  locale,
  viewsLabel,
  visitorsLabel,
}: {
  daily: Stats["daily"];
  locale: string;
  viewsLabel: string;
  visitorsLabel: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = 220;
  const left = 36;
  const bottom = 24;
  const top = 12;
  const plotW = W - left - 8;
  const plotH = H - top - bottom;
  const max = Math.max(4, ...daily.map((day) => day.views));
  const step = niceStep(max);
  const ceiling = Math.ceil(max / step) * step;
  const x = (index: number) => left + (daily.length === 1 ? plotW / 2 : (index / (daily.length - 1)) * plotW);
  const y = (value: number) => top + plotH - (value / ceiling) * plotH;
  const line = (key: "views" | "visitors") => daily.map((day, index) => `${index ? "L" : "M"}${x(index)},${y(day[key])}`).join(" ");
  const area = `${line("views")} L${x(daily.length - 1)},${top + plotH} L${x(0)},${top + plotH} Z`;
  const ticks = Array.from({ length: Math.round(ceiling / step) + 1 }, (_, index) => index * step);
  const labelEvery = Math.max(1, Math.ceil(daily.length / 7));
  const day = (iso: string) =>
    new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", { month: "short", day: "numeric" }).format(new Date(`${iso}T00:00:00`));
  const active = hover === null ? null : daily[hover];

  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-[#0D8BFF]" />
          {viewsLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-[#FF2D7A]" />
          {visitorsLabel}
        </span>
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" onMouseLeave={() => setHover(null)}>
          <defs>
            <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#0D8BFF" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#0D8BFF" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={left} x2={W - 8} y1={y(tick)} y2={y(tick)} stroke="#EEF2F7" />
              <text x={left - 6} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="#94A3B8">
                {formatNumber(tick, locale)}
              </text>
            </g>
          ))}
          {daily.map((entry, index) =>
            index % labelEvery === 0 || index === daily.length - 1 ? (
              <text
                key={entry.date}
                x={x(index)}
                y={H - 6}
                textAnchor={daily.length > 1 && index === daily.length - 1 ? "end" : daily.length > 1 && index === 0 ? "start" : "middle"}
                fontSize="11"
                fill="#94A3B8"
              >
                {day(entry.date)}
              </text>
            ) : null,
          )}
          <path d={area} fill="url(#trend-fill)" />
          <path d={line("views")} fill="none" stroke="#0D8BFF" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          <path d={line("visitors")} fill="none" stroke="#FF2D7A" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
          {daily.length === 1 ? (
            <g>
              <line x1={x(0)} x2={x(0)} y1={y(daily[0].views)} y2={top + plotH} stroke="#0D8BFF" strokeWidth="18" strokeOpacity="0.25" />
              <circle cx={x(0)} cy={y(daily[0].views)} r="6" fill="#0D8BFF" />
              <circle cx={x(0)} cy={y(daily[0].visitors)} r="5" fill="#FF2D7A" />
            </g>
          ) : null}
          {hover !== null ? (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={top} y2={top + plotH} stroke="#0B184D" strokeOpacity="0.2" />
              <circle cx={x(hover)} cy={y(daily[hover].views)} r="4.5" fill="#fff" stroke="#0D8BFF" strokeWidth="2.5" />
              <circle cx={x(hover)} cy={y(daily[hover].visitors)} r="4" fill="#fff" stroke="#FF2D7A" strokeWidth="2" />
            </g>
          ) : null}
          {daily.map((entry, index) => {
            const half = daily.length === 1 ? plotW / 2 : plotW / (daily.length - 1) / 2;
            return (
              <rect
                key={entry.date}
                x={x(index) - half}
                y={top}
                width={half * 2}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(index)}
                onTouchStart={() => setHover(index)}
              />
            );
          })}
        </svg>
        {active && hover !== null ? (
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-[#0B184D] px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
            style={{ left: `${Math.min(88, Math.max(12, (x(hover) / W) * 100))}%` }}
          >
            <p className="font-semibold">{day(active.date)}</p>
            <p>
              {viewsLabel}: {formatNumber(active.views, locale)} · {visitorsLabel}: {formatNumber(active.visitors, locale)}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function HourChart({ hours, locale }: { hours: number[]; locale: string }) {
  const max = Math.max(1, ...hours);
  const peak = hours.indexOf(Math.max(...hours));
  return (
    <div>
      <div className="flex h-44 items-end gap-[3px]">
        {hours.map((count, hour) => (
          <div key={hour} className="group relative flex h-full flex-1 items-end">
            <div
              className={`w-full rounded-t-md transition-colors ${hour === peak && count > 0 ? "bg-[#FF2D7A]" : "bg-[#0D8BFF]/70 group-hover:bg-[#0D8BFF]"}`}
              style={{ height: `${Math.max(count ? 4 : 1.5, (count / max) * 100)}%` }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 hidden -translate-x-1/2 rounded bg-[#0B184D] px-1.5 py-0.5 text-[10px] whitespace-nowrap text-white group-hover:block">
              {localizeDigits(`${String(hour).padStart(2, "0")}:00`, locale)} · {formatNumber(count, locale)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
        {[0, 6, 12, 18, 23].map((hour) => (
          <span key={hour}>{formatNumber(hour, locale)}</span>
        ))}
      </div>
    </div>
  );
}

function BarList({
  rows,
  color,
  locale,
}: {
  rows: Array<{ key: string; label: string; hint?: string; value: number; extra?: string }>;
  color: string;
  locale: string;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-medium text-[#0B184D]">{row.label}</span>
              {row.hint && row.hint !== row.label ? (
                <span className="ml-2 font-mono text-[11px] text-muted-foreground">{row.hint}</span>
              ) : null}
            </span>
            <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
              {row.extra ? <span className="mr-2">{row.extra}</span> : null}
              <span className="font-semibold text-[#0B184D]">{formatNumber(row.value, locale)}</span>
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#EEF2F7]">
            <div className="h-full rounded-full" style={{ width: `${Math.max(3, (row.value / max) * 100)}%`, backgroundColor: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function FlowList({
  flows,
  pageName,
  locale,
}: {
  flows: Stats["flows"];
  pageName: (path: string) => string;
  locale: string;
}) {
  const max = Math.max(1, ...flows.map((flow) => flow.count));
  return (
    <ul className="space-y-2">
      {flows.map((flow) => (
        <li key={`${flow.from}>${flow.to}`} className="relative overflow-hidden rounded-xl border border-border">
          <span
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#7A00FF]/12 to-[#0D8BFF]/12"
            style={{ width: `${Math.max(6, (flow.count / max) * 100)}%` }}
          />
          <span className="relative flex items-center gap-2 px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium text-[#0B184D]">{pageName(flow.from)}</span>
            <ArrowRight className="size-4 shrink-0 text-[#7A00FF]" aria-hidden />
            <span className="min-w-0 flex-1 truncate font-medium text-[#0B184D]">{pageName(flow.to)}</span>
            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-semibold tabular-nums text-[#0B184D] shadow-sm">
              {formatNumber(flow.count, locale)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Donut({ parts, locale }: { parts: Array<{ label: string; value: number; color: string }>; locale: string }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0) || 1;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const segments = parts.reduce<Array<{ label: string; value: number; color: string; length: number; offset: number }>>(
    (list, part) => {
      const offset = list.length ? list[list.length - 1].offset + list[list.length - 1].length : 0;
      list.push({ ...part, length: (part.value / total) * circumference, offset });
      return list;
    },
    [],
  );
  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 100 100" className="size-28 shrink-0 -rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#EEF2F7" strokeWidth="14" />
        {segments.map((segment) => (
          <circle
            key={segment.label}
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={segment.color}
            strokeWidth="14"
            strokeDasharray={`${segment.length} ${circumference - segment.length}`}
            strokeDashoffset={-segment.offset}
          />
        ))}
      </svg>
      <ul className="min-w-0 space-y-1.5 text-sm">
        {parts.map((part) => (
          <li key={part.label} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
            <span className="text-[#0B184D]">{part.label}</span>
            <span className="tabular-nums text-muted-foreground">{formatNumber(Math.round((part.value / total) * 100), locale)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SplitBar({ parts, locale }: { parts: Array<{ label: string; value: number; color: string }>; locale: string }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0) || 1;
  return (
    <div className="mt-2">
      <div className="flex h-3 overflow-hidden rounded-full bg-[#EEF2F7]">
        {parts.map((part) => (
          <span key={part.label} style={{ width: `${(part.value / total) * 100}%`, backgroundColor: part.color }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {parts.map((part) => (
          <span key={part.label} className="inline-flex items-center gap-1.5 text-[#0B184D]">
            <span className="size-2 rounded-full" style={{ backgroundColor: part.color }} />
            {part.label}
            <span className="text-muted-foreground">{formatNumber(Math.round((part.value / total) * 100), locale)}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function JourneyDrawer({
  journey,
  title,
  empty,
  closeLabel,
  guest,
  pageName,
  actionLabel,
  locale,
  onClose,
}: {
  journey: Journey;
  title: string;
  empty: string;
  closeLabel: string;
  guest: string;
  pageName: (path: string) => string;
  actionLabel: (action: string) => string;
  locale: string;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const steps = useMemo(() => {
    const list = journey.events ?? [];
    return list.map((event, index) => {
      const previous = list[index - 1];
      const gap = previous ? new Date(event.createdAt).getTime() - new Date(previous.createdAt).getTime() : Infinity;
      return { event, newVisit: gap > 30 * 60 * 1000 };
    });
  }, [journey.events]);

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-[#0B184D]/30" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="flex-1 cursor-default" aria-label={closeLabel} onClick={onClose} />
      <aside className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-[#0D8BFF] uppercase">{title}</p>
            <p className="truncate text-lg font-bold text-[#0B184D]">{journey.name || guest}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e4e6eb] text-[#0B184D]"
            aria-label={closeLabel}
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {journey.events === null ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="h-10 animate-pulse rounded-lg bg-[#EEF2F7]" />
              ))}
            </div>
          ) : steps.length === 0 ? (
            <p className="text-sm text-muted-foreground">{empty}</p>
          ) : (
            <ol className="relative">
              {steps.map(({ event, newVisit }, index) => (
                <li key={event.id}>
                  {newVisit ? (
                    <p className={`mb-2 text-xs font-semibold text-muted-foreground ${index ? "mt-4" : ""}`}>
                      {formatDay(event.createdAt, locale)}
                    </p>
                  ) : null}
                  <div className="relative flex gap-3 pb-3">
                    <span className="relative flex w-3 shrink-0 justify-center">
                      <span
                        className={`mt-1.5 size-3 rounded-full border-2 border-white shadow ${
                          event.action === "page" ? "bg-[#0D8BFF]" : event.action === "login" ? "bg-emerald-500" : "bg-[#FF2D7A]"
                        }`}
                      />
                      {steps[index + 1] && !steps[index + 1].newVisit ? (
                        <span className="absolute top-4 bottom-0 w-px bg-[#D7E3F4]" />
                      ) : null}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#0B184D]">
                        {event.action === "page" ? pageName(event.path) : actionLabel(event.action)}
                      </p>
                      <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                        <time dateTime={event.createdAt}>{formatTime(event.createdAt, locale)}</time>
                        {event.action === "page" ? <span className="font-mono">{event.path}</span> : null}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </aside>
    </div>
  );
}

function ActionPill({ action, label: text }: { action: string; label: string }) {
  const tone =
    action === "login"
      ? "bg-emerald-50 text-emerald-700"
      : action === "logout"
        ? "bg-[#FF2D7A]/10 text-[#C2185B]"
        : "bg-[#E7F3FF] text-[#0D8BFF]";
  return <span className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${tone}`}>{text}</span>;
}

function DashboardSkeleton() {
  return (
    <div className="mt-6 space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-2xl bg-[#EEF2F7]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-2xl bg-[#EEF2F7] lg:col-span-2" />
        <div className="h-72 animate-pulse rounded-2xl bg-[#EEF2F7]" />
      </div>
    </div>
  );
}

function niceStep(max: number) {
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const unit = rough / power;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * power;
}

function label(t: (key: "page" | "login" | "logout") => string, action: string) {
  if (action === "login" || action === "logout" || action === "page") return t(action);
  return action;
}

function formatWhen(iso: string, locale: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

function formatTime(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Dhaka",
  }).format(new Date(iso));
}

function formatDay(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Dhaka",
  }).format(new Date(iso));
}
