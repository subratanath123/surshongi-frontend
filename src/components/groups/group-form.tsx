"use client";

import { FormEvent, ReactNode, useState } from "react";
import { Building2, Camera, Loader2, Trash2, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { MediaDrop } from "@/components/media/media-drop";
import { UserAvatar } from "@/components/profile/user-avatar";
import { ChipInput } from "@/components/register/register-form";
import { SessionSpinner } from "@/components/ui/session-spinner";
import { Link, useRouter } from "@/i18n/navigation";
import { setActingAs, useActingAs } from "@/lib/acting-as";
import { mutateCommunity, uploadAudioFile, UploadError, useCommunityStore, useCurrentUser } from "@/lib/community-store";
import type { DbUser } from "@/lib/db-types";

type Kind = "group" | "agency";

const inputClass =
  "h-11 w-full rounded-lg border bg-white px-4 text-sm outline-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-[#0D8BFF] focus-visible:ring-2 focus-visible:ring-[#0D8BFF]/25";

const suggestions = {
  en: {
    groupSkills: ["Vocals", "Guitar", "Bass", "Drums", "Keyboard", "Tabla", "Flute", "Violin", "Dhol"],
    groupStyles: ["Folk", "Baul", "Rock", "Pop", "Rabindra Sangeet", "Nazrul Geeti", "Fusion", "Classical"],
    agencySkills: ["Full band", "Sound system", "Stage lights", "Singers", "Dancers", "MC", "Decoration"],
    agencyStyles: ["Wedding", "Corporate", "Concert", "Folk night", "Birthday"],
  },
  bn: {
    groupSkills: ["কণ্ঠ", "গিটার", "বেজ", "ড্রামস", "কিবোর্ড", "তবলা", "বাঁশি", "বেহালা", "ঢোল"],
    groupStyles: ["লোকগীতি", "বাউল", "রক", "পপ", "রবীন্দ্রসংগীত", "নজরুলগীতি", "ফিউশন", "ক্লাসিক্যাল"],
    agencySkills: ["ফুল ব্যান্ড", "সাউন্ড সিস্টেম", "স্টেজ লাইট", "কণ্ঠশিল্পী", "নৃত্য", "উপস্থাপক", "সাজসজ্জা"],
    agencyStyles: ["বিয়ে", "কর্পোরেট", "কনসার্ট", "লোকসন্ধ্যা", "জন্মদিন"],
  },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-[#0B184D]">{title}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  error,
  htmlFor,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-[#0B184D]">
        {label}
        {required ? (
          <span className="ml-0.5 text-destructive" aria-hidden>
            *
          </span>
        ) : null}
      </label>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <div className="mt-1.5">{children}</div>
      {error ? <p className="mt-1 text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  );
}

function GroupFormBody({ group }: { group?: DbUser }) {
  const t = useTranslations("Collective");
  const locale = useLocale();
  const router = useRouter();
  const me = useCurrentUser();
  const actingAs = useActingAs();
  const [kind, setKind] = useState<Kind>(group?.accountKind === "agency" ? "agency" : "group");
  const [avatarUrl, setAvatarUrl] = useState(group?.avatarUrl ?? "");
  const [coverUrl, setCoverUrl] = useState(group?.coverUrl ?? "");
  const [name, setName] = useState(group?.name ?? "");
  const [city, setCity] = useState(group?.city ?? "");
  const [bio, setBio] = useState(group?.bio ?? "");
  const [skills, setSkills] = useState<string[]>(group?.instruments ?? []);
  const [styles, setStyles] = useState<string[]>(group?.genres ?? []);
  const [price, setPrice] = useState(group?.priceFromBdt ? String(group.priceFromBdt) : "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const upload = useTranslations("Upload");

  const lists = suggestions[locale === "bn" ? "bn" : "en"];
  const agency = kind === "agency";
  const errors = {
    avatar: avatarUrl ? "" : t("errPicture"),
    name: name.trim() ? "" : t("errName"),
    city: city.trim() ? "" : t("errCity"),
    bio: bio.trim().length >= 30 ? "" : t("errAbout"),
    skills: skills.length ? "" : t("errSkills"),
    styles: styles.length ? "" : t("errSkills"),
  };
  const shown = (key: keyof typeof errors) => (showErrors ? errors[key] : "");
  const busy = saving || uploadingAvatar || uploadingCover;

  async function pickAvatar(file: File | undefined) {
    if (!file) return;
    setUploadingAvatar(true);
    setAvatarError("");
    try {
      setAvatarUrl((await uploadAudioFile(file)).url);
    } catch (err) {
      setAvatarError(err instanceof UploadError && err.tooLarge ? upload("tooLarge") : upload("photoFailed"));
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (Object.values(errors).some(Boolean)) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await mutateCommunity<{ groupId?: string; error?: string }>({
        action: group ? "updateGroup" : "createGroup",
        groupId: group?.id,
        kind,
        name: name.trim(),
        city: city.trim(),
        bio: bio.trim(),
        instruments: skills,
        genres: styles,
        priceFromBdt: Number(price.replace(/[^\d]/g, "")) || undefined,
        avatarUrl,
        coverUrl: coverUrl || undefined,
      });
      if (result.error) throw new Error(result.error);
      const id = group?.id ?? result.groupId;
      if (!id) return;
      if (!group) setActingAs(id);
      router.push(`/u/${id}`);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "…");
      setSaving(false);
    }
  }

  async function remove() {
    if (!group) return;
    setSaving(true);
    setError("");
    try {
      const result = await mutateCommunity<{ error?: string }>({ action: "deleteGroup", groupId: group.id });
      if (result.error) throw new Error(result.error);
      if (actingAs === group.id) setActingAs(null);
      router.push(me ? `/u/${me.id}` : "/");
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "…");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="mt-6 space-y-4">
      <Section title={t("sectionType")}>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              { value: "group", icon: Users, title: t("groupCardTitle"), body: t("groupCardBody") },
              { value: "agency", icon: Building2, title: t("agencyCardTitle"), body: t("agencyCardBody") },
            ] as const
          ).map((option) => {
            const on = kind === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={on}
                onClick={() => setKind(option.value)}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                  on ? "border-[#0D8BFF] bg-[#E7F3FF]" : "border-border bg-white hover:bg-[#f7f8fa]"
                }`}
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${on ? "bg-[#0D8BFF] text-white" : "bg-[#f0f2f5] text-[#0B184D]"}`}>
                  <option.icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-[#0B184D]">{option.title}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{option.body}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title={t("sectionPhotos")}>
        <Field label={t("picture")} hint={t("pictureHint")} error={avatarError || shown("avatar")} required>
          <div className="flex items-center gap-4">
            <span className="relative">
              <UserAvatar src={avatarUrl || undefined} name={name || "?"} className="size-20" textClassName="text-2xl" />
              {uploadingAvatar ? (
                <span className="absolute inset-0 grid place-items-center rounded-full bg-white/70">
                  <Loader2 className="size-5 animate-spin text-[#0D8BFF]" aria-hidden />
                </span>
              ) : null}
            </span>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#e4e6eb] px-4 text-sm font-semibold text-[#0B184D] hover:bg-[#d8dadf]">
              <Camera className="size-4" aria-hidden />
              {avatarUrl ? t("pictureChange") : t("pictureButton")}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={uploadingAvatar}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  void pickAvatar(file);
                }}
              />
            </label>
          </div>
        </Field>
        <Field label={t("cover")} hint={t("coverHint")}>
          <MediaDrop kind="image" value={coverUrl} onChange={setCoverUrl} onBusy={setUploadingCover} />
        </Field>
      </Section>

      <Section title={t("sectionBasics")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("name")} error={shown("name")} htmlFor="group-name" required>
            <input id="group-name" value={name} onChange={(event) => setName(event.target.value)} placeholder={t("namePlaceholder")} maxLength={80} className={`${inputClass} ${shown("name") ? "border-destructive/70" : "border-border"}`} />
          </Field>
          <Field label={t("city")} error={shown("city")} htmlFor="group-city" required>
            <input id="group-city" value={city} onChange={(event) => setCity(event.target.value)} placeholder={t("cityPlaceholder")} maxLength={60} className={`${inputClass} ${shown("city") ? "border-destructive/70" : "border-border"}`} />
          </Field>
        </div>
        <Field label={agency ? t("aboutAgency") : t("aboutGroup")} error={shown("bio")} htmlFor="group-bio" required>
          <textarea
            id="group-bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            placeholder={t("aboutPlaceholder")}
            rows={5}
            maxLength={2000}
            className={`w-full rounded-lg border bg-white px-4 py-3 text-sm outline-none focus-visible:border-[#0D8BFF] focus-visible:ring-2 focus-visible:ring-[#0D8BFF]/25 ${shown("bio") ? "border-destructive/70" : "border-border"}`}
          />
          <p className="mt-1 text-xs text-muted-foreground">{t("aboutCount", { count: bio.trim().length })}</p>
        </Field>
      </Section>

      <Section title={t("sectionSkills")}>
        <Field label={agency ? t("skillsAgency") : t("skillsGroup")} error={shown("skills")} htmlFor="group-skills" required>
          <ChipInput id="group-skills" values={skills} onChange={setSkills} suggestions={agency ? lists.agencySkills : lists.groupSkills} placeholder={t("chipHint")} invalid={Boolean(shown("skills"))} />
        </Field>
        <Field label={agency ? t("stylesAgency") : t("stylesGroup")} error={shown("styles")} htmlFor="group-styles" required>
          <ChipInput id="group-styles" values={styles} onChange={setStyles} suggestions={agency ? lists.agencyStyles : lists.groupStyles} placeholder={t("chipHint")} invalid={Boolean(shown("styles"))} />
        </Field>
        <Field label={t("price")} hint={t("priceHint")} htmlFor="group-price">
          <input id="group-price" inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value.replace(/[^\d]/g, ""))} placeholder="5000" className={`${inputClass} border-border sm:max-w-60`} />
        </Field>
      </Section>

      {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link href={group ? `/u/${group.id}` : "/"} className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-semibold text-muted-foreground hover:bg-[#f0f2f5]">
          {t("cancel")}
        </Link>
        <button type="submit" disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0D8BFF] px-6 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {group ? t("saveChanges") : t("save")}
        </button>
      </div>

      {group ? (
        <section className="rounded-xl border border-destructive/30 bg-white p-5">
          <h2 className="text-base font-bold text-destructive">{t("dangerTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("dangerBody")}</p>
          {confirming ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-destructive">{t("deleteConfirm")}</span>
              <button type="button" disabled={saving} onClick={() => void remove()} className="h-9 rounded-lg bg-destructive px-4 font-semibold text-white disabled:opacity-60">
                {t("deleteYes")}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="h-9 rounded-lg px-3 font-semibold text-muted-foreground">
                {t("cancel")}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/40 px-4 text-sm font-semibold text-destructive hover:bg-destructive/5">
              <Trash2 className="size-4" aria-hidden />
              {t("delete")}
            </button>
          )}
        </section>
      ) : null}
    </form>
  );
}

export function GroupForm({ groupId }: { groupId?: string }) {
  const t = useTranslations("Collective");
  const { db, hydrated } = useCommunityStore();
  const me = useCurrentUser();
  const group = groupId ? db.users.find((person) => person.id === groupId && person.ownerId) : undefined;

  let body: ReactNode;
  if (!hydrated) {
    body = (
      <div className="mt-6 grid h-48 place-items-center rounded-xl border border-border bg-white">
        <SessionSpinner className="size-7" />
      </div>
    );
  } else if (!me) {
    body = (
      <div className="mt-6 rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
        <p>{t("signInFirst")}</p>
        <Link href="/register" className="mt-3 inline-flex h-10 items-center rounded-lg bg-[#0D8BFF] px-4 font-semibold text-white">
          {t("signIn")}
        </Link>
      </div>
    );
  } else if (groupId && (!group || group.ownerId !== me.id)) {
    body = <p className="mt-6 rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">{t("notOwner")}</p>;
  } else {
    body = <GroupFormBody key={group?.id ?? "new"} group={group} />;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 pb-28 sm:px-5">
      <h1 className="font-display text-3xl sm:text-4xl">{group ? t("editTitle", { name: group.name }) : t("newTitle")}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{group ? t("editLead") : t("newLead")}</p>
      {body}
    </div>
  );
}
