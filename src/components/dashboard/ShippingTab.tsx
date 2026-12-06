import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { removeShippingRate, saveShippingRate } from '../../lib/firebase/firestoreStore';
import { smartSearchScore } from '../../lib/store/smartSearch';
import { formatEgpPrice } from '../../lib/store/whatsapp';
import { ShippingRate } from '../../types/store';
import { RequiredMark } from '../shared/RequiredMark';
import { ShowNoticeFn } from './types';

interface ShippingTabProps {
  shippingRates: ShippingRate[];
  saving: boolean;
  setSaving: (saving: boolean) => void;
  showNotice: ShowNoticeFn;
}

const EMPTY_SHIPPING_RATE: ShippingRate = {
  id: '',
  governorate: '',
  price: 60,
  estimatedDays: 'خلال 48 ساعة',
  isActive: true,
  sortOrder: 1,
};

export function ShippingTab({
  shippingRates,
  saving,
  setSaving,
  showNotice,
}: ShippingTabProps) {
  const [editingShippingRate, setEditingShippingRate] = useState<ShippingRate | null>(null);
  const [isNewShippingRate, setIsNewShippingRate] = useState(false);
  const [shippingSearch, setShippingSearch] = useState('');

  const filteredShippingRates = useMemo(() => {
    const sorted = [...shippingRates].sort((a, b) =>
      a.governorate.localeCompare(b.governorate, 'ar')
    );
    const q = shippingSearch.trim();
    if (!q) return sorted;
    return sorted.filter(
      (rate) => smartSearchScore(q, [rate.governorate, rate.estimatedDays]) > 0
    );
  }, [shippingRates, shippingSearch]);

  const handleSaveShippingRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingShippingRate) return;
    if (editingShippingRate.governorate.trim().length < 2) {
      showNotice('error', 'يرجى إدخال اسم المحافظة.');
      return;
    }
    if (editingShippingRate.estimatedDays.trim().length < 2) {
      showNotice('error', 'يرجى تحديد مدة التوصيل المتوقعة.');
      return;
    }

    setSaving(true);
    try {
      const target: ShippingRate = {
        ...editingShippingRate,
        id: editingShippingRate.id || `ship-${Date.now()}`,
        governorate: editingShippingRate.governorate.trim(),
        estimatedDays: editingShippingRate.estimatedDays.trim(),
      };
      await saveShippingRate(target, isNewShippingRate);
      setEditingShippingRate(null);
      showNotice(
        'success',
        isNewShippingRate
          ? 'تمت إضافة المحافظة وسعر التوصيل بنجاح.'
          : 'تم تحديث سعر التوصيل للمحافظة بنجاح.'
      );
    } catch {
      showNotice('error', 'تعذر حفظ سعر التوصيل. تأكد من الصلاحيات والبيانات.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteShippingRate = async (id: string, governorate: string) => {
    setSaving(true);
    try {
      await removeShippingRate(id);
      showNotice('success', `تم حذف التوصيل لمحافظة "${governorate}".`);
    } catch {
      showNotice('error', 'تعذر حذف المحافظة.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-ink">أسعار التوصيل للمحافظات</h2>
          <p className="text-sm text-ink-muted">
            أضف أو عدّل تكلفة ومدة التوصيل لكل محافظة لتظهر للعملاء في المتجر وعند الطلب.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-ink-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={shippingSearch}
              onChange={(e) => setShippingSearch(e.target.value)}
              placeholder="ابحث عن محافظة..."
              className="w-full pr-9 pl-3 py-2 rounded-lg border border-border bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-accent"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setIsNewShippingRate(true);
              setEditingShippingRate({
                ...EMPTY_SHIPPING_RATE,
                sortOrder: shippingRates.length + 1,
              });
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>إضافة محافظة</span>
          </button>
        </div>
      </div>

      {editingShippingRate && (
        <form
          onSubmit={handleSaveShippingRate}
          className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-border pb-4">
            <h3 className="font-display text-xl font-bold text-ink">
              {isNewShippingRate
                ? 'إضافة محافظة وسعر توصيل جديد'
                : `تعديل التوصيل: ${editingShippingRate.governorate}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingShippingRate(null)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              إلغاء
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                اسم المحافظة أو المنطقة <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={editingShippingRate.governorate}
                onChange={(e) =>
                  setEditingShippingRate({
                    ...editingShippingRate,
                    governorate: e.target.value,
                  })
                }
                placeholder="مثال: القاهرة الكبرى"
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                سعر التوصيل (ج.م) — 0 للمجاني <RequiredMark />
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                required
                value={editingShippingRate.price}
                onChange={(e) =>
                  setEditingShippingRate({
                    ...editingShippingRate,
                    price: Number(e.target.value),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink tabular-nums focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                مدة التوصيل المتوقعة <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={editingShippingRate.estimatedDays}
                onChange={(e) =>
                  setEditingShippingRate({
                    ...editingShippingRate,
                    estimatedDays: e.target.value,
                  })
                }
                placeholder="مثال: خلال 24 - 48 ساعة"
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">ترتيب الظهور</label>
              <input
                type="number"
                min={0}
                max={1000}
                value={editingShippingRate.sortOrder}
                onChange={(e) =>
                  setEditingShippingRate({
                    ...editingShippingRate,
                    sortOrder: Number(e.target.value),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink tabular-nums focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={editingShippingRate.isActive}
              onChange={(e) =>
                setEditingShippingRate({
                  ...editingShippingRate,
                  isActive: e.target.checked,
                })
              }
            />
            <span>الشحن متاح حالياً لهذه المحافظة</span>
          </label>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ المحافظة'}
            </button>
            <button
              type="button"
              onClick={() => setEditingShippingRate(null)}
              className="px-5 py-2.5 rounded-lg border border-border text-sm text-ink-muted hover:text-ink"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-surface-alt/70 border-b border-border text-xs text-ink-muted">
              <tr>
                <th className="py-3.5 px-4 font-medium">المحافظة</th>
                <th className="py-3.5 px-4 font-medium">سعر التوصيل</th>
                <th className="py-3.5 px-4 font-medium">المدة المتوقعة</th>
                <th className="py-3.5 px-4 font-medium">الحالة</th>
                <th className="py-3.5 px-4 font-medium">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredShippingRates.map((rate) => (
                <tr key={rate.id} className="hover:bg-surface-alt/40 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-ink">{rate.governorate}</td>
                  <td className="py-3.5 px-4 font-bold text-ink tabular-nums whitespace-nowrap">
                    {rate.price === 0 ? 'شحن مجاني' : formatEgpPrice(rate.price)}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-ink-muted whitespace-nowrap">
                    {rate.estimatedDays}
                  </td>
                  <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                    <span
                      className={
                        rate.isActive ? 'text-whatsapp font-medium' : 'text-danger font-medium'
                      }
                    >
                      {rate.isActive ? 'متاح' : 'متوقف'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewShippingRate(false);
                          setEditingShippingRate(rate);
                        }}
                        aria-label={`تعديل ${rate.governorate}`}
                        className="p-2 rounded-lg border border-border text-ink hover:bg-surface-alt transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteShippingRate(rate.id, rate.governorate)}
                        aria-label={`حذف ${rate.governorate}`}
                        className="p-2 rounded-lg border border-border text-danger hover:bg-danger/5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
