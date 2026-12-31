import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
  writeBatch,
  DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import { Product, HeroSlide, Testimonial, DailyRates, CategoryItem, WatermarkSettings, ProcessedWatermarkRecord } from '../types';

// Collection references
const PRODUCTS_COLLECTION = 'products';
const CATEGORIES_COLLECTION = 'categories';
const HERO_COLLECTION = 'hero_slides';
const TESTIMONIALS_COLLECTION = 'testimonials';
const SETTINGS_COLLECTION = 'settings';
const WATERMARK_LOGS_COLLECTION = 'watermark_processed_images';

export const DEFAULT_WATERMARK_SETTINGS: WatermarkSettings = {
  logoUrl: '',
  logoDataUrl: '',
  logoName: '',
  enabled: true,
  sizePercent: 18,
  position: 'bottom-right',
  offsetX: 4,
  offsetY: 4,
  customX: 82,
  customY: 88,
  opacity: 85,
  autoDetectExisting: true,
  preventDuplicateLogo: true,
  protectJewellerySubject: true,
  preserveAspectRatio: true,
};

/**
 * Sorts items by numeric `order` ascending, placing unordered items after ordered ones consistently.
 */
function sortByOrder<T extends { id?: string | number; order?: number }>(items: T[]): T[] {
  return items.sort((a, b) => {
    const oa = typeof a.order === 'number' ? a.order : Number.MAX_SAFE_INTEGER;
    const ob = typeof b.order === 'number' ? b.order : Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

/**
 * Persists sequential `order` (1..N) across a collection in a single atomic batch.
 */
async function saveOrderBatch<T extends { id: string }>(
  collectionName: string,
  orderedItems: T[]
): Promise<void> {
  const batch = writeBatch(db);
  orderedItems.forEach((item, index) => {
    const docRef = doc(db, collectionName, item.id);
    batch.set(docRef, { ...item, id: item.id, order: index + 1 }, { merge: true });
  });
  await batch.commit();
}

/* =========================================================================
   CATEGORIES
========================================================================= */

export function subscribeCategories(
  onUpdate: (categories: CategoryItem[]) => void,
  onError?: (err: Error) => void
) {
  const colRef = collection(db, CATEGORIES_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: CategoryItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as DocumentData;
        items.push({
          ...(data as CategoryItem),
          id: docSnap.id,
        });
      });
      onUpdate(sortByOrder(items));
    },
    (err) => {
      console.warn('Firestore Categories subscription error:', err);
      if (onError) onError(err);
    }
  );
}

export async function saveCategory(category: CategoryItem): Promise<void> {
  const id = category.id || `cat-${Date.now()}`;
  const docRef = doc(db, CATEGORIES_COLLECTION, id);
  await setDoc(docRef, { ...category, id }, { merge: true });
}

export async function updateCategoriesOrder(orderedCategories: CategoryItem[]): Promise<void> {
  await saveOrderBatch(CATEGORIES_COLLECTION, orderedCategories);
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const docRef = doc(db, CATEGORIES_COLLECTION, categoryId);
  await deleteDoc(docRef);
}

export async function seedCategoriesBatch(initialCategories: CategoryItem[]): Promise<number> {
  const batch = writeBatch(db);
  let count = 0;
  for (let i = 0; i < initialCategories.length; i++) {
    const cat = initialCategories[i];
    const docRef = doc(db, CATEGORIES_COLLECTION, cat.id);
    batch.set(docRef, { ...cat, order: cat.order ?? i + 1 }, { merge: true });
    count++;
  }
  await batch.commit();
  return count;
}


/* =========================================================================
   PRODUCTS
========================================================================= */

export function subscribeProducts(
  onUpdate: (products: Product[]) => void,
  onError?: (err: Error) => void
) {
  const colRef = collection(db, PRODUCTS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: Product[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as DocumentData;
        items.push({
          ...(data as Product),
          id: docSnap.id,
        });
      });
      onUpdate(sortByOrder(items));
    },
    (err) => {
      console.warn('Firestore Products subscription error:', err);
      if (onError) onError(err);
    }
  );
}

export async function saveProduct(product: Product): Promise<void> {
  const id = product.id || `prod-${Date.now()}`;
  const docRef = doc(db, PRODUCTS_COLLECTION, id);
  // Ensure id is stored inside document
  await setDoc(docRef, { ...product, id }, { merge: true });
}

