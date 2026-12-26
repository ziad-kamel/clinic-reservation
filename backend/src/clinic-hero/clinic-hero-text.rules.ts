/** The most characters one language's hero text can hold (one line). */
export const HERO_TEXT_MAX_LENGTH = 120;

export interface HeroTextInput {
  textAr?: string | null;
  textEn?: string | null;
  color?: string | null;
}

export interface HeroTextValue {
  ar: string | null;
  en: string | null;
  color: string | null;
}

export type HeroTextCheck = { ok: true; value: HeroTextValue } | { ok: false; reason: string };

const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;

/**
 * Checks the manager's hero text form (D-356, D-357). Each language is trimmed, one line, at most 120 characters.
 * Empty means "use the built-in text". The colour is #rrggbb, or empty for the built-in colour.
 * The asterisks around words mark the words in the accent colour, so they are allowed in the text.
 */
export function checkHeroText(input: HeroTextInput): HeroTextCheck {
  const ar = cleanLine(input.textAr, 'Arabic');
  if (!ar.ok) return ar;
  const en = cleanLine(input.textEn, 'English');
  if (!en.ok) return en;

  const rawColor = (input.color ?? '').trim();
  if (rawColor !== '' && !HEX_COLOUR.test(rawColor)) {
    return { ok: false, reason: 'The colour must be a hex colour such as #ffffff.' };
  }

  return {
    ok: true,
    value: {
      ar: ar.text,
      en: en.text,
      color: rawColor === '' ? null : rawColor.toLowerCase(),
    },
  };
}

type LineCheck = { ok: true; text: string | null } | { ok: false; reason: string };

function cleanLine(raw: string | null | undefined, language: string): LineCheck {
  const text = (raw ?? '').trim();
  if (text === '') return { ok: true, text: null };
  if (/[\r\n]/.test(text)) return { ok: false, reason: `The ${language} text must be one line.` };
  if (text.length > HERO_TEXT_MAX_LENGTH) {
    return {
      ok: false,
      reason: `The ${language} text can be ${HERO_TEXT_MAX_LENGTH} characters at most.`,
    };
  }
  return { ok: true, text };
}
