import { Product, ProductVariant } from '@ec/types';

interface FixtureProductInput extends Omit<Product, 'stock' | 'variants' | 'sizes'> {
  stock?: number;
  colors?: Product['colors'];
}

const DEFAULT_SIZES = ['S', 'M', 'L', 'XL'];

function createVariants(productId: number, stock: number): ProductVariant[] {
  return DEFAULT_SIZES.map((size, index) => ({
    id: productId * 100 + index + 1,
    productId,
    sku: `CL-${String(productId).padStart(3, '0')}-${size}`,
    size,
    color: 'Signature color',
    stock: Math.max(0, stock - index * 2),
    isDefault: index === 1,
  }));
}

function createProduct(input: FixtureProductInput): Product {
  const stock = input.stock ?? 24;
  return {
    ...input,
    stock,
    sizes: DEFAULT_SIZES,
    variants: createVariants(input.id, stock),
  };
}

const CATALOG_FIXTURES: readonly Product[] = [
  createProduct({
    id: 1,
    slug: 'studio-blazer',
    title: 'Studio Relaxed Blazer',
    description: 'A softly structured layer with clean lapels and an easy everyday drape.',
    price: 118,
    thumbnail: '/collection/ctrl-blazer.webp',
    category: 'Tailoring',
    audience: 'unisex',
    department: 'clothes',
    fabric: 'Cotton-linen twill',
  }),
  createProduct({
    id: 2,
    slug: 'heavyweight-zip-hoodie',
    title: 'Heavyweight Zip Hoodie',
    description: 'A substantial loopback hoodie cut with a calm, slightly boxy silhouette.',
    price: 72,
    thumbnail: '/collection/ctrl-hoodie.webp',
    category: 'Sweatshirts',
    audience: 'unisex',
    department: 'clothes',
    subcategory: 'hoodies',
    fabric: '450 GSM organic cotton fleece',
  }),
  createProduct({
    id: 3,
    slug: 'merino-crew-sweater',
    title: 'Light Merino Crew',
    description: 'A fine-gauge crewneck designed for breathable layering in changing weather.',
    price: 84,
    thumbnail: '/collection/ctrl-sweater.webp',
    category: 'Knitwear',
    audience: 'unisex',
    department: 'clothes',
    subcategory: 'sweater',
    fabric: 'Responsible merino blend',
  }),
  createProduct({
    id: 4,
    slug: 'relaxed-straight-jean',
    title: 'Relaxed Straight Jean',
    description: 'Soft-wash denim with a balanced rise and an easy straight leg.',
    price: 76,
    thumbnail: '/collection/ctrl-jeans.webp',
    category: 'Denim',
    audience: 'unisex',
    department: 'clothes',
    fabric: '13 oz washed cotton denim',
  }),
  createProduct({
    id: 5,
    slug: 'field-jacket',
    title: 'Canvas Field Jacket',
    description: 'A practical four-pocket layer refined with clean hardware and a soft collar.',
    price: 128,
    thumbnail: '/collection/rack-field-jacket.webp',
    category: 'Outerwear',
    audience: 'men',
    department: 'clothes',
    fabric: 'Washed cotton canvas',
  }),
  createProduct({
    id: 6,
    slug: 'leather-bomber',
    title: 'Minimal Leather Bomber',
    description: 'A restrained bomber silhouette with ribbed trims and tonal hardware.',
    price: 189,
    thumbnail: '/collection/rack-leather-bomber.webp',
    category: 'Outerwear',
    audience: 'men',
    department: 'clothes',
    fabric: 'Supple recycled leather shell',
    stock: 12,
  }),
  createProduct({
    id: 7,
    slug: 'wool-overcoat',
    title: 'Relaxed Wool Overcoat',
    description: 'A long, unstructured coat with room for effortless transitional layering.',
    price: 168,
    thumbnail: '/collection/rack-wool-overcoat.webp',
    category: 'Coats',
    audience: 'unisex',
    department: 'clothes',
    fabric: 'Recycled wool blend',
    stock: 10,
  }),
  createProduct({
    id: 8,
    slug: 'black-denim-overshirt',
    title: 'Black Denim Overshirt',
    description: 'A structured overshirt washed down for immediate softness and everyday wear.',
    price: 92,
    thumbnail: '/collection/rack-black-denim.webp',
    category: 'Outerwear',
    audience: 'unisex',
    department: 'clothes',
    fabric: 'Midweight washed denim',
  }),
  createProduct({
    id: 9,
    slug: 'mohair-cardigan',
    title: 'Airy Mohair Cardigan',
    description: 'A softly brushed cardigan with a relaxed shoulder and breathable open knit.',
    price: 96,
    thumbnail: '/collection/rack-mohair-cardigan.webp',
    category: 'Knitwear',
    audience: 'women',
    department: 'clothes',
    subcategory: 'sweater',
    fabric: 'Responsible mohair blend',
  }),
  createProduct({
    id: 10,
    slug: 'cable-knit-crew',
    title: 'Textured Cable Crew',
    description: 'A tactile cotton cable knit balanced for cool evenings and air-conditioned days.',
    price: 82,
    thumbnail: '/collection/rack-cable-knit.webp',
    category: 'Knitwear',
    audience: 'women',
    department: 'clothes',
    subcategory: 'sweater',
    fabric: 'Combed cotton cable knit',
  }),
  createProduct({
    id: 11,
    slug: 'quarter-zip-knit',
    title: 'Forest Quarter-Zip',
    description: 'A compact knit polo with a polished collar and easy relaxed body.',
    price: 78,
    thumbnail: '/collection/rack-green-quarter-zip.webp',
    category: 'Knitwear',
    audience: 'men',
    department: 'clothes',
    subcategory: 'sweater',
    fabric: 'Breathable cotton knit',
  }),
  createProduct({
    id: 12,
    slug: 'grey-pullover-hoodie',
    title: 'Grey Studio Hoodie',
    description: 'A quiet everyday hoodie with a double-layer hood and neat rib finish.',
    price: 68,
    thumbnail: '/collection/rack-grey-hoodie.webp',
    category: 'Sweatshirts',
    audience: 'unisex',
    department: 'clothes',
    subcategory: 'hoodies',
    fabric: 'Organic French terry',
  }),
  createProduct({
    id: 13,
    slug: 'charcoal-pleated-trouser',
    title: 'Charcoal Pleated Trouser',
    description: 'A relaxed tailored trouser with a single pleat and clean full-length break.',
    price: 88,
    thumbnail: '/collection/rack-charcoal-trouser.webp',
    category: 'Trousers',
    audience: 'men',
    department: 'clothes',
    fabric: 'Tropical wool blend',
  }),
  createProduct({
    id: 14,
    slug: 'khaki-relaxed-chino',
    title: 'Khaki Relaxed Chino',
    description: 'An everyday chino with room through the thigh and a softly tapered hem.',
    price: 64,
    thumbnail: '/collection/rack-khaki-chino.webp',
    category: 'Trousers',
    audience: 'unisex',
    department: 'clothes',
    fabric: 'Garment-dyed cotton twill',
  }),
  createProduct({
    id: 15,
    slug: 'carpenter-denim',
    title: 'Soft Carpenter Denim',
    description: 'Utility-inspired denim with a relaxed leg and understated workwear details.',
    price: 79,
    thumbnail: '/collection/rack-carpenter-denim.webp',
    category: 'Denim',
    audience: 'women',
    department: 'clothes',
    fabric: '12 oz organic cotton denim',
  }),
  createProduct({
    id: 16,
    slug: 'corduroy-studio-shirt',
    title: 'Fine Corduroy Shirt',
    description: 'A soft fine-wale shirt designed to work open as a light layer or buttoned.',
    price: 74,
    thumbnail: '/collection/rack-corduroy-shirt.webp',
    category: 'Shirting',
    audience: 'unisex',
    department: 'clothes',
    subcategory: 'tshirt',
    fabric: 'Fine-wale cotton corduroy',
  }),
];

