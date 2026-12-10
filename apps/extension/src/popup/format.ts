const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Design-system date copy: "2 Dec" this year, "2 Dec 2025" otherwise. */
export function formatShortDate(iso: string, today: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  if (!m || !month) return iso;
  const short = `${Number(m[3])} ${month}`;
  return m[1] === today.slice(0, 4) ? short : `${short} ${m[1]}`;
}
