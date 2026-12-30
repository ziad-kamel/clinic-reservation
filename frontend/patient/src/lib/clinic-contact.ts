// Clinic contact details come from NEXT_PUBLIC_* environment variables, never from code.
// Next.js only inlines a variable when it is read by its full literal name, so each one is read on its own line.
// An empty or invalid value gives null, which hides that option everywhere.

export type ClinicContact = {
  whatsappUrl: string | null;
  facebookUrl: string | null;
  phone: string | null;
  telUrl: string | null;
};

// Prefilled WhatsApp text, one per language. Arabic is the clinic's approved wording.
const WHATSAPP_TEXT: Record<'ar' | 'en', string> = {
  ar: 'احتاج مساعدة',
  en: 'i need help',
};

function httpUrl(value: string | undefined): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

// The prefilled WhatsApp text follows the page language: Arabic for "ar", English for anything else.
export function getClinicContact(locale: string = 'en'): ClinicContact {
  const whatsappText = WHATSAPP_TEXT[locale === 'ar' ? 'ar' : 'en'];
  const whatsappDigits = (process.env.NEXT_PUBLIC_CLINIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
  const phoneAsTyped = (process.env.NEXT_PUBLIC_CLINIC_PHONE ?? '').trim();
  const phoneDialable = phoneAsTyped.replace(/[^\d+]/g, '');
  const hasPhone = /\d/.test(phoneDialable);

  return {
    whatsappUrl: whatsappDigits
      ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(whatsappText)}`
      : null,
    facebookUrl: httpUrl(process.env.NEXT_PUBLIC_CLINIC_FACEBOOK_URL),
    phone: hasPhone ? phoneAsTyped : null,
    telUrl: hasPhone ? `tel:${phoneDialable}` : null,
  };
}
