import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {
  getCustomImagesForItem,
  isPlatformDefaultImageUrl,
  type DatabaseSchema,
  type StoredUser,
  type FirebaseWebConfig,
} from './store.ts';
import {
  collectMediaIdsForRecords,
  extractInlineImagesInDb,
  getMimeTypeForMediaId,
  isCloudMediaTargetSynced,
  isValidMediaId,
  markCloudMediaTargetsSynced,
  persistDataUrlToMedia,
  readMediaFromDiskOrCache,
  saveMediaBufferToDisk,
} from './mediaStore.ts';
import type {
  CustomerOrder,
  CustomerReview,
  FoodFaqItem,
  MenuCategory,
  MenuItem,
  PaymentRecord,
  PosSyncLog,
  Restaurant,
  RestaurantNotification,
  RestaurantSupervisor,
  RestaurantTable,
  RestaurantWaiter,
  RestaurantDriver,
  TableReservation,
} from '../types.ts';

export interface FirestoreWorkspaceSnapshot {
  version: number;
  updatedAt: string;
  chunkCount?: number;
  user: Omit<StoredUser, 'passwordHash' | 'salt'>;
  restaurants: Restaurant[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  payments: PaymentRecord[];
  tables: RestaurantTable[];
  orders: CustomerOrder[];
  reservations: TableReservation[];
  notifications: RestaurantNotification[];
  supervisors: RestaurantSupervisor[];
  waiters: RestaurantWaiter[];
  drivers?: RestaurantDriver[];
  posLogs?: PosSyncLog[];
  reviews: CustomerReview[];
  foodFaqs: FoodFaqItem[];
}

export interface PublicMenuCloudSnapshot {
  version: number;
  updatedAt: string;
  chunkCount?: number;
  restaurant: Restaurant;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  tables: RestaurantTable[];
  reviews: CustomerReview[];
  foodFaqs: FoodFaqItem[];
}

interface ServiceAccountCreds {
  clientEmail: string;
  privateKey: string;
  projectId: string;
}

const CHUNK_SIZE_BYTES = 520_000;
const MAX_CHUNKS = 200;
const CHUNK_BATCH_CONCURRENCY = 4;

let cachedServiceToken: { token: string; expiresAtMs: number } | null = null;
let lastFirestoreSyncStatus: {
  lastSuccessAt: string | null;
  lastError: string | null;
  lastMode: 'service_account' | 'user_token' | 'none';
} = {
  lastSuccessAt: null,
  lastError: null,
  lastMode: 'none',
};

export function getFirestoreSyncStatus() {
  return { ...lastFirestoreSyncStatus };
}

export function encodeFirestoreGzipPayload(jsonStr: string): string {
  return zlib.gzipSync(Buffer.from(jsonStr, 'utf-8')).toString('base64');
}

export function decodeFirestorePayload<T>(
  rawPayload: string,
  encoding?: string
): T | null {
  if (!rawPayload) return null;
  try {
    if (encoding === 'gzip+base64') {
      const gunzipped = zlib.gunzipSync(Buffer.from(rawPayload, 'base64')).toString('utf-8');
      return JSON.parse(gunzipped) as T;
    }
    return JSON.parse(rawPayload) as T;
  } catch {
    return null;
  }
}

function getServiceAccountCredentials(fallbackProjectId?: string): ServiceAccountCreds | null {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        client_email?: string;
        private_key?: string;
        project_id?: string;
      };
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
          projectId: parsed.project_id || fallbackProjectId || '',
        };
      }
    } catch {
      // Ignore malformed optional JSON
    }
  }
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    fallbackProjectId ||
    ''
  ).trim();
  if (clientEmail && privateKey && projectId) {
    return { clientEmail, privateKey, projectId };
  }
  return null;
}

export function hasFirestoreServiceAccount(fallbackProjectId?: string): boolean {
  return Boolean(getServiceAccountCredentials(fallbackProjectId));
}

async function getServiceAccountAccessToken(creds: ServiceAccountCreds): Promise<string | null> {
  if (cachedServiceToken && Date.now() < cachedServiceToken.expiresAtMs - 60_000) {
    return cachedServiceToken.token;
  }
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claimSet = Buffer.from(
      JSON.stringify({
        iss: creds.clientEmail,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    ).toString('base64url');
    const unsigned = `${header}.${claimSet}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(unsigned);
    const signature = signer.sign(creds.privateKey, 'base64url');
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${encodeURIComponent(
        assertion
      )}`,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) return null;
    cachedServiceToken = {
      token: json.access_token,
      expiresAtMs: Date.now() + (json.expires_in || 3600) * 1000,
    };
    return json.access_token;
  } catch {
    return null;
  }
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  attempts = 2
): Promise<Response> {
  let lastErr: unknown = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        return res;
      }
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    if (i < attempts - 1) {
      await new Promise((r) => setTimeout(r, 250 * (i + 1)));
    }
  }
  throw lastErr || new Error('Firestore request failed');
}

function getAllUserUidSet(user: StoredUser): Set<string> {
  const set = new Set<string>();
  if (user.firebaseUid) set.add(user.firebaseUid);
  for (const uid of user.linkedFirebaseUids || []) {
    if (uid) set.add(uid);
  }
  return set;
}

export function buildOwnerWorkspaceSnapshot(
  db: DatabaseSchema,
  user: StoredUser
): FirestoreWorkspaceSnapshot {
  const uidSet = getAllUserUidSet(user);
  const ownedRests = db.restaurants.filter(
    (r) =>
      r.ownerId !== 'system_showcase' &&
      (r.ownerId === user.id || (r.ownerFirebaseUid && uidSet.has(r.ownerFirebaseUid)))
  );
  const restIds = new Set(ownedRests.map((r) => r.id));
  const { passwordHash: _ph, salt: _s, ...safeUser } = user;
  return {
    version: 3,
    updatedAt: new Date().toISOString(),
    user: safeUser,
    restaurants: ownedRests,
    // Always preserve ALL categories & menuItems (supports 1,000+ items & 100+ categories cleanly)
    categories: db.categories.filter((c) => restIds.has(c.restaurantId)),
    menuItems: db.menuItems.filter((i) => restIds.has(i.restaurantId)),
    payments: db.payments.filter((p) => p.userId === user.id || restIds.has(p.restaurantId)),
    tables: db.tables.filter((t) => restIds.has(t.restaurantId)),
    orders: db.orders.filter((o) => restIds.has(o.restaurantId)).slice(-300),
    reservations: db.reservations.filter((r) => restIds.has(r.restaurantId)).slice(-200),
    notifications: db.notifications.filter((n) => restIds.has(n.restaurantId)).slice(-100),
    supervisors: db.supervisors.filter((s) => restIds.has(s.restaurantId)),
    waiters: db.waiters.filter((w) => restIds.has(w.restaurantId)),
    drivers: (db.drivers || []).filter((d) => restIds.has(d.restaurantId)),
    posLogs: (db.posLogs || []).filter((lg) => restIds.has(lg.restaurantId)).slice(-200),
    reviews: db.reviews.filter((rv) => restIds.has(rv.restaurantId)).slice(-120),
    foodFaqs: db.foodFaqs.filter((fq) => restIds.has(fq.restaurantId)).slice(-120),
  };
}

