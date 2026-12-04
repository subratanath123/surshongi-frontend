import type { Musician, Role } from "@/data/catalog";

export type ShowcaseItem = {
  id: string;
  musicianId: string;
  kind: "youtube" | "audio";
  title: string;
  titleBn: string;
  youtubeId?: string;
  audioSrc?: string;
  duration: string;
  createdAt: string;
};

export type PostCategory = "work" | "offering" | "collab" | "gear";
export type GearListing = "sell" | "buy";

export type CommunityPost = {
  id: string;
  musicianId: string;
  category: PostCategory;
  title: string;
  titleBn: string;
  text: string;
  textBn: string;
  roleTag: Role;
  /** Set when category is gear: the author is selling or looking to buy an instrument. */
  listing?: GearListing;
  imageUrl?: string;
  priceBdt?: number;
  youtubeId?: string;
  audioSrc?: string;
  postedBy?: string;
  loves: number;
  lovedBy: string[];
  createdAt: string;
};

export type MediaAttachmentKind = "audio" | "video";

export type ChatMessage = {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  attachmentUrl?: string;
  attachmentKind?: MediaAttachmentKind;
  attachmentName?: string;
  /** Community post this message is about. */
  postId?: string;
  createdAt: string;
  readAt?: string;
  emailNotifiedAt?: string;
};

export type OrderStatus = "active" | "delivered" | "completed";

/** Buyer submits a bKash TrxID. It is checked only after the seller confirms that same ID. */
export type PaymentCheckStatus = "none" | "submitted" | "confirmed" | "disputed";

export type ServiceOrder = {
  id: string;
  buyerId: string;
  musicianId: string;
  title: string;
  description: string;
  priceBdt: number;
  deliveryDays: number;
  status: OrderStatus;
  bkashTrxId?: string;
  paymentStatus: PaymentCheckStatus;
  paymentSubmittedAt?: string;
  paymentConfirmedAt?: string;
  paymentDisputeNote?: string;
  attachmentUrl?: string;
  attachmentKind?: MediaAttachmentKind;
  attachmentName?: string;
  deliveryNote?: string;
  deliveryAttachmentUrl?: string;
  deliveryAttachmentKind?: MediaAttachmentKind;
  deliveryAttachmentName?: string;
  createdAt: string;
  deliveredAt?: string;
  completedAt?: string;
};

export type OrderReview = {
  id: string;
  orderId: string;
  buyerId: string;
  musicianId: string;
  rating: number;
  comment: string;
  orderTitle: string;
  priceBdt: number;
  createdAt: string;
};

export type DbUser = Musician & {
  email?: string;
  googleSub?: string;
  avatarUrl?: string;
  coverUrl?: string;
  coverPositionY?: number;
  phone?: string;
  bkashNumber?: string;
  isPrivate?: boolean;
  profileCompleted: boolean;
  /** Only sent for the signed-in person's own record. */
  isAdmin?: boolean;
  /** Skills and genres this person wants at the top of the feed. */
  feedPreferences?: string[];
};

export type LiveEvent = {
  id: string;
  hostId: string;
  title: string;
  text: string;
  placeName: string;
  coverUrl?: string;
  imageUrls?: string[];
  lat: number;
  lng: number;
  startsAt: string;
  createdAt: string;
  distanceKm?: number;
  host?: EventPerson;
  goingIds?: string[];
  interestedIds?: string[];
  notGoingIds?: string[];
  reactions?: { userId: string; type: EventReaction }[];
  comments?: EventComment[];
  /** Short profiles for the host, commenters, and the first people going. */
  people?: Record<string, EventPerson>;
};

export type EventPerson = { id: string; name: string; nameBn?: string; avatarUrl?: string; accountKind?: string };

export type EventReaction = "like" | "love" | "haha" | "wow" | "sad" | "angry";

export type EventRsvp = "going" | "interested" | "notGoing";

export type EventComment = { id: string; eventId: string; userId: string; text: string; createdAt: string };

export type CommunityDatabase = {
  users: DbUser[];
  collections: ShowcaseItem[];
  posts: CommunityPost[];
  follows: Record<string, string[]>;
  ratings: Record<string, Record<string, number>>;
  messages: ChatMessage[];
  orders: ServiceOrder[];
  reviews: OrderReview[];
  /** Only the signed-in person's own notices. */
  notifications?: AppNotice[];
};

export type AppNotice = {
  id: string;
  userId: string;
  kind: "follow" | "love" | "inviteAccepted" | "eventGoing" | "eventComment";
  actorId: string;
  targetId: string;
  createdAt: string;
  read: boolean;
};
