/** "Rs. 12,34,567.89": the PDF's built-in font has no rupee sign, so documents write "Rs." and group digits the Indian way. */
export function inr(paise: number): string {
  const rupees = Math.floor(Math.abs(paise) / 100);
  const frac = String(Math.abs(paise) % 100).padStart(2, '0');
  const s = String(rupees);
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `${paise < 0 ? '-' : ''}Rs. ${grouped}.${frac}`;
}

/** 2030-01-05 -> 05 Jan 2030 */
export function longDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
}
