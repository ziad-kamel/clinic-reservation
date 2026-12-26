'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { OfferCarousel } from './offer-carousel';
import { DoctorBrowse } from './doctor-browse';
import { SectionHeading } from './section-heading';
import { usePatientSession } from './use-patient-session';

type HeroPicture = { url: string | null };
// The manager's hero text and colour (D-356, D-357). A null language means the built-in text for it.
type HeroText = { ar: string | null; en: string | null; color: string | null };

// The hero text is one value. Words between *stars* show in the accent colour, as the built-in text always did (D-356).
function HeadlineText({ text, accentClass }: { text: string; accentClass: string }) {
  return text.split(/\*([^*]+)\*/).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className={accentClass}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

// Home page for everyone, signed in or not (D-209): a clinic card, the offers, the lab test booking (card 12.2), then the doctor cards with search (D-229).
export function LandingPage() {
  const t = useTranslations('landing');
  const locale = useLocale();
  const session = usePatientSession();
  // The clinic's picture (card 1). Null when none is uploaded: the hero keeps its gradient.
  const [picture, setPicture] = useState<string | null>(null);
  // Text colour for the picture hero: white on a dark picture, navy on a light one (read from the picture's lower part).
  const [textTone, setTextTone] = useState<'light' | 'dark'>('light');
  // The manager's text and colour (D-356, D-357). Null when none is saved: the built-in text and colour stay.
  const [heroText, setHeroText] = useState<HeroText | null>(null);

  useEffect(() => {
    apiFetch<HeroPicture>(`/clinic/hero?clinicId=${CLINIC_ID}`)
      .then((result) => setPicture(result.url))
      .catch(() => setPicture(null));
    apiFetch<HeroText>(`/clinic/hero-text?clinicId=${CLINIC_ID}`)
      .then(setHeroText)
      .catch(() => setHeroText(null));
  }, []);

  useEffect(() => {
    if (!picture) return;
    let cancelled = false;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const width = 64;
        const height = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * width));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        // The text sits over the lower part of the picture, so only that part is read.
        const top = Math.floor(height * 0.7);
        const data = ctx.getImageData(0, top, width, height - top).data;
        let total = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          total += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          count += 1;
        }
        setTextTone(count > 0 && total / count > 150 ? 'dark' : 'light');
      } catch {
        // The picture could not be read: keep white text.
        setTextTone('light');
      }
    };
    img.onerror = () => setTextTone('light');
    img.src = picture;
    return () => {
      cancelled = true;
    };
  }, [picture]);

  // The built-in text keeps its two parts: the lead, then the accent words (same look as before the manager could edit it).
  const builtInText = `${t('phraseLead')} *${t('phraseHighlight')}*`;
  const savedText = locale === 'ar' ? heroText?.ar : heroText?.en;
  const accentClass = textTone === 'dark' ? 'text-primary' : 'text-[#40e0d0]';

  const text = (
    <div className="relative max-w-2xl">
      <p className="text-2xl font-semibold leading-snug sm:text-4xl" style={heroText?.color ? { color: heroText.color } : undefined}>
        <HeadlineText text={savedText ?? builtInText} accentClass={accentClass} />
      </p>
      {session.status === 'patient' && (
        <p className={`mt-3 text-base sm:text-lg ${textTone === 'dark' ? 'text-primary' : 'text-bright-teal'}`}>
          {t('welcomeBack', { name: session.name })}
        </p>
      )}
    </div>
  );

  return (
    <section className="flex flex-col gap-10">
      {/* Hero band (card 1). With the clinic's picture, the whole picture fits inside the band (option a), with navy where it does not fill. Without one, the navy-to-teal gradient keeps the text in the lower part of the band. */}
      {picture ? (
        <div className={`group relative flex min-h-[260px] flex-col items-center justify-end overflow-hidden rounded-3xl bg-navy p-6 pb-5 text-center shadow-lg shadow-navy/10 sm:min-h-[380px] sm:p-10 sm:pb-6 ${textTone === 'dark' ? 'text-navy' : 'text-white'}`}>
          {/* The whole picture fits inside the band. Where its shape differs, a blurred copy of the picture fills the sides or top. The picture is decorative: the text says what the page is for. */}
          {/* Blurred copy of the picture fills the band behind it, so the sides or top are not plain navy. */}
          <img src={picture} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl" />
          <img src={picture} alt="" className="absolute inset-0 h-full w-full object-contain" />
          <div className="relative flex flex-col items-center">{text}</div>
        </div>
      ) : (
        <div className="group relative flex min-h-[260px] flex-col items-center justify-end overflow-hidden rounded-3xl bg-gradient-to-r from-navy to-primary p-6 pb-5 text-center text-white shadow-lg shadow-navy/10 sm:min-h-[380px] sm:p-10 sm:pb-6">
          {text}
        </div>
      )}

      <OfferCarousel />

      <section aria-labelledby="home-doctors" className="flex flex-col gap-4">
        <SectionHeading id="home-doctors" title={t('sectionDoctors')} />
        <DoctorBrowse />
      </section>
    </section>
  );
}
