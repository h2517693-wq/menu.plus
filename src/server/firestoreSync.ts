import crypto from 'node:crypto';
import zlib from 'node:zlib';
import type { DatabaseSchema, StoredUser, FirebaseWebConfig } from './store.ts';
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
  // Strip heavy base64 data URIs cleanly while keeping EVERY category and EVERY menuItem intact (valid JSON!)
  const stripDataUri = (url?: string): string => {
    if (!url) return '';
    if (url.startsWith('data:image/') && url.length > 12_000) return '';
    return url;
  };
  return {
    ...snapshot,
    orders: snapshot.orders.slice(-50),
    notifications: snapshot.notifications.slice(-15),
    posLogs: (snapshot.posLogs || []).slice(-40),
    restaurants: snapshot.restaurants.map((r) => ({
      ...r,
      logoUrl: stripDataUri(r.logoUrl) || '/assets/aistudio/1795612252867_04bc7e00.jpg',
      coverImageUrl: stripDataUri(r.coverImageUrl),
    })),
    menuItems: snapshot.menuItems.map((it) => ({
      ...it,
      imageUrl: stripDataUri(it.imageUrl) || '/src/assets/images/dish_wagyu_steak_1795615468930.jpg',
      imageUrls: (it.imageUrls || [])
        .map((u) => stripDataUri(u))
        .filter((u) => u.length > 0),
    })),
  };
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
    const snapshot = buildOwnerWorkspaceSnapshot(db, user);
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
      // Build a valid compressed compact fallback (NEVER slice JSON strings mid-character)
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

    // Mirror safe public menu snapshots compressed with gzip+base64 so 1,000+ item QR menus survive Render restarts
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
        version: 2,
        updatedAt: snapshot.updatedAt,
        restaurant: safeRest,
        categories: snapshot.categories.filter((c) => c.restaurantId === rest.id),
        menuItems: snapshot.menuItems.filter((i) => i.restaurantId === rest.id),
        tables: snapshot.tables.filter((t) => t.restaurantId === rest.id),
        reviews: snapshot.reviews.filter((rv) => rv.restaurantId === rest.id),
        foodFaqs: snapshot.foodFaqs.filter((fq) => fq.restaurantId === rest.id),
      };
      let pubGzip = encodeFirestoreGzipPayload(JSON.stringify(pubPayload));
      if (pubGzip.length > 760_000) {
        const compactPub: PublicMenuCloudSnapshot = {
          ...pubPayload,
          restaurant: {
            ...safeRest,
            coverImageUrl: '',
            logoUrl:
              safeRest.logoUrl?.startsWith('data:') && safeRest.logoUrl.length > 20_000
                ? '/assets/aistudio/1795612252867_04bc7e00.jpg'
                : safeRest.logoUrl,
          },
          menuItems: pubPayload.menuItems.map((it) => ({
            ...it,
            imageUrl:
              it.imageUrl?.startsWith('data:') && it.imageUrl.length > 20_000
                ? '/src/assets/images/dish_wagyu_steak_1795615468930.jpg'
                : it.imageUrl,
            imageUrls: [],
          })),
        };
        pubGzip = encodeFirestoreGzipPayload(JSON.stringify(compactPub));
      }
      if (pubGzip.length <= 850_000) {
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
                  payloadEncoding: { stringValue: 'gzip+base64' },
                  payloadGzipBase64: { stringValue: pubGzip },
                  payloadJson: { stringValue: '' },
                },
              }),
            },
            1
          ).catch(() => undefined)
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
        return { status: 'found', snapshot: parsedGzip };
      }
    }

    const raw = doc.fields?.payloadJson?.stringValue;
    if (!raw) return { status: 'not_found' };
    const parsed = decodeFirestorePayload<FirestoreWorkspaceSnapshot>(raw, encoding);
    if (!parsed || !parsed.user || !parsed.user.id || !parsed.user.email) {
      return { status: 'not_found' };
    }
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
        payloadEncoding?: { stringValue?: string };
        payloadGzipBase64?: { stringValue?: string };
        payloadJson?: { stringValue?: string };
      };
    };
    const rawGzip = doc.fields?.payloadGzipBase64?.stringValue;
    if (rawGzip) {
      const parsedGzip = decodeFirestorePayload<PublicMenuCloudSnapshot>(rawGzip, 'gzip+base64');
      if (parsedGzip?.restaurant?.id && parsedGzip?.restaurant?.slug) {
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
    return parsed;
  } catch {
    return null;
  }
}

function upsertById<T extends { id: string }>(
  arr: T[],
  incoming: T[] | undefined,
  shouldOverwrite?: (existing: T, next: T) => boolean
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
    } else if (shouldOverwrite && shouldOverwrite(arr[existingIdx], item)) {
      arr[existingIdx] = item;
    }
  }
}

export function mergePublicMenuSnapshotIntoDb(
  draft: DatabaseSchema,
  pub: PublicMenuCloudSnapshot
): void {
  const rest = pub.restaurant;
  if (!rest || !rest.id || rest.ownerId === 'system_showcase') return;
  upsertById(draft.restaurants, [{ ...rest, needsProfileSetup: false }], (existing, next) => {
    const existingName = existing.name || '';
    return !existingName && Boolean(next.name);
  });
  upsertById(draft.categories, pub.categories);
  upsertById(draft.menuItems, pub.menuItems);
  upsertById(draft.tables, pub.tables);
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
    if (existing.needsProfileSetup && !next.needsProfileSetup) return true;
    const existingExpMs = new Date(existing.subscriptionExpiresAt || 0).getTime() || 0;
    const nextExpMs = new Date(next.subscriptionExpiresAt || 0).getTime() || 0;
    if (next.subscriptionStatus === 'active' && nextExpMs > Math.max(Date.now(), existingExpMs)) {
      return true;
    }
    if (
      existing.subscriptionStatus !== 'expired' &&
      existing.subscriptionStatus !== 'active' &&
      next.subscriptionStatus === 'active'
    ) {
      return true;
    }
    if ((next.nextOrderSeq || 1) > (existing.nextOrderSeq || 1)) return true;
    return false;
  });
  upsertById(draft.categories, snapshot.categories);
  upsertById(draft.menuItems, snapshot.menuItems);
  upsertById(draft.payments, snapshot.payments);
  upsertById(draft.tables, snapshot.tables);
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
