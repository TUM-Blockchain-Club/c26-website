/**
 * This year's content, read from the committed CMS snapshot under
 * `content/cms/*.json` (generated from the frozen CMS archive; see
 * `docs/cms-snapshot.md`).
 *
 * Shapes match what the pages and components expect (`AgendaEntry`, `Speaker`,
 * `SideEvent26`, `Sponsor26`), with every referenced image served locally from
 * `public/cms/`.
 */
import type {
  AgendaEntry,
  AgendaEventKey,
  AgendaTrackName,
} from "@/constants/digitalAssetsDayAgenda";
import type { Speaker, ProfilePicture } from "@/components/service/cmsContent";
import type { Sponsor26, Sponsor26Tier } from "@/constants/sponsors26";
import type { LogoBackground } from "@/util/logoTone";
import { bareName } from "@/util/speakerPortraits";

import speakers26Snapshot from "@/content/cms/speakers26.json";
import agenda26Snapshot from "@/content/cms/agenda26.json";
import sideEvents26Snapshot from "@/content/cms/side-events26.json";
import sponsors26Snapshot from "@/content/cms/sponsors26.json";

export type SideEvent26 = {
  id: string;
  title: string;
  /** One line under the title, in the organiser's own framing. */
  tagline: string;
  description: string;
  host: string;
  /** ISO date, so the card can format it and the list can sort. */
  date: string;
  start: string;
  end: string;
  venue: string;
  language: "German" | "English";
  free: boolean;
  /** Short labels, not sentences; four or five read best on the card. */
  topics: string[];
  link: string;
  note?: string;
  /** Square key visual, if the organiser has one. Without it the card draws
   * its own tile rather than borrowing a picture that is not theirs. */
  image?: string;
};

// --------------------------------------------------------------- speakers

type SnapshotSpeaker = {
  documentId: string;
  /** The anchor of the card on /speakers, preserved from the CMS because some
   * hand-made anchors cannot be derived from the name. */
  slug: string | null;
  name: string;
  position: string | null;
  company_name: string | null;
  url: string | null;
  priority: number | null;
  profile_photo?: { url: string; ext?: string } | null;
};

/**
 * Fallback anchor for a speaker without a slug, built the way the hand-made
 * ones were: `c26-`, academic titles dropped, German umlauts written out the
 * German way, accents folded.
 */
export const speakerAnchor = (name: string) =>
  "c26-" +
  name
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/Ä/g, "Ae")
    .replace(/Ö/g, "Oe")
    .replace(/Ü/g, "Ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/^(?:(?:Prof\.|Dr\.(?:-Ing\.)?)\s+)+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const toSpeaker = (s: SnapshotSpeaker, index: number): Speaker => ({
  id: index + 1,
  // Preserve the card's public anchor slug rather than the random CMS documentId.
  documentId: s.slug || speakerAnchor(s.name),
  name: s.name,
  position: s.position ?? "",
  company_name: s.company_name ?? "",
  url: s.url ?? "",
  priority: s.priority ?? index + 1,
  createdAt: "",
  updatedAt: "",
  publishedAt: "",
  profile_photo: s.profile_photo?.url
    ? ({ url: s.profile_photo.url } as ProfilePicture)
    : null,
});

const SPEAKERS: Speaker[] = (
  speakers26Snapshot as unknown as SnapshotSpeaker[]
).map(toSpeaker);

export const getSpeakers = async (): Promise<Speaker[]> => SPEAKERS;

// ----------------------------------------------------------------- agenda

type SnapshotSession = {
  documentId: string;
  sessionId: string | null;
  /** Which of the three parts the session belongs to. */
  event: AgendaEventKey | null;
  title: string | null;
  /** The abstract, plain text. Empty for most sessions, panels included. */
  description?: string | null;
  type: string | null;
  startTime: string;
  /** Missing where the programme gives only a start time. */
  endTime: string | null;
  /** Missing where the programme names no room. */
  room: string | null;
  /** Planned slot whose time is not confirmed yet. */
  timeTba?: boolean | null;
  track: string | null;
  /** The names as the organisers' export spells them, kept for anyone who
   * has no speaker card of their own. */
  speakerNames?: Record<string, string> | null;
  /** The linked speaker records, resolved in position order. */
  speakers?: { name: string }[] | null;
};

/** Only for a session saved before `event` existed: the two conference days
 * have their own dates, anything else is the Hackathon. */
const eventOfDay = (day: string): AgendaEventKey =>
  day === "2026-10-29"
    ? "conference"
    : day === "2026-10-30"
      ? "digital-assets-day"
      : "hackathon";

/**
 * Timestamps are stored as instants, while the agenda shows a wall clock.
 * Both conference days are in CET, so the date and time are read back in
 * Europe/Berlin rather than UTC, where 09:00 would become 08:00.
 */
const berlin = (iso: string) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
};

