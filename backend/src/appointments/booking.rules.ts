import { BadRequestException } from '@nestjs/common';

/** The clinic-local calendar date (YYYY-MM-DD) of an instant. */
export function clinicDateOf(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
}

/**
 * Builds the link that hands the patient to WhatsApp with the booking filled in (FR-P5, D-215).
 * It is a wa.me click-to-chat link: https://wa.me/<digits>?text=<message>. On a phone it opens the WhatsApp app
 * on the clinic's chat; on desktop it opens WhatsApp Web or the desktop app. The clinic's number comes from
 * `CLINIC_WHATSAPP_NUMBER` (D-255, which replaces the api.whatsapp.com format of D-215). The number is optional until the
 * WhatsApp Business account exists (D-159). Without it the link is https://wa.me/?text=<message>, which lets WhatsApp
 * ask which chat to send to.
 */
export function whatsappHandoffUrl(options: {
  clinicNumber?: string;
  message: string;
}): string {
  const digits = (options.clinicNumber ?? '').replace(/\D/g, '');
  const query = `text=${encodeURIComponent(options.message)}`;
  return digits ? `https://wa.me/${digits}?${query}` : `https://wa.me/?${query}`;
}

export type HandoffLocale = 'ar' | 'en';

/** The message the patient sends. It carries name, doctor, date, time and price only, not the complaint (D-159). */
export function handoffMessage(locale: HandoffLocale, parts: {
  patient: string;
  doctor: string;
  date: string;
  time: string;
  price: number;
  /** The offer the booking took, in the message's language (card 6.3). Omitted when none applied. Give a percent, or the price for a fixed-price offer. */
  offer?: { title: string; percent?: number; amount?: number };
}): string {
  const price = parts.price.toFixed(2);
  const offer = parts.offer;
  const saving = offer?.percent !== undefined
    ? `${offer.percent}%`
    : locale === 'ar'
      ? `سعر العرض ${offer?.amount ?? ''}`
      : `offer price ${offer?.amount ?? ''}`;
  const offerLine = offer
    ? locale === 'ar'
      ? `\nالعرض: ${offer.title} (${saving})`
      : `\nOffer: ${offer.title} (${saving})`
    : '';
  if (locale === 'ar') {
    return `مرحبًا، حجزت موعدًا.\nالمريض: ${parts.patient}\nالطبيب: ${parts.doctor}\nالتاريخ: ${parts.date}\nالوقت: ${parts.time}${offerLine}\nالسعر: ${price}`;
  }
  return `Hello, I have booked an appointment.\nPatient: ${parts.patient}\nDoctor: ${parts.doctor}\nDate: ${parts.date}\nTime: ${parts.time}${offerLine}\nPrice: ${price}`;
}

/**
 * The working window the patient picked, as the words the patient sees: "9:00 PM to 10:00 PM" (D-326).
 * The Arabic form is "من 9:00 م إلى 10:00 م".
 */
export function windowLabel(window: { startsAt: Date; endsAt: Date }, locale: HandoffLocale, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone,
  });
  const from = fmt.format(window.startsAt);
  const to = fmt.format(window.endsAt);
  return locale === 'ar' ? `من ${from} إلى ${to}` : `${from} to ${to}`;
}

export function assertLocale(value: string | undefined): HandoffLocale {
  if (value === undefined || value === 'ar' || value === 'en') return value ?? 'ar';
  throw new BadRequestException('Locale must be ar or en.');
}

/** A Prisma or Postgres exclusion violation (SQLSTATE 23P01): the slot was taken between the check and the insert. */
export function isExclusionViolation(err: unknown): boolean {
  const e = err as { code?: unknown; meta?: { code?: unknown }; message?: unknown };
  return e?.code === '23P01' || e?.meta?.code === '23P01' || String(e?.message ?? '').includes('appointments_no_overlap');
}