export function getCatalogFixtures(params?: {
  department?: string;
  audience?: string;
  category?: string;
  subcategory?: string;
  search?: string;
  sort?: string;
}): Product[] {
  const query = params?.search?.trim().toLowerCase();
  const filtered = CATALOG_FIXTURES.filter((product) => {
    if (
      params?.department &&
      params.department !== 'all' &&
      product.department !== params.department
    ) {
      return false;
    }
    if (
      params?.audience &&
      params.audience !== 'all' &&
      product.audience !== params.audience &&
      product.audience !== 'unisex'
    ) {
      return false;
    }
    if (params?.category && product.category.toLowerCase() !== params.category.toLowerCase()) {
      return false;
    }
    if (
      params?.subcategory &&
      params.subcategory !== 'all' &&
      product.subcategory !== params.subcategory
    ) {
      return false;
    }
    return (
      !query ||
      [product.title, product.description, product.category, product.fabric]
        .filter(Boolean)
        .some((value) => value?.toLowerCase().includes(query))
    );
  });

  if (params?.sort === 'price-asc') return [...filtered].sort((a, b) => a.price - b.price);
  if (params?.sort === 'price-desc') return [...filtered].sort((a, b) => b.price - a.price);
  return filtered.map((product) => ({
    ...product,
    sizes: product.sizes ? [...product.sizes] : undefined,
    colors: product.colors?.map((color) => ({ ...color })),
    variants: product.variants?.map((variant) => ({ ...variant })),
  }));
}

export function getCatalogFixtureDetail(slugOrId: string | number): Product | null {
  const normalized = String(slugOrId).toLowerCase();
  return (
    getCatalogFixtures().find(
      (product) => String(product.id) === normalized || product.slug?.toLowerCase() === normalized,
    ) ?? null
  );
}
