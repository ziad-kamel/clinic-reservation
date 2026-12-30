// Turns a stored patient phone into the forms the WhatsApp and call links need.
// Patients are stored as +201XXXXXXXXX (Egyptian mobile). Older or typed forms (01…, 00201…) are converted the same way.
// Returns null when there are too few digits to be a phone number, which hides the contact buttons.

export function phoneDigits(phone: string): string | null {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `20${digits.slice(1)}`;
  return digits.length >= 8 ? digits : null;
}

// wa.me takes digits only, with the country code, the same format as the patient site contact links.
export function whatsappHref(phone: string): string | null {
  const digits = phoneDigits(phone);
  return digits ? `https://wa.me/${digits}` : null;
}

// tel: takes the number with a leading plus, the same format as the patient site contact links.
export function telHref(phone: string): string | null {
  const digits = phoneDigits(phone);
  return digits ? `tel:+${digits}` : null;
}
