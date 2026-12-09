#!/usr/bin/env node
/**
 * Reads the frozen CMS archive from Supabase (published rows only, using the
 * public anon key) and writes a static snapshot to:
 *   - content/cms/*.json
 *   - public/cms/<collection>/<document_id><ext>
 *
 * Run manually when refreshing the snapshot; never run by `pnpm build`.
 *
 * Required environment variables:
 *   SUPABASE_URL
 *   SUPABASE_ANON_KEY
 */
import fs from "node:fs";
import fsPromises from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { detectLogoBackground } from "../util/logoToneDetect.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONTENT_DIR = path.join(ROOT, "content", "cms");
const PUBLIC_CMS_DIR = path.join(ROOT, "public", "cms");

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error(
    "Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variable.",
  );
  process.exit(1);
}

const HEADERS = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
};

const fetchJson = async (url) => {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) {
    throw new Error(`Supabase GET ${res.status} for ${url}`);
  }
  return res.json();
};

const fetchAllRows = async (table, filter = "") => {
  const rows = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const query = `select=*${filter}&limit=${pageSize}&offset=${offset}`;
    const page = await fetchJson(`${SUPABASE_URL}/rest/v1/${table}?${query}`);
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const downloadWithRetry = async (url, attempts = 6) => {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url);
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const waitMs =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : Math.min(30000, 1500 * Math.pow(2, i));
        lastErr = new Error(`HTTP ${res.status} for ${url}`);
        if (i + 1 < attempts) {
          await sleep(waitMs);
          continue;
        }
        throw lastErr;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      lastErr = err;
      if (i + 1 < attempts) {
        await sleep(Math.min(15000, 1000 * Math.pow(2, i)));
      }
    }
  }
  throw lastErr;
};

const DOWNLOAD_CONCURRENCY = 2;
const DOWNLOAD_PACING_MS = 120;

const runPool = async (items, concurrency, fn) => {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, worker),
  );
  return results;
};

const EMBEDDED_DATA_URI =
  /data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)/i;

/**
 * Checks whether an SVG is a pure wrapper around an embedded raster image
 * (like the 800x800 speaker portrait SVGs) and returns the decoded bytes + ext.
 */