function buildCompactFallbackSnapshot(snapshot: FirestoreWorkspaceSnapshot): FirestoreWorkspaceSnapshot {
  // Never strip /api/media/... URLs or replace customer dish photos with platform presets!
  // Only guard against any unextracted oversized inline base64 strings (> 20KB) as a last resort.
  const keepLightweightUrl = (url?: string): string => {
    if (!url) return '';
    if (url.startsWith('data:image/') && url.length > 20_000) {
      const saved = persistDataUrlToMedia(url);
      if (saved) return saved.url;
      return '';
    }
    return url;
  };
  return {
    ...snapshot,
    orders: snapshot.orders.slice(-50),
    notifications: snapshot.notifications.slice(-15),
    posLogs: (snapshot.posLogs || []).slice(-40),
    restaurants: snapshot.restaurants.map((r) => ({
      ...r,
      logoUrl: keepLightweightUrl(r.logoUrl) || r.logoUrl || '/assets/aistudio/1795612252867_04bc7e00.jpg',
      coverImageUrl: keepLightweightUrl(r.coverImageUrl),
    })),
    menuItems: snapshot.menuItems.map((it) => {
      const nextPrimary = keepLightweightUrl(it.imageUrl) || it.imageUrl;
      const nextGallery = (it.imageUrls || [])
        .map((u) => keepLightweightUrl(u))
        .filter((u) => u.length > 0);
      return {
        ...it,
        imageUrl: nextPrimary || nextGallery[0] || '',
        imageUrls: nextGallery.length > 0 ? nextGallery : nextPrimary ? [nextPrimary] : [],
      };
    }),
  };
}

const inFlightMediaRestores = new Map<string, Promise<{ buffer: Buffer; mimeType: string } | null>>();

function extractInlineImagesFromSnapshotRecords(records: {
  restaurants?: Restaurant[];
  menuItems?: MenuItem[];
  tables?: RestaurantTable[];
}): void {
  for (const r of records.restaurants || []) {
    if (r.logoUrl && r.logoUrl.startsWith('data:image/')) {
      const saved = persistDataUrlToMedia(r.logoUrl);
      if (saved) r.logoUrl = saved.url;
    }
    if (r.coverImageUrl && r.coverImageUrl.startsWith('data:image/')) {
      const saved = persistDataUrlToMedia(r.coverImageUrl);
      if (saved) r.coverImageUrl = saved.url;
    }
  }
  for (const it of records.menuItems || []) {
    if (it.imageUrl && it.imageUrl.startsWith('data:image/')) {
      const saved = persistDataUrlToMedia(it.imageUrl);
      if (saved) it.imageUrl = saved.url;
    }
    if (Array.isArray(it.imageUrls) && it.imageUrls.length > 0) {
      it.imageUrls = Array.from(
        new Set(
          it.imageUrls.map((u) => {
            if (typeof u === 'string' && u.startsWith('data:image/')) {
              const saved = persistDataUrlToMedia(u);
              if (saved) return saved.url;
            }
            return u;
          })
        )
      );
      if (it.imageUrls[0]) {
        it.imageUrl = it.imageUrls[0];
      }
    }
  }
  for (const tbl of records.tables || []) {
    if (tbl.imageUrl && tbl.imageUrl.startsWith('data:image/')) {
      const saved = persistDataUrlToMedia(tbl.imageUrl);
      if (saved) tbl.imageUrl = saved.url;
    }
  }
}

