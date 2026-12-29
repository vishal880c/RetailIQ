import { db, getAllCustomers, hashPassword } from './db.ts';
import type { ProductRecord } from './types.ts';

export const IMG_ELECTRONICS = '/src/assets/images/cat_electronics_tech_1798199283830.jpg';
export const IMG_FASHION = '/src/assets/images/cat_fashion_apparel_1798199285853.jpg';
export const IMG_HOME = '/src/assets/images/cat_home_furniture_1798199284335.jpg';
export const IMG_BEAUTY = '/src/assets/images/cat_beauty_wellness_1798199283747.jpg';
export const IMG_SPORTS = '/src/assets/images/cat_sports_lifestyle_1798199286534.jpg';
export const IMG_HERO = '/src/assets/images/hero_store_banner_1798199284020.jpg';

// Real individual studio product photography
export const IMG_PHONE = '/src/assets/images/prod_smartphone_5g_1798200945591.jpg';
export const IMG_LAPTOP = '/src/assets/images/prod_laptop_ultrabook_1798200945692.jpg';
export const IMG_HEADPHONES = '/src/assets/images/prod_headphones_anc_1798200945782.jpg';
export const IMG_MENS = '/src/assets/images/prod_mens_shirt_jacket_1798200945900.jpg';
export const IMG_WOMENS = '/src/assets/images/prod_womens_fashion_1798200947491.jpg';
export const IMG_SNEAKERS = '/src/assets/images/prod_running_sneakers_1798200947449.jpg';
export const IMG_WATCH = '/src/assets/images/prod_watch_chronograph_1798201470022.jpg';
export const IMG_EARBUDS = '/src/assets/images/prod_earbuds_speaker_1798201470877.jpg';
export const IMG_SKINCARE = '/src/assets/images/prod_skincare_serum_1798201470586.jpg';
export const IMG_ESPRESSO = '/src/assets/images/prod_kitchen_espresso_1798201470804.jpg';
export const IMG_FITNESS = '/src/assets/images/prod_fitness_dumbbells_1798201471174.jpg';
export const IMG_PURIFIER = '/src/assets/images/prod_air_purifier_1798201469943.jpg';
export const IMG_TV = '/src/assets/images/prod_smart_tv_4k_1798226973349.jpg';
export const IMG_TABLET = '/src/assets/images/prod_tablet_ipad_1798226971750.jpg';
export const IMG_CAMERA = '/src/assets/images/prod_camera_mirrorless_1798226973604.jpg';
export const IMG_AIRFRYER = '/src/assets/images/prod_air_fryer_1798226973833.jpg';
export const IMG_DENIM = '/src/assets/images/prod_denim_hoodie_1798226973106.jpg';
export const IMG_BACKPACK = '/src/assets/images/prod_backpack_trolley_1798226972795.jpg';

