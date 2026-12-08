import { GoogleGenAI } from '@google/genai';
import type { DatabaseSchema, mutateDb as MutateDbFn } from './store.ts';

const TRANSLATION_CACHE = new Map<string, string>();
const MAX_TRANSLATION_CACHE = 5000;
const BACKFILL_COOLDOWN_MS = 12_000;
const restaurantLastBackfill = new Map<string, number>();

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const LATIN_CHAR_RE = /[A-Za-z]/;

export function containsArabic(text: string): boolean {
  return ARABIC_CHAR_RE.test(text);
}

export function containsLatin(text: string): boolean {
  return LATIN_CHAR_RE.test(text);
}

const CULINARY_PHRASE_DICT_AR_TO_EN: Record<string, string> = {
  'المقبلات': 'Appetizers',
  'المقبلات والسلطات': 'Appetizers & Salads',
  'مقبلات': 'Appetizers',
  'السلطات': 'Salads',
  'سلطات': 'Salads',
  'الشوربات': 'Soups',
  'شوربة': 'Soup',
  'الأطباق الرئيسية': 'Main Courses',
  'أطباق رئيسية': 'Main Courses',
  'المشويات': 'Grills',
  'مشويات': 'Grills',
  'المشاوي': 'Mixed Grills',
  'البرجر': 'Burgers',
  'برجر': 'Burger',
  'البيتزا': 'Pizza',
  'بيتزا': 'Pizza',
  'الباستا': 'Pasta',
  'المعكرونة': 'Pasta',
  'السندويشات': 'Sandwiches',
  'سندويشات': 'Sandwiches',
  'الشاورما': 'Shawarma',
  'شاورما دجاج': 'Chicken Shawarma',
  'شاورما لحم': 'Beef Shawarma',
  'الفطور': 'Breakfast',
  'الإفطار': 'Breakfast',
  'الحلويات': 'Desserts',
  'حلويات': 'Desserts',
  'المشروبات': 'Beverages',
  'مشروبات': 'Drinks',
  'المشروبات الساخنة': 'Hot Drinks',
  'المشروبات الباردة': 'Cold Drinks',
  'العصائر الطازجة': 'Fresh Juices',
  'عصائر': 'Juices',
  'القهوة': 'Coffee',
  'الأطباق الجانبية': 'Side Dishes',
  'المأكولات البحرية': 'Seafood',
  'وجبات الأطفال': 'Kids Meals',
  'عروض خاصة': 'Special Offers',
};

const CULINARY_PHRASE_DICT_EN_TO_AR: Record<string, string> = Object.fromEntries(
  Object.entries(CULINARY_PHRASE_DICT_AR_TO_EN).map(([ar, en]) => [en.toLowerCase(), ar])
);

function setCache(key: string, val: string): void {
  if (!val) return;
  if (TRANSLATION_CACHE.size >= MAX_TRANSLATION_CACHE) {
    const firstKey = TRANSLATION_CACHE.keys().next().value;
    if (firstKey) TRANSLATION_CACHE.delete(firstKey);
  }
  TRANSLATION_CACHE.set(key, val);
}

async function translateViaGoogleGtx(
  text: string,
  from: 'ar' | 'en',
  to: 'ar' | 'en'
): Promise<string | null> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(
    text
  )}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        if (attempt === 0) await new Promise((r) => setTimeout(r, 200));
        continue;
      }
      const data = (await res.json()) as unknown[];
      if (!Array.isArray(data) || !Array.isArray(data[0])) continue;
      const chunks = (data[0] as unknown[])
        .map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
        .filter(Boolean);
      const joined = chunks.join('').trim();
      if (joined) return joined;
    } catch {
      if (attempt === 0) await new Promise((r) => setTimeout(r, 200));
    }
  }
  return null;
}

async function translateViaMyMemory(
  text: string,
  from: 'ar' | 'en',
  to: 'ar' | 'en'
): Promise<string | null> {
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text
    )}&langpair=${from}|${to}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MenuPlusTranslator/1.0)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    const out = (data.responseData?.translatedText || '').trim();
    if (!out || out.toUpperCase().includes('MYMEMORY WARNING')) return null;
    return out;
  } catch {
    return null;
  }
}

let cachedAiClient: { key: string; client: GoogleGenAI } | null = null;

