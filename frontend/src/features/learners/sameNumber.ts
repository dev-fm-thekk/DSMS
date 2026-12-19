/** "Note: this number is also on the books for Aarav Patil (L-000001)." for the toast after saving, or null. */
export const sameNumberNote = (
  hits: { fullName: string; code: string }[] | undefined,
): string | null => {
  if (!hits || hits.length === 0) return null;
  const names = hits.slice(0, 2).map((h) => (h.code ? `${h.fullName} (${h.code})` : h.fullName));
  const who =
    hits.length > 2 ? `${names.join(', ')} and ${hits.length - 2} more` : names.join(' and ');
  return `Note: this number is also used by ${who}.`;
};
