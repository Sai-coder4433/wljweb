import { CategoryItem, Product, SubcategoryItem } from '../types';

/**
 * Normalizes a string for case-insensitive trimmed comparison.
 */
function norm(value?: string): string {
  return (value || '').trim().toLowerCase();
}

/**
 * Checks whether a product belongs to a given category (by slug, id, name, marathiName, or legacy metal/keyword rules).
 */
export function doesProductMatchCategory(
  product: Product,
  categorySlug: string,
  categoryObj?: Pick<CategoryItem, 'id' | 'slug' | 'name' | 'marathiName'>
): boolean {
  const slug = norm(categorySlug);
  if (!slug || slug === 'all') return true;

  const prodCat = norm(product.category);
  const prodSub = norm(product.subcategory);
  const prodMarathiCat = norm(product.marathiCategory);
  const prodName = norm(product.name);
  const prodMarathiName = norm(product.marathiName);

  // Direct match against category slug, id, English name, or Marathi name
  if (prodCat === slug) return true;
  if (categoryObj) {
    if (categoryObj.id && prodCat === norm(categoryObj.id)) return true;
    if (categoryObj.name && prodCat === norm(categoryObj.name)) return true;
    if (categoryObj.marathiName && prodMarathiCat && prodMarathiCat === norm(categoryObj.marathiName)) {
      return true;
    }
  }

  // Built-in category rules (supports legacy seed data & metal-level categories)
  if (slug === 'gold') {
    return product.metal === 'Gold';
  }
  if (slug === 'diamond') {
    return (
      product.metal === 'Diamond' ||
      prodCat.includes('diamond') ||
      prodSub.includes('diamond') ||
      prodName.includes('diamond') ||
      prodMarathiName.includes('हिऱ्यां')
    );
  }
  if (slug === 'silver') {
    return product.metal === 'Silver' || prodCat.includes('silver');
  }
  if (slug === 'mangalsutra') {
    return prodCat.includes('mangalsutra') || prodSub.includes('mangalsutra');
  }
  if (slug === 'necklaces') {
    return (
      prodCat.includes('necklace') ||
      prodCat.includes('haar') ||
      prodSub.includes('thushi') ||
      prodSub.includes('saaj') ||
      prodSub.includes('choker')
    );
  }
  if (slug === 'earrings') {
    return (
      prodCat.includes('earring') ||
      prodSub.includes('jhumka') ||
      prodSub.includes('bugadi') ||
      prodSub.includes('top') ||
      prodSub.includes('kudya')
    );
  }
  if (slug === 'bangles' || slug === 'tode-kade' || slug === 'bangles-patlya') {
    return (
      prodCat.includes('bangle') ||
      prodCat.includes('tode') ||
      prodSub.includes('tode') ||
      prodSub.includes('patlya') ||
      prodSub.includes('pichhodi') ||
      prodSub.includes('kada')
    );
  }
  if (slug === 'rings') {
    return prodCat.includes('ring');
  }
  if (slug === 'nath') {
    return prodCat.includes('nath') || prodSub.includes('nath');
  }
  if (slug === 'pendants') {
    return prodCat.includes('pendant') || prodSub.includes('pendant');
  }
  if (slug === 'chains') {
    return prodCat.includes('chain') || prodSub.includes('chain');
  }
  if (slug === 'bracelets') {
    return prodCat.includes('bracelet') || prodSub.includes('bracelet') || prodSub.includes('kada');
  }

  return false;
}

/**
 * Checks whether a product matches the selected subcategory (matching by slug, English name, or Marathi name).
 */
export function doesProductMatchSubcategory(
  product: Product,
  subSlug: string,
  subObj?: Pick<SubcategoryItem, 'slug' | 'name' | 'marathiName'>
): boolean {
  const slug = norm(subSlug);
  if (!slug || slug === 'all') return true;

  // Collect meaningful search terms (ignore auto-generated `sub-<timestamp>` slugs if we have real names)
  const rawTerms = [subObj?.name, subObj?.marathiName, subSlug]
    .map((t) => norm(t))
    .filter(Boolean);

  const isAutoSlug = (term: string) => /^sub-\d+$/.test(term);
  const meaningfulTerms = rawTerms.filter((t) => !isAutoSlug(t));
  const terms = meaningfulTerms.length > 0 ? meaningfulTerms : rawTerms;

  const haystack = [
    norm(product.subcategory),
    norm(product.marathiSubcategory),
    norm(product.category),
    norm(product.name),
    norm(product.marathiName),
  ];

  return terms.some((term) => haystack.some((field) => field.includes(term)));
}
