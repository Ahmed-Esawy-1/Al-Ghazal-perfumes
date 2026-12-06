import { Pencil, Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { removeFaq, saveFaq } from '../../lib/firebase/firestoreStore';
import { FaqItem } from '../../types/store';
import { RequiredMark } from '../shared/RequiredMark';
import { ShowNoticeFn } from './types';

interface FaqsTabProps {
  faqs: FaqItem[];
  saving: boolean;
  setSaving: (saving: boolean) => void;
  showNotice: ShowNoticeFn;
}

const EMPTY_FAQ: FaqItem = {
  id: '',
  question: '',
  answer: '',
  sortOrder: 1,
  isActive: true,
};

export function FaqsTab({
  faqs,
  saving,
  setSaving,
  showNotice,
}: FaqsTabProps) {
  const [editingFaq, setEditingFaq] = useState<FaqItem | null>(null);
  const [isNewFaq, setIsNewFaq] = useState(false);

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaq) return;
    if (editingFaq.question.trim().length < 4 || editingFaq.answer.trim().length < 5) {
      showNotice('error', 'يرجى كتابة السؤال والإجابة بشكل واضح.');
      return;
    }
    setSaving(true);
    try {
      const target: FaqItem = {
        ...editingFaq,
        id: editingFaq.id || `faq-${Date.now()}`,
      };
      await saveFaq(target, isNewFaq);
      setEditingFaq(null);
      showNotice(
        'success',
        isNewFaq ? 'تمت إضافة السؤال الشائع بنجاح.' : 'تم تحديث السؤال الشائع بنجاح.'
      );
    } catch {
      showNotice('error', 'تعذر حفظ السؤال.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFaq = async (id: string) => {
    setSaving(true);
    try {
      await removeFaq(id);
      showNotice('success', 'تم حذف السؤال الشائع.');
    } catch {
      showNotice('error', 'تعذر حذف السؤال.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-ink">إدارة الأسئلة الشائعة</h2>
          <p className="text-sm text-ink-muted">
            أجب عن استفسارات العملاء المتكررة حول الثبات، العينات، والدفع عند الاستلام.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsNewFaq(true);
            setEditingFaq({ ...EMPTY_FAQ, sortOrder: faqs.length + 1 });
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>إضافة سؤال جديد</span>
        </button>
      </div>

      {editingFaq && (
        <form
          onSubmit={handleSaveFaq}
          className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-border pb-4">
            <h3 className="font-display text-xl font-bold text-ink">
              {isNewFaq ? 'إضافة سؤال شائع' : 'تعديل السؤال الشائع'}
            </h3>
            <button
              type="button"
              onClick={() => setEditingFaq(null)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              إلغاء
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-3 space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                السؤال <RequiredMark />
              </label>
              <input
                type="text"
                required
                maxLength={220}
                value={editingFaq.question}
                onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">الترتيب</label>
              <input
                type="number"
                min={0}
                max={1000}
                value={editingFaq.sortOrder}
                onChange={(e) =>
                  setEditingFaq({ ...editingFaq, sortOrder: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              الإجابة <RequiredMark />
            </label>
            <textarea
              rows={3}
              required
              maxLength={1000}
              value={editingFaq.answer}
              onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={editingFaq.isActive}
              onChange={(e) => setEditingFaq({ ...editingFaq, isActive: e.target.checked })}
            />
            <span>عرض السؤال في الصفحة الرئيسية</span>
          </label>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ السؤال'}
            </button>
            <button
              type="button"
              onClick={() => setEditingFaq(null)}
              className="px-5 py-2.5 rounded-lg border border-border text-sm text-ink-muted hover:text-ink"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {faqs.map((faq) => (
          <div
            key={faq.id}
            className="bg-surface border border-border rounded-xl p-5 flex items-start justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-accent">
                الترتيب: {faq.sortOrder} · {faq.isActive ? 'نشط' : 'مخفي'}
              </div>
              <h3 className="font-display text-lg font-bold text-ink">{faq.question}</h3>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{faq.answer}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsNewFaq(false);
                  setEditingFaq(faq);
                }}
                aria-label="تعديل السؤال"
                className="p-2 rounded-lg border border-border text-ink hover:bg-surface-alt"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDeleteFaq(faq.id)}
                aria-label="حذف السؤال"
                className="p-2 rounded-lg border border-border text-danger hover:bg-danger/5"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
