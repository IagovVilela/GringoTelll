/** Strip to local BR digits (no country code). */
function localPhoneDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits || digits === "55") return "";
  if (digits.startsWith("55")) {
    return digits.slice(2);
  }
  return digits;
}

/**
 * Format as +55 21 99999-0000 (mobile) or +55 21 9999-0000 (landline).
 * No incomplete parentheses while typing.
 */
export function formatPhoneBR(value: string): string {
  const local = localPhoneDigits(value);
  if (!local) return "";

  const ddd = local.slice(0, 2);
  const rest = local.slice(2);

  if (local.length <= 2) {
    return `+55 ${ddd}`;
  }

  const isMobile = rest[0] === "9" || rest.length > 8;

  if (isMobile) {
    if (rest.length <= 5) {
      return `+55 ${ddd} ${rest}`;
    }
    return `+55 ${ddd} ${rest.slice(0, 5)}-${rest.slice(5, 9)}`;
  }

  if (rest.length <= 4) {
    return `+55 ${ddd} ${rest}`;
  }
  return `+55 ${ddd} ${rest.slice(0, 4)}-${rest.slice(4, 8)}`;
}

/** Normalize to +55XXXXXXXXXXX for storage/API. */
export function parsePhoneBR(value: string): string {
  const local = localPhoneDigits(value);
  if (!local) return "";
  return `+55${local}`;
}

export function phoneDigitCount(value: string): number {
  return localPhoneDigits(value).length;
}

export function isValidPhoneBR(value: string): boolean {
  const count = phoneDigitCount(value);
  return count >= 10 && count <= 11;
}

/** Format currency while typing (cent-based input). */
export function formatBRLInput(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  const cents = Number.parseInt(digits, 10);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

/** Parse masked BRL input to integer cents. */
export function parseBRLInputToCents(value: string): number {
  const digits = value.replace(/\D/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}

/** Parse masked BRL input to reais (float). */
export function parseBRLInputToReais(value: string): number {
  return parseBRLInputToCents(value) / 100;
}

/** Format stored cents for BRL input display. */
export function formatCentsAsBRLInput(cents: number): string {
  return formatBRLInput(String(cents));
}