const extractEmbeddedRasterFromSvg = (buf) => {
  const text = buf.toString("utf8");
  // Only unwrap pure <svg><image .../></svg> wrappers, not real vector logos.
  const withoutData = text.replace(/data:image\/[^"']+/gi, "");
  if (/<(path|circle|rect|polygon|polyline|line|ellipse|text)\b/i.test(withoutData)) {
    return null;
  }
  const match = EMBEDDED_DATA_URI.exec(text);
  if (!match) return null;
  const rawType = match[1].toLowerCase();
  const ext =
    rawType === "jpeg" || rawType === "jpg"
      ? ".jpg"
      : rawType === "png"
        ? ".png"
        : ".webp";
  const mime =
    ext === ".jpg"
      ? "image/jpeg"
      : ext === ".png"
        ? "image/png"
        : "image/webp";
  const decoded = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  return { buffer: decoded, ext, mime };
};

const normalizeExt = (media) => {
  if (media.ext && media.ext.startsWith(".")) return media.ext.toLowerCase();
  if (media.ext) return `.${media.ext.toLowerCase()}`;
  const fromPath = path.extname(media.storage_path || "").toLowerCase();
  if (fromPath) return fromPath;
  if (media.mime === "image/png") return ".png";
  if (media.mime === "image/jpeg") return ".jpg";
  if (media.mime === "image/webp") return ".webp";
  if (media.mime === "image/svg+xml") return ".svg";
  return ".bin";
};

const isPdf = (media) =>
  media.mime === "application/pdf" ||
  normalizeExt(media) === ".pdf" ||
  (media.storage_path || "").toLowerCase().endsWith(".pdf");

/**
 * Ensures one referenced media asset exists locally under
 * public/cms/<collection>/<document_id><ext>.
 *
 * Idempotent: if the target file (or an already-unwrapped .jpg/.png/.webp for
 * an SVG wrapper) exists on disk, skips downloading and returns local metadata.
 */
const ensureMediaFile = async ({
  collection,
  documentId,
  media,
  unwrapSvg = false,
  stats,
}) => {
  if (!media || isPdf(media)) return null;

  const dir = path.join(PUBLIC_CMS_DIR, collection);
  await fsPromises.mkdir(dir, { recursive: true });

  const origExt = normalizeExt(media);
  const candidateExts =
    unwrapSvg && origExt === ".svg"
      ? [".jpg", ".png", ".webp", ".svg"]
      : [origExt];

  for (const ext of candidateExts) {
    const fileName = `${documentId}${ext}`;
    const filePath = path.join(dir, fileName);
    if (fs.existsSync(filePath)) {
      stats.skipped++;
      const mime =
        ext === ".jpg"
          ? "image/jpeg"
          : ext === ".png"
            ? "image/png"
            : ext === ".webp"
              ? "image/webp"
              : ext === ".svg"
                ? "image/svg+xml"
                : media.mime || "application/octet-stream";
      return {
        url: `/cms/${collection}/${fileName}`,
        filePath,
        ext,
        mime,
      };
    }
  }

  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/cms-archive/${media.storage_path}`;
  let buffer = await downloadWithRetry(publicUrl);
  await sleep(DOWNLOAD_PACING_MS);
  let ext = origExt;
  let mime = media.mime || "application/octet-stream";

  if (unwrapSvg && (mime === "image/svg+xml" || ext === ".svg")) {
    const extracted = extractEmbeddedRasterFromSvg(buffer);
    if (extracted) {
      buffer = extracted.buffer;
      ext = extracted.ext;
      mime = extracted.mime;
      stats.unwrapped++;
    }
  }

  const fileName = `${documentId}${ext}`;
  const filePath = path.join(dir, fileName);
  await fsPromises.writeFile(filePath, buffer);
  stats.downloaded++;

  return {
    url: `/cms/${collection}/${fileName}`,
    filePath,
    ext,
    mime,
  };
};

const toProfilePicture = (media, local) => {
  if (!media || !local) return null;
  return {
    id: media.id,
    documentId: String(media.id),
    name: media.name ?? "",
    alternativeText: media.alternative_text ?? null,
    caption: media.caption ?? null,
    width: media.width ?? 0,
    height: media.height ?? 0,
    formats: {},
    hash: "",
    ext: local.ext,
    mime: local.mime,
    size: Number(media.size_kb ?? 0),
    url: local.url,
    previewUrl: null,
    provider: "local",
    provider_metadata: null,
    createdat: media.strapi_created_at ?? "",
    updatedat: media.strapi_created_at ?? "",
    publishedat: media.strapi_created_at ?? "",
  };
};

const cmpText = (a, b) => (a ?? "").localeCompare(b ?? "", "en");
const cmpNullableNumAsc = (a, b) => {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a - b;
};

const writeJson = async (name, data) => {
  await fsPromises.mkdir(CONTENT_DIR, { recursive: true });
  const target = path.join(CONTENT_DIR, `${name}.json`);
  await fsPromises.writeFile(target, JSON.stringify(data, null, 2) + "\n");
};

const main = async () => {
  const [
    mediaRows,
    speakers26Raw,
    speakers25Raw,
    agenda26Raw,
    agenda25Raw,
    agendaSpeakerLinks,
    sideEvents26Raw,
    workshops25Raw,
    sponsors26Raw,
    communityPartners26Raw,
  ] = await Promise.all([
    fetchAllRows("cms_media"),
    fetchAllRows("cms_speakers", "&strapi_collection=eq.speaker26"),
    fetchAllRows("cms_speakers", "&strapi_collection=eq.speaker25"),
    fetchAllRows("cms_agenda_sessions", "&strapi_collection=eq.agenda-26"),
    fetchAllRows("cms_agenda_sessions", "&strapi_collection=eq.agenda-25"),
    fetchAllRows("cms_agenda_session_speakers"),
    fetchAllRows("cms_side_events", "&strapi_collection=eq.side-event-26"),
    fetchAllRows("cms_workshops", "&strapi_collection=eq.workshop-25"),
    fetchAllRows("cms_sponsors", "&strapi_collection=eq.sponsor-26"),
    fetchAllRows(
      "cms_community_partners",
      "&strapi_collection=eq.community-partner-26",
    ),
  ]);

  const mediaById = new Map(mediaRows.map((m) => [m.id, m]));
  const stats = { downloaded: 0, skipped: 0, unwrapped: 0 };

  // ----------------------------------------------------------- speakers26
  const speakers26Sorted = [...speakers26Raw].sort(
    (a, b) =>
      cmpNullableNumAsc(a.priority, b.priority) ||
      cmpText(a.name, b.name) ||
      cmpText(a.document_id, b.document_id),
  );
  const speaker26ByDocId = new Map(
    speakers26Sorted.map((s) => [s.document_id, s]),
  );

  const speakers26 = await runPool(speakers26Sorted, DOWNLOAD_CONCURRENCY, async (s) => {
    const media = s.profile_photo_media_id
      ? mediaById.get(s.profile_photo_media_id)
      : null;
    const local = await ensureMediaFile({
      collection: "speakers26",
      documentId: s.document_id,
      media,
      unwrapSvg: true,
      stats,
    });
    return {
      documentId: s.document_id,
      slug: s.slug ?? null,
      name: s.name,
      position: s.position ?? null,
      company_name: s.company_name ?? null,
      url: s.url ?? null,
      priority: s.priority ?? null,
      profile_photo: local ? { url: local.url, ext: local.ext } : null,
    };
  });

  // ------------------------------------------------------------- agenda26
  const linksBySession = new Map();
  for (const link of agendaSpeakerLinks) {
    const list = linksBySession.get(link.session_document_id) ?? [];
    list.push(link);
    linksBySession.set(link.session_document_id, list);
  }
  for (const list of linksBySession.values()) {
    list.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  }

  const agenda26Sorted = [...agenda26Raw].sort(
    (a, b) =>
      cmpText(a.start_time, b.start_time) ||
      cmpText(a.document_id, b.document_id),
  );

  const agenda26 = agenda26Sorted.map((s) => {
    const linked = (linksBySession.get(s.document_id) ?? [])
      .map((l) => speaker26ByDocId.get(l.speaker_document_id))
      .filter(Boolean)
      .map((sp) => ({ name: sp.name }));

    return {
      documentId: s.document_id,
      sessionId: s.session_id ?? null,
      event: s.event ?? null,
      title: s.title ?? null,
      description: s.description ?? null,
      type: s.type ?? null,
      startTime: s.start_time,
      endTime: s.end_time ?? null,
      room: s.room ?? null,
      timeTba: s.time_tba ?? null,
      track: s.track ?? null,
      speakerNames: s.speaker_names ?? null,
      speakers: linked,
    };
  });

  // -------------------------------------------------------- side-events26
  const sideEvents26Sorted = [...sideEvents26Raw].sort(
    (a, b) =>
      cmpText(a.start_time, b.start_time) ||
      cmpText(a.document_id, b.document_id),
  );

  const sideEvents26 = await runPool(sideEvents26Sorted, DOWNLOAD_CONCURRENCY, async (e) => {
    const media = e.image_media_id ? mediaById.get(e.image_media_id) : null;
    const local = await ensureMediaFile({
      collection: "side-events26",
      documentId: e.document_id,
      media,
      unwrapSvg: true,
      stats,
    });
    return {
      documentId: e.document_id,
      eventId: e.event_id ?? null,
      title: e.title,
      tagline: e.tagline ?? null,
      description: e.description ?? null,
      host: e.host ?? null,
      venue: e.venue ?? null,
      language: e.language ?? null,
      free: e.free ?? null,
      topics: Array.isArray(e.topics) ? e.topics : null,
      note: e.note ?? null,
      startTime: e.start_time,
      endTime: e.end_time,
      link: e.link,
      image: local ? { url: local.url } : null,
    };
  });

  // ----------------------------------------------------------- sponsors26
  const sponsors26Sorted = [...sponsors26Raw].sort(
    (a, b) => cmpText(a.name, b.name) || cmpText(a.document_id, b.document_id),
  );

  const sponsors26 = await runPool(sponsors26Sorted, DOWNLOAD_CONCURRENCY, async (sp) => {
    const media = sp.logo_media_id ? mediaById.get(sp.logo_media_id) : null;
    const local = await ensureMediaFile({
      collection: "sponsors26",
      documentId: sp.document_id,
      media,
      unwrapSvg: false,
      stats,
    });
    const background = local
      ? await detectLogoBackground(await fsPromises.readFile(local.filePath))
      : "light";
    return {
      documentId: sp.document_id,
      name: sp.name,
      tier: sp.tier ?? null,
      website: sp.website ?? null,
      dayTrack: sp.day_track ?? null,
      logo: local ? { url: local.url } : null,
      background,
    };
  });

  // ------------------------------------------------- community-partners26
  const communityPartners26Sorted = [...communityPartners26Raw].sort(
    (a, b) => cmpText(a.name, b.name) || cmpText(a.document_id, b.document_id),
  );

  const communityPartners26 = await runPool(
    communityPartners26Sorted,
    DOWNLOAD_CONCURRENCY,
    async (cp, idx) => {
      const media = cp.logo_media_id ? mediaById.get(cp.logo_media_id) : null;
      const local = await ensureMediaFile({
        collection: "community-partners26",
        documentId: cp.document_id,
        media,
        unwrapSvg: false,
        stats,
      });
      const logoBackground = local
        ? await detectLogoBackground(await fsPromises.readFile(local.filePath))
        : "light";
      return {
        id: idx + 1,
        documentId: cp.document_id,
        name: cp.name,
        website: cp.website ?? null,
        priority: null,
        createdAt: cp.strapi_created_at ?? "",
        updatedAt: cp.strapi_updated_at ?? "",
        publishedAt: cp.strapi_published_at ?? "",
        logo: toProfilePicture(media, local),
        logoBackground,
      };
    },
  );

  // ----------------------------------------------------------- speakers25
  const speakers25Sorted = [...speakers25Raw].sort(
    (a, b) => cmpText(a.name, b.name) || cmpText(a.document_id, b.document_id),
  );

  const speakers25 = await runPool(speakers25Sorted, DOWNLOAD_CONCURRENCY, async (s, idx) => {
    const media = s.profile_photo_media_id
      ? mediaById.get(s.profile_photo_media_id)
      : null;
    const local = await ensureMediaFile({
      collection: "speakers25",
      documentId: s.document_id,
      media,
      unwrapSvg: false,
      stats,
    });
    return {
      id: idx + 1,
      documentId: s.document_id,
      name: s.name,
      company_name: s.company_name ?? "",
      url: s.url ?? "",
      priority: s.priority ?? 0,
      position: s.position ?? "",
      createdAt: s.strapi_created_at ?? "",
      updatedAt: s.strapi_updated_at ?? "",
      publishedAt: s.strapi_published_at ?? "",
      profile_photo: toProfilePicture(media, local),
    };
  });

  // ------------------------------------------------------------- agenda25
  const agenda25Sorted = [...agenda25Raw].sort(
    (a, b) =>
      cmpText(a.start_time, b.start_time) ||
      cmpText(a.document_id, b.document_id),
  );

  const agenda25 = agenda25Sorted.map((s, idx) => ({
    id: idx + 1,
    documentId: s.document_id,
    title: s.title ?? "",
    track: s.track ?? null,
    type: s.type ?? null,
    startTime: s.start_time,
    endTime: s.end_time,
    room: s.room,
    description: s.description ?? null,
    speakers: s.speakers ?? null,
    isSpecialSession: s.is_special_session ?? null,
    registrationLink: s.registration_link ?? null,
    createdAt: s.strapi_created_at ?? "",
    updatedAt: s.strapi_updated_at ?? "",
    publishedAt: s.strapi_published_at ?? "",
  }));

  // ---------------------------------------------------------- workshops25
  const workshops25Sorted = [...workshops25Raw].sort(
    (a, b) =>
      cmpText(a.start_time, b.start_time) ||
      cmpText(a.document_id, b.document_id),
  );

  const workshops25 = await runPool(workshops25Sorted, DOWNLOAD_CONCURRENCY, async (w, idx) => {
    const media = w.background_media_id
      ? mediaById.get(w.background_media_id)
      : null;
    const local = await ensureMediaFile({
      collection: "workshops25",
      documentId: w.document_id,
      media,
      unwrapSvg: false,
      stats,
    });
    return {
      id: idx + 1,
      documentId: w.document_id,
      title: w.title ?? "",
      description: w.description ?? "",
      url: w.url ?? "",
      backgroundImg: toProfilePicture(media, local),
      room: w.room ?? "",
      starttime: w.start_time ?? "",
      endtime: w.end_time ?? "",
      createdAt: w.strapi_created_at ?? "",
      updatedAt: w.strapi_updated_at ?? "",
      publishedAt: w.strapi_published_at ?? "",
    };
  });

  await Promise.all([
    writeJson("speakers26", speakers26),
    writeJson("agenda26", agenda26),
    writeJson("side-events26", sideEvents26),
    writeJson("sponsors26", sponsors26),
    writeJson("community-partners26", communityPartners26),
    writeJson("speakers25", speakers25),
    writeJson("agenda25", agenda25),
    writeJson("workshops25", workshops25),
  ]);

  console.log("CMS snapshot complete:");
  console.log(`  speakers26:           ${speakers26.length}`);
  console.log(`  agenda26:             ${agenda26.length}`);
  console.log(`  side-events26:        ${sideEvents26.length}`);
  console.log(`  sponsors26:           ${sponsors26.length}`);
  console.log(`  community-partners26: ${communityPartners26.length}`);
  console.log(`  speakers25:           ${speakers25.length}`);
  console.log(`  agenda25:             ${agenda25.length}`);
  console.log(`  workshops25:          ${workshops25.length}`);
  console.log(
    `  images:               ${stats.downloaded} downloaded, ${stats.skipped} skipped, ${stats.unwrapped} SVG wrappers unwrapped`,
  );
};

main().catch((err) => {
  console.error("Snapshot failed:", err);
  process.exit(1);
});
