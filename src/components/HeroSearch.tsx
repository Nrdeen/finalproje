import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { Breed, Category, Region } from '../types/marketplace';
import { useI18n } from '../lib/i18n';
import { trBreedName, trCategoryName, trRegionName } from '../lib/bilingual';
import {
  HERO_COPY_AUTOPLAY_INTERVAL_MS,
  resolveHeroKeyAction,
  resolveHeroSwipeDirection,
  stepHeroSlide,
} from '../lib/hero-slider';
import { Modal } from './Modal';

export interface QuickFilterValues {
  q: string;
  categoryId: string;
  breedId: string;
  regionId: string;
  maxPrice: string;
}

interface HeroSearchProps {
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  onSearch: (filters: QuickFilterValues) => void;
  onBrowseAll: () => void;
  onAddListing?: () => void;
  onExploreBreeds?: () => void;
  onHowItWorks?: () => void;
}

interface HeroCopySlide {
  id: string;
  badge: string;
  title: string;
  accent: string;
  description: string;
}

const HERO_BG_SRC = '/assets/hero/hero-market-background.png';
const HERO_RAM_SRC = '/assets/hero/hero-ram-cutout.png';
const HERO_CAMEL_SRC = '/assets/hero/hero-camel-cutout.png';

const HERO_COPY_SLIDES_AR: HeroCopySlide[] = [
  {
    id: 'marketplace',
    badge: 'وجهتك الرقمية للمواشي والسلالات الأصيلة في السعودية',
    title: 'سوق المواشي السعودية',
    accent: 'أصالة السلالات وسهولة الاختيار',
    description:
      'اكتشف أفضل المواشي والسلالات الأصيلة، وتواصل مباشرة مع المربين وأصحاب المواشي في جميع مناطق المملكة.',
  },
  {
    id: 'breeds',
    badge: 'سلالات موثوقة من مربين معتمدين',
    title: 'اكتشف السلالات الأصيلة',
    accent: 'نعيمي · نجدي · حري وأكثر',
    description:
      'تصفح إعلانات السلالات السعودية بوضوح في المواصفات، وقارن العروض مباشرة قبل التواصل مع المربي.',
  },
  {
    id: 'sellers',
    badge: 'عرض مباشر من المربي إلى المشتري',
    title: 'مواشيك تستحق أفضل عرض',
    accent: 'أضف إعلانك وابدأ البيع بثقة',
    description:
      'انشر إعلانك بمواصفات واضحة وتواصل مع مشترين جادين في أنحاء المملكة بدون وسطاء.',
  },
];

const HERO_COPY_SLIDES_EN: HeroCopySlide[] = [
  {
    id: 'marketplace',
    badge: 'Your digital destination for authentic livestock breeds in Saudi Arabia',
    title: 'Saudi Livestock Market',
    accent: 'Authentic breeds with easier selection',
    description:
      'Discover the best livestock and authentic breeds, and connect directly with breeders across all regions of the Kingdom.',
  },
  {
    id: 'breeds',
    badge: 'Trusted breeds from verified breeders',
    title: 'Discover Pure Breeds',
    accent: 'Naimi · Najdi · Harri and more',
    description:
      'Browse Saudi breed listings with clear specs, compare offers, and reach breeders directly before you decide.',
  },
  {
    id: 'sellers',
    badge: 'Direct from breeder to buyer',
    title: 'Showcase Your Herd Properly',
    accent: 'Post your listing and sell with confidence',
    description:
      'Publish clear livestock specs and reach serious buyers across the Kingdom — no middlemen.',
  },
];