export const STORE_CATEGORIES: Array<{
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
}> = [
  { name: 'Electronics', slug: 'electronics', description: 'Audio, smart wearables, cameras & home tech', imageUrl: IMG_HEADPHONES },
  { name: 'Mobiles and Accessories', slug: 'mobiles-accessories', description: 'Smartphones, chargers, cases & earbuds', imageUrl: IMG_PHONE },
  { name: 'Laptops', slug: 'laptops', description: 'Ultrabooks, creator notebooks & workstations', imageUrl: IMG_LAPTOP },
  { name: 'Fashion', slug: 'fashion', description: 'Curated seasonal essentials and outerwear', imageUrl: IMG_FASHION },
  { name: "Men's Clothing", slug: 'mens-clothing', description: 'Shirts, denim, blazers & everyday wear', imageUrl: IMG_MENS },
  { name: "Women's Clothing", slug: 'womens-clothing', description: 'Dresses, kurtis, knitwear & tailored separates', imageUrl: IMG_WOMENS },
  { name: 'Footwear', slug: 'footwear', description: 'Sneakers, runners, loafers & everyday boots', imageUrl: IMG_SNEAKERS },
  { name: 'Beauty and Personal Care', slug: 'beauty-personal-care', description: 'Skincare serums, SPF, grooming & hair care', imageUrl: IMG_SKINCARE },
  { name: 'Home and Kitchen', slug: 'home-kitchen', description: 'Espresso gear, cookware, purifiers & linens', imageUrl: IMG_ESPRESSO },
  { name: 'Grocery', slug: 'grocery', description: 'Specialty coffee, pantry bundles & organic staples', imageUrl: IMG_HOME },
  { name: 'Sports and Fitness', slug: 'sports-fitness', description: 'Kettlebells, yoga mats, flasks & gym gear', imageUrl: IMG_FITNESS },
  { name: 'Books and Stationery', slug: 'books-stationery', description: 'Tech guides, fiction, notebooks & desk tools', imageUrl: IMG_HOME },
  { name: 'Furniture', slug: 'furniture', description: 'Lounge chairs, study desks, shelves & lighting', imageUrl: IMG_HOME },
  { name: 'Watches and Accessories', slug: 'watches-accessories', description: 'Chronographs, smartwatches, wallets & eyewear', imageUrl: IMG_WATCH },
  { name: 'Smart Home and Appliances', slug: 'smart-home-appliances', description: 'Smart bulbs, vacuums, air fryers & hubs', imageUrl: IMG_PURIFIER },
];

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function initStoreSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customer_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      label TEXT NOT NULL DEFAULT 'Home',
      recipient_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      street TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      customer_id TEXT NOT NULL,
      subtotal_inr REAL NOT NULL,
      discount_inr REAL NOT NULL DEFAULT 0,
      coupon_code TEXT NOT NULL DEFAULT '',
      delivery_inr REAL NOT NULL DEFAULT 0,
      total_inr REAL NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'Simulated Paid',
      status TEXT NOT NULL DEFAULT 'Confirmed',
      shipping_name TEXT NOT NULL,
      shipping_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      shipping_city TEXT NOT NULL,
      shipping_state TEXT NOT NULL,
      shipping_postal TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      sku TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL,
      unit_price_inr REAL NOT NULL,
      line_total_inr REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customer_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      customer_id TEXT NOT NULL DEFAULT '',
      session_key TEXT NOT NULL DEFAULT '',
      event_type TEXT NOT NULL,
      product_id INTEGER,
      category TEXT NOT NULL DEFAULT '',
      search_query TEXT NOT NULL DEFAULT '',
      amount_inr REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER,
      reviewer_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      comment TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS coupons (
      code TEXT PRIMARY KEY,
      discount_percent REAL NOT NULL,
      min_order_inr REAL NOT NULL DEFAULT 0,
      max_discount_inr REAL NOT NULL DEFAULT 5000,
      description TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS customer_segments_log (
      customer_id TEXT PRIMARY KEY,
      segment TEXT NOT NULL,
      recency_days INTEGER NOT NULL,
      frequency INTEGER NOT NULL,
      monetary REAL NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Safe migrations on existing users and products tables
  const migrations = [
    "ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN linked_customer_id TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE products ADD COLUMN brand TEXT NOT NULL DEFAULT 'RetailIQ'",
    'ALTER TABLE products ADD COLUMN mrp_price REAL NOT NULL DEFAULT 0',
    'ALTER TABLE products ADD COLUMN discount_percent REAL NOT NULL DEFAULT 0',
    'ALTER TABLE products ADD COLUMN price_inr REAL NOT NULL DEFAULT 0',
    "ALTER TABLE products ADD COLUMN image_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE products ADD COLUMN gallery_json TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE products ADD COLUMN specs_json TEXT NOT NULL DEFAULT '{}'",
    'ALTER TABLE products ADD COLUMN review_count INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE products ADD COLUMN views_count INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE products ADD COLUMN sold_count INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE products ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE products ADD COLUMN is_trending INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE products ADD COLUMN is_bestseller INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE products ADD COLUMN is_new_arrival INTEGER NOT NULL DEFAULT 0',
    "ALTER TABLE products ADD COLUMN created_at TEXT NOT NULL DEFAULT ''",
  ];
  for (const sql of migrations) {
    try {
      db.exec(sql);
    } catch {
      // Already applied
    }
  }
}

export function mapRichProduct(r: Record<string, unknown>): ProductRecord {
  let gallery: string[] = [];
  let specs: Record<string, string> = {};
  try {
    const g = JSON.parse(String(r.gallery_json || '[]'));
    if (Array.isArray(g)) gallery = g.map(String);
  } catch {
    gallery = [];
  }
  try {
    const s = JSON.parse(String(r.specs_json || '{}'));
    if (s && typeof s === 'object' && !Array.isArray(s)) specs = s as Record<string, string>;
  } catch {
    specs = {};
  }
  const usdPrice = Number(r.price) || 0;
  const computedInr = Number(r.price_inr) > 0 ? Number(r.price_inr) : Math.round(usdPrice * 84);
  const mrpInr = Number(r.mrp_price) > 0 ? Number(r.mrp_price) : Math.round(computedInr * 1.2);
  const imageUrl = String(r.image_url || '') || IMG_ELECTRONICS;
  if (gallery.length === 0) gallery = [imageUrl];

  return {
    id: Number(r.id),
    sku: String(r.sku),
    name: String(r.name),
    category: String(r.category),
    brand: String(r.brand || 'RetailIQ'),
    price: usdPrice,
    mrpInr,
    discountPercent: Number(r.discount_percent || 0),
    priceInr: computedInr,
    marginPercent: Number(r.margin_percent || 40),
    rating: Number(r.rating || 4.3),
    reviewCount: Number(r.review_count || 0),
    stock: Number(r.stock || 0),
    description: String(r.description || ''),
    imageUrl,
    gallery,
    specs,
    viewsCount: Number(r.views_count || 0),
    soldCount: Number(r.sold_count || 0),
    isFeatured: Number(r.is_featured) === 1,
    isTrending: Number(r.is_trending) === 1,
    isBestseller: Number(r.is_bestseller) === 1,
    isNewArrival: Number(r.is_new_arrival) === 1,
    createdAt: String(r.created_at || new Date().toISOString().slice(0, 10)),
  };
}

export function getStoreProductById(id: number): ProductRecord | null {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapRichProduct(row) : null;
}

export function getAllRichProducts(): ProductRecord[] {
  const rows = db.prepare('SELECT * FROM products ORDER BY id DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map(mapRichProduct);
}

export function seedStoreCategories(): void {
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO categories (name, slug, description, image_url, display_order)
     VALUES (?, ?, ?, ?, ?)`
  );
  STORE_CATEGORIES.forEach((cat, idx) => {
    stmt.run(cat.name, cat.slug, cat.description, cat.imageUrl, idx + 1);
  });
}

export function seedCoupons(): void {
  const coupons = [
    ['WELCOME10', 10, 499, 1000, '10% off on your first order (min ₹499)'],
    ['RETAIL15', 15, 1500, 1500, '15% off on orders above ₹1,500'],
    ['FESTIVE20', 20, 3000, 2000, '20% festive savings on orders above ₹3,000'],
    ['VIP25', 25, 6000, 3500, '25% loyalty privilege on orders above ₹6,000'],
  ];
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO coupons (code, discount_percent, min_order_inr, max_discount_inr, description, active)
     VALUES (?, ?, ?, ?, ?, 1)`
  );
  for (const [code, pct, min, max, desc] of coupons) {
    stmt.run(code, pct, min, max, desc);
  }
}

// Deterministic PRNG for reproducible 225-product catalog
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CATALOG_TEMPLATES: Record<
  string,
  {
    prefix: string;
    brands: string[];
    items: string[];
    priceRange: [number, number];
    img: string;
    altImgs: string[];
    specKeys: Record<string, string[]>;
  }
> = {
  Electronics: {
    prefix: 'ELC',
    brands: ['Sony', 'JBL', 'boAt', 'Bose', 'Samsung'],
    items: [
      'ANC Wireless Headphones', 'Bluetooth Soundbar 2.1', '4K Compact Action Camera',
      'Portable Party Speaker', 'Studio Condenser Microphone', 'Smart LED Projector',
      'Mechanical Wireless Keyboard', 'Ergonomic Vertical Mouse', 'Dual-Band Wi-Fi 6 Router',
      'USB-C 10-in-1 Docking Hub', 'Smart Digital Photo Frame', 'True Wireless Gaming Earbuds',
      'Noise-Isolating Earphones', 'High-Speed SSD 1TB Drive', 'Dashcam HD Night Vision',
    ],
    priceRange: [1499, 28999],
    img: IMG_HEADPHONES,
    altImgs: [IMG_ELECTRONICS, IMG_HERO],
    specKeys: { Warranty: ['1 Year', '2 Years'], Connectivity: ['Bluetooth 5.3', 'USB-C / Wi-Fi 6'], Color: ['Matte Black', 'Titanium Silver', 'Slate Blue'] },
  },
  'Mobiles and Accessories': {
    prefix: 'MOB',
    brands: ['Samsung', 'Apple', 'OnePlus', 'Xiaomi', 'Anker'],
    items: [
      '5G AMOLED Smartphone 128GB', '5G Flagship Smartphone 256GB', '20000mAh PD Power Bank',
      'MagSafe Wireless Charger', '65W GaN Fast Wall Adapter', 'Armor Silicone Phone Case',
      'Tempered Glass Screen Guard', 'Braided USB-C Fast Cable', 'Car Dashboard Magnetic Mount',
      'Ring Light Tripod Kit', 'True Wireless Calling Pods', 'Waterproof Mobile Pouch',
      'OTG Type-C Card Reader', 'Bluetooth Selfie Remote', 'Foldable Desk Phone Stand',
    ],
    priceRange: [499, 54999],
    img: IMG_PHONE,
    altImgs: [IMG_ELECTRONICS, IMG_HERO],
    specKeys: { Compatibility: ['Universal USB-C', 'Android & iOS'], Warranty: ['6 Months', '1 Year'], Finish: ['Graphite', 'Arctic White', 'Deep Indigo'] },
  },
  Laptops: {
    prefix: 'LPT',
    brands: ['Dell', 'HP', 'ASUS', 'Apple', 'Lenovo'],
    items: [
      '14-inch Ultrabook Core i5 16GB', '15.6-inch Creator Laptop OLED', '16-inch Gaming Laptop RTX',
      '13.3-inch Featherweight Notebook', '14-inch Business Convertible 2-in-1', 'Student Productivity Laptop 8GB',
      'Workstation Pro 32GB 1TB SSD', 'Padded Water-Resistant Laptop Sleeve', 'Aluminum Adjustable Laptop Stand',
      'Silent Dual-Fan Cooling Pad', 'Hard-Shell Commuter Laptop Backpack', 'Wireless Presenter Clicker',
      'Privacy Filter Screen 14-inch', 'Compact 100W Laptop Charger', 'Anti-Static Keyboard Cover',
    ],
    priceRange: [899, 98999],
    img: IMG_LAPTOP,
    altImgs: [IMG_ELECTRONICS, IMG_HOME],
    specKeys: { Warranty: ['1 Year Onsite', '2 Years Onsite'], Material: ['Anodized Aluminum', 'Carbon Polymer'], Weight: ['1.24 kg', '1.68 kg', '0.35 kg'] },
  },
  Fashion: {
    prefix: 'FSH',
    brands: ['Zara', 'H&M', 'Uniqlo', 'Tommy Hilfiger', 'Calvin Klein'],
    items: [
      'All-Weather Commuter Shell Jacket', 'Organic Linen Overshirt', 'Relaxed Heavyweight Hoodie',
      'Tailored Wool Blend Blazer', 'Quilted Lightweight Puffer Vest', 'Woven Scarf & Beanie Set',
      'Minimalist Canvas Tote Bag', 'Structured Crossbody Sling', 'Unisex UV Sunglasses',
      'Handcrafted Leather Belt', 'Fine-Gauge Merino Cardigan', 'Relaxed Fit Utility Cargo',
      'Striped Resort Co-Ord Set', 'Brushed Cotton Lounge Robe', 'Classic Weekender Duffle Bag',
    ],
    priceRange: [799, 7499],
    img: IMG_FASHION,
    altImgs: [IMG_MENS, IMG_WOMENS],
    specKeys: { Fabric: ['100% Organic Cotton', 'Merino Wool Blend', 'Recycled Poly'], Fit: ['Relaxed Fit', 'Tailored Regular'], Care: ['Machine Wash Cold', 'Dry Clean Recommended'] },
  },
  "Men's Clothing": {
    prefix: 'MEN',
    brands: ['Allen Solly', 'Peter England', "Levi's", 'Van Heusen', 'U.S. Polo Assn.'],
    items: [
      'Slim-Fit Oxford Dress Shirt', 'Stretch Comfort Twill Chinos', 'Raw Indigo Straight Jeans',
      'Combed Cotton Crew Tee (3-Pack)', 'Textured Pique Polo Shirt', 'Tailored Formal Charcoal Suit',
      'Festive Cotton Kurta Set', 'Brushed Flannel Check Shirt', 'Athletic Tapered Joggers',
      'Structured Denim Trucker Jacket', 'Merino Crewneck Sweater', 'Breathable Linen Shorts',
      'Mandarin Collar Bandhgala Vest', 'Zip-Up Fleece Sweatshirt', 'Moisture-Wicking Base Tee',
    ],
    priceRange: [699, 8999],
    img: IMG_MENS,
    altImgs: [IMG_FASHION, IMG_HERO],
    specKeys: { Material: ['Cotton Twill', '100% Linen', 'Japanese Denim'], Fit: ['Slim Fit', 'Regular Fit'], Origin: ['Designed in India', 'Artisan Studio'] },
  },
  "Women's Clothing": {
    prefix: 'WMN',
    brands: ['Zara', 'Biba', 'W for Woman', 'Mango', 'Vero Moda'],
    items: [
      'Pleated Midi Wrap Dress', 'Handloom Cotton Kurti Set', 'Tailored Wide-Leg Trousers',
      'Silk-Blend Festive Anarkali', 'Structured Trench Overcoat', 'Ribbed Knit Turtleneck Sweater',
      'High-Rise Straight Denim Jeans', 'Floral Tiered Maxi Dress', 'Satin Button-Down Office Shirt',
      'Seamless Yoga Leggings High-Waist', 'Cropped Boucle Tweed Jacket', 'Embroidered Dupatta Stole',
      'Organic Cotton Sleepwear Set', 'A-Line Linen Summer Skirt', 'Relaxed Cashmere-Touch Cardigan',
    ],
    priceRange: [749, 7999],
    img: IMG_WOMENS,
    altImgs: [IMG_FASHION, IMG_BEAUTY],
    specKeys: { Fabric: ['Mulmul Cotton', 'Silk Blend', 'Organic Knit'], Fit: ['Relaxed Drape', 'Tailored Fit'], Occasion: ['Everyday / Work', 'Festive / Evening'] },
  },
  Footwear: {
    prefix: 'FTW',
    brands: ['Nike', 'Adidas', 'Puma', 'Skechers', 'Bata'],
    items: [
      'Carbon Cushion Running Shoes', 'Minimalist White Leather Sneakers', 'Suede Penny Loafers',
      'Breathable Mesh Walking Shoes', 'All-Terrain Trail Hiking Boots', 'Memory Foam Slide Sandals',
      'Classic Chelsea Leather Boots', 'High-Top Court Basketball Shoes', 'Slip-On Knit Everyday Trainers',
      'Hand-Stitched Ethnic Mojari', 'Waterproof Rain Commuter Boots', 'Arch-Support Recovery Flip-Flops',
      'Textured Canvas Low-Tops', 'Formal Derby Oxford Shoes', 'Lightweight Cross-Training Shoes',
    ],
    priceRange: [899, 6499],
    img: IMG_SNEAKERS,
    altImgs: [IMG_SPORTS, IMG_FASHION],
    specKeys: { Upper: ['Full-Grain Leather', 'Breathable Knit Mesh'], Sole: ['EVA Cushion Foam', 'High-Grip Rubber'], Closure: ['Lace-Up', 'Slip-On'] },
  },
  'Beauty and Personal Care': {
    prefix: 'BTY',
    brands: ['Minimalist', 'Lakmé', "L'Oréal Paris", 'Nivea', 'Philips'],
    items: [
      'Vitamin C 15% Brightening Serum', 'Mineral SPF 50 Daily Fluid', 'Niacinamide Pore Refining Gel',
      'Hyaluronic Barrier Moisturizer', 'Botanical Hydration Gift Box', 'Ionic Low-Heat Hair Dryer',
      'Sulfate-Free Keratin Shampoo', 'Activated Charcoal Clay Mask', 'Peptide Overnight Lip Balm',
      'Rosewater Refreshing Face Mist', 'Beard Grooming Oil Trio', 'Precision Electric Trimmer',
      'Sandalwood Eau de Parfum 100ml', 'Gentle Micellar Cleansing Water', 'Ceramic Hair Straightener Brush',
    ],
    priceRange: [399, 4999],
    img: IMG_BEAUTY,
    altImgs: [IMG_HERO, IMG_HOME],
    specKeys: { SkinType: ['All Skin Types', 'Sensitive / Combination'], Volume: ['30 ml', '100 ml', '250 ml'], Testing: ['Dermatologist Tested', 'Paraben-Free'] },
  },
  'Home and Kitchen': {
    prefix: 'HOM',
    brands: ['Prestige', 'Philips', 'Milton', 'Borosil', 'Pigeon'],
    items: [
      'Ceramic Espresso Maker Set', 'Cast Iron Pre-Seasoned Skillet', 'Weighted Cooling Cotton Blanket',
      'Stainless Steel Electric Kettle', 'Non-Stick Granite Cookware 5pc', 'French Press Glass Brewer',
      'Stonewashed Linen Cushion Trio', 'Chef Forged Damascus Knife 8-in', 'Bamboo Expandable Dish Rack',
      'Insulated Lunch Tiffin Box 3pc', 'Aromatherapy Ultrasonic Diffuser', 'Microfiber Quick-Dry Towel Set',
      'Borosilicate Glass Storage Jars', 'Precision Digital Kitchen Scale', 'Electric Milk Frother Handheld',
    ],
    priceRange: [599, 12999],
    img: IMG_HOME,
    altImgs: [IMG_HERO, IMG_BEAUTY],
    specKeys: { Material: ['Food-Grade Steel', 'Ceramic Stoneware', 'Natural Cotton'], Warranty: ['1 Year', '2 Years'], Dishwasher: ['Safe', 'Hand Wash Recommended'] },
  },
  Grocery: {
    prefix: 'GRC',
    brands: ['Tata', 'Saffola', 'Dabur', 'Organic India', 'Fortune'],
    items: [
      'Artisan Single-Origin Coffee 500g', 'Cold-Pressed Olive Oil 1L', 'Organic Family Pantry Bundle',
      'Roasted Almond & Seed Mix 500g', 'Himalayan Raw Forest Honey 500g', 'Matcha Ceremonial Green Tea Tin',
      'Whole Grain Steel-Cut Oats 1kg', 'Organic Quinoa & Chia Combo', 'Stone-Ground Peanut Butter 500g',
      'Premium Saffron Strands 2g', 'A2 Desi Bilona Cow Ghee 500ml', 'Hand-Rolled Masala Chai Blend',
      'Aged Basmati Heritage Rice 5kg', 'Dark Chocolate 70% Cacao Bar Set', 'Cold-Pressed Virgin Coconut Oil',
    ],
    priceRange: [249, 2899],
    img: IMG_HOME,
    altImgs: [IMG_BEAUTY, IMG_HERO],
    specKeys: { Diet: ['100% Vegetarian', 'Organic Certified'], ShelfLife: ['9 Months', '12 Months'], Packaging: ['Airtight Jar', 'UV-Protected Glass'] },
  },
  'Sports and Fitness': {
    prefix: 'SPT',
    brands: ['Nike', 'Decathlon', 'Nivia', 'Yonex', 'Puma'],
    items: [
      'Adjustable Kettlebell 5–20 kg', 'High-Grip Natural Cork Yoga Mat', 'Insulated Steel Sports Flask 1L',
      'Adjustable Hex Dumbbell Pair', 'Fabric Resistance Loop Band Set', 'Speed Bearing Jump Rope',
      'Deep Tissue Foam Roller', 'Foldable Ab Wheel Trainer', 'Gym Duffel Bag Shoe Compartment',
      'Microfiber Cooling Workout Towel', 'Padded Weightlifting Gloves', 'Badminton Carbon Fiber Racket',
      'FIBA Grip Indoor Basketball', 'Neoprene Ankle Weight Pair', 'Smart Body Composition Scale',
    ],
    priceRange: [449, 9499],
    img: IMG_SPORTS,
    altImgs: [IMG_HERO, IMG_ELECTRONICS],
    specKeys: { Material: ['Natural Cork', 'Powder-Coated Steel', 'BPA-Free'], Level: ['Beginner to Pro', 'All Levels'], Warranty: ['6 Months', '1 Year'] },
  },
  'Books and Stationery': {
    prefix: 'BKS',
    brands: ["O'Reilly", 'Penguin', 'Classmate', 'Parker', 'Moleskine'],
    items: [
      'Practical Machine Learning Handbook', 'Data Science with Python Guide', 'Dot-Grid Hardcover Journal A5',
      'Fine-Nib Fountain Pen Gift Set', 'Modern Marketing Strategy Book', 'Leather Executive Desk Pad',
      'Pastel Dual-Tip Highlighter Set', 'Architect Drafting Mechanical Pencil', 'Weekly Habit & Goal Planner',
      'Atomic Productivity Pocket Edition', 'Acrylic Desk Organizer Caddy', 'Waterproof Sticky Note Cube',
      'Calligraphy Brush Pen Kit 24pc', 'Hardbound Sketchbook 160 GSM', 'Business Analytics Case Studies',
    ],
    priceRange: [299, 2499],
    img: IMG_HOME,
    altImgs: [IMG_FASHION, IMG_BEAUTY],
    specKeys: { Paper: ['100 GSM Acid-Free', 'Hardcover Print'], Edition: ['2026 Revised', 'Collector Edition'], Pages: ['240 Pages', '360 Pages'] },
  },
  Furniture: {
    prefix: 'FRN',
    brands: ['IKEA', 'Urban Ladder', 'Pepperfry', 'Godrej Interio', 'Wakefit'],
    items: [
      'Sculptural Solid Oak Lounge Chair', 'Ergonomic Mesh Office Chair', 'Engineered Wood Study Desk',
      'Minimalist 3-Tier Open Bookshelf', 'Upholstered Storage Ottoman', 'Bedside Solid Teak Nightstand',
      'Floating Wall Display Shelf Set', 'Scandinavian 2-Seater Fabric Sofa', 'Round Marble-Top Coffee Table',
      'Height-Adjustable Standing Desk', 'Modern Arc Floor Reading Lamp', 'Foldable Balcony Bistro Set',
      'Shoe Cabinet with Louver Doors', 'TV Console Unit Walnut Finish', 'Velvet Accent Dining Chair Pair',
    ],
    priceRange: [2499, 34999],
    img: IMG_HOME,
    altImgs: [IMG_HERO, IMG_ELECTRONICS],
    specKeys: { Material: ['Solid White Oak', 'Engineered Walnut', 'Powder-Coated Steel'], Assembly: ['DIY Tool Kit Included', 'Pre-Assembled'], Warranty: ['2 Years', '3 Years'] },
  },
  'Watches and Accessories': {
    prefix: 'WTC',
    brands: ['Titan', 'Fossil', 'Casio', 'Noise', 'Ray-Ban'],
    items: [
      'Stainless Steel Chronograph Watch', 'Smart Fitness Watch AMOLED Pro', 'Minimalist Leather Strap Watch',
      'Automatic Skeleton Mechanical Watch', 'RFID Blocking Leather Bifold Wallet', 'Polarized Aviator Sunglasses',
      'Braided Titanium Bracelet', 'Compact Travel Watch Case', 'Waterproof Hybrid Smartwatch',
      'Rose Gold Mesh Dress Watch', 'Carbon Fiber Slim Cardholder', 'Sapphire Crystal Dive Watch',
      'Genuine Leather Passport Sleeve', 'Silk Woven Formal Tie Set', 'Anti-Glare Blue Light Glasses',
    ],
    priceRange: [999, 18999],
    img: IMG_SPORTS,
    altImgs: [IMG_FASHION, IMG_HERO],
    specKeys: { WaterResistance: ['5 ATM', '10 ATM', 'IP68'], Glass: ['Mineral Crystal', 'Sapphire Glass'], Warranty: ['1 Year', '2 Years'] },
  },
  'Smart Home and Appliances': {
    prefix: 'SMA',
    brands: ['Philips', 'Dyson', 'Xiaomi', 'Wipro', 'Havells'],
    items: [
      'Smart HEPA Air Purifier 450sqft', 'Digital Touch Air Fryer 5.5L', 'Robotic Vacuum & Mop Pro',
      'Wi-Fi RGB Smart LED Bulb Pack', 'Smart Plug Energy Monitor', 'Cordless Stick Vacuum Cleaner',
      'Smart Video Doorbell HD Wi-Fi', 'Ceramic Space Heater QuietFlow', 'Ultrasonic Cool Mist Humidifier',
      'Smart IR Universal Hub Remote', 'Compact Countertop Dishwasher', 'Garment Steamer Handheld Pro',
      'Smart Motion Sensor Night Light', 'Dual-Zone Induction Cooktop', 'Automated Smart Curtain Motor',
    ],
    priceRange: [799, 26999],
    img: IMG_ELECTRONICS,
    altImgs: [IMG_HOME, IMG_HERO],
    specKeys: { Power: ['1200W', '1800W', 'Smart Low-Draw'], Control: ['App + Voice Ready', 'Touch Panel'], Warranty: ['1 Year', '2 Years'] },
  },
};

export function seed225ProductsIfNeeded(): void {
  const cnt = (db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number }).cnt;
  // Upgrade old 24-row seed to 225+ products while preserving custom added products
  if (cnt >= 200) return;

  const rng = createRng(99202612);
  const randInt = (min: number, max: number) => Math.floor(min + rng() * (max - min + 1));
  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];
  const today = new Date().toISOString().slice(0, 10);

  const insertProd = db.prepare(`
    INSERT OR IGNORE INTO products (
      sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
      margin_percent, rating, review_count, stock, description, image_url,
      gallery_json, specs_json, views_count, sold_count,
      is_featured, is_trending, is_bestseller, is_new_arrival, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertImg = db.prepare(
    'INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)'
  );

  db.exec('BEGIN TRANSACTION;');
  try {
    for (const cat of STORE_CATEGORIES) {
      const tpl = CATALOG_TEMPLATES[cat.name];
      if (!tpl) continue;
      tpl.items.forEach((baseItem, idx) => {
        const brand = tpl.brands[idx % tpl.brands.length];
        const sku = `${tpl.prefix}-${String(101 + idx)}`;
        const mrpInr = Math.round(randInt(tpl.priceRange[0], tpl.priceRange[1]) / 10) * 10;
        const discountPercent = [0, 10, 15, 20, 25, 30, 35][randInt(0, 6)];
        const priceInr = Math.max(99, Math.round(mrpInr * (1 - discountPercent / 100)));
        const priceUsd = Math.round((priceInr / 84) * 100) / 100;
        const rating = Math.round((3.9 + rng() * 1.1) * 10) / 10;
        const reviewCount = randInt(14, 480);
        // Intentionally make a few items low-stock (<12) so admin low-stock filter works meaningfully
        const stock = idx === 13 ? randInt(3, 9) : idx === 14 ? 0 : randInt(16, 220);
        const viewsCount = randInt(120, 4200);
        const soldCount = randInt(18, 950);
        const isFeatured = idx < 2 ? 1 : 0;
        const isTrending = idx >= 2 && idx < 5 ? 1 : 0;
        const isBestseller = idx === 0 || idx === 3 || idx === 6 ? 1 : 0;
        const isNewArrival = idx >= 11 ? 1 : 0;

        const gallery = [tpl.img, ...tpl.altImgs];
        const specs: Record<string, string> = { Brand: brand, SKU: sku, Category: cat.name };
        for (const [k, vals] of Object.entries(tpl.specKeys)) specs[k] = pick(vals);

        const desc = `${brand} ${baseItem} crafted for everyday reliability and modern style. Includes verified warranty, fast doorstep delivery across India, and easy 7-day returns.`;

        const res = insertProd.run(
          sku,
          `${brand} ${baseItem}`,
          cat.name,
          brand,
          priceUsd,
          mrpInr,
          discountPercent,
          priceInr,
          randInt(28, 58),
          Math.min(5, rating),
          reviewCount,
          stock,
          desc,
          tpl.img,
          JSON.stringify(gallery),
          JSON.stringify(specs),
          viewsCount,
          soldCount,
          isFeatured,
          isTrending,
          isBestseller,
          isNewArrival,
          today
        );

        const prodId = Number(res.lastInsertRowid);
        if (prodId > 0) {
          gallery.forEach((gUrl, gi) => insertImg.run(prodId, gUrl, gi));
        }
      });
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  // Enrich any legacy 24 products with non-empty image/price_inr so none render blank
  const legacyRows = db
    .prepare("SELECT id, category, price FROM products WHERE image_url = '' OR price_inr = 0")
    .all() as Array<{ id: number; category: string; price: number }>;
  const updateLegacy = db.prepare(
    `UPDATE products SET
      mrp_price = CASE WHEN mrp_price = 0 THEN ? ELSE mrp_price END,
      discount_percent = CASE WHEN discount_percent = 0 THEN 15 ELSE discount_percent END,
      price_inr = CASE WHEN price_inr = 0 THEN ? ELSE price_inr END,
      image_url = CASE WHEN image_url = '' THEN ? ELSE image_url END,
      gallery_json = CASE WHEN gallery_json = '[]' THEN ? ELSE gallery_json END,
      is_featured = 1
     WHERE id = ?`
  );
  for (const row of legacyRows) {
    const img =
      row.category.includes('Beauty')
        ? IMG_BEAUTY
        : row.category.includes('Sport')
        ? IMG_SPORTS
        : row.category.includes('Home') || row.category.includes('Grocer')
        ? IMG_HOME
        : row.category.includes('Apparel')
        ? IMG_FASHION
        : IMG_ELECTRONICS;
    const priceInr = Math.max(299, Math.round(row.price * 84));
    const mrpInr = Math.round(priceInr * 1.18);
    updateLegacy.run(mrpInr, priceInr, img, JSON.stringify([img, IMG_HERO]), row.id);
  }
}

export function seedDemoShopperAndStoreData(): void {
  const shopperEmail = 'shopper@retailiq.in';
  let shopperRow = db.prepare('SELECT id, linked_customer_id FROM users WHERE email = ?').get(shopperEmail) as
    | { id: number; linked_customer_id: string }
    | undefined;

  const customers = getAllCustomers();
  const sampleCust = customers[0];

  if (!shopperRow) {
    const linkedId = 'SHOP-DEMO-01';
    const existingCust = db.prepare('SELECT id FROM customers WHERE customer_id = ?').get(linkedId);
    const today = new Date().toISOString().slice(0, 10);
    if (!existingCust) {
      db.prepare(
        `INSERT INTO customers (
          customer_id, name, email, age, gender, city,
          purchase_frequency, total_spending, last_purchase_date,
          first_purchase_date, product_category, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(linkedId, 'Aarav Shopper (Demo)', shopperEmail, 27, 'Male', 'Bengaluru', 4, 340, today, today, 'Electronics', today);
    }
    const passHash = hashPassword('Shop@1234');
    const res = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at)
         VALUES (?, ?, ?, 'customer', 'local', '', ?, ?, ?)`
      )
      .run('Aarav Shopper (Demo)', shopperEmail, passHash, '9876543210', linkedId, new Date().toISOString());
    shopperRow = { id: Number(res.lastInsertRowid), linked_customer_id: linkedId };

    // Default demo address
    db.prepare(
      `INSERT INTO customer_addresses (user_id, label, recipient_name, phone, street, city, state, postal_code, is_default, created_at)
       VALUES (?, 'Home', 'Aarav Shopper', '9876543210', '42 Indiranagar 100 Feet Road', 'Bengaluru', 'Karnataka', '560038', 1, ?)`
    ).run(shopperRow.id, new Date().toISOString());
  }

  // Seed sample product reviews if empty
  const reviewCnt = (db.prepare('SELECT COUNT(*) as cnt FROM product_reviews').get() as { cnt: number }).cnt;
  if (reviewCnt === 0) {
    const prods = db.prepare('SELECT id FROM products ORDER BY id ASC LIMIT 36').all() as Array<{ id: number }>;
    const reviewers = ['Rohan M.', 'Priya S.', 'Ananya K.', 'Vikram D.', 'Neha R.', 'Arjun P.', 'Meera N.'];
    const titles = ['Super value for money', 'Exceeded expectations', 'Solid everyday build', 'Fast delivery & great finish', 'Worth every rupee'];
    const comments = [
      'Quality feels genuinely premium for the price bracket. Packaging was neat and delivery arrived on time.',
      'Been using this for two weeks now and it works effortlessly. Highly recommended!',
      'Matches the product photos and specifications accurately. Would happily buy from this store again.',
      'Great discount deal and very reliable performance. Customer support was responsive too.',
    ];
    const insertRev = db.prepare(
      `INSERT INTO product_reviews (product_id, user_id, reviewer_name, rating, title, comment, is_demo, created_at)
       VALUES (?, NULL, ?, ?, ?, ?, 1, ?)`
    );
    const now = new Date().toISOString();
    prods.forEach((p, idx) => {
      for (let r = 0; r < 2; r++) {
        insertRev.run(
          p.id,
          reviewers[(idx + r) % reviewers.length],
          (idx + r) % 4 === 0 ? 4 : 5,
          titles[(idx + r) % titles.length],
          comments[(idx + r) % comments.length],
          now
        );
      }
    });
  }

  // Seed sample demo orders if empty
  const orderCnt = (db.prepare('SELECT COUNT(*) as cnt FROM orders').get() as { cnt: number }).cnt;
  if (orderCnt === 0 && sampleCust) {
    const prods = getAllRichProducts().slice(0, 24);
    const statuses = ['Delivered', 'Shipped', 'Confirmed', 'Pending', 'Delivered'];
    const payments = ['UPI (Demo)', 'Card (Demo)', 'Cash on Delivery (Demo)'];
    const insertOrder = db.prepare(`
      INSERT INTO orders (
        order_code, user_id, customer_id, subtotal_inr, discount_inr, coupon_code,
        delivery_inr, total_inr, payment_method, payment_status, status,
        shipping_name, shipping_phone, shipping_address, shipping_city,
        shipping_state, shipping_postal, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Simulated Paid', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);
    const insertItem = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, product_name, sku, image_url, quantity, unit_price_inr, line_total_inr
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const count = Math.min(28, customers.length);
    for (let i = 0; i < count; i++) {
      const cust = customers[i];
      const p1 = prods[i % prods.length];
      const p2 = prods[(i + 5) % prods.length];
      if (!p1 || !p2) continue;
      const q1 = (i % 2) + 1;
      const subtotal = (p1.priceInr || 1200) * q1 + (p2.priceInr || 900);
      const disc = i % 3 === 0 ? Math.round(subtotal * 0.1) : 0;
      const delivery = subtotal >= 999 ? 0 : 79;
      const total = subtotal - disc + delivery;
      const dt = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString();
      const orderCode = `ORD-${2026001 + i}`;
      const res = insertOrder.run(
        orderCode,
        i < 3 ? shopperRow.id : null,
        i < 3 ? shopperRow.linked_customer_id : cust.customerId,
        subtotal,
        disc,
        disc > 0 ? 'WELCOME10' : '',
        delivery,
        total,
        payments[i % payments.length],
        statuses[i % statuses.length],
        i < 3 ? 'Aarav Shopper' : cust.name,
        '9876543210',
        `${10 + i} MG Road Commercial Street`,
        cust.city || 'Bengaluru',
        'Karnataka',
        '560001',
        dt,
        dt
      );
      const oid = Number(res.lastInsertRowid);
      insertItem.run(oid, p1.id, p1.name, p1.sku, p1.imageUrl || IMG_ELECTRONICS, q1, p1.priceInr || 1200, (p1.priceInr || 1200) * q1);
      insertItem.run(oid, p2.id, p2.name, p2.sku, p2.imageUrl || IMG_HOME, 1, p2.priceInr || 900, p2.priceInr || 900);
    }
  }

  // Seed a few realistic activity rows for admin analytics
  const actCnt = (db.prepare('SELECT COUNT(*) as cnt FROM customer_activities').get() as { cnt: number }).cnt;
  if (actCnt === 0) {
    const prods = getAllRichProducts().slice(0, 15);
    const insAct = db.prepare(`
      INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
      VALUES (?, ?, 'seed', ?, ?, ?, ?, ?, ?)
    `);
    const now = new Date().toISOString();
    prods.forEach((p, idx) => {
      insAct.run(shopperRow!.id, shopperRow!.linked_customer_id, 'view', p.id, p.category, '', 0, now);
      if (idx % 2 === 0) {
        insAct.run(shopperRow!.id, shopperRow!.linked_customer_id, 'cart_add', p.id, p.category, '', p.priceInr || 0, now);
      }
      if (idx % 4 === 0) {
        insAct.run(shopperRow!.id, shopperRow!.linked_customer_id, 'wishlist_add', p.id, p.category, '', 0, now);
      }
    });
  }
}

