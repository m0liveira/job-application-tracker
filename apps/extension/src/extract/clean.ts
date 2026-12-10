export const clean = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();
