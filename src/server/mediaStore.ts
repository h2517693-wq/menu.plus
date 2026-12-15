import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDataDir, type DatabaseSchema } from './store.ts';

export const MEDIA_ID_REGEX = /^img_[a-f0-9]{16,64}\.(jpg|jpeg|png|webp)$/;
export const MEDIA_URL_REGEX = /^\/api\/media\/(img_[a-f0-9]{16,64}\.(jpg|jpeg|png|webp))(?:\?.*)?$/;

const MAX_IMAGE_BYTES = 2_500_000;
const MAX_LRU_ITEMS = 450;
const MAX_LRU_BYTES = 45 * 1024 * 1024;

interface MediaCacheEntry {
  buffer: Buffer;
  mimeType: string;
}

const mediaLruCache = new Map<string, MediaCacheEntry>();
let mediaLruBytes = 0;

let syncedTargetsCache: Set<string> | null = null;

export function getMediaDir(): string {
  const dir = path.resolve(getDataDir(), 'media');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getSyncedManifestPath(): string {
  return path.join(getMediaDir(), '.cloud-synced.json');
}

function loadSyncedTargets(): Set<string> {
  if (syncedTargetsCache) return syncedTargetsCache;
  const set = new Set<string>();
  try {
    const manifestPath = getSyncedManifestPath();
    if (fs.existsSync(manifestPath)) {
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && item) set.add(item);
        }
      }
    }
  } catch {
    // Non-fatal manifest read failure
  }
  syncedTargetsCache = set;
  return set;
}

export function isCloudMediaTargetSynced(targetKey: string): boolean {
  return loadSyncedTargets().has(targetKey);
}

export function markCloudMediaTargetsSynced(targetKeys: string[]): void {
  if (targetKeys.length === 0) return;
  const set = loadSyncedTargets();
  let added = false;
  for (const key of targetKeys) {
    if (key && !set.has(key)) {
      set.add(key);
      added = true;
    }
  }
  if (!added) return;
  try {
    const manifestPath = getSyncedManifestPath();
    const tmpPath = `${manifestPath}.${crypto.randomUUID()}.tmp`;
    // Keep up to the most recent 25,000 synced target keys cleanly
    const entries = Array.from(set).slice(-25_000);
    fs.writeFileSync(tmpPath, JSON.stringify(entries), 'utf-8');
    fs.renameSync(tmpPath, manifestPath);
  } catch {
    // Non-fatal manifest persist failure
  }
}

export function getMimeTypeForMediaId(mediaId: string): string {
  const lower = mediaId.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export function isValidMediaId(val: unknown): val is string {
  return typeof val === 'string' && MEDIA_ID_REGEX.test(val.trim());
}

export function isValidMediaApiUrl(val: unknown): boolean {
  return typeof val === 'string' && MEDIA_URL_REGEX.test(val.trim());
}

export function extractMediaIdFromUrl(url?: string | null): string | null {
  if (typeof url !== 'string') return null;
  const match = url.trim().match(MEDIA_URL_REGEX);
  return match ? match[1] : null;
}

function setLruEntry(mediaId: string, entry: MediaCacheEntry): void {
  const existing = mediaLruCache.get(mediaId);
  if (existing) {
    mediaLruBytes -= existing.buffer.length;
    mediaLruCache.delete(mediaId);
  }
  mediaLruCache.set(mediaId, entry);
  mediaLruBytes += entry.buffer.length;

  while (mediaLruCache.size > MAX_LRU_ITEMS || mediaLruBytes > MAX_LRU_BYTES) {
    const oldestKey = mediaLruCache.keys().next().value;
    if (!oldestKey) break;
    const oldest = mediaLruCache.get(oldestKey);
    if (oldest) mediaLruBytes -= oldest.buffer.length;
    mediaLruCache.delete(oldestKey);
  }
}

function hasValidImageMagicBytes(buf: Buffer, ext: 'jpg' | 'png' | 'webp'): boolean {
  if (buf.length < 12) return false;
  if (ext === 'jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === 'png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === 'webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function parseAndValidateImageDataUrl(
  rawDataUrl: unknown
): { buffer: Buffer; ext: 'jpg' | 'png' | 'webp'; mimeType: string } | null {
  if (typeof rawDataUrl !== 'string') return null;
  const trimmed = rawDataUrl.trim();
  const match = trimmed.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;

  const rawSubtype = match[1].toLowerCase();
  const ext: 'jpg' | 'png' | 'webp' =
    rawSubtype === 'png' ? 'png' : rawSubtype === 'webp' ? 'webp' : 'jpg';
  const mimeType =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length < 12 || buffer.length > MAX_IMAGE_BYTES) return null;
  if (!hasValidImageMagicBytes(buffer, ext)) return null;

  return { buffer, ext, mimeType };
}

function resolveSafeMediaPath(mediaId: string): string | null {
  if (!isValidMediaId(mediaId)) return null;
  const mediaDir = getMediaDir();
  const resolved = path.resolve(mediaDir, mediaId);
  if (!resolved.startsWith(mediaDir + path.sep)) return null;
  return resolved;
}

export function saveMediaBufferToDisk(
  mediaId: string,
  buffer: Buffer
): { mediaId: string; url: string; mimeType: string } | null {
  const filePath = resolveSafeMediaPath(mediaId);
  if (!filePath || buffer.length < 12 || buffer.length > MAX_IMAGE_BYTES) return null;

  if (!fs.existsSync(filePath)) {
    const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpPath, buffer);
    fs.renameSync(tmpPath, filePath);
  }
  const mimeType = getMimeTypeForMediaId(mediaId);
  setLruEntry(mediaId, { buffer, mimeType });
  return {
    mediaId,
    url: `/api/media/${mediaId}`,
    mimeType,
  };
}