export function refreshProductImages(): void {
  // Update category thumbnails to crisp individual studio product photos
  const updCat = db.prepare('UPDATE categories SET image_url = ? WHERE name = ?');
  for (const cat of STORE_CATEGORIES) {
    updCat.run(cat.imageUrl, cat.name);
  }

  // Update existing seeded products (only those still using /src/assets/images/ so custom admin uploads stay untouched)
  const rows = db
    .prepare("SELECT id, name, category, image_url FROM products WHERE image_url = '' OR image_url LIKE '/src/assets/images/%'")
    .all() as Array<{ id: number; name: string; category: string; image_url: string }>;

  const updProd = db.prepare('UPDATE products SET image_url = ?, gallery_json = ? WHERE id = ?');
  const updOrderImg = db.prepare(
    "UPDATE order_items SET image_url = ? WHERE product_id = ? AND (image_url = '' OR image_url LIKE '/src/assets/images/%')"
  );

  db.exec('BEGIN TRANSACTION;');
  try {
    for (const r of rows) {
      const nameL = r.name.toLowerCase();
      const cat = r.category;
      let primary = IMG_ELECTRONICS;
      let gallery: string[] = [IMG_ELECTRONICS, IMG_HERO];

      // Keyword-first matching so every real product shows its closest individual studio photo!
      if (/\btv\b/.test(nameL) || nameL.includes('bravia') || nameL.includes('crystal 4k') || nameL.includes('google tv')) {
        primary = IMG_TV;
        gallery = [IMG_TV, IMG_ELECTRONICS, IMG_HOME];
      } else if (nameL.includes('ipad') || nameL.includes('tablet') || nameL.includes('galaxy tab')) {
        primary = IMG_TABLET;
        gallery = [IMG_TABLET, IMG_LAPTOP, IMG_ELECTRONICS];
      } else if (nameL.includes('camera') || nameL.includes('mirrorless') || nameL.includes('eos ') || nameL.includes('alpha zv') || nameL.includes('gopro')) {
        primary = IMG_CAMERA;
        gallery = [IMG_CAMERA, IMG_ELECTRONICS, IMG_HERO];
      } else if (nameL.includes('air fryer') || nameL.includes('airfryer')) {
        primary = IMG_AIRFRYER;
        gallery = [IMG_AIRFRYER, IMG_ESPRESSO, IMG_HOME];
      } else if (nameL.includes('backpack') || nameL.includes('trolley') || nameL.includes('suitcase') || nameL.includes('luggage') || nameL.includes('duffle')) {
        primary = IMG_BACKPACK;
        gallery = [IMG_BACKPACK, IMG_LAPTOP, IMG_FASHION];
      } else if (nameL.includes('jeans') || nameL.includes('denim') || nameL.includes('hoodie') || nameL.includes('sweatshirt')) {
        primary = IMG_DENIM;
        gallery = [IMG_DENIM, IMG_MENS, IMG_FASHION];
      } else if (nameL.includes('earbud') || nameL.includes('airpods') || nameL.includes('pods') || nameL.includes('earphone') || nameL.includes('speaker') || nameL.includes('soundbar')) {
        primary = IMG_EARBUDS;
        gallery = [IMG_EARBUDS, IMG_HEADPHONES, IMG_ELECTRONICS];
      } else if (nameL.includes('headphone') || nameL.includes('microphone')) {
        primary = IMG_HEADPHONES;
        gallery = [IMG_HEADPHONES, IMG_EARBUDS, IMG_ELECTRONICS];
      } else if (nameL.includes('watch') || nameL.includes('chronograph') || nameL.includes('g-shock')) {
        primary = IMG_WATCH;
        gallery = [IMG_WATCH, IMG_FASHION, IMG_HERO];
      } else if (nameL.includes('purifier') || nameL.includes('humidifier') || nameL.includes('vacuum') || nameL.includes('heater') || cat === 'Smart Home and Appliances') {
        primary = IMG_PURIFIER;
        gallery = [IMG_PURIFIER, IMG_AIRFRYER, IMG_HOME];
      } else if (nameL.includes('espresso') || nameL.includes('coffee') || nameL.includes('brewer') || nameL.includes('kettle') || nameL.includes('frother') || nameL.includes('skillet') || nameL.includes('cookware') || cat === 'Home and Kitchen' || cat === 'Home & Living') {
        primary = IMG_ESPRESSO;
        gallery = [IMG_ESPRESSO, IMG_AIRFRYER, IMG_HOME];
      } else if (nameL.includes('serum') || nameL.includes('moisturizer') || nameL.includes('spf') || nameL.includes('sunscreen') || nameL.includes('niacinamide') || nameL.includes('cleans') || nameL.includes('shampoo') || nameL.includes('clay mask') || nameL.includes('parfum') || cat === 'Beauty and Personal Care' || cat === 'Beauty & Care') {
        primary = IMG_SKINCARE;
        gallery = [IMG_SKINCARE, IMG_BEAUTY, IMG_HOME];
      } else if (nameL.includes('shoe') || nameL.includes('sneaker') || nameL.includes('boot') || nameL.includes('loafer') || nameL.includes('sandal') || nameL.includes('trainer') || nameL.includes('mojari') || nameL.includes('ultraboost') || cat === 'Footwear') {
        primary = IMG_SNEAKERS;
        gallery = [IMG_SNEAKERS, IMG_FITNESS, IMG_FASHION];
      } else if (nameL.includes('laptop') || nameL.includes('ultrabook') || nameL.includes('macbook') || nameL.includes('thinkpad') || nameL.includes('spectre') || nameL.includes('notebook') || nameL.includes('workstation') || cat === 'Laptops') {
        primary = IMG_LAPTOP;
        gallery = [IMG_LAPTOP, IMG_TABLET, IMG_ELECTRONICS];
      } else if (nameL.includes('dumbbell') || nameL.includes('kettlebell') || nameL.includes('yoga mat') || nameL.includes('flask') || nameL.includes('jump rope') || nameL.includes('resistance') || nameL.includes('foam roller') || nameL.includes('ab wheel') || nameL.includes('gym') || cat === 'Sports and Fitness' || cat === 'Sports & Fitness') {
        primary = IMG_FITNESS;
        gallery = [IMG_FITNESS, IMG_SNEAKERS, IMG_SPORTS];
      } else if (nameL.includes('smartphone') || nameL.includes('iphone') || nameL.includes('galaxy s') || nameL.includes('oneplus 12') || /\bphone\b/.test(nameL) || nameL.includes('magsafe') || nameL.includes('power bank') || nameL.includes('charger') || cat === 'Mobiles and Accessories') {
        primary = IMG_PHONE;
        gallery = [IMG_PHONE, IMG_EARBUDS, IMG_TABLET];
      } else if (cat === 'Electronics') {
        primary = r.id % 3 === 0 ? IMG_CAMERA : r.id % 2 === 0 ? IMG_EARBUDS : IMG_HEADPHONES;
        gallery = [primary, IMG_HEADPHONES, IMG_ELECTRONICS];
      } else if (cat === "Men's Clothing" || nameL.includes('shirt') || nameL.includes('chino') || nameL.includes('kurta') || nameL.includes('trucker jacket') || nameL.includes('suit') || nameL.includes('polo')) {
        primary = IMG_MENS;
        gallery = [IMG_MENS, IMG_DENIM, IMG_FASHION];
      } else if (cat === "Women's Clothing" || nameL.includes('dress') || nameL.includes('kurti') || nameL.includes('anarkali') || nameL.includes('skirt') || nameL.includes('dupatta') || nameL.includes('satin')) {
        primary = IMG_WOMENS;
        gallery = [IMG_WOMENS, IMG_FASHION, IMG_SKINCARE];
      } else if (cat === 'Fashion' || cat === 'Apparel') {
        primary = r.id % 3 === 0 ? IMG_DENIM : r.id % 2 === 0 ? IMG_MENS : IMG_WOMENS;
        gallery = [primary, IMG_FASHION, IMG_WATCH];
      } else if (cat === 'Watches and Accessories') {
        primary = IMG_WATCH;
        gallery = [IMG_WATCH, IMG_FASHION, IMG_HERO];
      } else if (cat === 'Grocery' || cat === 'Groceries') {
        primary = nameL.includes('coffee') || nameL.includes('tea') ? IMG_ESPRESSO : IMG_HOME;
        gallery = [primary, IMG_HOME, IMG_HERO];
      } else if (cat === 'Furniture' || cat === 'Books and Stationery') {
        primary = IMG_HOME;
        gallery = [IMG_HOME, IMG_PURIFIER, IMG_HERO];
      }

      updProd.run(primary, JSON.stringify(gallery), r.id);
      updOrderImg.run(primary, r.id);
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

const OLD_TO_REAL_BRAND: Record<string, string> = {
  // Electronics
  Auralink: 'Sony',
  VoltEdge: 'boAt',
  SoniqLab: 'JBL',
  NovaGear: 'Samsung',
  Kinetix: 'Logitech',
  // Mobiles
  ZenfoneX: 'Samsung',
  NovaMobile: 'Apple',
  Ankeria: 'Anker',
  PulseTech: 'OnePlus',
  AeroGear: 'Spigen',
  // Laptops
  ThinkWave: 'Lenovo',
  AeroBook: 'HP',
  ApexCore: 'ASUS',
  NimbusPC: 'Dell',
  ZenBooker: 'Apple',
  // Fashion
  NordicLoom: 'Zara',
  UrbanThread: 'H&M',
  KalaCraft: 'Uniqlo',
  VelourCo: 'Tommy Hilfiger',
  Solace: 'Calvin Klein',
  // Men's Clothing
  Rayden: 'Allen Solly',
  CraftedMan: 'Peter England',
  IndigoLine: "Levi's",
  SavileStreet: 'Van Heusen',
  CoreWear: 'U.S. Polo Assn.',
  // Women's Clothing
  AanyaStudio: 'Zara',
  BloomAtelier: 'Biba',
  SoraWear: 'W for Woman',
  VerveLoom: 'Mango',
  Elise: 'Vero Moda',
  // Footwear
  StrideLab: 'Nike',
  AeroStep: 'Adidas',
  UrbanSole: 'Puma',
  TrailPeak: 'Skechers',
  VelvetWalk: 'Bata',
  // Beauty
  BotanicaLab: 'Minimalist',
  LumiereSkin: 'Lakmé',
  PureRoot: "L'Oréal Paris",
  DermaVeda: 'Nivea',
  VelvetAura: 'Philips',
  // Home & Kitchen
  BrewCraft: 'Prestige',
  HearthLine: 'Philips',
  PureAir: 'Milton',
  StonewareCo: 'Borosil',
  KansoHome: 'Pigeon',
  // Grocery
  EstateRoast: 'Tata',
  GreenHarvest: 'Organic India',
  NutriPure: 'Saffola',
  SpiceTrail: 'Dabur',
  DailyFarm: 'Fortune',
  // Sports
  IronPulse: 'Decathlon',
  FlexCore: 'Nike',
  AeroFit: 'Puma',
  PeakGear: 'Nivia',
  ZenMove: 'Yonex',
  // Books & Stationery
  PaperCraft: 'Classmate',
  MindPress: "O'Reilly",
  FolioLab: 'Moleskine',
  InkWell: 'Parker',
  StudioNote: 'Penguin',
  // Furniture
  KansoLiving: 'IKEA',
  OakHaus: 'Urban Ladder',
  FormSpace: 'Pepperfry',
  AtelierWood: 'Godrej Interio',
  ModCraft: 'Wakefit',
  // Watches
  ChronoLab: 'Titan',
  Timexis: 'Casio',
  AureliaWatch: 'Fossil',
  Vanguard: 'Noise',
  Solis: 'Ray-Ban',
  // Smart Home
  HomeGrid: 'Philips',
  EcoAir: 'Dyson',
  ChefPulse: 'Havells',
  BrightIQ: 'Wipro',
  LumiHome: 'Xiaomi',
};

const EXACT_SKU_PRODUCT_MAP: Record<string, { brand: string; name: string }> = {
  // Legacy 24 products
  'ELC-101': { brand: 'Sony', name: 'Sony WH-1000XM5 Wireless Noise-Canceling Headphones' },
  'ELC-102': { brand: 'Garmin', name: 'Garmin Venu 3 Smart Fitness Watch Pro' },
  'ELC-103': { brand: 'GoPro', name: 'GoPro HERO12 4K Compact Action Camera' },
  'ELC-104': { brand: 'Anker', name: 'Anker 20000mAh Portable Fast-Charge Power Bank' },
  'APR-201': { brand: 'Allen Solly', name: 'Allen Solly Tailored Merino Blend Sweater' },
  'APR-202': { brand: 'Tommy Hilfiger', name: 'Tommy Hilfiger All-Weather Urban Jacket' },
  'APR-203': { brand: 'Uniqlo', name: 'Uniqlo Organic Cotton Essentials Tee Pack' },
  'APR-204': { brand: 'Van Heusen', name: 'Van Heusen Stretch Comfort Chinos' },
  'HOM-301': { brand: 'Prestige', name: 'Prestige Ceramic Espresso Maker Set' },
  'HOM-302': { brand: 'Wakefit', name: 'Wakefit Weighted Cooling Cotton Blanket' },
  'HOM-303': { brand: 'Philips', name: 'Philips Smart HEPA Air Purifier' },
  'HOM-304': { brand: 'IKEA', name: 'IKEA Minimalist Linen Cushion Trio' },
  'BTY-401': { brand: 'Minimalist', name: 'Minimalist Vitamin C Brightening Serum' },
  'BTY-402': { brand: "L'Oréal Paris", name: "L'Oréal Paris Botanical Hydration Gift Box" },
  'BTY-403': { brand: 'Philips', name: 'Philips Ionic Hair Styling Dryer' },
  'BTY-404': { brand: 'Nivea', name: 'Nivea Mineral SPF 50 Daily Fluid' },
  'SPT-501': { brand: 'Decathlon', name: 'Decathlon Adjustable Kettlebell Pro' },
  'SPT-502': { brand: 'Nike', name: 'Nike High-Grip Cork Yoga Mat' },
  'SPT-503': { brand: 'Adidas', name: 'Adidas Carbon Cushion Running Shoes' },
  'SPT-504': { brand: 'Milton', name: 'Milton Insulated Steel Sports Flask' },
  'GRC-601': { brand: 'Tata', name: 'Tata Artisan Single-Origin Coffee Beans' },
  'GRC-602': { brand: 'Organic India', name: 'Organic India Family Pantry Bundle' },
  'GRC-603': { brand: 'Saffola', name: 'Saffola Roasted Nut & Seed Protein Mix' },
  'GRC-604': { brand: 'Fortune', name: 'Fortune Cold-Pressed Extra Virgin Olive Oil' },
  // Precision mapping for flagship Electronics, Mobiles, Laptops
  'ELC-105': { brand: 'Sony', name: 'Sony Studio Condenser Microphone' },
  'ELC-106': { brand: 'BenQ', name: 'BenQ Smart LED Projector Full HD' },
  'ELC-107': { brand: 'Logitech', name: 'Logitech Mechanical Wireless Keyboard' },
  'ELC-108': { brand: 'Logitech', name: 'Logitech Lift Ergonomic Vertical Mouse' },
  'ELC-109': { brand: 'TP-Link', name: 'TP-Link Archer Dual-Band Wi-Fi 6 Router' },
  'ELC-110': { brand: 'Anker', name: 'Anker USB-C 10-in-1 Docking Hub' },
  'ELC-111': { brand: 'Samsung', name: 'Samsung Smart Digital Photo Frame' },
  'ELC-112': { brand: 'boAt', name: 'boAt Airdopes True Wireless Gaming Earbuds' },
  'ELC-113': { brand: 'Bose', name: 'Bose QuietComfort Noise-Isolating Earphones' },
  'ELC-114': { brand: 'SanDisk', name: 'SanDisk Extreme High-Speed SSD 1TB Drive' },
  'ELC-115': { brand: 'Xiaomi', name: 'Xiaomi 70mai Dashcam HD Night Vision' },
  'MOB-101': { brand: 'Samsung', name: 'Samsung Galaxy S24 5G AMOLED 128GB' },
  'MOB-102': { brand: 'Apple', name: 'Apple iPhone 15 5G Flagship 256GB' },
  'MOB-103': { brand: 'Anker', name: 'Anker PowerCore 20000mAh PD Power Bank' },
  'MOB-104': { brand: 'Apple', name: 'Apple MagSafe Wireless Charger' },
  'MOB-105': { brand: 'Anker', name: 'Anker 65W GaN Fast Wall Adapter' },
  'MOB-106': { brand: 'Spigen', name: 'Spigen Armor Silicone Phone Case' },
  'MOB-107': { brand: 'Spigen', name: 'Spigen Tempered Glass Screen Guard' },
  'MOB-108': { brand: 'OnePlus', name: 'OnePlus Braided USB-C Fast Cable' },
  'MOB-109': { brand: 'Portronics', name: 'Portronics Car Dashboard Magnetic Mount' },
  'MOB-110': { brand: 'Digitek', name: 'Digitek Ring Light Tripod Kit' },
  'MOB-111': { brand: 'OnePlus', name: 'OnePlus Buds True Wireless Calling Pods' },
  'MOB-112': { brand: 'Spigen', name: 'Spigen Waterproof Mobile Pouch' },
  'MOB-113': { brand: 'SanDisk', name: 'SanDisk OTG Type-C Card Reader' },
  'MOB-114': { brand: 'Xiaomi', name: 'Xiaomi Bluetooth Selfie Remote' },
  'MOB-115': { brand: 'Portronics', name: 'Portronics Foldable Desk Phone Stand' },
  'LPT-101': { brand: 'Dell', name: 'Dell XPS 14 Ultrabook Core i5 16GB' },
  'LPT-102': { brand: 'HP', name: 'HP Pavilion 15.6-inch Creator Laptop OLED' },
  'LPT-103': { brand: 'ASUS', name: 'ASUS ROG Strix 16 Gaming Laptop RTX' },
  'LPT-104': { brand: 'Apple', name: 'Apple MacBook Air 13.3-inch Featherweight' },
  'LPT-105': { brand: 'Lenovo', name: 'Lenovo ThinkPad Yoga 14-inch 2-in-1' },
  'LPT-106': { brand: 'HP', name: 'HP 15s Student Productivity Laptop 8GB' },
  'LPT-107': { brand: 'Lenovo', name: 'Lenovo ThinkPad P1 Workstation 32GB 1TB SSD' },
  'LPT-108': { brand: 'HP', name: 'HP Padded Water-Resistant Laptop Sleeve' },
  'LPT-109': { brand: 'Portronics', name: 'Portronics Aluminum Adjustable Laptop Stand' },
  'LPT-110': { brand: 'Cooler Master', name: 'Cooler Master Silent Dual-Fan Cooling Pad' },
  'LPT-111': { brand: 'American Tourister', name: 'American Tourister Hard-Shell Laptop Backpack' },
  'LPT-112': { brand: 'Logitech', name: 'Logitech R400 Wireless Presenter Clicker' },
  'LPT-113': { brand: '3M', name: '3M Privacy Filter Screen 14-inch' },
  'LPT-114': { brand: 'Anker', name: 'Anker Compact 100W Laptop Charger' },
  'LPT-115': { brand: 'Dell', name: 'Dell Anti-Static Keyboard Cover' },
  // Precision flagship Clothing & Footwear
  'MEN-101': { brand: 'Allen Solly', name: 'Allen Solly Slim-Fit Oxford Dress Shirt' },
  'MEN-102': { brand: 'Van Heusen', name: 'Van Heusen Stretch Comfort Twill Chinos' },
  'MEN-103': { brand: "Levi's", name: "Levi's 511 Raw Indigo Straight Jeans" },
  'MEN-104': { brand: 'U.S. Polo Assn.', name: 'U.S. Polo Assn. Combed Cotton Crew Tee (3-Pack)' },
  'MEN-105': { brand: 'U.S. Polo Assn.', name: 'U.S. Polo Assn. Textured Pique Polo Shirt' },
  'MEN-106': { brand: 'Raymond', name: 'Raymond Tailored Formal Charcoal Suit' },
  'MEN-107': { brand: 'Manyavar', name: 'Manyavar Festive Cotton Kurta Set' },
  'MEN-110': { brand: "Levi's", name: "Levi's Structured Denim Trucker Jacket" },
  'FTW-101': { brand: 'Nike', name: 'Nike Air Zoom Carbon Cushion Running Shoes' },
  'FTW-102': { brand: 'Adidas', name: 'Adidas Stan Smith White Leather Sneakers' },
  'FTW-103': { brand: 'Bata', name: 'Bata Suede Penny Loafers' },
  'FTW-104': { brand: 'Skechers', name: 'Skechers GOwalk Breathable Mesh Shoes' },
  'FTW-105': { brand: 'Woodland', name: 'Woodland All-Terrain Trail Hiking Boots' },
  'FTW-108': { brand: 'Puma', name: 'Puma Court High-Top Basketball Shoes' },
  'FTW-110': { brand: 'Bata', name: 'Bata Hand-Stitched Ethnic Mojari' },
  'FTW-114': { brand: 'Bata', name: 'Bata Formal Derby Oxford Shoes' },
};

export function refreshProductBrands(): void {
  const rows = db
    .prepare('SELECT id, sku, name, brand, description, specs_json FROM products')
    .all() as Array<{
    id: number;
    sku: string;
    name: string;
    brand: string;
    description: string;
    specs_json: string;
  }>;

  const updProd = db.prepare(
    'UPDATE products SET brand = ?, name = ?, description = ?, specs_json = ? WHERE id = ?'
  );
  const updOrderItem = db.prepare(
    'UPDATE order_items SET product_name = ? WHERE product_id = ?'
  );

  db.exec('BEGIN TRANSACTION;');
  try {
    for (const r of rows) {
      const exact = EXACT_SKU_PRODUCT_MAP[r.sku];
      const mappedBrand = OLD_TO_REAL_BRAND[r.brand];
      // Only update known seeded products; leave custom admin-added brands untouched
      if (!exact && !mappedBrand) continue;

      let newBrand = r.brand;
      let newName = r.name;
      let newDesc = r.description;

      if (exact) {
        newBrand = exact.brand;
        newName = exact.name;
      } else if (mappedBrand) {
        newBrand = mappedBrand;
        if (r.name.startsWith(`${r.brand} `)) {
          newName = `${newBrand} ${r.name.slice(r.brand.length + 1)}`;
        } else {
          newName = `${newBrand} ${r.name}`;
        }
      }

      if (r.brand && r.description.startsWith(`${r.brand} `)) {
        newDesc = `${newBrand} ${r.description.slice(r.brand.length + 1)}`;
      } else if (newName !== r.name && !r.description.includes(newBrand)) {
        newDesc = `${newName} — authentic ${newBrand} product with verified brand warranty, fast doorstep delivery across India, and easy 7-day returns.`;
      }

      let specs: Record<string, string> = {};
      try {
        const parsed = JSON.parse(r.specs_json || '{}');
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          specs = parsed as Record<string, string>;
        }
      } catch {
        specs = {};
      }
      specs.Brand = newBrand;
      specs.SKU = r.sku;

      if (newBrand !== r.brand || newName !== r.name || specs.Brand !== newBrand) {
        updProd.run(newBrand, newName, newDesc, JSON.stringify(specs), r.id);
        updOrderItem.run(newName, r.id);
      }
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

const FLAGSHIP_REAL_PRODUCTS: Array<{
  sku: string;
  name: string;
  brand: string;
  category: string;
  mrpInr: number;
  priceInr: number;
  rating: number;
  reviewCount: number;
  stock: number;
  img: string;
  gallery: string[];
  description: string;
  specs: Record<string, string>;
  bestseller?: boolean;
}> = [
  {
    sku: 'PRO-701',
    name: 'Apple AirPods Pro (2nd Gen) USB-C',
    brand: 'Apple',
    category: 'Electronics',
    mrpInr: 24900,
    priceInr: 21490,
    rating: 4.9,
    reviewCount: 642,
    stock: 48,
    img: IMG_EARBUDS,
    gallery: [IMG_EARBUDS, IMG_HEADPHONES, IMG_PHONE],
    description: 'Genuine Apple AirPods Pro (2nd Gen) with H2 chip, Adaptive Audio, Active Noise Cancellation, Transparency mode, and MagSafe USB-C charging case.',
    specs: { Brand: 'Apple', Connectivity: 'Bluetooth 5.3 / USB-C', Warranty: '1 Year Apple India', Color: 'White' },
    bestseller: true,
  },
  {
    sku: 'PRO-702',
    name: 'Sony SRS-XE200 Wireless Bluetooth Speaker',
    brand: 'Sony',
    category: 'Electronics',
    mrpInr: 15990,
    priceInr: 9990,
    rating: 4.6,
    reviewCount: 289,
    stock: 36,
    img: IMG_EARBUDS,
    gallery: [IMG_EARBUDS, IMG_HEADPHONES, IMG_ELECTRONICS],
    description: 'Sony Line-Shape Diffuser portable Bluetooth speaker with IP67 waterproof durability, 16-hour battery life, and fast USB-C charging.',
    specs: { Brand: 'Sony', Battery: '16 Hours', Rating: 'IP67 Waterproof', Warranty: '1 Year Sony India' },
  },
  {
    sku: 'PRO-703',
    name: 'Apple iPhone 15 Pro 256GB Natural Titanium',
    brand: 'Apple',
    category: 'Mobiles and Accessories',
    mrpInr: 134900,
    priceInr: 127990,
    rating: 4.9,
    reviewCount: 814,
    stock: 22,
    img: IMG_PHONE,
    gallery: [IMG_PHONE, IMG_EARBUDS, IMG_ELECTRONICS],
    description: 'Forged in aerospace-grade titanium with A17 Pro chip, 48MP main camera system, 3x telephoto zoom, Action button, and USB-C.',
    specs: { Brand: 'Apple', Storage: '256 GB', Display: '6.1-inch Super Retina XDR', Warranty: '1 Year Apple India' },
    bestseller: true,
  },
  {
    sku: 'PRO-704',
    name: 'OnePlus 12 5G (16GB RAM, 512GB) Flowy Emerald',
    brand: 'OnePlus',
    category: 'Mobiles and Accessories',
    mrpInr: 69999,
    priceInr: 64999,
    rating: 4.8,
    reviewCount: 518,
    stock: 31,
    img: IMG_PHONE,
    gallery: [IMG_PHONE, IMG_EARBUDS, IMG_HERO],
    description: 'Flagship Snapdragon 8 Gen 3 smartphone featuring Hasselblad triple camera, 2K 120Hz ProXDR AMOLED display, and 100W SUPERVOOC charging.',
    specs: { Brand: 'OnePlus', Processor: 'Snapdragon 8 Gen 3', Charging: '100W SUPERVOOC', Warranty: '1 Year OnePlus India' },
  },
  {
    sku: 'PRO-705',
    name: 'Apple MacBook Air 13-inch M3 Chip 16GB / 512GB',
    brand: 'Apple',
    category: 'Laptops',
    mrpInr: 134900,
    priceInr: 124900,
    rating: 4.9,
    reviewCount: 472,
    stock: 19,
    img: IMG_LAPTOP,
    gallery: [IMG_LAPTOP, IMG_ELECTRONICS, IMG_HOME],
    description: 'Supercharged by the Apple M3 chip with up to 18 hours of battery life, Liquid Retina display, fanless silent design, and MagSafe 3 charging.',
    specs: { Brand: 'Apple', Chip: 'Apple M3', Memory: '16 GB Unified', Warranty: '1 Year Apple India' },
    bestseller: true,
  },
  {
    sku: 'PRO-706',
    name: 'HP Spectre x360 14 2.8K OLED Touchscreen Laptop',
    brand: 'HP',
    category: 'Laptops',
    mrpInr: 159990,
    priceInr: 142990,
    rating: 4.7,
    reviewCount: 198,
    stock: 14,
    img: IMG_LAPTOP,
    gallery: [IMG_LAPTOP, IMG_ELECTRONICS, IMG_HOME],
    description: 'Convertible 2-in-1 creator laptop with Intel Core Ultra 7 processor, 14-inch 2.8K OLED 120Hz touch display, and Thunderbolt 4.',
    specs: { Brand: 'HP', Display: '14-inch 2.8K OLED', Weight: '1.44 kg', Warranty: '1 Year HP Onsite' },
  },
  {
    sku: 'PRO-707',
    name: 'Titan Neo Iv Blue Dial Leather Chronograph Watch',
    brand: 'Titan',
    category: 'Watches and Accessories',
    mrpInr: 8495,
    priceInr: 6995,
    rating: 4.7,
    reviewCount: 384,
    stock: 54,
    img: IMG_WATCH,
    gallery: [IMG_WATCH, IMG_FASHION, IMG_HERO],
    description: 'Original Titan Neo chronograph wristwatch crafted with a deep navy sunray dial, brushed stainless steel case, and genuine stitched brown leather strap.',
    specs: { Brand: 'Titan', WaterResistance: '5 ATM', Strap: 'Genuine Leather', Warranty: '2 Years Titan India' },
    bestseller: true,
  },
  {
    sku: 'PRO-708',
    name: 'Fossil Grant Stainless Steel Chronograph Watch',
    brand: 'Fossil',
    category: 'Watches and Accessories',
    mrpInr: 14495,
    priceInr: 11495,
    rating: 4.6,
    reviewCount: 276,
    stock: 28,
    img: IMG_WATCH,
    gallery: [IMG_WATCH, IMG_MENS, IMG_FASHION],
    description: 'Classic Fossil Grant analog chronograph featuring three sub-dials, hardened mineral crystal glass, and timeless tailored styling.',
    specs: { Brand: 'Fossil', Glass: 'Mineral Crystal', WaterResistance: '5 ATM', Warranty: '2 Years International' },
  },
  {
    sku: 'PRO-709',
    name: 'Minimalist 10% Niacinamide & Hyaluronic Serum Duo',
    brand: 'Minimalist',
    category: 'Beauty and Personal Care',
    mrpInr: 1298,
    priceInr: 1099,
    rating: 4.7,
    reviewCount: 731,
    stock: 92,
    img: IMG_SKINCARE,
    gallery: [IMG_SKINCARE, IMG_BEAUTY, IMG_HOME],
    description: 'Dermatologist-tested fragrance-free skincare duo formulated to refine pores, balance oil, and deliver deep 24-hour barrier hydration.',
    specs: { Brand: 'Minimalist', SkinType: 'All Skin Types', Volume: '30 ml × 2', Testing: 'Fragrance-Free' },
    bestseller: true,
  },
  {
    sku: 'PRO-710',
    name: 'Philips 2200 Series Espresso Coffee Machine',
    brand: 'Philips',
    category: 'Home and Kitchen',
    mrpInr: 46990,
    priceInr: 39990,
    rating: 4.8,
    reviewCount: 215,
    stock: 17,
    img: IMG_ESPRESSO,
    gallery: [IMG_ESPRESSO, IMG_HOME, IMG_PURIFIER],
    description: 'Brushed stainless steel espresso maker with classic milk frother, intuitive touch control panel, and ceramic grinder for café-quality crema.',
    specs: { Brand: 'Philips', Pressure: '15 Bar Pump', Material: 'Stainless Steel', Warranty: '2 Years Philips India' },
  },
  {
    sku: 'PRO-711',
    name: 'Dyson Purifier Cool TP07 HEPA Smart Air Purifier',
    brand: 'Dyson',
    category: 'Smart Home and Appliances',
    mrpInr: 56900,
    priceInr: 49900,
    rating: 4.8,
    reviewCount: 312,
    stock: 15,
    img: IMG_PURIFIER,
    gallery: [IMG_PURIFIER, IMG_HOME, IMG_ELECTRONICS],
    description: 'Fully sealed HEPA H13 smart air purifier capturing 99.95% of allergens and ultrafine pollutants with real-time LCD air-quality tracking.',
    specs: { Brand: 'Dyson', Filter: 'HEPA H13 + Activated Carbon', Control: 'App + Voice Ready', Warranty: '2 Years Dyson India' },
  },
  {
    sku: 'PRO-712',
    name: 'Philips Smart Air Purifier AC1715/60 (380 sq.ft)',
    brand: 'Philips',
    category: 'Smart Home and Appliances',
    mrpInr: 22995,
    priceInr: 18999,
    rating: 4.6,
    reviewCount: 268,
    stock: 41,
    img: IMG_PURIFIER,
    gallery: [IMG_PURIFIER, IMG_ESPRESSO, IMG_HOME],
    description: 'Quiet cylindrical bedroom air purifier with NanoProtect HEPA filtration, color-coded air-quality LED ring, and sleep mode.',
    specs: { Brand: 'Philips', Coverage: '380 sq. ft.', Noise: '15 dB Sleep Mode', Warranty: '2 Years Philips India' },
  },
  {
    sku: 'PRO-713',
    name: 'Nike Air Zoom Pegasus 41 Running Shoes',
    brand: 'Nike',
    category: 'Footwear',
    mrpInr: 13995,
    priceInr: 11895,
    rating: 4.8,
    reviewCount: 549,
    stock: 64,
    img: IMG_SNEAKERS,
    gallery: [IMG_SNEAKERS, IMG_FITNESS, IMG_SPORTS],
    description: 'Responsive road running sneakers featuring dual Air Zoom units, ReactX foam midsole, and breathable engineered mesh upper.',
    specs: { Brand: 'Nike', Midsole: 'ReactX + Dual Air Zoom', Upper: 'Engineered Mesh', Closure: 'Lace-Up' },
    bestseller: true,
  },
  {
    sku: 'PRO-714',
    name: 'Decathlon Domyos Hex Dumbbell & Cork Yoga Kit',
    brand: 'Decathlon',
    category: 'Sports and Fitness',
    mrpInr: 4499,
    priceInr: 3499,
    rating: 4.7,
    reviewCount: 304,
    stock: 57,
    img: IMG_FITNESS,
    gallery: [IMG_FITNESS, IMG_SNEAKERS, IMG_SPORTS],
    description: 'Complete home workout starter bundle pairing rubber-coated matte black hex dumbbells, natural grip cork yoga mat, and insulated steel flask.',
    specs: { Brand: 'Decathlon', Material: 'Rubber-Coated Steel / Cork', Level: 'All Levels', Warranty: '2 Years' },
  },
  {
    sku: 'PRO-715',
    name: "Levi's Classic Indigo Trucker Jacket & Oxford Shirt",
    brand: "Levi's",
    category: "Men's Clothing",
    mrpInr: 6999,
    priceInr: 5299,
    rating: 4.8,
    reviewCount: 416,
    stock: 39,
    img: IMG_MENS,
    gallery: [IMG_MENS, IMG_FASHION, IMG_SNEAKERS],
    description: "Signature Levi's indigo denim trucker jacket paired with a crisp breathable Oxford button-down shirt for timeless smart-casual layering.",
    specs: { Brand: "Levi's", Fabric: '100% Cotton Denim / Oxford', Fit: 'Regular Fit', Care: 'Machine Wash Cold' },
  },
];

export function seedFlagshipRealBrandProducts(): void {
  const insertProd = db.prepare(`
    INSERT OR IGNORE INTO products (
      sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
      margin_percent, rating, review_count, stock, description, image_url,
      gallery_json, specs_json, views_count, sold_count,
      is_featured, is_trending, is_bestseller, is_new_arrival, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, 1, ?)
  `);
  const insertImg = db.prepare(
    'INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)'
  );
  const today = new Date().toISOString().slice(0, 10);

  db.exec('BEGIN TRANSACTION;');
  try {
    for (let i = 0; i < FLAGSHIP_REAL_PRODUCTS.length; i++) {
      const p = FLAGSHIP_REAL_PRODUCTS[i];
      const discountPercent = Math.max(0, Math.round(((p.mrpInr - p.priceInr) / p.mrpInr) * 100));
      const priceUsd = Math.round((p.priceInr / 84) * 100) / 100;
      const res = insertProd.run(
        p.sku,
        p.name,
        p.category,
        p.brand,
        priceUsd,
        p.mrpInr,
        discountPercent,
        p.priceInr,
        38 + (i % 15),
        p.rating,
        p.reviewCount,
        p.stock,
        p.description,
        p.img,
        JSON.stringify(p.gallery),
        JSON.stringify({ ...p.specs, SKU: p.sku }),
        1800 + i * 240,
        210 + i * 32,
        p.bestseller ? 1 : 0,
        today
      );
      const prodId = Number(res.lastInsertRowid);
      if (prodId > 0) {
        p.gallery.forEach((gUrl, gi) => insertImg.run(prodId, gUrl, gi));
      }
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

const AMAZON_FLAGSHIP_PRODUCTS: Array<{
  sku: string;
  name: string;
  brand: string;
  category: string;
  mrpInr: number;
  priceInr: number;
  rating: number;
  reviewCount: number;
  stock: number;
  img: string;
  gallery: string[];
  description: string;
  specs: Record<string, string>;
  bestseller?: boolean;
}> = [
  {
    sku: 'AMZ-801',
    name: 'Apple iPhone 16 128GB Ultramarine',
    brand: 'Apple',
    category: 'Mobiles and Accessories',
    mrpInr: 79900,
    priceInr: 74900,
    rating: 4.9,
    reviewCount: 1420,
    stock: 46,
    img: IMG_PHONE,
    gallery: [IMG_PHONE, IMG_EARBUDS, IMG_TABLET],
    description: 'Latest Apple iPhone 16 powered by A18 chip with Camera Control button, 48MP Fusion camera, Super Retina XDR OLED display, and all-day battery life.',
    specs: { Brand: 'Apple', Storage: '128 GB', Processor: 'Apple A18', Warranty: '1 Year Apple India' },
    bestseller: true,
  },
  {
    sku: 'AMZ-802',
    name: 'Apple MacBook Pro 14-inch M3 Pro (18GB / 512GB)',
    brand: 'Apple',
    category: 'Laptops',
    mrpInr: 199900,
    priceInr: 184990,
    rating: 4.9,
    reviewCount: 512,
    stock: 15,
    img: IMG_LAPTOP,
    gallery: [IMG_LAPTOP, IMG_TABLET, IMG_ELECTRONICS],
    description: 'Pro-grade Liquid Retina XDR display with ProMotion 120Hz, Apple M3 Pro chip, 18GB unified memory, Space Black aluminum enclosure, and up to 18 hours battery.',
    specs: { Brand: 'Apple', Chip: 'Apple M3 Pro', Memory: '18 GB Unified', Display: '14.2-inch XDR' },
    bestseller: true,
  },
  {
    sku: 'AMZ-803',
    name: 'Apple iPad Air 11-inch M2 (128GB Wi-Fi)',
    brand: 'Apple',
    category: 'Laptops',
    mrpInr: 59900,
    priceInr: 54900,
    rating: 4.8,
    reviewCount: 688,
    stock: 34,
    img: IMG_TABLET,
    gallery: [IMG_TABLET, IMG_LAPTOP, IMG_PHONE],
    description: 'Redesigned Apple iPad Air with M2 chip, landscape 12MP Ultra Wide camera, Liquid Retina display, and Apple Pencil Pro support.',
    specs: { Brand: 'Apple', Chip: 'Apple M2', Storage: '128 GB', Connectivity: 'Wi-Fi 6E' },
    bestseller: true,
  },
  {
    sku: 'AMZ-804',
    name: 'Apple Watch Series 9 GPS 45mm Aluminum',
    brand: 'Apple',
    category: 'Watches and Accessories',
    mrpInr: 44900,
    priceInr: 36999,
    rating: 4.8,
    reviewCount: 794,
    stock: 29,
    img: IMG_WATCH,
    gallery: [IMG_WATCH, IMG_PHONE, IMG_EARBUDS],
    description: 'Apple Watch Series 9 with S9 SiP, Double Tap gesture, brighter Always-On Retina display, ECG, blood oxygen, and sleep tracking.',
    specs: { Brand: 'Apple', CaseSize: '45 mm', WaterResistance: '50 m Swimproof', Warranty: '1 Year Apple India' },
  },
  {
    sku: 'AMZ-805',
    name: 'Samsung Galaxy S24 Ultra 5G (12GB / 256GB) Titanium',
    brand: 'Samsung',
    category: 'Mobiles and Accessories',
    mrpInr: 134999,
    priceInr: 119999,
    rating: 4.8,
    reviewCount: 1185,
    stock: 27,
    img: IMG_PHONE,
    gallery: [IMG_PHONE, IMG_TABLET, IMG_CAMERA],
    description: 'Flagship Galaxy AI smartphone featuring titanium frame, built-in S Pen, 200MP quad telephoto camera, and Snapdragon 8 Gen 3.',
    specs: { Brand: 'Samsung', Camera: '200 MP Quad', Display: '6.8-inch QHD+ 120Hz', Warranty: '1 Year Samsung India' },
    bestseller: true,
  },
  {
    sku: 'AMZ-806',
    name: 'Samsung 55-inch Crystal 4K Vivid Pro Smart TV',
    brand: 'Samsung',
    category: 'Electronics',
    mrpInr: 64900,
    priceInr: 43990,
    rating: 4.6,
    reviewCount: 932,
    stock: 24,
    img: IMG_TV,
    gallery: [IMG_TV, IMG_EARBUDS, IMG_ELECTRONICS],
    description: 'Ultra-slim Crystal Processor 4K LED TV with HDR10+, PurColor technology, Q-Symphony sound, and built-in smart streaming apps.',
    specs: { Brand: 'Samsung', ScreenSize: '55 inch (138 cm)', Resolution: '4K Ultra HD', Warranty: '1 Year Comprehensive' },
    bestseller: true,
  },
  {
    sku: 'AMZ-807',
    name: 'Samsung Galaxy Tab S9 FE+ 12.4-inch Wi-Fi (S Pen Included)',
    brand: 'Samsung',
    category: 'Laptops',
    mrpInr: 55999,
    priceInr: 41999,
    rating: 4.7,
    reviewCount: 412,
    stock: 21,
    img: IMG_TABLET,
    gallery: [IMG_TABLET, IMG_PHONE, IMG_LAPTOP],
    description: 'Large 12.4-inch 90Hz Vision Booster tablet with IP68 dust and water resistance, dual AKG speakers, and in-box S Pen stylus.',
    specs: { Brand: 'Samsung', Display: '12.4-inch 90Hz', Rating: 'IP68', Stylus: 'S Pen Included' },
  },
  {
    sku: 'AMZ-808',
    name: 'Sony Bravia 55-inch 4K Ultra HD Google TV (KD-55X74L)',
    brand: 'Sony',
    category: 'Electronics',
    mrpInr: 99900,
    priceInr: 54990,
    rating: 4.8,
    reviewCount: 846,
    stock: 18,
    img: IMG_TV,
    gallery: [IMG_TV, IMG_HEADPHONES, IMG_EARBUDS],
    description: 'Sony Bravia 4K Processor X1 TV with Live Color, Dolby Audio Open Baffle speakers, Google TV, and Apple AirPlay support.',
    specs: { Brand: 'Sony', ScreenSize: '55 inch', Sound: '20W Dolby Audio', OS: 'Google TV' },
  },
  {
    sku: 'AMZ-809',
    name: 'Sony Alpha ZV-E10 Mirrorless Vlog Camera (16-50mm Kit)',
    brand: 'Sony',
    category: 'Electronics',
    mrpInr: 69990,
    priceInr: 57490,
    rating: 4.8,
    reviewCount: 374,
    stock: 16,
    img: IMG_CAMERA,
    gallery: [IMG_CAMERA, IMG_ELECTRONICS, IMG_HERO],
    description: 'Interchangeable-lens APS-C 24.2MP mirrorless creator camera featuring 4K video, Real-time Eye AF, flip-out vari-angle screen, and directional mic.',
    specs: { Brand: 'Sony', Sensor: '24.2 MP APS-C', Video: '4K 30p', Warranty: '2 Years Sony India' },
    bestseller: true,
  },
  {
    sku: 'AMZ-810',
    name: 'Canon EOS R50 Mirrorless Camera (RF-S 18-45mm Lens)',
    brand: 'Canon',
    category: 'Electronics',
    mrpInr: 75995,
    priceInr: 63990,
    rating: 4.7,
    reviewCount: 288,
    stock: 19,
    img: IMG_CAMERA,
    gallery: [IMG_CAMERA, IMG_ELECTRONICS, IMG_LAPTOP],
    description: 'Compact lightweight Canon EOS R50 mirrorless camera with Dual Pixel CMOS AF II, uncropped 4K 30p video, and creator-friendly touch screen.',
    specs: { Brand: 'Canon', Sensor: '24.2 MP APS-C', Lens: '18-45mm IS STM', Warranty: '2 Years Canon India' },
  },
  {
    sku: 'AMZ-811',
    name: 'LG 43-inch 4K Ultra HD Smart LED TV (webOS)',
    brand: 'LG',
    category: 'Smart Home and Appliances',
    mrpInr: 49990,
    priceInr: 31990,
    rating: 4.5,
    reviewCount: 615,
    stock: 30,
    img: IMG_TV,
    gallery: [IMG_TV, IMG_PURIFIER, IMG_HOME],
    description: 'LG α5 AI Processor 4K TV with HDR10 Pro, AI Sound Pro, Game Optimizer, and intuitive Magic Remote control.',
    specs: { Brand: 'LG', ScreenSize: '43 inch (108 cm)', OS: 'webOS Smart TV', Warranty: '1 Year LG India' },
  },
  {
    sku: 'AMZ-812',
    name: 'Philips Digital Air Fryer HD9252/90 (4.1L, Touch Panel)',
    brand: 'Philips',
    category: 'Home and Kitchen',
    mrpInr: 12995,
    priceInr: 8499,
    rating: 4.7,
    reviewCount: 2340,
    stock: 72,
    img: IMG_AIRFRYER,
    gallery: [IMG_AIRFRYER, IMG_ESPRESSO, IMG_HOME],
    description: 'Rapid Air Technology air fryer for crispy fries, tikka, and baking with up to 90% less fat, 7 preset menus, and dishwasher-safe basket.',
    specs: { Brand: 'Philips', Capacity: '4.1 Litres', Power: '1400W', Warranty: '2 Years Philips India' },
    bestseller: true,
  },
  {
    sku: 'AMZ-813',
    name: 'Havells Prolife Grande Digital Air Fryer 6.5L',
    brand: 'Havells',
    category: 'Smart Home and Appliances',
    mrpInr: 15995,
    priceInr: 10299,
    rating: 4.5,
    reviewCount: 418,
    stock: 42,
    img: IMG_AIRFRYER,
    gallery: [IMG_AIRFRYER, IMG_PURIFIER, IMG_ESPRESSO],
    description: 'Family-sized 6.5L matte black digital air fryer with Aero Crisp 360° circulation, 10 preset touch controls, and auto shut-off safety.',
    specs: { Brand: 'Havells', Capacity: '6.5 Litres', Power: '1700W', Warranty: '2 Years Havells India' },
  },
  {
    sku: 'AMZ-814',
    name: 'JBL Flip 6 Waterproof Portable Bluetooth Speaker',
    brand: 'JBL',
    category: 'Electronics',
    mrpInr: 13999,
    priceInr: 9999,
    rating: 4.8,
    reviewCount: 1840,
    stock: 56,
    img: IMG_EARBUDS,
    gallery: [IMG_EARBUDS, IMG_HEADPHONES, IMG_ELECTRONICS],
    description: 'Powerful 2-way JBL Original Pro Sound speaker with IP67 waterproof & dustproof protection, PartyBoost pairing, and 12 hours playtime.',
    specs: { Brand: 'JBL', Rating: 'IP67', Battery: '12 Hours', Warranty: '1 Year JBL India' },
  },
  {
    sku: 'AMZ-815',
    name: 'boAt Airdopes 141 ANC True Wireless Earbuds (42H)',
    brand: 'boAt',
    category: 'Mobiles and Accessories',
    mrpInr: 5990,
    priceInr: 1699,
    rating: 4.4,
    reviewCount: 3820,
    stock: 145,
    img: IMG_EARBUDS,
    gallery: [IMG_EARBUDS, IMG_PHONE, IMG_HEADPHONES],
    description: 'Up to 32dB Active Noise Cancellation, 10mm bass drivers, BEAST low-latency gaming mode, and ASAP fast charging.',
    specs: { Brand: 'boAt', Playtime: '42 Hours', ANC: '32 dB', Warranty: '1 Year boAt India' },
  },
  {
    sku: 'AMZ-816',
    name: 'Casio G-Shock GA-2100 Analog-Digital Stealth Watch',
    brand: 'Casio',
    category: 'Watches and Accessories',
    mrpInr: 9195,
    priceInr: 8275,
    rating: 4.8,
    reviewCount: 1120,
    stock: 38,
    img: IMG_WATCH,
    gallery: [IMG_WATCH, IMG_FASHION, IMG_MENS],
    description: 'Iconic octagonal Carbon Core Guard G-Shock watch with shock resistance, 200m water resistance, world time, and double LED illuminator.',
    specs: { Brand: 'Casio', WaterResistance: '200 m', Glass: 'Mineral Glass', Warranty: '2 Years Casio India' },
  },
  {
    sku: 'AMZ-817',
    name: "Levi's 501 Original Straight Fit Raw Indigo Jeans",
    brand: "Levi's",
    category: "Men's Clothing",
    mrpInr: 4599,
    priceInr: 3299,
    rating: 4.7,
    reviewCount: 946,
    stock: 82,
    img: IMG_DENIM,
    gallery: [IMG_DENIM, IMG_MENS, IMG_FASHION],
    description: "Authentic Levi's 501 straight-fit button-fly denim crafted from heavyweight 100% cotton indigo twill with classic red tab detail.",
    specs: { Brand: "Levi's", Fabric: '100% Cotton Denim', Fit: 'Straight Fit', Care: 'Machine Wash Cold' },
    bestseller: true,
  },
  {
    sku: 'AMZ-818',
    name: 'American Tourister 55cm Hardshell Cabin Trolley Bag',
    brand: 'American Tourister',
    category: 'Fashion',
    mrpInr: 7999,
    priceInr: 3499,
    rating: 4.6,
    reviewCount: 1520,
    stock: 61,
    img: IMG_BACKPACK,
    gallery: [IMG_BACKPACK, IMG_FASHION, IMG_LAPTOP],
    description: 'Lightweight scratch-resistant polycarbonate cabin spinner suitcase with 360° dual silent wheels, recessed TSA lock, and telescoping handle.',
    specs: { Brand: 'American Tourister', Size: '55 cm Cabin', Material: 'Polycarbonate', Warranty: '3 Years Global' },
  },
  {
    sku: 'AMZ-819',
    name: 'Wildcraft 35L Water-Resistant Commuter Laptop Backpack',
    brand: 'Wildcraft',
    category: 'Fashion',
    mrpInr: 2899,
    priceInr: 1799,
    rating: 4.5,
    reviewCount: 890,
    stock: 95,
    img: IMG_BACKPACK,
    gallery: [IMG_BACKPACK, IMG_LAPTOP, IMG_DENIM],
    description: 'Structured 3-compartment laptop backpack fitting up to 16-inch notebooks with ergonomic padded shoulder straps and rain-resistant shell.',
    specs: { Brand: 'Wildcraft', Capacity: '35 Litres', LaptopFit: 'Up to 16 inch', Warranty: '5 Years' },
  },
  {
    sku: 'AMZ-820',
    name: 'Adidas Ultraboost Light Running Shoes (Cloud White)',
    brand: 'Adidas',
    category: 'Footwear',
    mrpInr: 18999,
    priceInr: 12999,
    rating: 4.8,
    reviewCount: 612,
    stock: 33,
    img: IMG_SNEAKERS,
    gallery: [IMG_SNEAKERS, IMG_FITNESS, IMG_DENIM],
    description: 'Our lightest Boost cushioning ever paired with breathable Primeknit+ upper and Continental rubber outsole for all-weather grip.',
    specs: { Brand: 'Adidas', Cushioning: 'Light Boost', Outsole: 'Continental Rubber', Closure: 'Lace-Up' },
  },
];

export function seedAmazonStyleProducts(): void {
  const insertProd = db.prepare(`
    INSERT OR IGNORE INTO products (
      sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
      margin_percent, rating, review_count, stock, description, image_url,
      gallery_json, specs_json, views_count, sold_count,
      is_featured, is_trending, is_bestseller, is_new_arrival, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, 1, ?)
  `);
  const insertImg = db.prepare(
    'INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)'
  );
  const today = new Date().toISOString().slice(0, 10);

  db.exec('BEGIN TRANSACTION;');
  try {
    for (let i = 0; i < AMAZON_FLAGSHIP_PRODUCTS.length; i++) {
      const p = AMAZON_FLAGSHIP_PRODUCTS[i];
      const discountPercent = Math.max(0, Math.round(((p.mrpInr - p.priceInr) / p.mrpInr) * 100));
      const priceUsd = Math.round((p.priceInr / 84) * 100) / 100;
      const res = insertProd.run(
        p.sku,
        p.name,
        p.category,
        p.brand,
        priceUsd,
        p.mrpInr,
        discountPercent,
        p.priceInr,
        36 + (i % 16),
        p.rating,
        p.reviewCount,
        p.stock,
        p.description,
        p.img,
        JSON.stringify(p.gallery),
        JSON.stringify({ ...p.specs, SKU: p.sku }),
        2600 + i * 310,
        340 + i * 48,
        p.bestseller ? 1 : 0,
        today
      );
      const prodId = Number(res.lastInsertRowid);
      if (prodId > 0) {
        p.gallery.forEach((gUrl, gi) => insertImg.run(prodId, gUrl, gi));
      }
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function bootstrapStoreDatabase(): void {
  initStoreSchema();
  seedStoreCategories();
  seedCoupons();
  seed225ProductsIfNeeded();
  seedFlagshipRealBrandProducts();
  seedAmazonStyleProducts();
  refreshProductImages();
  refreshProductBrands();
  seedDemoShopperAndStoreData();
}

export { slugify };
