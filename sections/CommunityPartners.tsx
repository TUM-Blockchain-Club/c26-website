import Image from "next/image";
import { Text } from "@/components/text";
import { Link } from "@/components/link";
import { fetchCommunityPartners } from "@/components/service/cmsContent";
import { extraPartners } from "@/constants/extraPartners";
import { LogoBackground } from "@/util/logoTone";

type PartnerLogoProps = {
  name: string;
  src: string;
  website?: string;
  background: LogoBackground;
};

const PartnerLogo = ({ name, src, website, background }: PartnerLogoProps) => {
  // Light logos would vanish on the white card, so they get a dark one.
  // See util/logoTone.ts — the tone is measured from the logo's pixels.
  const cardBackground = background === "dark" ? "bg-white/[0.06]" : "bg-white";
  // Local SVG logos bypass the raster image optimizer.
  const isSvg = src.endsWith(".svg");

  const logo = (
    <div
      className={`flex h-24 w-40 shrink-0 items-center justify-center rounded-md border border-line px-5 transition hover:border-line-strong md:h-28 md:w-52 ${cardBackground}`}
    >
      <div className="relative h-[70%] w-[85%]">
        <Image
          src={src}
          alt={name}
          fill
          sizes="(max-width: 768px) 160px, 208px"
          unoptimized={isSvg}
          style={{ objectFit: "contain" }}
        />
      </div>
    </div>
  );

  return website ? (
    <Link
      href={website}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-md focus:outline-none focus:ring-2 focus:ring-white/40"
    >
      {logo}
    </Link>
  ) : (
    logo
  );
};

/**
 * This year's community, media and association partners, in one section.
 * Reads the committed CMS snapshot and appends code-maintained extra partners,
 * deduplicating by name so the snapshot version wins.
 */
const CommunityPartners = async () => {
  const snapshot = await fetchCommunityPartners();

  const community: PartnerLogoProps[] = snapshot
    .filter((partner) => partner.logo?.url)
    .map((partner) => ({
      name: partner.name,
      src: partner.logo!.url,
      website: partner.website ?? undefined,
      background: partner.logoBackground ?? "light",
    }));

  const key = (name: string) => name.trim().toLowerCase();
  const alreadyThere = new Set(community.map((partner) => key(partner.name)));
  const partners: PartnerLogoProps[] = [
    ...community,
    ...extraPartners.filter((partner) => !alreadyThere.has(key(partner.name))),
  ];

  if (partners.length === 0) return null;

  return (
    <section
      className="w-full flex flex-col items-center gap-4"
      id="community-partners"
    >
      <Text as="p" textType="small" className="eyebrow-tbc text-center">
        Standing with us
      </Text>
      <Text textType={"sub_hero"} className="text-gradient text-center">
        Community, Media &amp; Association Partners
      </Text>
      <Text
        as="p"
        textType="small"
        className="text-secondary max-w-2xl text-center mt-2"
      >
        The communities, outlets and associations supporting the TUM Blockchain
        Conference 26 and helping spread the word. More are announced regularly.
      </Text>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-4 md:gap-6">
        {partners.map((partner) => (
          <PartnerLogo key={partner.src} {...partner} />
        ))}
      </div>
    </section>
  );
};

export default CommunityPartners;
