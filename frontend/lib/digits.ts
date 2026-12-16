// Arabic-Indic (٠-٩) and Eastern Arabic / Persian (۰-۹) digits → ASCII. Arabic keyboards type these, and a
// plain `\D` strip would silently delete them (the input looked like it ignored the keypresses).
export function toAsciiDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
}

/** Only the ASCII digits of `value`, after mapping Arabic/Persian digits. */
export function digitsOnly(value: string): string {
  return toAsciiDigits(value).replace(/\D/g, "");
}
