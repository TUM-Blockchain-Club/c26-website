import agenda25Data from "@/content/cms/agenda25.json";
import type {
  ImageFormat,
  ProfilePicture,
  Speaker,
} from "@/components/service/cmsContent";

export type { ImageFormat, ProfilePicture, Speaker };

export const Tracks = [
  "Application",
  "Ecosystem",
  "Education",
  "Research",
  "Regulation",
  "Workshop",
  "TBC'25",
  "Academic Forum",
] as const;

export const Stages = [
  "Stage 1",
  "Stage 2",
  "Stage 3",
  "Workshop Room",
  "Gern",
  "Lab Lounge",
] as const;

export interface Session {
  id: number;
  documentId: string;
  title: string;
  track?: (typeof Tracks)[number] | string | null;
  type?: "Workshop" | "Panel Discussion" | "Talk" | "Fireside Chat" | null;
  startTime: string;
  endTime: string;
  room: (typeof Stages)[number];
  description?: string | null;
  speakers?: Record<string, string> | null;
  isSpecialSession?: boolean | null;
  registrationLink?: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
}

/** 2025 sessions from the committed CMS snapshot (used by `/now`). */
export const fetchSessions = async (): Promise<Session[]> =>
  agenda25Data as unknown as Session[];