export async function updateProductsOrder(orderedProducts: Product[]): Promise<void> {
  await saveOrderBatch(PRODUCTS_COLLECTION, orderedProducts);
}

export async function deleteProduct(productId: string): Promise<void> {
  const docRef = doc(db, PRODUCTS_COLLECTION, productId);
  await deleteDoc(docRef);
}

export async function seedProductsBatch(initialProducts: Product[]): Promise<number> {
  const batch = writeBatch(db);
  let count = 0;
  for (let i = 0; i < initialProducts.length; i++) {
    const item = initialProducts[i];
    const docRef = doc(db, PRODUCTS_COLLECTION, item.id);
    batch.set(docRef, { ...item, order: item.order ?? i + 1 }, { merge: true });
    count++;
  }
  await batch.commit();
  return count;
}

/* =========================================================================
   HERO BANNER SLIDES
========================================================================= */

export function subscribeHeroSlides(
  onUpdate: (slides: HeroSlide[]) => void,
  onError?: (err: Error) => void
) {
  const colRef = collection(db, HERO_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: HeroSlide[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as DocumentData;
        items.push({
          ...(data as HeroSlide),
          id: docSnap.id,
        });
      });
      // Sort by order if present
      items.sort((a, b) => (Number(a.order ?? 0) - Number(b.order ?? 0)));
      onUpdate(items);
    },
    (err) => {
      console.warn('Firestore Hero Slides subscription error:', err);
      if (onError) onError(err);
    }
  );
}

export async function saveHeroSlide(slide: HeroSlide): Promise<void> {
  const id = String(slide.id || `slide-${Date.now()}`);
  const docRef = doc(db, HERO_COLLECTION, id);
  await setDoc(docRef, { ...slide, id }, { merge: true });
}

export async function deleteHeroSlide(slideId: string | number): Promise<void> {
  const docRef = doc(db, HERO_COLLECTION, String(slideId));
  await deleteDoc(docRef);
}

export async function seedHeroSlidesBatch(initialSlides: HeroSlide[]): Promise<number> {
  const batch = writeBatch(db);
  let count = 0;
  for (let i = 0; i < initialSlides.length; i++) {
    const slide = initialSlides[i];
    const id = String(slide.id || `slide-${i + 1}`);
    const docRef = doc(db, HERO_COLLECTION, id);
    batch.set(docRef, { ...slide, id, order: i + 1 }, { merge: true });
    count++;
  }
  await batch.commit();
  return count;
}

/* =========================================================================
   TESTIMONIALS
========================================================================= */

export function subscribeTestimonials(
  onUpdate: (testimonials: Testimonial[]) => void,
  onError?: (err: Error) => void
) {
  const colRef = collection(db, TESTIMONIALS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: Testimonial[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as DocumentData;
        items.push({
          ...(data as Testimonial),
          id: docSnap.id,
        });
      });
      onUpdate(items);
    },
    (err) => {
      console.warn('Firestore Testimonials subscription error:', err);
      if (onError) onError(err);
    }
  );
}

export async function saveTestimonial(testimonial: Testimonial): Promise<void> {
  const id = String(testimonial.id || `testi-${Date.now()}`);
  const docRef = doc(db, TESTIMONIALS_COLLECTION, id);
  await setDoc(docRef, { ...testimonial, id }, { merge: true });
}

export async function deleteTestimonial(testimonialId: string | number): Promise<void> {
  const docRef = doc(db, TESTIMONIALS_COLLECTION, String(testimonialId));
  await deleteDoc(docRef);
}

export async function seedTestimonialsBatch(initialTestimonials: Testimonial[]): Promise<number> {
  const batch = writeBatch(db);
  let count = 0;
  for (let i = 0; i < initialTestimonials.length; i++) {
    const item = initialTestimonials[i];
    const id = String(item.id || `testi-${i + 1}`);
    const docRef = doc(db, TESTIMONIALS_COLLECTION, id);
    batch.set(docRef, { ...item, id }, { merge: true });
    count++;
  }
  await batch.commit();
  return count;
}

/* =========================================================================
   DAILY RATES
========================================================================= */

