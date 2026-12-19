/**
 * Returns up to two initials: the first character of the first word
 * and the first character of the second word (works cleanly for Arabic and Latin names).
 */
export function getAuthorInitials(fullName: string): string[] {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return ['؟'];
  if (parts.length === 1) {
    const first = Array.from(parts[0])[0];
    return first ? [first.toUpperCase()] : ['؟'];
  }
  const first = Array.from(parts[0])[0]?.toUpperCase() || '';
  const second = Array.from(parts[1])[0]?.toUpperCase() || '';
  return [first, second].filter(Boolean);
}
