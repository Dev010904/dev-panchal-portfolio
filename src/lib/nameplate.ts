/**
 * NAMEPLATE — the name a visitor types into the Lab, or arrives with.
 *
 * `/?for=Acme` opens the site already set for Acme: the hero says hello and the
 * Lab's points are standing in the name. The name lives in the address and in
 * this tab, and nowhere else: it is never sent, logged or stored.
 *
 * It is text from an address bar, so it is treated as untrusted. It is only
 * ever set as text (React escapes it, the canvas draws it) and it is cut down
 * to letters, digits and the few marks company names really use, which also
 * keeps web addresses and markup out of a line that reads as this site's own.
 */

export const NAME_MAX = 16;

/** Letters and digits of any script, plus the marks that occur in names. */
const NOT_A_NAME = /[^\p{L}\p{M}\p{N} &.'’+-]/gu;

/** Clean while typing: a trailing space is kept, or "ACME CO" could not be typed. */
export function typeName(raw: string): string {
  const text = raw
    .normalize('NFC')
    .replace(NOT_A_NAME, '')
    .replace(/\s+/g, ' ')
    .replace(/^ /, '')
    .toLocaleUpperCase('en');
  // By character and not by code unit, so a letter outside the basic plane is
  // never cut in half.
  return Array.from(text).slice(0, NAME_MAX).join('');
}

/** The finished form: what is drawn, greeted and put in the link. */
export const cleanName = (raw: string): string => typeName(raw).trim();

/** The name in the current address, if it has one. */
export function nameFromAddress(): string {
  if (typeof window === 'undefined') return '';
  return cleanName(new URLSearchParams(window.location.search).get('for') ?? '');
}

/** A link that opens this site set for `name`. */
export function linkFor(name: string): string {
  return `${window.location.origin}/?for=${encodeURIComponent(name)}`;
}
