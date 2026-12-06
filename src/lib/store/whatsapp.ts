import { CartItem, Perfume, ShippingRate } from '../../types/store';

export function sanitizePhoneForWhatsApp(rawPhone: string): string {
  const digits = rawPhone.replace(/[^\d]/g, '');
  if (!digits) return '201014283876';
  if (digits.startsWith('01') && digits.length === 11) {
    return `2${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  const cleanPhone = sanitizePhoneForWhatsApp(phoneNumber);
  const encodedText = encodeURIComponent(message.trim());
  return `https://wa.me/${cleanPhone}?text=${encodedText}`;
}

export function formatEgpPrice(amount: number): string {
  return `${new Intl.NumberFormat('en-US').format(amount)} ج.م`;
}

export function buildPerfumeOrderMessage(
  brandName: string,
  perfume: Perfume,
  variantLabel?: string,
  variantPrice?: number,
  shippingRate?: ShippingRate | null
): string {
  const sizeText = variantLabel || perfume.size;
  const priceValue = variantPrice ?? perfume.price;

  const lines: string[] = [
    `مرحباً *${brandName}*، أرغب في طلب العطر التالي:`,
    '',
    '*تفاصيل المنتج:*',
    `• العطر: *${perfume.name}*`,
    `• الحجم والتركيز: ${sizeText}${perfume.concentration ? ` — ${perfume.concentration}` : ''}`,
    `• سعر المنتج: *${formatEgpPrice(priceValue)}*`,
  ];

  if (shippingRate) {
    const shippingText =
      shippingRate.price === 0 ? 'مجاني' : formatEgpPrice(shippingRate.price);
    const totalWithShipping = priceValue + shippingRate.price;
    lines.push('');
    lines.push('*التوصيل والحساب:*');
    lines.push(`• المدينة / المحافظة: ${shippingRate.governorate}`);
    lines.push(`• سعر التوصيل: ${shippingText} (${shippingRate.estimatedDays})`);
    lines.push(`• *الإجمالي شامل الشحن: ${formatEgpPrice(totalWithShipping)}*`);
  }

  return lines.join('\n');
}

export function buildCartCheckoutMessage(params: {
  brandName: string;
  items: CartItem[];
  shippingRate: ShippingRate | null;
  customerName?: string;
  customerAddress?: string;
}): string {
  const { brandName, items, shippingRate, customerName, customerAddress } = params;
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const shippingCost = shippingRate ? shippingRate.price : 0;
  const grandTotal = subtotal + shippingCost;
  const hasMultipleProducts = items.length > 1;

  const lines: string[] = [
    `مرحباً *${brandName}*، أرغب في تأكيد الطلب التالي:`,
    '',
    hasMultipleProducts
      ? `*قائمة المنتجات (${items.length} أصناف · ${totalUnits} قطعة):*`
      : `*تفاصيل المنتج (${totalUnits} قطعة):*`,
  ];

  items.forEach((item, index) => {
    const lineTotal = item.unitPrice * item.quantity;
    const prefix = hasMultipleProducts ? `${index + 1}. ` : '• ';
    lines.push(`${prefix}*${item.name}*`);
    lines.push(
      `   - الحجم: ${item.variantLabel}${item.concentration ? ` (${item.concentration})` : ''}`
    );
    lines.push(
      `   - الكمية: ${item.quantity} × ${formatEgpPrice(item.unitPrice)} = *${formatEgpPrice(lineTotal)}*`
    );
  });

  lines.push('');
  lines.push('*ملخص الفاتورة والتوصيل:*');
  lines.push(`• إجمالي المنتجات: ${formatEgpPrice(subtotal)}`);

  if (shippingRate) {
    const shippingText =
      shippingRate.price === 0 ? 'شحن مجاني' : formatEgpPrice(shippingRate.price);
    lines.push(`• المدينة / المحافظة: ${shippingRate.governorate}`);
    lines.push(`• سعر التوصيل: ${shippingText} (${shippingRate.estimatedDays})`);
    lines.push(`• *الإجمالي النهائي شامل الشحن: ${formatEgpPrice(grandTotal)}*`);
  } else {
    lines.push('• التوصيل: يُحدد حسب المدينة عند التأكيد');
    lines.push(`• *الإجمالي الحالي: ${formatEgpPrice(subtotal)}*`);
  }

  const cleanName = customerName?.trim();
  const cleanAddress = customerAddress?.trim();
  if (cleanName || cleanAddress || shippingRate) {
    lines.push('');
    lines.push('*بيانات العميل:*');
    if (cleanName) {
      lines.push(`• الاسم: ${cleanName}`);
    }
    if (shippingRate) {
      lines.push(`• المحافظة: ${shippingRate.governorate}`);
    }
    if (cleanAddress) {
      lines.push(`• العنوان بالتفصيل: ${cleanAddress}`);
    }
  }

  return lines.join('\n');
}

export function buildConsultationMessage(params: {
  brandName: string;
  customerName?: string;
  selectedCategory?: string;
  shippingRate: ShippingRate | null;
  cityDetails?: string;
  notes?: string;
}): string {
  const { brandName, customerName, selectedCategory, shippingRate, cityDetails, notes } = params;

  const lines: string[] = [
    `مرحباً *${brandName}*، أرغب في استشارة عطرية / حجز طلب:`,
    '',
    '*بيانات الطلب:*',
    `• الاسم: ${customerName?.trim() || 'عميل مهتم'}`,
  ];

  if (selectedCategory?.trim()) {
    lines.push(`• التصنيف: ${selectedCategory.trim()}`);
  }

  if (shippingRate || cityDetails?.trim()) {
    lines.push('');
    lines.push('*التوصيل والمدينة:*');
    if (shippingRate) {
      const shippingText =
        shippingRate.price === 0 ? 'شحن مجاني' : formatEgpPrice(shippingRate.price);
      lines.push(`• المدينة / المحافظة: ${shippingRate.governorate}`);
      lines.push(`• سعر التوصيل: ${shippingText} (${shippingRate.estimatedDays})`);
    }
    if (cityDetails?.trim()) {
      lines.push(`• المنطقة / العنوان: ${cityDetails.trim()}`);
    }
  }

  if (notes?.trim()) {
    lines.push('');
    lines.push('*ملاحظات إضافية:*');
    lines.push(notes.trim());
  }

  return lines.join('\n');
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
