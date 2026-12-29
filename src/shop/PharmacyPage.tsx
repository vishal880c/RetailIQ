import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  MapPin,
  Pill,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Upload,
  X,
} from 'lucide-react';
import { ProductImage } from '../components/ProductImage';
import { formatINR, shopRequest } from '../lib/api';
import type { StoreProduct } from '../types';

interface PharmacyPageProps {
  onOpenProduct: (productId: number) => void;
  onAddToCart: (product: StoreProduct) => void;
}

interface DrugInfoItem {
  brandName: string;
  genericName: string;
  manufacturer: string;
  uses: string;
  dosage: string;
  warnings: string;
}

const AISLES = [
  'All',
  'Pain & Fever',
  'Cold, Cough & Allergy',
  'Digestive & Liver Care',
  'Diabetes, Heart & BP Care',
  'Antibiotics & Infection Care',
  'Vitamins & Supplements',
  'First Aid & Orthopedic',
  'Eye, Ear & Dental Care',
  'Skin & Derma Care',
  'Baby & Mother Care',
  'Health Devices & Diagnostics',
  'Personal & Feminine Hygiene',
  'Ayurveda & Herbal',
] as const;

const PARTNER_PHARMACIES = [
  {
    name: 'Apollo Wellness Pharmacy',
    license: 'DL-KA-BLR-2024-8841',
    pharmacist: 'R. Sharma (M.Pharm)',
    hours: 'Open 24×7',
  },
  {
    name: 'MedPlus 24×7 Care',
    license: 'DL-MH-MUM-2024-5129',
    pharmacist: 'Dr. A. Nair (B.Pharm)',
    hours: 'Open 24×7',
  },
  {
    name: 'Wellness Forever Chemist',
    license: 'DL-DL-NCR-2024-3094',
    pharmacist: 'S. Verma (Reg. #44812)',
    hours: '07:00 AM – 11:30 PM',
  },
];

const RX_KEYWORDS = [
  'augmentin',
  'azithral',
  'glycomet',
  'telma',
  'atorva',
  'pan-d',
  'omez',
  'allegra',
  'montair',
  'ciplox',
  'ascoril',
  'ecosprin',
];