export async function syncMediaIdsToFirestore(
  mediaIds: string[],
  opts: {
    firebaseUid?: string;
    idToken?: string;
    fbCfg: FirebaseWebConfig | null;
  }
): Promise<{ syncedCount: number; skippedCount: number }> {
  const uniqueIds = Array.from(new Set(mediaIds.filter((id) => isValidMediaId(id))));
  if (uniqueIds.length === 0) return { syncedCount: 0, skippedCount: 0 };

  const creds = getServiceAccountCredentials(opts.fbCfg?.projectId);
  const projectId = opts.fbCfg?.projectId || creds?.projectId || '';
  if (!projectId) return { syncedCount: 0, skippedCount: uniqueIds.length };

  const projectBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents`;
  const saToken = creds ? await getServiceAccountAccessToken(creds) : null;
  const userUid = opts.firebaseUid || '';
  const userToken = opts.idToken || '';

  if (!saToken && !(userUid && userToken)) {
    return { syncedCount: 0, skippedCount: uniqueIds.length };
  }

  let syncedCount = 0;
  let skippedCount = 0;
  const newlySyncedKeys: string[] = [];
  const now = new Date().toISOString();

  // Process in small batches so uploading 1-3 new photos is instant and large backfills don't spike memory
  for (let start = 0; start < uniqueIds.length; start += 4) {
    const batch = uniqueIds.slice(start, start + 4);
    await Promise.all(
      batch.map(async (mediaId) => {
        const mediaEntry = readMediaFromDiskOrCache(mediaId);
        if (!mediaEntry) {
          skippedCount += 1;
          return;
        }
        const dataBase64 = mediaEntry.buffer.toString('base64');
        if (dataBase64.length > 900_000) {
          skippedCount += 1;
          return;
        }

        const jobs: Array<{ key: string; promise: Promise<void> }> = [];
        const baseFields: Record<string, { stringValue: string }> = {
          mediaId: { stringValue: mediaId },
          slug: { stringValue: `media_${mediaId}` },
          mimeType: { stringValue: mediaEntry.mimeType },
          dataBase64: { stringValue: dataBase64 },
          updatedAt: { stringValue: now },
        };
        if (userUid) {
          baseFields.ownerUid = { stringValue: userUid };
        }

        if (saToken) {
          const saKey = `sa:${mediaId}`;
          if (!isCloudMediaTargetSynced(saKey)) {
            jobs.push({
              key: saKey,
              promise: fetchWithRetry(
                `${projectBase}/menuplus_media/${encodeURIComponent(mediaId)}`,
                {
                  method: 'PATCH',
                  headers: {
                    Authorization: `Bearer ${saToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({ fields: baseFields }),
                },
                2
              )
                .then((res) => {
                  if (res.ok) {
                    newlySyncedKeys.push(saKey);
                    syncedCount += 1;
                  }
                })
                .catch(() => undefined),
            });
          }
          const pubSaKey = `pub:${mediaId}`;
          if (!isCloudMediaTargetSynced(pubSaKey)) {
            jobs.push({
              key: pubSaKey,
              promise: fetchWithRetry(
                `${projectBase}/menuplus_public_menus/${encodeURIComponent(`media_${mediaId}`)}`,
                {
                  method: 'PATCH',
                  headers: {
                    Authorization: `Bearer ${saToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({ fields: baseFields }),
                },
                2
              )
                .then((res) => {
                  if (res.ok) {
                    newlySyncedKeys.push(pubSaKey);
                  }
                })
                .catch(() => undefined),
            });
          }
        }

        if (userUid && userToken) {
          const pubUserKey = `pub:${mediaId}`;
          if (!saToken && !isCloudMediaTargetSynced(pubUserKey)) {
            jobs.push({
              key: pubUserKey,
              promise: fetchWithRetry(
                `${projectBase}/menuplus_public_menus/${encodeURIComponent(`media_${mediaId}`)}`,
                {
                  method: 'PATCH',
                  headers: {
                    Authorization: `Bearer ${userToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({ fields: baseFields }),
                },
                2
              )
                .then((res) => {
                  if (res.ok) {
                    newlySyncedKeys.push(pubUserKey);
                    syncedCount += 1;
                  }
                })
                .catch(() => undefined),
            });
          }

          const wsKey = `ws:${userUid}:${mediaId}`;
          if (!isCloudMediaTargetSynced(wsKey)) {
            jobs.push({
              key: wsKey,
              promise: fetchWithRetry(
                `${projectBase}/menuplus_workspaces/${encodeURIComponent(
                  userUid
                )}/chunks/${encodeURIComponent(`img_${mediaId}`)}`,
                {
                  method: 'PATCH',
                  headers: {
                    Authorization: `Bearer ${userToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({ fields: baseFields }),
                },
                2
              )
                .then((res) => {
                  if (res.ok) {
                    newlySyncedKeys.push(wsKey);
                    syncedCount += 1;
                  }
                })
                .catch(() => undefined),
            });
          }
        }

        if (jobs.length === 0) {
          skippedCount += 1;
          return;
        }
        await Promise.allSettled(jobs.map((j) => j.promise));
      })
    );
  }

  if (newlySyncedKeys.length > 0) {
    markCloudMediaTargetsSynced(newlySyncedKeys);
  }
  return { syncedCount, skippedCount };
}

export async function loadMediaFromFirestore(
  mediaId: string,
  opts: {
    fbCfg: FirebaseWebConfig | null;
    hintUid?: string;
    hintToken?: string;
  }
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!isValidMediaId(mediaId)) return null;
  const existingLocal = readMediaFromDiskOrCache(mediaId);
  if (existingLocal) return existingLocal;

  const inflight = inFlightMediaRestores.get(mediaId);
  if (inflight) return inflight;

  const promise = (async (): Promise<{ buffer: Buffer; mimeType: string } | null> => {
    const creds = getServiceAccountCredentials(opts.fbCfg?.projectId);
    const projectId = opts.fbCfg?.projectId || creds?.projectId || '';
    if (!projectId) return null;

    const projectBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents`;
    const saToken = creds ? await getServiceAccountAccessToken(creds) : null;

    const tryFetchDoc = async (
      url: string,
      authToken?: string | null
    ): Promise<{ buffer: Buffer; mimeType: string } | null> => {
      try {
        const headers: Record<string, string> = {};
        if (authToken) headers.Authorization = `Bearer ${authToken}`;
        const res = await fetchWithRetry(url, { method: 'GET', headers }, 1);
        if (!res.ok) return null;
        const doc = (await res.json()) as {
          fields?: {
            dataBase64?: { stringValue?: string };
            mimeType?: { stringValue?: string };
          };
        };
        const b64 = doc.fields?.dataBase64?.stringValue;
        if (!b64) return null;
        const buf = Buffer.from(b64, 'base64');
        const saved = saveMediaBufferToDisk(mediaId, buf);
        if (!saved) return null;
        return {
          buffer: buf,
          mimeType: doc.fields?.mimeType?.stringValue || getMimeTypeForMediaId(mediaId),
        };
      } catch {
        return null;
      }
    };

    if (saToken) {
      const fromMediaCol = await tryFetchDoc(
        `${projectBase}/menuplus_media/${encodeURIComponent(mediaId)}`,
        saToken
      );
      if (fromMediaCol) return fromMediaCol;
    }

    const fromPublicDoc = await tryFetchDoc(
      `${projectBase}/menuplus_public_menus/${encodeURIComponent(`media_${mediaId}`)}`,
      saToken
    );
    if (fromPublicDoc) return fromPublicDoc;

    if (opts.hintUid && (saToken || opts.hintToken)) {
      const fromWorkspaceChunk = await tryFetchDoc(
        `${projectBase}/menuplus_workspaces/${encodeURIComponent(
          opts.hintUid
        )}/chunks/${encodeURIComponent(`img_${mediaId}`)}`,
        opts.hintToken || saToken
      );
      if (fromWorkspaceChunk) return fromWorkspaceChunk;
    }

    return null;
  })().finally(() => {
    inFlightMediaRestores.delete(mediaId);
  });

  inFlightMediaRestores.set(mediaId, promise);
  return promise;
}

function chunkString(str: string, chunkSize: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < str.length; i += chunkSize) {
    out.push(str.slice(i, i + chunkSize));
  }
  return out;
}

async function runBatchedChunkUploads<T>(
  items: T[],
  batchSize: number,
  worker: (item: T, index: number) => Promise<Response>
): Promise<Response[]> {
  const results: Response[] = [];
  for (let start = 0; start < items.length; start += batchSize) {
    const slice = items.slice(start, start + batchSize);
    const batchOut = await Promise.all(
      slice.map((item, offset) => worker(item, start + offset))
    );
    results.push(...batchOut);
  }
  return results;
}

async function runBatchedChunkReads(
  urls: string[],
  headers: Record<string, string>,
  batchSize = 6
): Promise<Response[]> {
  const results: Response[] = [];
  for (let start = 0; start < urls.length; start += batchSize) {
    const slice = urls.slice(start, start + batchSize);
    const batchOut = await Promise.all(
      slice.map((url) => fetchWithRetry(url, { method: 'GET', headers }))
    );
    results.push(...batchOut);
  }
  return results;
}

export async function saveUserWorkspaceToFirestore(
  firebaseUid: string,
  idToken: string,
  fbCfg: FirebaseWebConfig | null,
  db: DatabaseSchema,
  user: StoredUser
): Promise<{ ok: boolean; error?: string }> {
  if (!fbCfg?.projectId || !firebaseUid || !idToken) {
    return { ok: false, error: 'missing_credentials' };
  }
  const projectBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    fbCfg.projectId
  )}/databases/(default)/documents`;
  const mainDocUrl = `${projectBase}/menuplus_workspaces/${encodeURIComponent(firebaseUid)}`;

  try {
    // Convert any lingering inline base64 images to permanent content-addressed /api/media/ URLs first
    extractInlineImagesInDb(db);
    const snapshot = buildOwnerWorkspaceSnapshot(db, user);
    const referencedMediaIds = collectMediaIdsForRecords({
      restaurants: snapshot.restaurants,
      menuItems: snapshot.menuItems,
      tables: snapshot.tables,
    });
    if (referencedMediaIds.length > 0) {
      await syncMediaIdsToFirestore(referencedMediaIds, {
        firebaseUid,
        idToken,
        fbCfg,
      }).catch(() => undefined);
    }

    const fullJson = JSON.stringify(snapshot);
    const compressedPayload = encodeFirestoreGzipPayload(fullJson);

    if (compressedPayload.length <= CHUNK_SIZE_BYTES) {
      const res = await fetchWithRetry(mainDocUrl, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            ownerUid: { stringValue: firebaseUid },
            email: { stringValue: user.email },
            updatedAt: { stringValue: snapshot.updatedAt },
            chunkCount: { integerValue: '0' },
            payloadEncoding: { stringValue: 'gzip+base64' },
            payloadGzipBase64: { stringValue: compressedPayload },
            payloadJson: { stringValue: '' },
          },
        }),
      });
      if (!res.ok) {
        const msg = `HTTP ${res.status}`;
        lastFirestoreSyncStatus = { ...lastFirestoreSyncStatus, lastError: msg };
        return { ok: false, error: msg };
      }
      lastFirestoreSyncStatus = {
        lastSuccessAt: new Date().toISOString(),
        lastError: null,
        lastMode: 'user_token',
      };
    } else {
      // Sharded write of the gzip+base64 stream across batched chunks (up to ~100MB compressed capacity)
      const chunks = chunkString(compressedPayload, CHUNK_SIZE_BYTES).slice(0, MAX_CHUNKS);
      const chunkResults = await runBatchedChunkUploads(
        chunks,
        CHUNK_BATCH_CONCURRENCY,
        (chunkStr, idx) =>
          fetchWithRetry(`${mainDocUrl}/chunks/part_${idx}`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${idToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              fields: {
                ownerUid: { stringValue: firebaseUid },
                email: { stringValue: user.email },
                index: { integerValue: String(idx) },
                data: { stringValue: chunkStr },
                payloadEncoding: { stringValue: 'gzip+base64' },
                updatedAt: { stringValue: snapshot.updatedAt },
              },
            }),
          })
      );

      const allChunksOk = chunkResults.every((r) => r.ok);
      // Lightweight fallback keeps ALL /api/media/... dish photos intact (never overwrites with presets)
      const compactSnapshot = buildCompactFallbackSnapshot(snapshot);
      const compactCompressed = encodeFirestoreGzipPayload(JSON.stringify(compactSnapshot));
      const mainFallbackGzip = compactCompressed.length <= 760_000 ? compactCompressed : '';

      const manifestRes = await fetchWithRetry(mainDocUrl, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            ownerUid: { stringValue: firebaseUid },
            email: { stringValue: user.email },
            updatedAt: { stringValue: snapshot.updatedAt },
            chunkCount: { integerValue: allChunksOk ? String(chunks.length) : '0' },
            payloadEncoding: { stringValue: 'gzip+base64' },
            payloadGzipBase64: { stringValue: mainFallbackGzip },
            payloadJson: { stringValue: '' },
          },
        }),
      });
      if (!manifestRes.ok) {
        const msg = `HTTP ${manifestRes.status}`;
        lastFirestoreSyncStatus = { ...lastFirestoreSyncStatus, lastError: msg };
        return { ok: false, error: msg };
      }
      lastFirestoreSyncStatus = {
        lastSuccessAt: new Date().toISOString(),
        lastError: allChunksOk ? null : 'partial_chunk_fallback',
        lastMode: 'user_token',
      };
    }

    // Mirror safe public menu snapshots compressed with gzip+base64.
    // Because images are stored as compact /api/media/... URLs, 1,000+ dishes x 3 photos fit in a single doc,
    // and ultra-massive catalogs shard cleanly across top-level docs without EVER dropping or replacing images.
    const publicMirrorJobs: Promise<unknown>[] = [];
    for (const rest of snapshot.restaurants) {
      if (!rest.slug || rest.ownerId === 'system_showcase') continue;
      const safeRest: Restaurant = {
        ...rest,
        orderCancellationCode: undefined,
        printerPairingToken: undefined,
        kitchenDepartments: undefined,
        posConfig: undefined,
        kycProfile: undefined,
      };
      const pubPayload: PublicMenuCloudSnapshot = {
        version: 3,
        updatedAt: snapshot.updatedAt,
        restaurant: safeRest,
        categories: snapshot.categories.filter((c) => c.restaurantId === rest.id),
        menuItems: snapshot.menuItems.filter((i) => i.restaurantId === rest.id),
        tables: snapshot.tables.filter((t) => t.restaurantId === rest.id),
        reviews: snapshot.reviews.filter((rv) => rv.restaurantId === rest.id),
        foodFaqs: snapshot.foodFaqs.filter((fq) => fq.restaurantId === rest.id),
      };
      const pubGzip = encodeFirestoreGzipPayload(JSON.stringify(pubPayload));
      if (pubGzip.length <= CHUNK_SIZE_BYTES) {
        publicMirrorJobs.push(
          fetchWithRetry(
            `${projectBase}/menuplus_public_menus/${encodeURIComponent(rest.slug)}`,
            {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${idToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                fields: {
                  slug: { stringValue: rest.slug },
                  ownerUid: { stringValue: firebaseUid },
                  updatedAt: { stringValue: snapshot.updatedAt },
                  chunkCount: { integerValue: '0' },
                  payloadEncoding: { stringValue: 'gzip+base64' },
                  payloadGzipBase64: { stringValue: pubGzip },
                  payloadJson: { stringValue: '' },
                },
              }),
            },
            1
          ).catch(() => undefined)
        );
      } else {
        const pubChunks = chunkString(pubGzip, CHUNK_SIZE_BYTES).slice(0, MAX_CHUNKS);
        publicMirrorJobs.push(
          (async () => {
            const partRes = await runBatchedChunkUploads(
              pubChunks,
              CHUNK_BATCH_CONCURRENCY,
              (partStr, idx) =>
                fetchWithRetry(
                  `${projectBase}/menuplus_public_menus/${encodeURIComponent(
                    `${rest.slug}__p${idx}`
                  )}`,
                  {
                    method: 'PATCH',
                    headers: {
                      Authorization: `Bearer ${idToken}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                      fields: {
                        slug: { stringValue: `${rest.slug}__p${idx}` },
                        ownerUid: { stringValue: firebaseUid },
                        index: { integerValue: String(idx) },
                        data: { stringValue: partStr },
                        payloadEncoding: { stringValue: 'gzip+base64' },
                        updatedAt: { stringValue: snapshot.updatedAt },
                      },
                    }),
                  },
                  1
                )
            );
            const allPartsOk = partRes.every((r) => r.ok);
            await fetchWithRetry(
              `${projectBase}/menuplus_public_menus/${encodeURIComponent(rest.slug)}`,
              {
                method: 'PATCH',
                headers: {
                  Authorization: `Bearer ${idToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  fields: {
                    slug: { stringValue: rest.slug },
                    ownerUid: { stringValue: firebaseUid },
                    updatedAt: { stringValue: snapshot.updatedAt },
                    chunkCount: { integerValue: allPartsOk ? String(pubChunks.length) : '0' },
                    payloadEncoding: { stringValue: 'gzip+base64' },
                    payloadGzipBase64: { stringValue: '' },
                    payloadJson: { stringValue: '' },
                  },
                }),
              },
              1
            );
          })().catch(() => undefined)
        );
      }
    }
    if (publicMirrorJobs.length > 0) {
      await Promise.allSettled(publicMirrorJobs);
    }

    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'network_error';
    lastFirestoreSyncStatus = { ...lastFirestoreSyncStatus, lastError: msg };
    return { ok: false, error: msg };
  }
}

export type WorkspaceLoadResult =
  | { status: 'found'; snapshot: FirestoreWorkspaceSnapshot }
  | { status: 'not_found' }
  | { status: 'error'; error: string };

export async function loadUserWorkspaceDetailed(
  firebaseUid: string,
  idToken: string,
  fbCfg: FirebaseWebConfig | null
): Promise<WorkspaceLoadResult> {
  if (!fbCfg?.projectId || !firebaseUid || !idToken) {
    return { status: 'error', error: 'missing_credentials' };
  }
  try {
    const projectBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fbCfg.projectId
    )}/databases/(default)/documents`;
    const mainDocUrl = `${projectBase}/menuplus_workspaces/${encodeURIComponent(firebaseUid)}`;
    const res = await fetchWithRetry(mainDocUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (res.status === 404) {
      return { status: 'not_found' };
    }
    if (!res.ok) {
      const msg = `HTTP ${res.status}`;
      lastFirestoreSyncStatus = { ...lastFirestoreSyncStatus, lastError: msg };
      return { status: 'error', error: msg };
    }
    const doc = (await res.json()) as {
      fields?: {
        chunkCount?: { integerValue?: string };
        payloadEncoding?: { stringValue?: string };
        payloadGzipBase64?: { stringValue?: string };
        payloadJson?: { stringValue?: string };
      };
    };

    const encoding = doc.fields?.payloadEncoding?.stringValue;
    const chunkCount = Number.parseInt(doc.fields?.chunkCount?.integerValue || '0', 10);
    if (Number.isFinite(chunkCount) && chunkCount > 0 && chunkCount <= MAX_CHUNKS) {
      const chunkUrls = Array.from(
        { length: chunkCount },
        (_, idx) => `${mainDocUrl}/chunks/part_${idx}`
      );
      const partResponses = await runBatchedChunkReads(
        chunkUrls,
        { Authorization: `Bearer ${idToken}` },
        6
      );
      if (partResponses.every((r) => r.ok)) {
        const partDocs = await Promise.all(
          partResponses.map(
            (r) =>
              r.json() as Promise<{
                fields?: {
                  data?: { stringValue?: string };
                  payloadEncoding?: { stringValue?: string };
                };
              }>
          )
        );
        const reassembled = partDocs.map((p) => p.fields?.data?.stringValue || '').join('');
        const chunkEncoding =
          partDocs[0]?.fields?.payloadEncoding?.stringValue || encoding;
        if (reassembled) {
          const parsed = decodeFirestorePayload<FirestoreWorkspaceSnapshot>(
            reassembled,
            chunkEncoding
          );
          if (parsed?.user?.id && parsed?.user?.email) {
            extractInlineImagesFromSnapshotRecords(parsed);
            return { status: 'found', snapshot: parsed };
          }
        }
      }
    }

    const rawGzip = doc.fields?.payloadGzipBase64?.stringValue;
    if (rawGzip) {
      const parsedGzip = decodeFirestorePayload<FirestoreWorkspaceSnapshot>(
        rawGzip,
        'gzip+base64'
      );
      if (parsedGzip?.user?.id && parsedGzip?.user?.email) {
        extractInlineImagesFromSnapshotRecords(parsedGzip);
        return { status: 'found', snapshot: parsedGzip };
      }
    }

    const raw = doc.fields?.payloadJson?.stringValue;
    if (!raw) return { status: 'not_found' };
    const parsed = decodeFirestorePayload<FirestoreWorkspaceSnapshot>(raw, encoding);
    if (!parsed || !parsed.user || !parsed.user.id || !parsed.user.email) {
      return { status: 'not_found' };
    }
    extractInlineImagesFromSnapshotRecords(parsed);
    return { status: 'found', snapshot: parsed };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'network_error';
    lastFirestoreSyncStatus = { ...lastFirestoreSyncStatus, lastError: msg };
    return { status: 'error', error: msg };
  }
}

export async function loadUserWorkspaceFromFirestore(
  firebaseUid: string,
  idToken: string,
  fbCfg: FirebaseWebConfig | null
): Promise<FirestoreWorkspaceSnapshot | null> {
  const res = await loadUserWorkspaceDetailed(firebaseUid, idToken, fbCfg);
  return res.status === 'found' ? res.snapshot : null;
}

export async function loadPublicMenuFromFirestore(
  slug: string,
  fbCfg: FirebaseWebConfig | null
): Promise<PublicMenuCloudSnapshot | null> {
  if (!fbCfg?.projectId || !slug) return null;
  try {
    const projectBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fbCfg.projectId
    )}/databases/(default)/documents`;
    const headers: Record<string, string> = {};
    const sa = getServiceAccountCredentials(fbCfg.projectId);
    if (sa) {
      const saToken = await getServiceAccountAccessToken(sa);
      if (saToken) headers.Authorization = `Bearer ${saToken}`;
    }
    const res = await fetchWithRetry(
      `${projectBase}/menuplus_public_menus/${encodeURIComponent(slug)}`,
      { method: 'GET', headers },
      1
    );
    if (!res.ok) return null;
    const doc = (await res.json()) as {
      fields?: {
        chunkCount?: { integerValue?: string };
        payloadEncoding?: { stringValue?: string };
        payloadGzipBase64?: { stringValue?: string };
        payloadJson?: { stringValue?: string };
      };
    };

    const chunkCount = Number.parseInt(doc.fields?.chunkCount?.integerValue || '0', 10);
    if (Number.isFinite(chunkCount) && chunkCount > 0 && chunkCount <= MAX_CHUNKS) {
      const partUrls = Array.from(
        { length: chunkCount },
        (_, idx) => `${projectBase}/menuplus_public_menus/${encodeURIComponent(`${slug}__p${idx}`)}`
      );
      const partResponses = await runBatchedChunkReads(partUrls, headers, 6);
      if (partResponses.every((r) => r.ok)) {
        const partDocs = await Promise.all(
          partResponses.map(
            (r) =>
              r.json() as Promise<{
                fields?: {
                  data?: { stringValue?: string };
                  payloadEncoding?: { stringValue?: string };
                };
              }>
          )
        );
        const reassembled = partDocs.map((p) => p.fields?.data?.stringValue || '').join('');
        const enc = partDocs[0]?.fields?.payloadEncoding?.stringValue || 'gzip+base64';
        if (reassembled) {
          const parsedChunked = decodeFirestorePayload<PublicMenuCloudSnapshot>(reassembled, enc);
          if (parsedChunked?.restaurant?.id && parsedChunked?.restaurant?.slug) {
            extractInlineImagesFromSnapshotRecords({
              restaurants: [parsedChunked.restaurant],
              menuItems: parsedChunked.menuItems,
              tables: parsedChunked.tables,
            });
            return parsedChunked;
          }
        }
      }
    }

    const rawGzip = doc.fields?.payloadGzipBase64?.stringValue;
    if (rawGzip) {
      const parsedGzip = decodeFirestorePayload<PublicMenuCloudSnapshot>(rawGzip, 'gzip+base64');
      if (parsedGzip?.restaurant?.id && parsedGzip?.restaurant?.slug) {
        extractInlineImagesFromSnapshotRecords({
          restaurants: [parsedGzip.restaurant],
          menuItems: parsedGzip.menuItems,
          tables: parsedGzip.tables,
        });
        return parsedGzip;
      }
    }
    const raw = doc.fields?.payloadJson?.stringValue;
    if (!raw) return null;
    const parsed = decodeFirestorePayload<PublicMenuCloudSnapshot>(
      raw,
      doc.fields?.payloadEncoding?.stringValue
    );
    if (!parsed?.restaurant?.id || !parsed?.restaurant?.slug) return null;
    extractInlineImagesFromSnapshotRecords({
      restaurants: [parsed.restaurant],
      menuItems: parsed.menuItems,
      tables: parsed.tables,
    });
    return parsed;
  } catch {
    return null;
  }
}

function upsertById<T extends { id: string }>(
  arr: T[],
  incoming: T[] | undefined,
  shouldOverwrite?: (existing: T, next: T) => boolean | T
): void {
  if (!Array.isArray(incoming)) return;
  const idxMap = new Map<string, number>();
  arr.forEach((x, idx) => {
    if (x?.id) idxMap.set(x.id, idx);
  });
  for (const item of incoming) {
    if (!item || !item.id) continue;
    const existingIdx = idxMap.get(item.id);
    if (existingIdx === undefined) {
      idxMap.set(item.id, arr.length);
      arr.push(item);
    } else if (shouldOverwrite) {
      const decision = shouldOverwrite(arr[existingIdx], item);
      if (decision === true) {
        arr[existingIdx] = item;
      } else if (decision && typeof decision === 'object') {
        arr[existingIdx] = decision;
      }
    }
  }
}

function mergeMenuItemSafely(existing: MenuItem, next: MenuItem): MenuItem {
  const existingCustom = getCustomImagesForItem(existing);
  const nextCustom = getCustomImagesForItem(next);
  const existingTs = Date.parse(existing.posUpdatedAt || existing.createdAt || '') || 0;
  const nextTs = Date.parse(next.posUpdatedAt || next.createdAt || '') || 0;
  const base = nextTs >= existingTs ? next : existing;

  // NEVER downgrade customer-uploaded dish photos to platform placeholder presets
  if (existingCustom.length > 0 && nextCustom.length === 0) {
    return {
      ...base,
      imageUrl: existingCustom[0],
      imageUrls: existingCustom,
    };
  }
  if (nextCustom.length > 0 && existingCustom.length === 0) {
    return {
      ...base,
      imageUrl: nextCustom[0],
      imageUrls: nextCustom,
    };
  }
  return base;
}

export function mergePublicMenuSnapshotIntoDb(
  draft: DatabaseSchema,
  pub: PublicMenuCloudSnapshot
): void {
  const rest = pub.restaurant;
  if (!rest || !rest.id || rest.ownerId === 'system_showcase') return;
  upsertById(draft.restaurants, [{ ...rest, needsProfileSetup: false }], (existing, next) => {
    const existingName = existing.name || '';
    const keepExistingLogo =
      !isPlatformDefaultImageUrl(existing.logoUrl) && isPlatformDefaultImageUrl(next.logoUrl);
    const keepExistingCover =
      !isPlatformDefaultImageUrl(existing.coverImageUrl) && isPlatformDefaultImageUrl(next.coverImageUrl);
    if (!existingName && Boolean(next.name)) {
      return {
        ...next,
        logoUrl: keepExistingLogo ? existing.logoUrl : next.logoUrl,
        coverImageUrl: keepExistingCover ? existing.coverImageUrl : next.coverImageUrl,
      };
    }
    return {
      ...existing,
      logoUrl:
        isPlatformDefaultImageUrl(existing.logoUrl) && !isPlatformDefaultImageUrl(next.logoUrl)
          ? next.logoUrl
          : existing.logoUrl,
      coverImageUrl:
        isPlatformDefaultImageUrl(existing.coverImageUrl) && !isPlatformDefaultImageUrl(next.coverImageUrl)
          ? next.coverImageUrl
          : existing.coverImageUrl,
    };
  });
  upsertById(draft.categories, pub.categories);
  upsertById(draft.menuItems, pub.menuItems, mergeMenuItemSafely);
  upsertById(draft.tables, pub.tables, (existing, next) => {
    const keepExisting = !isPlatformDefaultImageUrl(existing.imageUrl) && isPlatformDefaultImageUrl(next.imageUrl);
    if (!keepExisting && isPlatformDefaultImageUrl(existing.imageUrl) && !isPlatformDefaultImageUrl(next.imageUrl)) {
      return next;
    }
    return existing;
  });
  upsertById(draft.reviews, pub.reviews);
  upsertById(draft.foodFaqs, pub.foodFaqs);
}

export function mergeSnapshotIntoDb(
  draft: DatabaseSchema,
  snapshot: FirestoreWorkspaceSnapshot,
  firebaseUid: string
): StoredUser {
  const cleanEmail = snapshot.user.email.trim().toLowerCase();
  const existingUser = draft.users.find(
    (u) =>
      (firebaseUid &&
        (u.firebaseUid === firebaseUid || u.linkedFirebaseUids?.includes(firebaseUid))) ||
      u.email.trim().toLowerCase() === cleanEmail
  );

  let targetUser: StoredUser;
  if (existingUser) {
    existingUser.firebaseUid = existingUser.firebaseUid || firebaseUid;
    existingUser.linkedFirebaseUids = Array.from(
      new Set([...(existingUser.linkedFirebaseUids || []), firebaseUid].filter(Boolean))
    );
    if (!existingUser.phone && snapshot.user.phone) existingUser.phone = snapshot.user.phone;
    if (!existingUser.businessType && snapshot.user.businessType) {
      existingUser.businessType = snapshot.user.businessType;
    }
    targetUser = existingUser;
  } else {
    targetUser = {
      ...snapshot.user,
      email: cleanEmail,
      firebaseUid: snapshot.user.firebaseUid || firebaseUid,
      linkedFirebaseUids: Array.from(
        new Set([...(snapshot.user.linkedFirebaseUids || []), firebaseUid].filter(Boolean))
      ),
      authProviders: snapshot.user.authProviders?.length
        ? snapshot.user.authProviders
        : [snapshot.user.provider],
      passwordHash: '',
      salt: '',
    };
    draft.users.push(targetUser);
  }

  const normalizedRests = (snapshot.restaurants || [])
    .filter((r) => r && r.id && r.ownerId !== 'system_showcase')
    .map((r) => ({
      ...r,
      ownerId: targetUser.id,
      ownerFirebaseUid: r.ownerFirebaseUid || firebaseUid,
      needsProfileSetup: Boolean(r.needsProfileSetup && !r.name),
    }));

  upsertById(draft.restaurants, normalizedRests, (existing, next) => {
    const keepExistingLogo =
      !isPlatformDefaultImageUrl(existing.logoUrl) && isPlatformDefaultImageUrl(next.logoUrl);
    const keepExistingCover =
      !isPlatformDefaultImageUrl(existing.coverImageUrl) && isPlatformDefaultImageUrl(next.coverImageUrl);
    const mergeMedia = (winner: Restaurant): Restaurant => ({
      ...winner,
      logoUrl: keepExistingLogo ? existing.logoUrl : winner.logoUrl,
      coverImageUrl: keepExistingCover ? existing.coverImageUrl : winner.coverImageUrl,
    });

    if (existing.needsProfileSetup && !next.needsProfileSetup) return mergeMedia(next);
    const existingExpMs = new Date(existing.subscriptionExpiresAt || 0).getTime() || 0;
    const nextExpMs = new Date(next.subscriptionExpiresAt || 0).getTime() || 0;
    if (next.subscriptionStatus === 'active' && nextExpMs > Math.max(Date.now(), existingExpMs)) {
      return mergeMedia(next);
    }
    if (
      existing.subscriptionStatus !== 'expired' &&
      existing.subscriptionStatus !== 'active' &&
      next.subscriptionStatus === 'active'
    ) {
      return mergeMedia(next);
    }
    if ((next.nextOrderSeq || 1) > (existing.nextOrderSeq || 1)) return mergeMedia(next);
    return {
      ...existing,
      logoUrl:
        isPlatformDefaultImageUrl(existing.logoUrl) && !isPlatformDefaultImageUrl(next.logoUrl)
          ? next.logoUrl
          : existing.logoUrl,
      coverImageUrl:
        isPlatformDefaultImageUrl(existing.coverImageUrl) && !isPlatformDefaultImageUrl(next.coverImageUrl)
          ? next.coverImageUrl
          : existing.coverImageUrl,
    };
  });
  upsertById(draft.categories, snapshot.categories);
  upsertById(draft.menuItems, snapshot.menuItems, mergeMenuItemSafely);
  upsertById(draft.payments, snapshot.payments);
  upsertById(draft.tables, snapshot.tables, (existing, next) => {
    const keepExisting =
      !isPlatformDefaultImageUrl(existing.imageUrl) && isPlatformDefaultImageUrl(next.imageUrl);
    if (!keepExisting && isPlatformDefaultImageUrl(existing.imageUrl) && !isPlatformDefaultImageUrl(next.imageUrl)) {
      return next;
    }
    return existing;
  });
  upsertById(draft.orders, snapshot.orders);
  upsertById(draft.reservations, snapshot.reservations);
  upsertById(draft.notifications, snapshot.notifications);
  upsertById(draft.supervisors, snapshot.supervisors);
  upsertById(draft.waiters, snapshot.waiters);
  upsertById(draft.drivers, snapshot.drivers);
  upsertById(draft.posLogs, snapshot.posLogs);
  upsertById(draft.reviews, snapshot.reviews);
  upsertById(draft.foodFaqs, snapshot.foodFaqs);

  return targetUser;
}

export async function loadFullPlatformFromFirestore(
  fbCfg: FirebaseWebConfig | null
): Promise<Partial<DatabaseSchema> | null> {
  const creds = getServiceAccountCredentials(fbCfg?.projectId);
  if (!creds) return null;
  const accessToken = await getServiceAccountAccessToken(creds);
  if (!accessToken) return null;

  const mainUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    creds.projectId
  )}/databases/(default)/documents/menuplus_platform_v1/main`;
  try {
    const res = await fetchWithRetry(mainUrl, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const doc = (await res.json()) as {
      fields?: {
        chunkCount?: { integerValue?: string };
        payloadEncoding?: { stringValue?: string };
        payloadGzipBase64?: { stringValue?: string };
        payloadJson?: { stringValue?: string };
      };
    };
    const encoding = doc.fields?.payloadEncoding?.stringValue;
    const chunkCount = Number.parseInt(doc.fields?.chunkCount?.integerValue || '0', 10);
    let parsed: Partial<DatabaseSchema> | null = null;

    if (Number.isFinite(chunkCount) && chunkCount > 0 && chunkCount <= MAX_CHUNKS) {
      const chunkUrls = Array.from(
        { length: chunkCount },
        (_, idx) => `${mainUrl}/chunks/part_${idx}`
      );
      const partRes = await runBatchedChunkReads(
        chunkUrls,
        { Authorization: `Bearer ${accessToken}` },
        6
      );
      if (partRes.every((r) => r.ok)) {
        const parts = await Promise.all(
          partRes.map(
            (r) =>
              r.json() as Promise<{
                fields?: {
                  data?: { stringValue?: string };
                  payloadEncoding?: { stringValue?: string };
                };
              }>
          )
        );
        const rawCombined = parts.map((p) => p.fields?.data?.stringValue || '').join('');
        const chunkEncoding =
          parts[0]?.fields?.payloadEncoding?.stringValue || encoding;
        parsed = decodeFirestorePayload<Partial<DatabaseSchema>>(rawCombined, chunkEncoding);
      }
    }

    if (!parsed && doc.fields?.payloadGzipBase64?.stringValue) {
      parsed = decodeFirestorePayload<Partial<DatabaseSchema>>(
        doc.fields.payloadGzipBase64.stringValue,
        'gzip+base64'
      );
    }

    if (!parsed && doc.fields?.payloadJson?.stringValue) {
      parsed = decodeFirestorePayload<Partial<DatabaseSchema>>(
        doc.fields.payloadJson.stringValue,
        encoding
      );
    }

    if (!parsed) return null;
    lastFirestoreSyncStatus = {
      lastSuccessAt: new Date().toISOString(),
      lastError: null,
      lastMode: 'service_account',
    };
    return parsed;
  } catch (err) {
    lastFirestoreSyncStatus = {
      ...lastFirestoreSyncStatus,
      lastError: err instanceof Error ? err.message : 'load_failed',
    };
    return null;
  }
}

export async function saveFullPlatformToFirestore(
  db: DatabaseSchema,
  fbCfg: FirebaseWebConfig | null
): Promise<boolean> {
  const creds = getServiceAccountCredentials(fbCfg?.projectId);
  if (!creds) return false;
  const accessToken = await getServiceAccountAccessToken(creds);
  if (!accessToken) return false;

  const mainUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    creds.projectId
  )}/databases/(default)/documents/menuplus_platform_v1/main`;

  try {
    extractInlineImagesInDb(db);
    const allMediaIds = collectMediaIdsForRecords({
      restaurants: db.restaurants,
      menuItems: db.menuItems,
      tables: db.tables,
    });
    if (allMediaIds.length > 0) {
      await syncMediaIdsToFirestore(allMediaIds, { fbCfg }).catch(() => undefined);
    }

    const payload = JSON.stringify(db);
    const compressed = encodeFirestoreGzipPayload(payload);
    const now = new Date().toISOString();

    if (compressed.length <= CHUNK_SIZE_BYTES) {
      const res = await fetchWithRetry(mainUrl, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            updatedAt: { stringValue: now },
            chunkCount: { integerValue: '0' },
            payloadEncoding: { stringValue: 'gzip+base64' },
            payloadGzipBase64: { stringValue: compressed },
            payloadJson: { stringValue: '' },
          },
        }),
      });
      if (res.ok) {
        lastFirestoreSyncStatus = {
          lastSuccessAt: now,
          lastError: null,
          lastMode: 'service_account',
        };
      }
      return res.ok;
    }

    const chunks = chunkString(compressed, CHUNK_SIZE_BYTES).slice(0, MAX_CHUNKS);
    const chunkRes = await runBatchedChunkUploads(
      chunks,
      CHUNK_BATCH_CONCURRENCY,
      (c, idx) =>
        fetchWithRetry(`${mainUrl}/chunks/part_${idx}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields: {
              index: { integerValue: String(idx) },
              data: { stringValue: c },
              payloadEncoding: { stringValue: 'gzip+base64' },
              updatedAt: { stringValue: now },
            },
          }),
        })
    );
    if (!chunkRes.every((r) => r.ok)) return false;

    const manifestRes = await fetchWithRetry(mainUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: {
          updatedAt: { stringValue: now },
          chunkCount: { integerValue: String(chunks.length) },
          payloadEncoding: { stringValue: 'gzip+base64' },
          payloadGzipBase64: { stringValue: '' },
          payloadJson: { stringValue: '' },
        },
      }),
    });
    if (manifestRes.ok) {
      lastFirestoreSyncStatus = {
        lastSuccessAt: now,
        lastError: null,
        lastMode: 'service_account',
      };
    }
    return manifestRes.ok;
  } catch (err) {
    lastFirestoreSyncStatus = {
      ...lastFirestoreSyncStatus,
      lastError: err instanceof Error ? err.message : 'save_failed',
    };
    return false;
  }
}