const toEntry = (s: SnapshotSession): AgendaEntry | null => {
  if (!s.startTime) return null;
  const { day, time } = berlin(s.startTime);
  // The Hackathon gives some entries a start time only; they show it alone.
  const duration = s.endTime
    ? Math.round((Date.parse(s.endTime) - Date.parse(s.startTime)) / 60000)
    : undefined;
  const stage = s.room ?? "";
  const common = { event: s.event ?? eventOfDay(day), day };
  // A cleared field may be "" or whitespace rather than null, and should render
  // as no abstract at all.
  const description =
    typeof s.description === "string" ? s.description.trim() : "";

  // A milestone ("Hackathon Starts"), or a meal given only a start time, is
  // one quiet line in the feed, like a break, but without a length.
  if (
    s.type === "Milestone" ||
    (s.type === "Break" && duration === undefined)
  ) {
    return {
      ...common,
      kind: "milestone",
      time,
      ...(stage ? { stage } : {}),
      label: s.title ?? "",
    };
  }

  if (s.type === "Break") {
    return {
      ...common,
      kind: "break",
      time,
      duration: duration ?? 0,
      stage,
      label: s.title ?? "Break",
    };
  }

  // The linked speakers are the record; the name field is only consulted for
  // people without a card, so a session never shows a name twice.
  // The moderator is carried separately, and is also among the linked
  // speakers, so they have to come out of the list or the session credits
  // them twice.
  const moderator = s.speakerNames?.moderator;
  const linked = (s.speakers ?? []).map((x) => x.name).filter(Boolean);
  // "remote" is no person of its own: it names, comma-separated, who joins
  // the session by video, for the stage screens to say so.
  const remote = (s.speakerNames?.remote ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const named = Object.entries(s.speakerNames ?? {})
    .filter(([key]) => key !== "moderator" && key !== "remote")
    .map(([, value]) => value)
    .filter(Boolean);

  // Both sources describe the same people: the relation spells a speaker the
  // way their own card does, the name field the way the organisers' export
  // does, down to an academic title or an accent. Comparing them folded keeps
  // "Dr. Hagen Weiss" and "Hagen Weiss" from both ending up on the card.
  // The name field leads, because its order is the order the organisers put
  // the panel in; speakers only present in the relation are appended after it.
  const seen = new Set<string>();
  if (moderator) seen.add(bareName(moderator));
  const speakers = [...named, ...linked].filter((name) => {
    const key = bareName(name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    ...common,
    kind: "talk",
    id: s.sessionId || s.documentId,
    time,
    ...(duration !== undefined ? { duration } : {}),
    ...(s.timeTba ? { timeTba: true } : {}),
    stage,
    ...(s.track ? { track: s.track as AgendaTrackName } : {}),
    ...(s.title ? { title: s.title } : {}),
    ...(description ? { description } : {}),
    ...(s.type ? { format: s.type } : {}),
    ...(speakers.length ? { speakers } : {}),
    ...(moderator ? { moderator } : {}),
    ...(remote.length ? { remote } : {}),
  };
};

const AGENDA_ENTRIES: AgendaEntry[] = (
  agenda26Snapshot as unknown as SnapshotSession[]
)
  .map(toEntry)
  .filter((e): e is AgendaEntry => e !== null);

const AGENDA_TALKS = AGENDA_ENTRIES.filter(
  (e): e is Extract<AgendaEntry, { kind: "talk" }> => e.kind === "talk",
);

const TALKS_BY_ID = new Map(AGENDA_TALKS.map((t) => [t.id, t]));
if (TALKS_BY_ID.size !== AGENDA_TALKS.length) {
  const seen = new Set<string>();
  const dupes = AGENDA_TALKS.filter((t) => seen.size === seen.add(t.id).size);
  throw new Error(
    `Duplicate agenda session ids: ${dupes.map((t) => t.id).join(", ")}`,
  );
}

export const getAgendaEntries = async (): Promise<AgendaEntry[]> =>
  AGENDA_ENTRIES;

/** Every talk of the programme, in order. */
export const getAgendaTalks = async () => AGENDA_TALKS;

export const getTalkById = async (id: string) => TALKS_BY_ID.get(id);

// ------------------------------------------------------------ side events

type SnapshotSideEvent = {
  documentId: string;
  eventId: string | null;
  title: string;
  tagline: string | null;
  description: string | null;
  host: string | null;
  venue: string | null;
  language: "German" | "English" | null;
  free: boolean | null;
  topics: string[] | null;
  note: string | null;
  startTime: string;
  endTime: string;
  link: string;
  image?: { url: string } | null;
};

const toSideEvent = (e: SnapshotSideEvent): SideEvent26 => {
  const start = berlin(e.startTime);
  const end = berlin(e.endTime);
  return {
    id: e.eventId || e.documentId,
    title: e.title,
    tagline: e.tagline ?? "",
    description: e.description ?? "",
    host: e.host ?? "",
    date: start.day,
    start: start.time,
    end: end.time,
    venue: e.venue ?? "",
    language: e.language ?? "English",
    free: e.free ?? false,
    topics: Array.isArray(e.topics) ? e.topics : [],
    link: e.link,
    ...(e.note ? { note: e.note } : {}),
    ...(e.image?.url ? { image: e.image.url } : {}),
  };
};

const SIDE_EVENTS: SideEvent26[] = (
  sideEvents26Snapshot as unknown as SnapshotSideEvent[]
).map(toSideEvent);

export const getSideEvents = async (): Promise<SideEvent26[]> => SIDE_EVENTS;

// -------------------------------------------------------------- sponsors

type SnapshotSponsor = {
  documentId: string;
  name: string;
  tier: Sponsor26Tier | null;
  website: string | null;
  /** Only meaningful for the "track" tier: the Digital Assets Day track they
   * back, spelled as the agenda spells it. */
  dayTrack: string | null;
  logo?: { url: string } | null;
  background?: LogoBackground;
};

const SPONSORS: Sponsor26[] = (
  sponsors26Snapshot as unknown as SnapshotSponsor[]
)
  .filter((s) => s.tier && s.logo?.url)
  .map((s) => ({
    name: s.name,
    tier: s.tier as Sponsor26Tier,
    src: s.logo!.url,
    website: s.website ?? "",
    ...(s.dayTrack ? { dayTrack: s.dayTrack } : {}),
    background: s.background ?? "light",
  }));

export const getSponsors = async (): Promise<Sponsor26[]> => SPONSORS;
