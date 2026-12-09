import { LogoBackground } from "@/util/logoTone";
import speakers25Data from "@/content/cms/speakers25.json";
import workshops25Data from "@/content/cms/workshops25.json";
import communityPartners26Data from "@/content/cms/community-partners26.json";

export interface SpeakerItem {
  name: string;
  profile_photo: string;
  description: string;
  company_name: string;
  url: string;
  priority: number;
}

export interface ImageFormat {
  name: string;
  hash: string;
  ext: string;
  mime: string;
  path: string | null;
  width: number;
  height: number;
  size: number;
  sizeInBytes: number;
  url: string;
}

export interface ProfilePicture {
  id: number;
  documentId: string;
  name: string;
  alternativeText: string | null;
  caption: string | null;
  width: number;
  height: number;
  formats: {
    thumbnail?: ImageFormat;
    large?: ImageFormat;
    medium?: ImageFormat;
    small?: ImageFormat;
    [key: string]: ImageFormat | undefined;
  };
  hash: string;
  ext: string;
  mime: string;
  size: number;
  url: string;
  previewUrl: string | null;
  provider: string;
  provider_metadata: never | null;
  createdat: string;
  updatedat: string;
  publishedat: string;
}

export interface Speaker {
  id: number;
  documentId: string;
  name: string;
  company_name: string;
  url: string;
  priority: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  position: string;
  profile_photo?: ProfilePicture | null;
}

export interface Workshop {
  id: number;
  documentId: string;
  title: string;
  description: string;
  url: string;
  backgroundImg: ProfilePicture | null;
  room: string;
  starttime: string;
  endtime: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
}

export interface CommunityPartner {
  id: number;
  documentId: string;
  name: string;
  website?: string | null;
  priority?: number | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  logo?: ProfilePicture | null;
  /** Derived from the logo pixels when the snapshot was generated. */
  logoBackground?: LogoBackground;
}

export default Speaker;

/** 2025 speakers from the committed CMS snapshot (used by `/now`). */
export const fetchSpeakers = async (): Promise<Speaker[]> =>
  speakers25Data as unknown as Speaker[];

/** 2025 workshops from the committed CMS snapshot (used by `/workshops`). */
export const fetchWorkshops = async (): Promise<Workshop[]> =>
  workshops25Data as unknown as Workshop[];

/** 2026 community partners from the committed CMS snapshot. */
export const fetchCommunityPartners = async (): Promise<CommunityPartner[]> => {
  const partners = communityPartners26Data as unknown as CommunityPartner[];
  return [...partners].sort(
    (a, b) =>
      (b.priority ?? 0) - (a.priority ?? 0) ||
      a.name.localeCompare(b.name, "en"),
  );
};
