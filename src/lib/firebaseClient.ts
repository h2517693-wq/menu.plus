import type { PublicPlatformConfig } from '../types';

export type FirebaseWebConfig = NonNullable<PublicPlatformConfig['firebaseConfigPreview']>;

const FIREBASE_APP_NAME = 'menuplus-runtime';
const FIREBASE_CFG_CACHE_KEY = 'menuplus_fb_cfg_cache';

let cachedConfig: FirebaseWebConfig | null = null;
let initPromise: Promise<import('firebase/auth').Auth | null> | null = null;

function isValidFirebaseWebConfig(cfg: unknown): cfg is FirebaseWebConfig {
  if (!cfg || typeof cfg !== 'object') return false;
  const c = cfg as Partial<FirebaseWebConfig>;
  return Boolean(c.apiKey && c.projectId && c.authDomain);
}

export function cacheFirebaseConfig(cfg?: FirebaseWebConfig | null): FirebaseWebConfig | null {
  if (isValidFirebaseWebConfig(cfg)) {
    cachedConfig = cfg;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(FIREBASE_CFG_CACHE_KEY, JSON.stringify(cfg));
      } catch {
        // Ignore sessionStorage restrictions
      }
    }
    return cfg;
  }
  return cachedConfig;
}

export function getCachedFirebaseConfig(): FirebaseWebConfig | null {
  if (cachedConfig) return cachedConfig;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(FIREBASE_CFG_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (isValidFirebaseWebConfig(parsed)) {
        cachedConfig = parsed;
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export async function getFirebaseAuthRuntime(
  cfg?: FirebaseWebConfig | null
): Promise<import('firebase/auth').Auth> {
  const effectiveCfg = cacheFirebaseConfig(cfg) || getCachedFirebaseConfig();
  if (!effectiveCfg) {
    throw new Error('Firebase Web Config is not available yet.');
  }

  const [{ getApps, initializeApp }, { browserLocalPersistence, getAuth, setPersistence }] =
    await Promise.all([import('firebase/app'), import('firebase/auth')]);

  const existing = getApps().find((a) => a.name === FIREBASE_APP_NAME);
  const app = existing || initializeApp(effectiveCfg, FIREBASE_APP_NAME);
  const auth = getAuth(app);
  await setPersistence(auth, browserLocalPersistence).catch(() => undefined);
  return auth;
}

export async function initFirebaseRuntime(
  cfg?: FirebaseWebConfig | null
): Promise<import('firebase/auth').Auth | null> {
  const effectiveCfg = cacheFirebaseConfig(cfg) || getCachedFirebaseConfig();
  if (!effectiveCfg) return null;
  if (initPromise) {
    const res = await initPromise.catch(() => null);
    if (res) return res;
    initPromise = null;
  }
  initPromise = getFirebaseAuthRuntime(effectiveCfg)
    .then(async (auth) => {
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady().catch(() => undefined);
      }
      return auth;
    })
    .catch(() => null);
  return initPromise;
}

export async function getActiveFirebaseUser(
  cfg?: FirebaseWebConfig | null
): Promise<import('firebase/auth').User | null> {
  try {
    const auth = await initFirebaseRuntime(cfg);
    if (!auth) return null;
    if (typeof auth.authStateReady === 'function') {
      await auth.authStateReady().catch(() => undefined);
    }
    return auth.currentUser;
  } catch {
    return null;
  }
}

export async function getActiveFirebaseIdToken(
  forceRefresh = false,
  cfg?: FirebaseWebConfig | null
): Promise<string> {
  try {
    const user = await getActiveFirebaseUser(cfg);
    if (!user) return '';
    return await user.getIdToken(forceRefresh).catch(() => '');
  } catch {
    return '';
  }
}

export async function signOutFirebaseRuntime(cfg?: FirebaseWebConfig | null): Promise<void> {
  try {
    const auth = await initFirebaseRuntime(cfg);
    if (!auth) return;
    const { signOut } = await import('firebase/auth');
    await signOut(auth);
  } catch {
    // Ignore sign-out errors
  }
}