export function HeroSearch({
  categories,
  breeds,
  regions,
  onSearch,
  onBrowseAll,
  onAddListing,
}: HeroSearchProps) {
  const [regionId, setRegionId] = useState('all');
  const [categoryId, setCategoryId] = useState('all');
  const [breedId, setBreedId] = useState('all');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const { lang, isEn, dir } = useI18n();
  const copySlides = isEn ? HERO_COPY_SLIDES_EN : HERO_COPY_SLIDES_AR;
  const slideCount = copySlides.length;
  const safeSlide = ((activeSlide % slideCount) + slideCount) % slideCount;
  const currentSlide = copySlides[safeSlide] ?? copySlides[0];

  const mainCategories = useMemo(
    () => categories.filter((c) => c.parentId === null),
    [categories]
  );

  const availableBreeds = useMemo(() => {
    if (categoryId === 'all') return breeds;
    const matching = breeds.filter((b) => b.categoryId === categoryId);
    return matching.length > 0 ? matching : breeds;
  }, [breeds, categoryId]);

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    if (nextCategoryId !== 'all' && breedId !== 'all') {
      const matching = breeds.filter((b) => b.categoryId === nextCategoryId);
      if (matching.length > 0 && !matching.some((b) => b.id === breedId)) {
        setBreedId('all');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setMobileFiltersOpen(false);
    onSearch({
      q: '',
      categoryId,
      breedId,
      regionId,
      maxPrice: '',
    });
  };

  const handleResetFilters = () => {
    setRegionId('all');
    setCategoryId('all');
    setBreedId('all');
  };

  const selectedRegionLabel = useMemo(() => {
    if (regionId === 'all') return isEn ? 'All Regions' : 'جميع مناطق المملكة';
    const found = regions.find((r) => r.id === regionId);
    return found ? trRegionName(found.name, lang) : isEn ? 'All Regions' : 'جميع مناطق المملكة';
  }, [regionId, regions, lang, isEn]);

  const selectedCategoryLabel = useMemo(() => {
    if (categoryId === 'all') return isEn ? 'All Types' : 'جميع الأنواع';
    const found = mainCategories.find((c) => c.id === categoryId);
    return found ? trCategoryName(found.name, lang) : isEn ? 'All Types' : 'جميع الأنواع';
  }, [categoryId, mainCategories, lang, isEn]);

  const selectedBreedLabel = useMemo(() => {
    if (breedId === 'all') return null;
    const found = breeds.find((b) => b.id === breedId);
    return found ? trBreedName(found.name, lang) : null;
  }, [breedId, breeds, lang]);

  const mobileSummaryText = [selectedRegionLabel, selectedCategoryLabel, selectedBreedLabel]
    .filter(Boolean)
    .join(' · ');

  const hasActiveFilters = regionId !== 'all' || categoryId !== 'all' || breedId !== 'all';

  useEffect(() => {
    setActiveSlide(0);
  }, [lang]);

  useEffect(() => {
    if (slideCount <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    // nasl.ma keeps rotating ~4s even while the hero is hovered
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => stepHeroSlide(prev, slideCount, 'next'));
    }, HERO_COPY_AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [slideCount]);

  const goToSlide = (index: number) => {
    setActiveSlide(((index % slideCount) + slideCount) % slideCount);
  };

  const handleHeroKeyDown = (e: React.KeyboardEvent) => {
    const action = resolveHeroKeyAction(e.key, dir);
    if (!action) return;
    e.preventDefault();
    if (action === 'next') goToSlide(stepHeroSlide(safeSlide, slideCount, 'next'));
    else if (action === 'prev') goToSlide(stepHeroSlide(safeSlide, slideCount, 'prev'));
    else if (action === 'first') goToSlide(0);
    else if (action === 'last') goToSlide(slideCount - 1);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    const touch = e.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !touch) return;
    const swipe = resolveHeroSwipeDirection(touch.clientX - start.x, touch.clientY - start.y);
    if (!swipe) return;
    goToSlide(stepHeroSlide(safeSlide, slideCount, swipe));
  };

  const selectClass =
    'h-12 w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 text-[14px] font-semibold text-[var(--color-ink)] outline-none transition-colors focus:border-[var(--color-gold)] focus:ring-2 focus:ring-[var(--color-gold)]/25 cursor-pointer';

  return (
    <div className="bg-[var(--color-canvas)] pb-6 sm:pb-8 transition-colors">
      {/* Composed hero: faded market background + side animals + rotating central copy */}
      <section
        aria-label={isEn ? 'Saudi Livestock Market' : 'سوق المواشي السعودية'}
        data-testid="home-hero-carousel"
        className="relative isolate overflow-hidden bg-[#FDFBF7]"
        onKeyDown={handleHeroKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Full-bleed market background — same faded suq scene as the reference */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img
            src={HERO_BG_SRC}
            alt=""
            width={2048}
            height={601}
            decoding="async"
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-[center_42%]"
          />
          {/* Soft center + bottom wash so text stays readable while sides keep the market visible */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(253,251,247,0.55)_0%,rgba(253,251,247,0.22)_38%,rgba(253,251,247,0.05)_62%,transparent_78%)]" />
          <div className="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-[#FDFBF7] via-[#FDFBF7]/75 to-transparent" />
          <div className="absolute inset-y-0 left-0 w-[10%] bg-gradient-to-r from-[#FDFBF7]/50 to-transparent" />
          <div className="absolute inset-y-0 right-0 w-[10%] bg-gradient-to-l from-[#FDFBF7]/50 to-transparent" />
        </div>

        <div className="relative mx-auto flex min-h-[385px] w-full max-w-[1500px] flex-col items-center justify-center px-4 py-8 sm:min-h-[425px] sm:px-6 sm:py-9 lg:min-h-[445px] lg:px-8">
          <img
            src={HERO_RAM_SRC}
            alt=""
            width={655}
            height={599}
            decoding="async"
            className="pointer-events-none absolute bottom-0 left-[-28px] z-[1] hidden h-auto w-[30vw] min-w-[230px] max-w-[450px] select-none sm:block lg:left-[-48px] lg:max-w-[490px]"
          />
          <img
            src={HERO_CAMEL_SRC}
            alt=""
            width={656}
            height={567}
            decoding="async"
            className="pointer-events-none absolute bottom-0 right-0 z-[1] hidden h-auto w-[28vw] min-w-[220px] max-w-[420px] select-none sm:block lg:max-w-[460px]"
          />

          {/* Center copy carousel — nasl-style rotate; Mirbah brand + animals stay */}
          <div className="relative z-10 mx-auto flex w-full max-w-[700px] flex-col items-center px-2 text-center sm:px-5">
            <div
              key={currentSlide.id}
              className="mirbah-hero-headline-enter w-full"
              aria-live="polite"
              data-testid="home-hero-slide-copy"
              data-slide-id={currentSlide.id}
            >
              <div className="mb-2.5 box-border inline-flex max-w-full flex-row items-center justify-center gap-1.5 rounded-full border border-[#C79A54] bg-[#FFF8EE] px-3 py-1 text-[15.5px] font-medium text-[#0E2F1A] sm:px-4 sm:py-[7px]">
                <span className="truncate">{currentSlide.badge}</span>
                <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-[#C79A54] text-white">
                  <CheckCircle2 size={12} aria-hidden="true" />
                </span>
              </div>

              <h1 className="w-full font-display text-[28px] font-semibold leading-[1.45] text-[#0E2F1A] sm:text-[36px] sm:leading-[54px] lg:text-[40px] lg:leading-[60px]">
                {currentSlide.title}
                <br />
                <strong className="font-semibold text-[#C79A54]">{currentSlide.accent}</strong>
              </h1>

              <p className="mx-auto mt-3 max-w-[562px] text-[15px] font-normal leading-[28px] text-[#0E2F1A]/90 sm:mt-4 sm:text-[17px] sm:leading-[31px]">
                {currentSlide.description}
              </p>
            </div>

            <div className="mt-4 flex w-full flex-col items-center justify-center gap-3 sm:mt-5 sm:w-auto sm:flex-row sm:gap-4">
              <button
                type="button"
                onClick={onBrowseAll}
                className="inline-flex h-[46px] w-full items-center justify-center gap-2.5 rounded-full bg-[var(--color-green)] px-6 text-[15.5px] font-bold text-white transition-colors hover:bg-[var(--color-green-hover)] cursor-pointer sm:h-[50px] sm:w-auto sm:px-7"
              >
                <span>{isEn ? 'Browse Listings' : 'تصفح الإعلانات'}</span>
                <span className="grid h-[15px] w-[15px] grid-cols-2 gap-[2px]" aria-hidden="true">
                  <span className="rounded-[2px] bg-white" />
                  <span className="rounded-[2px] bg-white" />
                  <span className="rounded-[2px] bg-white" />
                  <span className="rounded-[2px] bg-white" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => onAddListing?.()}
                className="inline-flex h-[46px] w-full items-center justify-center gap-2.5 rounded-full border border-[#C79A54] bg-white/95 px-6 text-[15px] font-bold text-[#0E2F1A] transition-colors hover:bg-[#FFF8EE] cursor-pointer sm:h-[50px] sm:w-auto sm:px-7"
              >
                <span>{isEn ? 'Add your listing' : 'أضف إعلانك'}</span>
                <span
                  className="grid h-5 w-5 place-items-center rounded-full bg-[#C79A54] text-[12px] leading-none text-white"
                  aria-hidden="true"
                >
                  +
                </span>
              </button>
            </div>

            <div
              role="tablist"
              aria-label={isEn ? 'Hero headlines' : 'عناوين الواجهة'}
              className="mt-5 flex items-center justify-center gap-1.5"
            >
              {copySlides.map((slide, index) => {
                const selected = index === safeSlide;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-label={isEn ? `Headline ${index + 1}` : `العنوان ${index + 1}`}
                    onClick={() => goToSlide(index)}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      selected
                        ? 'w-4 bg-[#C79A54]'
                        : 'w-1.5 bg-stone-300 hover:bg-stone-400'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping filter dock — region / type / breed / show listings */}
      <div
        dir={dir}
        className="relative z-10 mx-auto -mt-4 max-w-[1280px] px-4 sm:-mt-8 sm:px-6 lg:px-8"
      >
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={mobileFiltersOpen}
          onClick={() => setMobileFiltersOpen(true)}
          className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 text-start shadow-[0_8px_26px_rgba(61,46,32,0.12)] dark:shadow-[0_8px_26px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-gold)] sm:hidden cursor-pointer"
        >
          <SlidersHorizontal
            className="h-5 w-5 shrink-0 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-extrabold text-[var(--color-ink)]">
              {isEn ? 'Filter listings' : 'تصفية الإعلانات'}
            </span>
            <span className="block truncate text-[11px] text-[var(--color-muted)]">
              {mobileSummaryText}
            </span>
          </span>
          <span className="shrink-0 text-[12px] font-bold text-[var(--color-green-ink)] dark:text-[var(--color-gold)]">
            {isEn ? 'Change' : 'تغيير'}
          </span>
        </button>

        <form
          onSubmit={handleSubmit}
          aria-label={isEn ? 'Filter marketplace listings' : 'تصفية إعلانات السوق'}
          className="hidden gap-3 rounded-[18px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[0_16px_48px_rgba(61,46,32,0.14)] dark:shadow-[0_16px_48px_rgba(0,0,0,0.5)] sm:grid sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end lg:gap-4 lg:p-5"
        >
          <label htmlFor="hero-reg" className="block min-w-0">
            <span className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[var(--color-muted)]">
              <MapPin
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]"
                aria-hidden="true"
              />
              <span>{isEn ? 'Region / City' : 'المنطقة / المدينة'}</span>
            </span>
            <select
              id="hero-reg"
              value={regionId}
              onChange={(e) => setRegionId(e.target.value)}
              className={selectClass}
            >
              <option value="all">{isEn ? 'All Regions' : 'جميع مناطق المملكة'}</option>
              {regions.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {trRegionName(reg.name, lang)}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="hero-cat" className="block min-w-0">
            <span className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[var(--color-muted)]">
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]"
                aria-hidden="true"
              />
              <span>{isEn ? 'Type' : 'النوع'}</span>
            </span>
            <select
              id="hero-cat"
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className={selectClass}
            >
              <option value="all">{isEn ? 'All Types' : 'جميع الأنواع'}</option>
              {mainCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {trCategoryName(cat.name, lang)}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="hero-breed" className="block min-w-0">
            <span className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[var(--color-muted)]">
              <Search
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]"
                aria-hidden="true"
              />
              <span>{isEn ? 'Breed' : 'السلالة'}</span>
            </span>
            <select
              id="hero-breed"
              value={breedId}
              onChange={(e) => setBreedId(e.target.value)}
              className={selectClass}
            >
              <option value="all">{isEn ? 'All Breeds' : 'جميع السلالات'}</option>
              {availableBreeds.map((b) => (
                <option key={b.id} value={b.id}>
                  {trBreedName(b.name, lang)}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-[10px] bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] px-7 text-[14px] font-extrabold text-white transition-all hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-gold)] focus-visible:ring-offset-2 sm:col-span-2 lg:col-span-1 cursor-pointer whitespace-nowrap"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isEn ? 'Show Listings' : 'عرض الإعلانات'}</span>
          </button>
        </form>
      </div>

      <Modal
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title={isEn ? 'Filter Listings' : 'تصفية الإعلانات'}
        subtitle={
          isEn
            ? 'Select region, livestock type, and breed to view matching listings.'
            : 'اختر المنطقة والنوع والسلالة لعرض الإعلانات المناسبة.'
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4" dir={dir}>
          <label htmlFor="hero-mobile-reg" className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--color-muted)]">
              <MapPin
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]"
                aria-hidden="true"
              />
              <span>{isEn ? 'Region / City' : 'المنطقة / المدينة'}</span>
            </span>
            <select
              id="hero-mobile-reg"
              value={regionId}
              onChange={(e) => setRegionId(e.target.value)}
              className={selectClass}
            >
              <option value="all">{isEn ? 'All Regions' : 'جميع مناطق المملكة'}</option>
              {regions.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {trRegionName(reg.name, lang)}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="hero-mobile-cat" className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--color-muted)]">
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]"
                aria-hidden="true"
              />
              <span>{isEn ? 'Type' : 'النوع'}</span>
            </span>
            <select
              id="hero-mobile-cat"
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className={selectClass}
            >
              <option value="all">{isEn ? 'All Types' : 'جميع الأنواع'}</option>
              {mainCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {trCategoryName(cat.name, lang)}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="hero-mobile-breed" className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--color-muted)]">
              <Search
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]"
                aria-hidden="true"
              />
              <span>{isEn ? 'Breed' : 'السلالة'}</span>
            </span>
            <select
              id="hero-mobile-breed"
              value={breedId}
              onChange={(e) => setBreedId(e.target.value)}
              className={selectClass}
            >
              <option value="all">{isEn ? 'All Breeds' : 'جميع السلالات'}</option>
              {availableBreeds.map((b) => (
                <option key={b.id} value={b.id}>
                  {trBreedName(b.name, lang)}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-2.5 pt-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="h-12 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 text-xs font-bold text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Reset' : 'إعادة ضبط'}
              </button>
            )}
            <button
              type="submit"
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] px-6 text-[14px] font-extrabold text-white transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isEn ? 'Show Listings' : 'عرض الإعلانات'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
