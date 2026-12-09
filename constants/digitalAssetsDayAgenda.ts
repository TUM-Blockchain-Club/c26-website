/**
 * Agenda structure types, rooms, and focus track definitions shared across
 * the agenda pages, filters, session dialog, and stage screens.
 *
 * The published programme entries themselves live in the committed CMS
 * snapshot (`content/cms/agenda26.json`) and are loaded through
 * `components/service/conference26.ts`.
 */

export type AgendaEventKey = "conference" | "digital-assets-day" | "hackathon";

/**
 * The three rooms of the venue. Both days use all three and each gives them
 * its own label, so filtering by room has to match either label. Nakamoto is
 * the big one and carries the main programme on both days.
 */
export const ROOMS = [
  {
    room: "Nakamoto Stage",
    labels: {
      conference: "Nakamoto Stage",
      "digital-assets-day": "Main Stage",
    },
  },
  {
    room: "Turing Stage",
    labels: {
      conference: "Turing Stage",
      "digital-assets-day": "Executive Forum",
    },
  },
  {
    room: "Hopper Stage",
    labels: {
      conference: "Hopper Stage",
      "digital-assets-day": "Future Stage",
    },
  },
] as const;

/** Every stage label in use, whichever day it belongs to. */
export const AGENDA_STAGES = ROOMS.flatMap((r) =>
  Object.values(r.labels),
) as readonly string[];

/** The room a stage label belongs to, for filtering across both days. */
export const roomOfStage = (stage?: string) =>
  ROOMS.find((r) => Object.values(r.labels).includes(stage as never))?.room;

/** Focus tracks of the Digital Assets Day (they only exist on that day). */
// Colors sampled from the official Bundesblock agenda PDF.
export const DAD_TRACKS = [
  {
    name: "Digital Capital Markets",
    hex: "#4285f4",
    dot: "bg-[#4285f4]",
    accent: "border-[#4285f4]",
    active: "border-[#4285f4] bg-[#4285f4]/15 text-white",
  },
  {
    name: "Stablecoins & Payments",
    hex: "#f5f52c",
    dot: "bg-[#f5f52c]",
    accent: "border-[#f5f52c]",
    active: "border-[#f5f52c] bg-[#f5f52c]/15 text-white",
  },
  {
    name: "Policy & Regulation",
    hex: "#ff9447",
    dot: "bg-[#ff9447]",
    accent: "border-[#ff9447]",
    active: "border-[#ff9447] bg-[#ff9447]/15 text-white",
  },
  {
    name: "Tokenization & RWA",
    hex: "#5ccc7a",
    dot: "bg-[#5ccc7a]",
    accent: "border-[#5ccc7a]",
    active: "border-[#5ccc7a] bg-[#5ccc7a]/15 text-white",
  },
  {
    name: "Institutional Trust Infrastructure",
    hex: "#a64d79",
    dot: "bg-[#a64d79]",
    accent: "border-[#a64d79]",
    active: "border-[#a64d79] bg-[#a64d79]/15 text-white",
  },
  {
    name: "General Interest",
    hex: "#d9d9d9",
    dot: "bg-[#d9d9d9]",
    accent: "border-[#d9d9d9]",
    active: "border-[#d9d9d9] bg-[#d9d9d9]/15 text-white",
  },
] as const;

export type DadTrackName = (typeof DAD_TRACKS)[number]["name"];

/** The First Conference Day does not sort its sessions into tracks, so this
 * list is empty; it stays so a day that does can be added without reshaping
 * the filter. */
export const CONFERENCE_TRACKS = [] as const;

export const AGENDA_TRACKS = [...DAD_TRACKS, ...CONFERENCE_TRACKS];

export type AgendaTrackName = (typeof AGENDA_TRACKS)[number]["name"];

type Common = { event: AgendaEventKey; day: string };

export type AgendaEntry =
  | (Common & {
      kind: "talk";
      /** The session's permanent link, /agenda/<id>. Assigned once and kept
       * stable because shared links on social media point at it. */
      id: string;
      time: string;
      /** Minutes. Missing where the programme gives only a start time, as
       * the Hackathon does for its ceremonies; the session then shows its
       * start alone. */
      duration?: number;
      /** The slot is planned but its time is not confirmed yet ("Time TBA"). */
      timeTba?: boolean;
      /** Empty where the programme names no room. */
      stage: string;
      /** Missing where the programme does not sort the session into a track,
       * which is most of the First Conference Day. */
      track?: AgendaTrackName;
      title?: string; // missing = to be announced
      /** The abstract, as plain text. Panels have none, and a session without
       * it shows nothing in its place. */
      description?: string;
      format?: string;
      /** Confirmed speakers on the session. Missing = none confirmed yet,
       * which renders "Speaker to be announced". */
      speakers?: string[];
      moderator?: string;
      /** People who join by video (`speakerNames.remote`). */
      remote?: string[];
    })
  | (Common & {
      // Breaks come straight from the published agenda rather than being
      // inferred from the holes between sessions — each stage breaks at its
      // own time, and some breaks are shorter than any gap heuristic.
      kind: "break";
      time: string;
      duration: number; // minutes
      stage: string;
      label: string;
    })
  | (Common & {
      kind: "milestone";
      label: string;
      time?: string;
      stage?: string;
    });

export type AgendaTalk = Extract<AgendaEntry, { kind: "talk" }>;
