"use client";

import { FormEvent, useState } from "react";
import { Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { setActingAs, useActingAs } from "@/lib/acting-as";
import { mutateCommunity, useCommunityStore, useCurrentUser } from "@/lib/community-store";

export function GroupMenu({ onDone }: { onDone: () => void }) {
  const t = useTranslations("Collective");
  const user = useCurrentUser();
  const actingAs = useActingAs();
  const { db } = useCommunityStore();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"group" | "agency">("group");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!user) return null;
  const mine = db.users.filter(
    (person) => person.ownerId === user.id || person.memberIds?.includes(user.id),
  );
  const acting = mine.find((person) => person.id === actingAs);

  async function create(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await mutateCommunity<{ groupId?: string; error?: string }>({
        action: "createGroup",
        kind,
        name: name.trim(),
        city: city.trim(),
        bio: bio.trim(),
      });
      if (result.error) throw new Error(result.error);
      if (result.groupId) setActingAs(result.groupId);
      setOpen(false);
      setName("");
      setCity("");
      setBio("");
      onDone();
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "…");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-1 border-t border-border pt-2">
      {acting ? (
        <p className="px-2 pb-1 text-xs text-muted-foreground">
          {t("postingAs")} {acting.name}. {t("noChat")}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => {
          setActingAs(null);
          onDone();
        }}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm font-semibold text-[#0B184D] hover:bg-[#f0f2f5]"
      >
        {t("myProfile")}
      </button>
      {mine.map((group) => (
        <div key={group.id} className="flex items-center gap-1">
          <Link href={`/u/${group.id}`} onClick={onDone} className="min-w-0 flex-1 truncate rounded-xl px-2 py-2 text-sm font-semibold text-[#0B184D] hover:bg-[#f0f2f5]">
            {group.name}
          </Link>
          <button
            type="button"
            onClick={() => {
              setActingAs(group.id);
              onDone();
            }}
            className="rounded-full px-2 py-1 text-xs font-semibold text-[#0D8BFF]"
          >
            {t("switch")}
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm font-semibold text-[#0D8BFF] hover:bg-[#f0f2f5]"
      >
        <Users className="size-4" aria-hidden />
        {t("create")}
      </button>
      {open ? (
        <form onSubmit={(event) => void create(event)} className="space-y-2 px-2 py-2">
          <p className="text-sm font-bold text-[#0B184D]">{t("createTitle")}</p>
          <div className="flex gap-2">
            {(["group", "agency"] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => setKind(choice)}
                className={kind === choice ? "rounded-full bg-[#0B184D] px-3 py-1 text-xs text-white" : "rounded-full border border-border px-3 py-1 text-xs"}
              >
                {choice === "group" ? t("kindGroup") : t("kindAgency")}
              </button>
            ))}
          </div>
          <input required value={name} onChange={(event) => setName(event.target.value)} placeholder={t("name")} className="h-10 w-full rounded-lg border border-border px-3 text-sm" />
          <input required value={city} onChange={(event) => setCity(event.target.value)} placeholder={t("city")} className="h-10 w-full rounded-lg border border-border px-3 text-sm" />
          <textarea required minLength={20} value={bio} onChange={(event) => setBio(event.target.value)} placeholder={t("bio")} rows={3} className="w-full rounded-lg border border-border px-3 py-2 text-sm" />
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <button type="submit" disabled={saving} className="h-10 rounded-lg bg-[#0D8BFF] px-3 text-sm font-semibold text-white disabled:opacity-60">
            {saving ? "…" : t("save")}
          </button>
        </form>
      ) : null}
    </div>
  );
}
