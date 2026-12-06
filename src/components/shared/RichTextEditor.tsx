import { Bold, CornerDownLeft, Heading3, List, ListOrdered, RemoveFormatting } from 'lucide-react';
import React, { useEffect, useRef } from 'react';
import { hydrateEditorFromText, serializeEditorToText } from '../../lib/utils/richText';

interface RichTextEditorProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  maxLength?: number;
  minHeightClass?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'اكتب هنا... يمكنك إضافة سطور جديدة أو قوائم نقطية ومرقمة وعناوين.',
  maxLength = 600,
  minHeightClass = 'min-h-[140px]',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string>('');

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current) {
      hydrateEditorFromText(el, value);
      lastEmittedRef.current = value;
    }
  }, [value]);

  const emitCurrentText = () => {
    const el = editorRef.current;
    if (!el) return;
    const serialized = serializeEditorToText(el);
    lastEmittedRef.current = serialized;
    onChange(serialized);
  };

  const applyCommand = (command: string, commandValue?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, commandValue);
    emitCurrentText();
  };

  const insertNewLine = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand('insertParagraph');
    emitCurrentText();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const plain = e.clipboardData.getData('text/plain');
    if (plain) {
      document.execCommand('insertText', false, plain);
      emitCurrentText();
    }
  };

  const isEmpty = !value || value.trim().length === 0;
  const isNearLimit = value.length > maxLength * 0.9;

  return (
    <div className="rounded-lg border border-border bg-canvas overflow-hidden focus-within:border-accent transition-colors">
      {/* Word-style Formatting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-surface-alt/70 border-b border-border">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyCommand('bold');
            }}
            title="نص عريض"
            aria-label="نص عريض"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs font-medium text-ink hover:bg-surface-alt transition-colors"
          >
            <Bold className="w-3.5 h-3.5" aria-hidden="true" />
            <span>عريض</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyCommand('formatBlock', 'h4');
            }}
            title="عنوان فرعي"
            aria-label="عنوان فرعي"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs font-medium text-ink hover:bg-surface-alt transition-colors"
          >
            <Heading3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>عنوان</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyCommand('insertUnorderedList');
            }}
            title="قائمة نقطية"
            aria-label="قائمة نقطية"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs font-medium text-ink hover:bg-surface-alt transition-colors"
          >
            <List className="w-3.5 h-3.5" aria-hidden="true" />
            <span>قائمة نقطية</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyCommand('insertOrderedList');
            }}
            title="قائمة مرقمة"
            aria-label="قائمة مرقمة"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs font-medium text-ink hover:bg-surface-alt transition-colors"
          >
            <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
            <span>قائمة مرقمة</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              insertNewLine();
            }}
            title="سطر جديد"
            aria-label="إدراج سطر جديد"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs font-medium text-ink hover:bg-surface-alt transition-colors"
          >
            <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>سطر جديد</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyCommand('removeFormat');
              applyCommand('formatBlock', 'p');
            }}
            title="إزالة التنسيق"
            aria-label="إزالة التنسيق"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-border bg-surface text-xs text-ink-muted hover:text-ink hover:bg-surface-alt transition-colors"
          >
            <RemoveFormatting className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <span
          className={`text-[11px] tabular-nums ${
            isNearLimit ? 'text-danger font-medium' : 'text-ink-muted'
          }`}
        >
          {value.length} / {maxLength}
        </span>
      </div>

      {/* Editable Word-like Document Surface */}
      <div className="relative">
        {isEmpty && (
          <div className="pointer-events-none absolute top-3 right-3.5 left-3.5 text-sm text-ink-muted/75">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          dir="rtl"
          onInput={emitCurrentText}
          onPaste={handlePaste}
          className={`${minHeightClass} px-4 py-3 text-sm text-ink leading-relaxed outline-none space-y-1.5 [&_ul]:list-disc [&_ul]:list-inside [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:list-inside [&_ol]:space-y-1 [&_h4]:font-bold [&_h4]:text-base [&_strong]:font-bold`}
        />
      </div>
    </div>
  );
}
