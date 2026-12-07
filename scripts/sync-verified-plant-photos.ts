/**
 * Fetches authentic, openly-licensed botanical photographs for all 23 verified
 * medicinal plants from Wikimedia Commons (via Wikidata P18 + Commons API),
 * saves web-optimized local copies to public/images/plants/<slug>.jpg,
 * writes src/lib/botanical-images-manifest.json, and updates MySQL plants table.
 */
import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";
import { getAllBotanicalPlants } from "../src/lib/botanical-registry";

const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
const USER_AGENT = "NatureAideBotanicalCatalog/2.0 (https://github.com/natureaide; academic botanical research)";

const SEARCH_TERMS: Record<string, string[]> = {
  akapulko: ["Senna alata", "Cassia alata"],
  ampalaya: ["Momordica charantia"],
  bawang: ["Allium sativum"],
  bayabas: ["Psidium guajava"],
  lagundi: ["Vitex negundo"],
  "niyog-niyogan": ["Combretum indicum", "Quisqualis indica"],
  sambong: ["Blumea balsamifera"],
  "tsaang-gubat": ["Ehretia microphylla", "Carmona retusa"],
  "ulasimang-bato": ["Peperomia pellucida"],
  "yerba-buena": ["Mentha × villosa", "Mentha villosa", "Mentha spicata"],
  ginger: ["Zingiber officinale"],
  turmeric: ["Curcuma longa"],
  malunggay: ["Moringa oleifera"],
  oregano: ["Coleus amboinicus", "Plectranthus amboinicus"],
  banaba: ["Lagerstroemia speciosa"],
  "gotu-kola": ["Centella asiatica"],
  "aloe-vera": ["Aloe vera"],
  calamansi: ["Citrus × microcarpa", "Citrofortunella microcarpa", "Citrus microcarpa"],
  papaya: ["Carica papaya"],
  lemongrass: ["Cymbopogon citratus"],
  onion: ["Allium cepa"],
  neem: ["Azadirachta indica"],
  calabash: ["Crescentia cujete"],
};

const REJECT_KEYWORDS = [
  "herbarium",
  "illustration",
  "drawing",
  "sketch",
  "plate",
  "blumen",
  "flora von",
  "kew",
  "mhnt",
  "mnhn",
  "specimen",
  "map",
  "range",
  "distribution",
  "diagram",
  "stamp",
  "logo",
  "powder",
  "capsule",
  "tablet",
  "bottle",
  "oil",
  "seedling",
  "pollen",
  "microscop",
  "starr",
  "köhler",
  "blancos",
  "curtis",
];

const ALLOWED_LICENSE_REGEX = /(cc0|public domain|cc[- ]by|gfdl|pd-)/i;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function stripHtml(html?: string): string {
  if (!html) return "";
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

interface CandidatePhoto {
  title: string;
  thumbUrl: string;
  originalUrl: string;
  pageUrl: string;
  author: string;
  license: string;
  licenseUrl: string;
  width: number;
  height: number;
  score: number;
}

function scoreCandidate(title: string, desc: string, width: number, height: number, terms: string[]): number {
  const hay = `${title} ${desc}`.toLowerCase();
  for (const bad of REJECT_KEYWORDS) {
    if (hay.includes(bad)) return -100;
  }
  if (width < 500 || height < 350) return -50;

  let score = 0;
  for (const t of terms) {
    const cleanT = t.toLowerCase().replace("×", "").replace(/\s+/g, " ").trim();
    const parts = cleanT.split(" ");
    if (title.toLowerCase().includes(cleanT) || title.toLowerCase().includes(t.toLowerCase())) {
      score += 40;
    } else if (parts.length >= 2 && title.toLowerCase().includes(parts[0]) && title.toLowerCase().includes(parts[1])) {
      score += 35;
    } else if (hay.includes(cleanT)) {
      score += 15;
    }
  }
  // Prefer landscape or square photos
  const ratio = width / height;
  if (ratio >= 0.8 && ratio <= 1.8) score += 15;
  // Prefer photos showing leaves/flowers/fruits/plant
  if (/(leaf|leaves|flower|fruit|plant|tree|bulb|rhizome|foliage)/i.test(hay)) score += 10;
  if (width >= 1000) score += 10;
  return score;
}

async function getCommonsImageInfo(titles: string[], terms: string[]): Promise<CandidatePhoto[]> {
  if (titles.length === 0) return [];
  const url = `${COMMONS_API}?action=query&titles=${encodeURIComponent(titles.join("|"))}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1200&format=json`;
  const data = await fetchJson(url);
  const pages = Object.values(data?.query?.pages || {}) as any[];
  const out: CandidatePhoto[] = [];

  for (const p of pages) {
    const info = p?.imageinfo?.[0];
    if (!info) continue;
    const mime = String(info.mime || "");
    if (!mime.startsWith("image/jpeg") && !mime.startsWith("image/png")) continue;

    const meta = info.extmetadata || {};
    const license = stripHtml(meta.LicenseShortName?.value || meta.License?.value || "");
    if (!license || !ALLOWED_LICENSE_REGEX.test(license)) continue;

    const author = stripHtml(meta.Artist?.value || meta.Credit?.value || "Wikimedia Commons Contributor").slice(0, 180);
    const desc = stripHtml(meta.ImageDescription?.value || "");
    const licenseUrl = stripHtml(meta.LicenseUrl?.value || "");
    const width = Number(info.width || 0);
    const height = Number(info.height || 0);
    const score = scoreCandidate(String(p.title || ""), desc, width, height, terms);
    if (score < 15) continue;

    out.push({
      title: p.title,
      thumbUrl: info.thumburl || info.url,
      originalUrl: info.url,
      pageUrl: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}`,
      author: author || "Wikimedia Commons Contributor",
      license,
      licenseUrl,
      width,
      height,
      score,
    });
  }

  return out.sort((a, b) => b.score - a.score);
}

async function findPhotoForSpecies(plantId: string, terms: string[]): Promise<CandidatePhoto | null> {
  // 1. Try Wikidata P18 primary image first for exact taxon match
  for (const term of terms) {
    try {
      const wdUrl = `${WIKIDATA_API}?action=wbsearchentities&search=${encodeURIComponent(term)}&language=en&format=json&limit=3`;
      const wdData = await fetchJson(wdUrl);
      const entityId = wdData?.search?.[0]?.id;
      if (entityId) {
        const entUrl = `${WIKIDATA_API}?action=wbgetentities&ids=${entityId}&props=claims&format=json`;
        const entData = await fetchJson(entUrl);
        const p18 = entData?.entities?.[entityId]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
        if (typeof p18 === "string" && p18.trim()) {
          const candidates = await getCommonsImageInfo([`File:${p18.trim()}`], terms);
          if (candidates.length > 0 && candidates[0].score >= 30) {
            return candidates[0];
          }
        }
      }
    } catch {
      // Fall through to Commons search
    }
    await sleep(150);
  }

  // 2. Fallback: Wikimedia Commons file search for exact scientific name
  for (const term of terms) {
    try {
      const searchUrl = `${COMMONS_API}?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(`"${term}" filetype:bitmap`)}&srlimit=12&format=json`;
      const sData = await fetchJson(searchUrl);
      const titles = (sData?.query?.search || []).map((r: any) => r.title).filter(Boolean);
      if (titles.length > 0) {
        const candidates = await getCommonsImageInfo(titles, terms);
        if (candidates.length > 0) {
          return candidates[0];
        }
      }
    } catch {
      // Continue
    }
    await sleep(200);
  }

  return null;
}

async function downloadToFile(url: string, destPath: string): Promise<number> {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`Download failed HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 5000) throw new Error(`Downloaded image too small (${buf.length} bytes)`);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, buf);
  return buf.length;
}

