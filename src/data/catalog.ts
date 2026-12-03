export type Role =
  | "vocalist"
  | "guitarist"
  | "percussion"
  | "flute"
  | "producer"
  | "lyricist";

export type Gender = "female" | "male";

export type Musician = {
  id: string;
  /** musician is the hireable player. agency books a full stage. member is a normal account. */
  accountKind?: "musician" | "agency" | "member" | "group";
  /** Set when this profile is a group or agency page owned by someone. */
  ownerId?: string;
  memberIds?: string[];
  /** People asked to join who have not answered yet. */
  invitedIds?: string[];
  name: string;
  nameBn: string;
  avatarUrl?: string;
  coverUrl?: string;
  coverPositionY?: number;
  phone?: string;
  bkashNumber?: string;
  twitterUrl?: string;
  facebookUrl?: string;
  spotifyUrl?: string;
  youtubeChannelUrl?: string;
  isPrivate?: boolean;
  city: string;
  cityBn: string;
  cityTerms: string[];
  roles: Role[];
  gender?: Gender;
  instruments: string[];
  instrumentsBn: string[];
  genres: string[];
  genresBn: string[];
  genreTerms: string[];
  languages: string[];
  languagesBn: string[];
  languageTerms: string[];
  bio: string;
  bioBn: string;
  priceFromBdt?: number;
  turnaroundDays?: number;
  years?: number;
  openToWork: boolean;
  vocalRange?: string;
  vocalRangeBn?: string;
  rangeTerms?: string[];
  daw?: string;
  dawTerms?: string[];
  mood: string[];
  moodBn: string[];
  moodTerms: string[];
  followers: number;
  rating: number;
  ratingCount: number;
  /** True only after a camera selfie was saved as the profile photo. */
  selfieVerified?: boolean;
};

export function pick(locale: string, bangla: string, english: string) {
  return locale === "bn" ? bangla : english;
}