export function PharmacyPage({ onOpenProduct, onAddToCart }: PharmacyPageProps) {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeAisle, setActiveAisle] = useState<string>('All');
  const [query, setQuery] = useState('');

  // Prescription (Rx) upload state
  const [rxImage, setRxImage] = useState<string | null>(null);
  const [rxName, setRxName] = useState<string>('');
  const [rxGuideOpen, setRxGuideOpen] = useState(false);
  const [rxMedQuery, setRxMedQuery] = useState('');
  const rxInputRef = useRef<HTMLInputElement>(null);

  // Live OpenFDA drug info modal state
  const [drugModalTitle, setDrugModalTitle] = useState<string>('');
  const [drugLoading, setDrugLoading] = useState(false);
  const [drugResults, setDrugResults] = useState<DrugInfoItem[] | null>(null);

  // Live nearby Hospitals, Clinics & Medical Stores state (OpenStreetMap)
  const [nearbyCity, setNearbyCity] = useState('');
  const [nearbyType, setNearbyType] = useState<'all' | 'hospital' | 'clinic' | 'pharmacy'>('all');
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyPlaces, setNearbyPlaces] = useState<
    Array<{ id: number; name: string; address: string; type: string; mapsUrl: string }> | null
  >(null);

  const searchNearbyPlaces = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const city = nearbyCity.trim();
    if (city.length < 2) return;
    setNearbyLoading(true);
    try {
      const res = await shopRequest<{
        places: Array<{ id: number; name: string; address: string; type: string; mapsUrl: string }>;
      }>(`/api/shop/pharmacy/nearby?city=${encodeURIComponent(city)}&type=${nearbyType}`);
      setNearbyPlaces(res.places || []);
    } catch {
      setNearbyPlaces([]);
    } finally {
      setNearbyLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    shopRequest<{ products?: StoreProduct[]; items?: StoreProduct[] }>(
      '/api/shop/products?category=Pharmacy&limit=250'
    )
      .then((res) => setProducts(res.products || res.items || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const specs = (p.specs as Record<string, unknown> | undefined) || {};
      const aisle = String(specs.aisle || '');
      const asin = String(specs.asin || '');
      const matchesAisle =
        activeAisle === 'All' ||
        aisle.toLowerCase() === activeAisle.toLowerCase();
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        aisle.toLowerCase().includes(q) ||
        asin.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q);
      return matchesAisle && matchesQuery;
    });
  }, [products, activeAisle, query]);

  const handleRxUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRxName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRxImage(reader.result);
        setRxGuideOpen(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const lookupDrugInfo = async (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setDrugModalTitle(clean);
    setDrugLoading(true);
    setDrugResults(null);
    try {
      const res = await shopRequest<{ results: DrugInfoItem[] }>(
        `/api/shop/pharmacy/drug-info?q=${encodeURIComponent(clean)}`
      );
      setDrugResults(res.results || []);
    } catch {
      setDrugResults([]);
    } finally {
      setDrugLoading(false);
    }
  };

  const isRxRequired = (name: string) =>
    RX_KEYWORDS.some((kw) => name.toLowerCase().includes(kw));

  return (
    <div className="space-y-5">
      {/* Pharmacy Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-600 via-cyan-600 to-sky-600 px-6 py-6 text-white shadow-sm dark:border-teal-800/60">
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-100" />
              Trusted Online Medical Store · Express 15 Min Delivery
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Medicines, First Aid & Healthcare
            </h1>
            <p className="mt-1 max-w-xl text-sm text-cyan-50">
              OTC & Rx medicines, pain relief, cold & cough care, diabetes & heart care, vitamins, first-aid kits, health devices & personal hygiene.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Upload Rx Box */}
            <input
              ref={rxInputRef}
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={handleRxUpload}
            />
            <input
              id="pharmacy-rx-camera"
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleRxUpload}
            />
            <div className="flex flex-col gap-1.5 rounded-xl bg-white/15 px-4 py-3 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-xs font-bold">
                <FileText className="h-4 w-4 text-amber-200" />
                {rxImage ? (
                  <span className="inline-flex items-center gap-1 text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Rx Attached ({rxName.slice(0, 14)})
                  </span>
                ) : (
                  <span>Have a Prescription (Rx)?</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => rxInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-teal-700 hover:bg-teal-50"
                >
                  <Upload className="h-3 w-3" /> Upload Rx
                </button>
                <button
                  type="button"
                  onClick={() => document.getElementById('pharmacy-rx-camera')?.click()}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-900/40 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-teal-900/60"
                >
                  <Camera className="h-3 w-3" /> Take Photo
                </button>
                {rxImage && (
                  <>
                    <button
                      type="button"
                      onClick={() => setRxGuideOpen(true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-900 hover:bg-amber-300"
                    >
                      <Info className="h-3 w-3" /> How to Take
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRxImage(null);
                        setRxName('');
                        setRxGuideOpen(false);
                      }}
                      className="text-[11px] text-rose-200 hover:underline"
                    >
                      Clear
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-white/15 px-4 py-3 backdrop-blur-sm">
              <Clock className="h-8 w-8 text-cyan-100" />
              <div>
                <p className="text-lg font-extrabold leading-none">{products.length}+ Essentials</p>
                <p className="mt-1 text-xs text-cyan-100">Licensed partner stores</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Emergency SOS & 24x7 Ambulance Helpline Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300/70 bg-gradient-to-r from-rose-600 via-red-600 to-orange-500 px-5 py-3 text-xs text-white shadow-md">
        <div className="flex items-center gap-2 font-bold">
          <span className="h-2.5 w-2.5 rounded-full bg-white animate-ping" />
          <span>24×7 Medical Emergency Helpline (India):</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: 'Ambulance', num: '108' },
            { label: 'Emergency', num: '112' },
            { label: 'Maternity', num: '102' },
            { label: 'Poison Ctrl', num: '1066' },
          ].map((h) => (
            <a
              key={h.num}
              href={`tel:${h.num}`}
              className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 font-extrabold text-rose-700 shadow-sm transition hover:scale-105"
            >
              📞 {h.label}: {h.num}
            </a>
          ))}
        </div>
      </section>

      {/* Licensed Partner Pharmacies Strip */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {PARTNER_PHARMACIES.map((store) => (
          <div
            key={store.license}
            className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0 text-xs">
              <p className="font-bold text-slate-900 dark:text-white">{store.name}</p>
              <p className="text-slate-500 dark:text-slate-400">
                Lic: {store.license} · {store.pharmacist}
              </p>
              <p className="mt-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                {store.hours}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Live Real-Time Hospitals, Clinics & Medical Stores Locator */}
      <section className="space-y-3 rounded-2xl border border-sky-200 bg-white p-4 dark:border-sky-800/50 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Search Real Hospitals, Clinics &amp; Medical Stores Nearby
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'hospital', 'clinic', 'pharmacy'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setNearbyType(t)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition ${
                  nearbyType === t
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {t === 'all' ? 'All' : t === 'pharmacy' ? 'Medical Store' : t}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={searchNearbyPlaces} className="flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={nearbyCity}
              onChange={(e) => setNearbyCity(e.target.value)}
              placeholder="Search hospital, clinic, medical store or city (e.g. Apollo Hospital, AIIMS, Patna)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={nearbyLoading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {nearbyLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5" />}
            Find Live
          </button>
        </form>

        {nearbyPlaces !== null && (
          nearbyPlaces.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No facilities found for &ldquo;{nearbyCity}&rdquo;. Try a broader city or area name.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {nearbyPlaces.map((pl) => (
                <div
                  key={pl.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-slate-900 dark:text-white">{pl.name}</p>
                      <span className="shrink-0 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold capitalize text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                        {pl.type}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {pl.address}
                    </p>
                  </div>
                  <a
                    href={pl.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 hover:underline dark:text-sky-400"
                  >
                    Open in Google Maps <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ))}
            </div>
          )
        )}
      </section>

      {/* Search + Live OpenFDA Lookup + Aisle Filter Pills */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Dolo, Paracetamol, Amoxicillin, BP monitor..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          {query.trim().length >= 2 && (
            <button
              type="button"
              onClick={() => lookupDrugInfo(query)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-700 hover:bg-teal-100 dark:border-teal-700 dark:bg-teal-950/40 dark:text-teal-300"
            >
              <Info className="h-3.5 w-3.5" /> Lookup Real FDA Drug Info for "{query.trim()}"
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {AISLES.map((aisle) => (
            <button
              key={aisle}
              type="button"
              onClick={() => setActiveAisle(aisle)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeAisle === aisle
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {aisle}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-60 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <ShoppingBag className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            No medicines or healthcare items match "{query || activeAisle}"
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtered.map((p) => {
            const rx = isRxRequired(p.name);
            return (
              <div
                key={p.id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 transition hover:border-teal-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenProduct(p.id)}
                    className="block w-full text-left"
                  >
                    <div className="relative mb-2.5 h-32 w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                      <ProductImage src={p.imageUrl} alt={p.name} category={p.category} />
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-white/95 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 shadow-sm">
                        <Pill className="h-2.5 w-2.5" /> 15 MINS
                      </span>
                      {rx && (
                        <span className="absolute bottom-2 left-2 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                          Rx
                        </span>
                      )}
                      {p.discountPercent > 0 && (
                        <span className="absolute right-2 top-2 rounded-md bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {p.discountPercent}% OFF
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        {p.brand || 'Pharmacy'}
                      </p>
                      {Boolean((p.specs as Record<string, unknown> | undefined)?.asin) && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {String((p.specs as Record<string, unknown>).asin)}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-0.5 line-clamp-2 text-xs font-bold text-slate-900 group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-400">
                      {p.name}
                    </h3>
                  </button>

                  <button
                    type="button"
                    onClick={() => lookupDrugInfo(p.name.split('(')[0].split(' ')[0])}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 hover:underline dark:text-teal-400"
                  >
                    <Info className="h-3 w-3" /> Composition & Uses
                  </button>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 pt-2">
                  <div>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {formatINR(p.priceInr)}
                    </p>
                    {p.mrpInr > p.priceInr && (
                      <p className="text-[10px] text-slate-400 line-through">
                        {formatINR(p.mrpInr)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddToCart(p)}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-600 bg-teal-50 px-3 py-1.5 text-xs font-extrabold text-teal-700 transition hover:bg-teal-600 hover:text-white dark:border-teal-500 dark:bg-teal-950/40 dark:text-emerald-300 dark:hover:bg-teal-600 dark:hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> ADD
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Prescription Dosage & Food Guide Modal */}
      {rxGuideOpen && rxImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> Prescription Uploaded · {rxName}
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  Dawa Kaise &amp; Kab Khani Hai (Rx Guide)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRxGuideOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-5">
              <div className="md:col-span-2">
                <p className="mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                  Uploaded Prescription
                </p>
                <img
                  src={rxImage}
                  alt="Uploaded prescription"
                  className="max-h-60 w-full rounded-xl border border-slate-200 object-contain bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="space-y-3 text-xs md:col-span-3">
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3 dark:border-teal-800/60 dark:bg-teal-950/30">
                  <p className="font-bold text-teal-800 dark:text-teal-300">
                    Kisi bhi dawa ka naam likh kar real dosage dekhein:
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (rxMedQuery.trim()) {
                        lookupDrugInfo(rxMedQuery);
                      }
                    }}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      type="text"
                      value={rxMedQuery}
                      onChange={(e) => setRxMedQuery(e.target.value)}
                      placeholder="e.g. Paracetamol, Amoxicillin, Metformin..."
                      className="flex-1 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-teal-500 dark:border-teal-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700"
                    >
                      Check Dosage
                    </button>
                  </form>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <p className="font-bold text-slate-900 dark:text-white">
                    Doctor ki parchi (Rx) par likhe codes ka matlab:
                  </p>
                  <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <li><strong>OD (1-0-0):</strong> Din mein 1 baar</li>
                    <li><strong>BD (1-0-1):</strong> Subah aur raat (2 baar)</li>
                    <li><strong>TDS (1-1-1):</strong> Subah, dopahar, raat (3 baar)</li>
                    <li><strong>HS:</strong> Sone se pehle (at bedtime)</li>
                    <li><strong>AC (Before Food):</strong> Khana khane se 30 min pehle</li>
                    <li><strong>PC (After Food):</strong> Khana khane ke baad</li>
                    <li><strong>SOS:</strong> Sirf zaroorat padne par</li>
                    <li><strong>Tab / Cap / Syp:</strong> Goli / Capsule / Syrup</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <strong>Zaroori Salah:</strong> Dawa hamesha saaf paani ke saath lein, antibiotic course beech mein na chhodein, aur exact dose apne doctor ya pharmacist se zaroor confirm karein.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live OpenFDA Drug Information Modal */}
      {drugModalTitle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
                  <ShieldCheck className="h-3 w-3" /> OpenFDA Clinical Drug Reference
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {drugModalTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDrugModalTitle('')}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              {drugLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
                  <span>Fetching live clinical label data...</span>
                </div>
              ) : !drugResults || drugResults.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-4 text-center text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  No exact FDA clinical monograph found for "{drugModalTitle}". Please try searching the generic salt name (e.g. Paracetamol, Ibuprofen, Metformin, Azithromycin).
                </div>
              ) : (
                drugResults.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.brandName}
                      </p>
                      <span className="rounded-md bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-800 dark:bg-teal-900/50 dark:text-teal-300">
                        {item.genericName}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Manufacturer: {item.manufacturer}
                    </p>
                    <div>
                      <p className="font-bold text-slate-700 dark:text-slate-200">Uses & Indications:</p>
                      <p className="mt-0.5 leading-relaxed text-slate-600 dark:text-slate-300">{item.uses}</p>
                    </div>
                    <div>
                      <p className="font-bold text-slate-700 dark:text-slate-200">Dosage:</p>
                      <p className="mt-0.5 leading-relaxed text-slate-600 dark:text-slate-300">{item.dosage}</p>
                    </div>
                    <div>
                      <p className="font-bold text-rose-600 dark:text-rose-400">Warnings:</p>
                      <p className="mt-0.5 leading-relaxed text-slate-600 dark:text-slate-300">{item.warnings}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
