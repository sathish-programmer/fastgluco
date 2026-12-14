/** Escape a string so it matches literally inside a RegExp (no wildcards, no ReDoS patterns). */
export const escapeRegex = (value: string): string => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