async function main() {
  const plants = getAllBotanicalPlants();
  const outDir = path.resolve(process.cwd(), "public/images/plants");
  const manifestPath = path.resolve(process.cwd(), "src/lib/botanical-images-manifest.json");
  const manifest: Record<string, any> = {};

  console.log(`Fetching authentic Wikimedia Commons photographs for ${plants.length} verified species...\n`);

  for (const plant of plants) {
    const terms = SEARCH_TERMS[plant.id] || [plant.scientificName.split(/\s+/).slice(0, 2).join(" ")];
    console.log(`[${plant.id}] Searching Wikimedia Commons for ${terms.join(" / ")}...`);
    const photo = await findPhotoForSpecies(plant.id, terms);
    if (!photo) {
      console.warn(`  ⚠ No verified photo found for ${plant.id}; keeping placeholder.`);
      manifest[plant.id] = {
        localImagePath: "/images/plants/placeholder.svg",
        originalImageUrl: null,
        sourcePageUrl: null,
        imageSource: "Pending Verification",
        imageAuthor: null,
        imageLicense: null,
        imageAttribution: null,
        imageVerified: false,
      };
      continue;
    }

    const filename = `${plant.slug}.jpg`;
    const destPath = path.join(outDir, filename);
    const localPath = `/images/plants/${filename}`;

    try {
      const bytes = await downloadToFile(photo.thumbUrl, destPath);
      const attribution = `${photo.title.replace(/^File:/, "")} by ${photo.author} (${photo.license}), via Wikimedia Commons.`;
      manifest[plant.id] = {
        localImagePath: localPath,
        originalImageUrl: photo.originalUrl,
        sourcePageUrl: photo.pageUrl,
        imageSource: "Wikimedia Commons",
        imageAuthor: photo.author,
        imageLicense: photo.license,
        imageAttribution: attribution,
        imageVerified: true,
        fileSizeBytes: bytes,
      };
      console.log(`  ✓ Saved ${localPath} (${Math.round(bytes / 1024)} KB) — ${photo.author} [${photo.license}]`);
    } catch (err: any) {
      console.warn(`  ⚠ Download failed for ${plant.id}: ${err.message}`);
    }
    await sleep(300);
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");
  console.log(`\nSaved verified image manifest to ${manifestPath}`);

  // Update MySQL plants table immediately
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME || "natureaide_db",
  });

  try {
    for (const [plantId, img] of Object.entries(manifest)) {
      await conn.query(
        `UPDATE plants
         SET
           imageUrl = ?,
           local_image_path = ?,
           image_path = ?,
           original_image_url = ?,
           image_source = ?,
           image_source_url = ?,
           image_author = ?,
           image_license = ?,
           image_attribution = ?,
           image_verified = ?,
           image_verified_at = IF(? = 1, NOW(), NULL),
           updatedAt = CURRENT_TIMESTAMP(3)
         WHERE id = ?`,
        [
          img.localImagePath,
          img.localImagePath,
          img.localImagePath,
          img.originalImageUrl,
          img.imageSource,
          img.sourcePageUrl,
          img.imageAuthor,
          img.imageLicense,
          img.imageAttribution,
          img.imageVerified ? 1 : 0,
          img.imageVerified ? 1 : 0,
          plantId,
        ]
      );
    }
    console.log("Updated MySQL plants table with authentic image paths, photographers, licenses, and attribution.");
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error("Photo sync failed:", err);
  process.exit(1);
});