export function subscribeRates(
  onUpdate: (rates: DailyRates) => void,
  onError?: (err: Error) => void
) {
  const docRef = doc(db, SETTINGS_COLLECTION, 'daily_rates');
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as DailyRates);
      }
    },
    (err) => {
      console.warn('Firestore Rates subscription error:', err);
      if (onError) onError(err);
    }
  );
}

export async function updateDailyRates(rates: DailyRates): Promise<void> {
  const docRef = doc(db, SETTINGS_COLLECTION, 'daily_rates');
  await setDoc(docRef, rates, { merge: true });
}

/* =========================================================================
   SECURITY & AUTH SETTINGS
========================================================================= */

export function subscribeAuthPassword(
  onUpdate: (password: string) => void,
  onError?: (err: Error) => void
) {
  const docRef = doc(db, SETTINGS_COLLECTION, 'security');
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data && data.adminPassword) {
          onUpdate(data.adminPassword);
        }
      }
    },
    (err) => {
      console.warn('Firestore security subscription error:', err);
      if (onError) onError(err);
    }
  );
}

export async function updateAuthPassword(newPassword: string): Promise<void> {
  const docRef = doc(db, SETTINGS_COLLECTION, 'security');
  await setDoc(docRef, { adminPassword: newPassword, updatedAt: new Date().toISOString() }, { merge: true });
}

/* =========================================================================
   LOGO & WATERMARK SETTINGS + PROCESSED IMAGE REFERENCES
========================================================================= */

const WATERMARK_LOCAL_STORAGE_KEY = 'wlj_watermark_settings_v1';

export function getCachedWatermarkSettings(): WatermarkSettings {
  try {
    const raw = localStorage.getItem(WATERMARK_LOCAL_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_WATERMARK_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage parse error
  }
  return DEFAULT_WATERMARK_SETTINGS;
}

export function cacheWatermarkSettings(settings: WatermarkSettings): void {
  try {
    localStorage.setItem(WATERMARK_LOCAL_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota error
  }
}

export function subscribeWatermarkSettings(
  onUpdate: (settings: WatermarkSettings) => void,
  onError?: (err: Error) => void
) {
  const docRef = doc(db, SETTINGS_COLLECTION, 'watermark');
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const merged: WatermarkSettings = {
          ...DEFAULT_WATERMARK_SETTINGS,
          ...(snapshot.data() as Partial<WatermarkSettings>),
        };
        cacheWatermarkSettings(merged);
        onUpdate(merged);
      } else {
        onUpdate(getCachedWatermarkSettings());
      }
    },
    (err) => {
      console.warn('Firestore Watermark settings subscription error:', err);
      onUpdate(getCachedWatermarkSettings());
      if (onError) onError(err);
    }
  );
}

export async function saveWatermarkSettings(settings: WatermarkSettings): Promise<WatermarkSettings> {
  if (settings.logoUrl && settings.logoUrl.length > 900000) {
    throw new Error('Logo image is too large for database storage. Please upload a smaller PNG (under 900 KB).');
  }
  const safeLogoDataUrl =
    settings.logoDataUrl && settings.logoDataUrl.length < 750000 ? settings.logoDataUrl : '';
  const payload: WatermarkSettings = {
    ...DEFAULT_WATERMARK_SETTINGS,
    ...settings,
    logoDataUrl: safeLogoDataUrl,
    updatedAt: new Date().toISOString(),
  };
  cacheWatermarkSettings(payload);
  const docRef = doc(db, SETTINGS_COLLECTION, 'watermark');
  await setDoc(docRef, payload, { merge: true });
  return payload;
}

export function subscribeProcessedWatermarkRecords(
  onUpdate: (records: ProcessedWatermarkRecord[]) => void,
  onError?: (err: Error) => void
) {
  const colRef = collection(db, WATERMARK_LOGS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: ProcessedWatermarkRecord[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as DocumentData;
        items.push({
          ...(data as ProcessedWatermarkRecord),
          id: docSnap.id,
        });
      });
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onUpdate(items.slice(0, 50));
    },
    (err) => {
      console.warn('Firestore processed watermark records error:', err);
      if (onError) onError(err);
    }
  );
}

export async function saveProcessedWatermarkRecord(record: ProcessedWatermarkRecord): Promise<void> {
  const id = record.id || `wm_${Date.now()}`;
  const docRef = doc(db, WATERMARK_LOGS_COLLECTION, id);
  await setDoc(docRef, { ...record, id }, { merge: true });
}

