'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from '@/components/ui/carousel';
import { cn } from '@/lib/utils';
import { HealthTipArt } from './health-tip-art';
import { HEALTH_TIPS } from './health-tips';

// English summary and source link for a tip, from /api/health-tips (MedlinePlus). Arabic never uses it.
type TipSummary = { id: string; summaryEn: string | null; sourceUrl: string | null };

// Interval between slides, in milliseconds (same rhythm as the offers carousel).
const ROTATE_MS = 7000;

// Shuffle a copy of the list (Fisher-Yates), so each visit starts with a different tip order.
function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Hero band as a carousel: slide 1 is the clinic welcome (unchanged), then the health tips, one per slide.
// Tips are shuffled after the page loads, so a new visit shows a different order. Dots sit under the band.
export function HeroCarousel({ welcome }: { welcome: ReactNode }) {
  const t = useTranslations('landing');
  const locale = useLocale();
  const direction = locale === 'ar' ? 'rtl' : 'ltr';
  const [tips, setTips] = useState(HEALTH_TIPS);
  const [api, setApi] = useState<CarouselApi>();
  const [index, setIndex] = useState(0);
  const [summaries, setSummaries] = useState<Record<string, TipSummary>>({});
  const slideCount = tips.length + 1;

  // Shuffle after mount (not during render) so server and client markup match.
  useEffect(() => {
    setTips(shuffle(HEALTH_TIPS));
  }, []);

  // English summaries from the server route. If it fails, every tip keeps its approved English text.
  useEffect(() => {
    let active = true;
    fetch('/api/health-tips')
      .then((res) => (res.ok ? (res.json() as Promise<TipSummary[]>) : []))
      .then((list) => {
        if (active) setSummaries(Object.fromEntries(list.map((s) => [s.id, s])));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Track the visible slide so the dots follow the timer and the swipe.
  useEffect(() => {
    if (!api) return;
    const onSelect = () => setIndex(api.selectedScrollSnap());
    onSelect();
    api.on('select', onSelect);
    api.on('reInit', onSelect);
    return () => {
      api.off('select', onSelect);
      api.off('reInit', onSelect);
    };
  }, [api]);

  // Timed rotation. Off when the visitor asks for reduced motion.
  useEffect(() => {
    if (!api || slideCount < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (api.canScrollNext()) api.scrollNext();
      else api.scrollTo(0);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [api, slideCount]);

  return (
    <div className="flex flex-col gap-3">
      <Carousel
        setApi={setApi}
        opts={{ direction, align: 'start' }}
        className="overflow-hidden rounded-3xl bg-gradient-to-r from-navy to-primary text-white shadow-lg shadow-navy/10"
      >
        <CarouselContent>
          {/* Slide 1: the clinic welcome, the same as before the carousel. */}
          <CarouselItem className="relative">
            <div className="relative flex flex-col gap-6 p-6 sm:min-h-[380px] sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:p-10">
              {welcome}
            </div>
          </CarouselItem>

          {tips.map((tip) => {
            const title = locale === 'ar' ? tip.titleAr : tip.titleEn;
            // English: the MedlinePlus sentence when the server has one, else the approved line. Arabic: approved only.
            const summary = locale === 'en' ? summaries[tip.id] : undefined;
            const body = locale === 'ar' ? tip.bodyAr : (summary?.summaryEn ?? tip.bodyEn);
            return (
              <CarouselItem key={tip.id} className="relative">
                <div className="flex flex-col gap-6 p-6 sm:min-h-[380px] sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:p-10">
                  <div className="flex-1">
                    <p className="text-lg font-bold text-[#40e0d0] sm:text-xl">{t('tipsHeader')}</p>
                    <h2 className="mt-3 text-2xl font-semibold leading-snug sm:text-4xl">{title}</h2>
                    <p className="mt-3 text-base text-white/90 sm:text-lg">{body}</p>
                    {summary?.summaryEn && summary.sourceUrl && (
                      <a
                        href={summary.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-block text-sm text-[#40e0d0] underline underline-offset-4"
                      >
                        {t('readMoreSource')}
                      </a>
                    )}
                  </div>
                  <HealthTipArt icon={tip.icon} className="self-center sm:self-center" />
                </div>
              </CarouselItem>
            );
          })}
        </CarouselContent>
      </Carousel>

      {slideCount > 1 && (
        <div className="flex items-center justify-center gap-2" role="group" aria-label={t('sectionTips')}>
          {Array.from({ length: slideCount }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={t('goToSlide', { n: i + 1 })}
              aria-current={i === index}
              onClick={() => api?.scrollTo(i)}
              className={cn(
                'h-2.5 rounded-full transition-all',
                i === index ? 'w-6 bg-primary' : 'w-2.5 bg-muted-foreground/40',
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
