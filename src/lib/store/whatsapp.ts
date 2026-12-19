export const FAKE_WHATSAPP_NUMBER = '000000000000';

export function formatEgpPrice(amount: number): string {
  return `${new Intl.NumberFormat('en-US').format(amount)} ج.م`;
}

export function isSafeHttpOrAssetUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
