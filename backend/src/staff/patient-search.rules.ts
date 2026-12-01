/**
 * Turns what the desk types into a search (card 3.2). Phones are stored as +201XXXXXXXXX (D-151),
 * but staff type them as 01XXXXXXXXX, 201XXXXXXXXX or 00201XXXXXXXXX. This keeps the last digits
 * that identify the number, so every spelling finds the same patient.
 */
export interface PatientSearch {
  /** Digits to match inside the stored phone, or null when the text is not a phone number. */
  phoneDigits: string | null;
  /** The name text to match, trimmed. */
  name: string;
}

export const MIN_PHONE_DIGITS = 4;

export function parsePatientSearch(input: string): PatientSearch {
  const name = input.trim();
  let digits = name.replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('20') && digits.length >= 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  // Only a string made of digits and phone punctuation counts as a phone search.
  const looksLikePhone = /^[\d\s+()-]+$/.test(name);
  return {
    phoneDigits: looksLikePhone && digits.length >= MIN_PHONE_DIGITS ? digits : null,
    name,
  };
}
