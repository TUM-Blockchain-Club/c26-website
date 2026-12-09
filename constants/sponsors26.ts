import { LogoBackground } from "@/util/logoTone";

/**
 * The tiers from the sponsorship deck. They belong to two separate tracks —
 * Platinum to Bronze sponsor the conference, Premium to Travel the Hackathon —
 * so a Premium sponsor does not outrank a Gold one; they are simply not in
 * the same list. The tier a sponsor is in decides which track it shows under.
 */
export type Sponsor26Tier =
  | "platinum"
  | "gold"
  | "silver"
  | "bronze"
  | "partner"
  | "premium"
  | "standard"
  | "bounty"
  | "travel"
  // Backs one focus track of the Digital Assets Day rather than the event,
  // so it carries the track's name and colour instead of a rank.
  | "track";

export type Sponsor26 = {
  name: string;
  tier: Sponsor26Tier;
  src: string;
  website: string;
  /** Only for the "track" tier: which focus track of the Digital Assets Day
   * they back. Its name and colour come from the agenda. */
  dayTrack?: string;
  /** Which card the logo needs — see util/logoTone.ts. */
  background: LogoBackground;
};

export type Sponsor26Track = {
  key: "conference" | "hackathon";
  label: string;
  /** Highest tier first; one row per tier. */
  tiers: {
    key: Sponsor26Tier;
    label: string;
    /** Quieter card, for the tiers that are not paid sponsorships. */
    muted?: boolean;
  }[];
};

export const SPONSOR26_TRACKS: Sponsor26Track[] = [
  {
    key: "conference",
    label: "Conference",
    tiers: [
      { key: "platinum", label: "Platinum" },
      { key: "gold", label: "Gold" },
      { key: "silver", label: "Silver" },
      { key: "bronze", label: "Bronze" },
      // Not a paid tier: infrastructure and tools we work with. Same card
      // size as Bronze, just quieter, so it does not read as a sponsorship.
      { key: "partner", label: "Partners", muted: true },
    ],
  },
  {
    key: "hackathon",
    label: "Hackathon",
    tiers: [
      { key: "premium", label: "Premium" },
      { key: "standard", label: "Standard" },
      // Funds a challenge and its prize money rather than the event itself,
      // so it sits below the two paid tiers rather than inside them.
      { key: "bounty", label: "Bounty" },
      { key: "travel", label: "Travel" },
    ],
  },
];