function getGeminiTranslatorClient(apiKey: string): GoogleGenAI {
  if (cachedAiClient && cachedAiClient.key === apiKey) {
    return cachedAiClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedAiClient = { key: apiKey, client };
  return client;
}

async function translateViaGemini(
  text: string,
  from: 'ar' | 'en',
  to: 'ar' | 'en'
): Promise<string | null> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  const ai = getGeminiTranslatorClient(apiKey);
  const targetName = to === 'en' ? 'natural restaurant menu English' : 'natural restaurant menu Arabic';
  const sourceName = from === 'ar' ? 'Arabic' : 'English';
  const prompt = `Translate the following ${sourceName} restaurant menu text accurately into ${targetName}. Return ONLY the translated text with no quotes, no markdown, and no explanation:\n\n${text}`;

  for (const model of ['gemini-3.1-flash-lite', 'gemini-4-hydrogen']) {
    try {
      const resp = await ai.models.generateContent({
        model,
        contents: prompt,
      });
      const out = (resp.text || '').trim().replace(/^["'«»]+|["'«»]+$/g, '').trim();
      if (out) return out;
    } catch {
      // Try next supported model
    }
  }
  return null;
}

export async function translateMenuText(
  rawText: string,
  from: 'ar' | 'en',
  to: 'ar' | 'en'
): Promise<string> {
  const text = rawText.trim();
  if (!text || from === to) return text;

  const cacheKey = `${from}:${to}:${text}`;
  const cached = TRANSLATION_CACHE.get(cacheKey);
  if (cached) return cached;

  if (from === 'ar' && to === 'en') {
    const dictHit = CULINARY_PHRASE_DICT_AR_TO_EN[text];
    if (dictHit) {
      setCache(cacheKey, dictHit);
      return dictHit;
    }
  } else if (from === 'en' && to === 'ar') {
    const dictHit = CULINARY_PHRASE_DICT_EN_TO_AR[text.toLowerCase()];
    if (dictHit) {
      setCache(cacheKey, dictHit);
      return dictHit;
    }
  }

  const gemini = await translateViaGemini(text, from, to);
  if (gemini && gemini.toLowerCase() !== text.toLowerCase()) {
    setCache(cacheKey, gemini);
    return gemini;
  }

  const gtx = await translateViaGoogleGtx(text, from, to);
  if (gtx && gtx.toLowerCase() !== text.toLowerCase()) {
    setCache(cacheKey, gtx);
    return gtx;
  }

  const mm = await translateViaMyMemory(text, from, to);
  if (mm && mm.toLowerCase() !== text.toLowerCase()) {
    setCache(cacheKey, mm);
    return mm;
  }

  return text;
}

export async function resolveBilingualPair(
  primaryRaw: string,
  secondaryEnRaw?: string
): Promise<{ ar: string; en: string }> {
  const primary = (primaryRaw || '').trim();
  const secondaryEn = (secondaryEnRaw || '').trim();

  if (!primary && !secondaryEn) {
    return { ar: '', en: '' };
  }

  // Case 1: Only secondary English provided (uncommon, translate EN -> AR)
  if (!primary && secondaryEn) {
    if (containsArabic(secondaryEn) && !containsLatin(secondaryEn)) {
      const en = await translateMenuText(secondaryEn, 'ar', 'en');
      return { ar: secondaryEn, en };
    }
    const ar = await translateMenuText(secondaryEn, 'en', 'ar');
    return { ar, en: secondaryEn };
  }

  const primaryHasAr = containsArabic(primary);
  const primaryHasLatin = containsLatin(primary);

  // Case 2: Primary field was written in Arabic
  if (primaryHasAr) {
    const secondaryIsMissingOrSameOrArabic =
      !secondaryEn ||
      secondaryEn === primary ||
      (containsArabic(secondaryEn) && !containsLatin(secondaryEn));
    if (secondaryIsMissingOrSameOrArabic) {
      const en = await translateMenuText(primary, 'ar', 'en');
      return { ar: primary, en: en || primary };
    }
    return { ar: primary, en: secondaryEn };
  }

  // Case 3: Primary field was written in English / Latin (no Arabic chars)
  if (primaryHasLatin) {
    if (secondaryEn && containsArabic(secondaryEn) && !containsLatin(secondaryEn)) {
      return { ar: secondaryEn, en: primary };
    }
    const englishText =
      secondaryEn && secondaryEn !== primary && containsLatin(secondaryEn) && !containsArabic(secondaryEn)
        ? secondaryEn
        : primary;
    const ar = await translateMenuText(englishText, 'en', 'ar');
    return { ar: ar || englishText, en: englishText };
  }

  // Numbers/symbols only
  return { ar: primary, en: secondaryEn || primary };
}

export function needsBilingualBackfill(primary?: string, en?: string): boolean {
  const p = (primary || '').trim();
  const s = (en || '').trim();
  if (!p && !s) return false;
  if (p && containsArabic(p)) {
    return !s || s === p || (containsArabic(s) && !containsLatin(s));
  }
  if (p && containsLatin(p) && !containsArabic(p)) {
    return true;
  }
  if (!p && s) return true;
  return false;
}

export async function backfillRestaurantMenuTranslations(
  restaurantId: string,
  currentDb: DatabaseSchema,
  mutateDb: typeof MutateDbFn,
  maxItemsPerPass = 18
): Promise<boolean> {
  const lastAt = restaurantLastBackfill.get(restaurantId) || 0;
  if (Date.now() - lastAt < BACKFILL_COOLDOWN_MS) {
    return false;
  }
  restaurantLastBackfill.set(restaurantId, Date.now());
  if (restaurantLastBackfill.size > 400) {
    const first = restaurantLastBackfill.keys().next().value;
    if (first) restaurantLastBackfill.delete(first);
  }

  const catsToFix = currentDb.categories
    .filter((c) => c.restaurantId === restaurantId && needsBilingualBackfill(c.name, c.nameEn))
    .slice(0, maxItemsPerPass);

  const itemsToFix = currentDb.menuItems
    .filter(
      (it) =>
        it.restaurantId === restaurantId &&
        (needsBilingualBackfill(it.name, it.nameEn) ||
          (it.description && needsBilingualBackfill(it.description, it.descriptionEn)) ||
          (it.cookingMethod && needsBilingualBackfill(it.cookingMethod, it.cookingMethodEn)))
    )
    .slice(0, maxItemsPerPass);

  if (catsToFix.length === 0 && itemsToFix.length === 0) {
    return false;
  }

  const catUpdates = new Map<string, { name: string; nameEn: string }>();
  const itemUpdates = new Map<
    string,
    {
      name: string;
      nameEn: string;
      description: string;
      descriptionEn?: string;
      cookingMethod?: string;
      cookingMethodEn?: string;
    }
  >();

  await Promise.all([
    ...catsToFix.map(async (cat) => {
      const pair = await resolveBilingualPair(cat.name, cat.nameEn);
      if (pair.ar !== cat.name || pair.en !== cat.nameEn) {
        catUpdates.set(cat.id, { name: pair.ar, nameEn: pair.en });
      }
    }),
    ...itemsToFix.map(async (it) => {
      const namePair = needsBilingualBackfill(it.name, it.nameEn)
        ? await resolveBilingualPair(it.name, it.nameEn)
        : { ar: it.name, en: it.nameEn };
      const descPair =
        it.description && needsBilingualBackfill(it.description, it.descriptionEn)
          ? await resolveBilingualPair(it.description, it.descriptionEn)
          : { ar: it.description, en: it.descriptionEn || '' };
      const cookPair =
        it.cookingMethod && needsBilingualBackfill(it.cookingMethod, it.cookingMethodEn)
          ? await resolveBilingualPair(it.cookingMethod, it.cookingMethodEn)
          : { ar: it.cookingMethod || '', en: it.cookingMethodEn || '' };

      if (
        namePair.ar !== it.name ||
        namePair.en !== it.nameEn ||
        descPair.ar !== it.description ||
        (descPair.en && descPair.en !== it.descriptionEn) ||
        cookPair.ar !== (it.cookingMethod || '') ||
        (cookPair.en && cookPair.en !== it.cookingMethodEn)
      ) {
        itemUpdates.set(it.id, {
          name: namePair.ar,
          nameEn: namePair.en,
          description: descPair.ar,
          descriptionEn: descPair.en || undefined,
          ...(it.cookingMethod
            ? {
                cookingMethod: cookPair.ar,
                cookingMethodEn: cookPair.en || undefined,
              }
            : {}),
        });
      }
    }),
  ]);

  if (catUpdates.size === 0 && itemUpdates.size === 0) {
    return false;
  }

  await mutateDb((draft) => {
    for (const c of draft.categories) {
      const upd = catUpdates.get(c.id);
      if (upd) {
        c.name = upd.name;
        c.nameEn = upd.nameEn;
      }
    }
    for (const it of draft.menuItems) {
      const upd = itemUpdates.get(it.id);
      if (upd) {
        it.name = upd.name;
        it.nameEn = upd.nameEn;
        it.description = upd.description;
        if (upd.descriptionEn) it.descriptionEn = upd.descriptionEn;
        if (upd.cookingMethod !== undefined) it.cookingMethod = upd.cookingMethod;
        if (upd.cookingMethodEn) it.cookingMethodEn = upd.cookingMethodEn;
      }
    }
  });

  return true;
}
