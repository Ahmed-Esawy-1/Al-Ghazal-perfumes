import { Layers, Pencil, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { removeCategory, saveCategory } from '../../lib/firebase/firestoreStore';
import { Category } from '../../types/store';
import { RequiredMark } from '../shared/RequiredMark';
import { ShowNoticeFn } from './types';

interface CategoriesTabProps {
  categories: Category[];
  saving: boolean;
  setSaving: (saving: boolean) => void;
  showNotice: ShowNoticeFn;
}

const EMPTY_CATEGORY: Category = {
  id: '',
  name: '',
  sortOrder: 1,
};

export function CategoriesTab({
  categories,
  saving,
  setSaving,
  showNotice,
}: CategoriesTabProps) {
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isNewCategory, setIsNewCategory] = useState(false);

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    const trimmedName = editingCategory.name.trim();
    if (trimmedName.length < 2) {
      showNotice('error', 'يرجى إدخال اسم تصنيف لا يقل عن حرفين.');
      return;
    }

    setSaving(true);
    try {
      const target: Category = {
        ...editingCategory,
        id: editingCategory.id || `cat-${Date.now()}`,
        name: trimmedName,
      };
      await saveCategory(target, isNewCategory);
      setEditingCategory(null);
      showNotice(
        'success',
        isNewCategory ? 'تم إنشاء التصنيف الجديد بنجاح.' : 'تم تحديث التصنيف بنجاح.'
      );
    } catch {
      showNotice('error', 'تعذر حفظ التصنيف. تأكد من صلاحيات الإدارة.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    setSaving(true);
    try {
      await removeCategory(id);
      showNotice('success', `تم حذف التصنيف "${name}".`);
    } catch {
      showNotice('error', 'تعذر حذف التصنيف.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-ink">تصنيفات العطور</h2>
          <p className="text-sm text-ink-muted">
            أنشئ وعدّل تصنيفات المتجر لتظهر مباشرة في فلاتر الموقع وعند إضافة أو تعديل أي عطر.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsNewCategory(true);
            setEditingCategory({
              ...EMPTY_CATEGORY,
              sortOrder: categories.length + 1,
            });
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors whitespace-nowrap"
        >
          <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>إضافة تصنيف جديد</span>
        </button>
      </div>

      {editingCategory && (
        <form
          onSubmit={handleSaveCategory}
          className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-border pb-4">
            <h3 className="font-display text-xl font-bold text-ink">
              {isNewCategory ? 'إضافة تصنيف جديد' : `تعديل التصنيف: ${editingCategory.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingCategory(null)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              إلغاء
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                اسم التصنيف <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={editingCategory.name}
                onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                placeholder="مثال: عطور نيش أو عود فاخر"
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">ترتيب الظهور</label>
              <input
                type="number"
                min={0}
                max={1000}
                value={editingCategory.sortOrder}
                onChange={(e) =>
                  setEditingCategory({ ...editingCategory, sortOrder: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink tabular-nums focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ التصنيف'}
            </button>
            <button
              type="button"
              onClick={() => setEditingCategory(null)}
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
                <th className="py-3.5 px-4 font-medium">اسم التصنيف</th>
                <th className="py-3.5 px-4 font-medium">الترتيب</th>
                <th className="py-3.5 px-4 font-medium">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {categories.map((category) => (
                <tr key={category.id} className="hover:bg-surface-alt/40 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-ink">{category.name}</td>
                  <td className="py-3.5 px-4 text-xs text-ink-muted tabular-nums">
                    {category.sortOrder}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewCategory(false);
                          setEditingCategory(category);
                        }}
                        aria-label={`تعديل ${category.name}`}
                        className="p-2 rounded-lg border border-border text-ink hover:bg-surface-alt transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteCategory(category.id, category.name)}
                        aria-label={`حذف ${category.name}`}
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
