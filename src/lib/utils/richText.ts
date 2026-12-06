export interface RichTextSpan {
  text: string;
  bold?: boolean;
}

export type RichTextBlock =
  | { type: 'paragraph'; spans: RichTextSpan[] }
  | { type: 'heading'; spans: RichTextSpan[] }
  | { type: 'bullet-list'; items: RichTextSpan[][] }
  | { type: 'ordered-list'; items: RichTextSpan[][] };

function parseInlineSpans(line: string): RichTextSpan[] {
  const spans: RichTextSpan[] = [];
  const regex = /\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(line);

  while (match !== null) {
    if (match.index > lastIndex) {
      spans.push({ text: line.slice(lastIndex, match.index) });
    }
    spans.push({ text: match[1], bold: true });
    lastIndex = regex.lastIndex;
    match = regex.exec(line);
  }

  if (lastIndex < line.length) {
    spans.push({ text: line.slice(lastIndex) });
  }

  return spans.length > 0 ? spans : [{ text: line }];
}

/**
 * Parses portable structured text (paragraphs, headings ###, bullet lists -/*,
 * numbered lists 1.) into safe React-renderable blocks (no HTML injection).
 */
export function parseRichTextBlocks(raw: string): RichTextBlock[] {
  const normalized = (raw || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: RichTextBlock[] = [];

  let currentBullets: RichTextSpan[][] = [];
  let currentOrdered: RichTextSpan[][] = [];

  const flushLists = () => {
    if (currentBullets.length > 0) {
      blocks.push({ type: 'bullet-list', items: currentBullets });
      currentBullets = [];
    }
    if (currentOrdered.length > 0) {
      blocks.push({ type: 'ordered-list', items: currentOrdered });
      currentOrdered = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushLists();
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (currentOrdered.length > 0) {
        blocks.push({ type: 'ordered-list', items: currentOrdered });
        currentOrdered = [];
      }
      currentBullets.push(parseInlineSpans(bulletMatch[1]));
      continue;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (currentBullets.length > 0) {
        blocks.push({ type: 'bullet-list', items: currentBullets });
        currentBullets = [];
      }
      currentOrdered.push(parseInlineSpans(orderedMatch[1]));
      continue;
    }

    flushLists();

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', spans: parseInlineSpans(headingMatch[1]) });
    } else {
      blocks.push({ type: 'paragraph', spans: parseInlineSpans(line) });
    }
  }

  flushLists();
  return blocks;
}

/**
 * Safely populates a contentEditable container using DOM nodes (never innerHTML)
 * from stored formatted text.
 */
export function hydrateEditorFromText(container: HTMLElement, raw: string): void {
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }

  const blocks = parseRichTextBlocks(raw);
  if (blocks.length === 0) {
    const p = document.createElement('p');
    p.appendChild(document.createElement('br'));
    container.appendChild(p);
    return;
  }

  const appendSpans = (parent: HTMLElement, spans: RichTextSpan[]) => {
    for (const span of spans) {
      if (span.bold) {
        const strong = document.createElement('strong');
        strong.textContent = span.text;
        parent.appendChild(strong);
      } else {
        parent.appendChild(document.createTextNode(span.text));
      }
    }
  };

  for (const block of blocks) {
    if (block.type === 'heading') {
      const h = document.createElement('h4');
      appendSpans(h, block.spans);
      container.appendChild(h);
    } else if (block.type === 'paragraph') {
      const p = document.createElement('p');
      appendSpans(p, block.spans);
      container.appendChild(p);
    } else if (block.type === 'bullet-list') {
      const ul = document.createElement('ul');
      for (const item of block.items) {
        const li = document.createElement('li');
        appendSpans(li, item);
        ul.appendChild(li);
      }
      container.appendChild(ul);
    } else if (block.type === 'ordered-list') {
      const ol = document.createElement('ol');
      for (const item of block.items) {
        const li = document.createElement('li');
        appendSpans(li, item);
        ol.appendChild(li);
      }
      container.appendChild(ol);
    }
  }
}

function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u00A0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === 'br') return '\n';

  let inner = '';
  el.childNodes.forEach((child) => {
    inner += serializeInlineNode(child);
  });

  if ((tag === 'strong' || tag === 'b') && inner.trim().length > 0) {
    return `**${inner.trim()}**`;
  }
  return inner;
}

/**
 * Serializes a contentEditable DOM tree back to clean formatted text.
 */
export function serializeEditorToText(container: HTMLElement): string {
  const lines: string[] = [];

  const processNode = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent || '').replace(/\u00A0/g, ' ').trim();
      if (txt) lines.push(txt);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'ul') {
      el.querySelectorAll(':scope > li').forEach((li) => {
        const text = serializeInlineNode(li).trim();
        if (text) lines.push(`- ${text}`);
      });
      return;
    }

    if (tag === 'ol') {
      let index = 1;
      el.querySelectorAll(':scope > li').forEach((li) => {
        const text = serializeInlineNode(li).trim();
        if (text) {
          lines.push(`${index}. ${text}`);
          index += 1;
        }
      });
      return;
    }

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const text = serializeInlineNode(el).trim();
      if (text) lines.push(`### ${text}`);
      return;
    }

    if (tag === 'p' || tag === 'div') {
      const hasNestedBlock = Array.from(el.children).some((child) =>
        ['ul', 'ol', 'p', 'div', 'h1', 'h2', 'h3', 'h4'].includes(
          child.tagName.toLowerCase()
        )
      );
      if (hasNestedBlock) {
        el.childNodes.forEach(processNode);
        return;
      }
      const text = serializeInlineNode(el).trim();
      if (text) {
        lines.push(text);
      } else if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      return;
    }

    if (tag === 'br') {
      return;
    }

    const fallbackText = serializeInlineNode(el).trim();
    if (fallbackText) lines.push(fallbackText);
  };

  container.childNodes.forEach(processNode);

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