export function persistDataUrlToMedia(
  dataUrl: string
): { mediaId: string; url: string; mimeType: string; buffer: Buffer } | null {
  const parsed = parseAndValidateImageDataUrl(dataUrl);
  if (!parsed) return null;

  const hash = crypto.createHash('sha256').update(parsed.buffer).digest('hex').slice(0, 32);
  const mediaId = `img_${hash}.${parsed.ext}`;
  const saved = saveMediaBufferToDisk(mediaId, parsed.buffer);
  if (!saved) return null;

  return {
    ...saved,
    buffer: parsed.buffer,
  };
}

export function normalizeOrPersistImageUrl(rawUrl: unknown): {
  url: string;
  mediaId: string | null;
} {
  if (typeof rawUrl !== 'string') return { url: '', mediaId: null };
  const trimmed = rawUrl.trim();
  if (!trimmed) return { url: '', mediaId: null };

  if (trimmed.startsWith('data:image/')) {
    const saved = persistDataUrlToMedia(trimmed);
    if (saved) {
      return { url: saved.url, mediaId: saved.mediaId };
    }
    return { url: trimmed, mediaId: null };
  }

  const mediaId = extractMediaIdFromUrl(trimmed);
  if (mediaId) {
    return { url: `/api/media/${mediaId}`, mediaId };
  }

  return { url: trimmed, mediaId: null };
}

export function readMediaFromDiskOrCache(mediaId: string): MediaCacheEntry | null {
  if (!isValidMediaId(mediaId)) return null;
  const cached = mediaLruCache.get(mediaId);
  if (cached) {
    // Refresh LRU order
    mediaLruCache.delete(mediaId);
    mediaLruCache.set(mediaId, cached);
    return cached;
  }

  const filePath = resolveSafeMediaPath(mediaId);
  if (!filePath || !fs.existsSync(filePath)) return null;

  try {
    const buffer = fs.readFileSync(filePath);
    if (buffer.length === 0) return null;
    const entry: MediaCacheEntry = {
      buffer,
      mimeType: getMimeTypeForMediaId(mediaId),
    };
    setLruEntry(mediaId, entry);
    return entry;
  } catch {
    return null;
  }
}

export function extractInlineImagesInDb(db: DatabaseSchema): {
  changed: boolean;
  extractedMediaIds: string[];
} {
  let changed = false;
  const extracted = new Set<string>();

  for (const r of db.restaurants) {
    if (r.logoUrl && r.logoUrl.startsWith('data:image/')) {
      const saved = persistDataUrlToMedia(r.logoUrl);
      if (saved) {
        r.logoUrl = saved.url;
        extracted.add(saved.mediaId);
        changed = true;
      }
    }
    if (r.coverImageUrl && r.coverImageUrl.startsWith('data:image/')) {
      const saved = persistDataUrlToMedia(r.coverImageUrl);
      if (saved) {
        r.coverImageUrl = saved.url;
        extracted.add(saved.mediaId);
        changed = true;
      }
    }
  }

  for (const it of db.menuItems) {
    if (it.imageUrl && it.imageUrl.startsWith('data:image/')) {
      const saved = persistDataUrlToMedia(it.imageUrl);
      if (saved) {
        it.imageUrl = saved.url;
        extracted.add(saved.mediaId);
        changed = true;
      }
    }
    if (Array.isArray(it.imageUrls) && it.imageUrls.length > 0) {
      let arrChanged = false;
      const nextUrls = it.imageUrls.map((u) => {
        if (typeof u === 'string' && u.startsWith('data:image/')) {
          const saved = persistDataUrlToMedia(u);
          if (saved) {
            extracted.add(saved.mediaId);
            arrChanged = true;
            return saved.url;
          }
        }
        return u;
      });
      if (arrChanged) {
        it.imageUrls = Array.from(new Set(nextUrls));
        if (it.imageUrls[0]) {
          it.imageUrl = it.imageUrls[0];
        }
        changed = true;
      }
    }
  }

  for (const tbl of db.tables) {
    if (tbl.imageUrl && tbl.imageUrl.startsWith('data:image/')) {
      const saved = persistDataUrlToMedia(tbl.imageUrl);
      if (saved) {
        tbl.imageUrl = saved.url;
        extracted.add(saved.mediaId);
        changed = true;
      }
    }
  }

  return {
    changed,
    extractedMediaIds: Array.from(extracted),
  };
}

export function collectMediaIdsForRecords(records: {
  restaurants?: DatabaseSchema['restaurants'];
  menuItems?: DatabaseSchema['menuItems'];
  tables?: DatabaseSchema['tables'];
}): string[] {
  const ids = new Set<string>();
  const addUrl = (url?: string | null) => {
    const id = extractMediaIdFromUrl(url);
    if (id) ids.add(id);
  };

  for (const r of records.restaurants || []) {
    addUrl(r.logoUrl);
    addUrl(r.coverImageUrl);
  }
  for (const it of records.menuItems || []) {
    addUrl(it.imageUrl);
    for (const u of it.imageUrls || []) addUrl(u);
  }
  for (const t of records.tables || []) {
    addUrl(t.imageUrl);
  }
  return Array.from(ids);
}
