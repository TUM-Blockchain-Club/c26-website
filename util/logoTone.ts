import { detectLogoBackground as detect } from "@/util/logoToneDetect.mjs";

/** Which card background a logo should sit on. */
export type LogoBackground = "light" | "dark";

/**
 * Picks the card background for a partner logo by looking at the pixels.
 *
 * Two cases, because partners send both kinds of file:
 *  - Logo on a transparent canvas: only the visible ink counts, and the card
 *    takes the opposite tone so the ink stays readable (white ink → dark card).
 *  - Logo with a baked-in background: the card copies that background's tone
 *    instead, so the image edge does not show as a hard rectangle.
 *
 * Falls back to "light" (the white card) if the image cannot be read.
 */
export const detectLogoBackground = (image: Buffer): Promise<LogoBackground> =>
  detect(image);
