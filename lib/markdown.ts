function appendInlineMarkdown(parent: HTMLElement, text: string): void {
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;

  for (const match of text.matchAll(tokenRe)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, start)));
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      const code = document.createElement('code');
      code.textContent = token.slice(1, -1);
      parent.appendChild(code);
    } else if (token.startsWith('**') && token.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = token.slice(2, -2);
      parent.appendChild(strong);
    }

    lastIndex = start + token.length;
  }

  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

export function renderMarkdownToElement(container: HTMLElement, markdown: string): void {
  container.replaceChildren();
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');

  let inCodeBlock = false;
  let codeLines: string[] = [];
  let listEl: HTMLUListElement | null = null;
  let paragraphLines: string[] = [];

  const flushParagraph = (): void => {
    if (paragraphLines.length === 0) {
      return;
    }
    const p = document.createElement('p');
    paragraphLines.forEach((line, index) => {
      if (index > 0) {
        p.appendChild(document.createElement('br'));
      }
      appendInlineMarkdown(p, line);
    });
    container.appendChild(p);
    paragraphLines = [];
  };

  const flushList = (): void => {
    if (listEl) {
      container.appendChild(listEl);
      listEl = null;
    }
  };

  const flushCode = (): void => {
    const pre = document.createElement('pre');
    const code = document.createElement('code');
    code.textContent = codeLines.join('\n');
    pre.appendChild(code);
    container.appendChild(pre);
    codeLines = [];
  };

  for (const line of lines) {
    if (line.trimStart().startsWith('```')) {
      if (inCodeBlock) {
        flushCode();
        inCodeBlock = false;
      } else {
        flushParagraph();
        flushList();
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const headingMatch = /^#{1,4}\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      flushParagraph();
      flushList();
      const heading = document.createElement('h4');
      appendInlineMarkdown(heading, headingMatch[1] ?? '');
      container.appendChild(heading);
      continue;
    }

    const listMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (listMatch) {
      flushParagraph();
      if (!listEl) {
        listEl = document.createElement('ul');
      }
      const li = document.createElement('li');
      appendInlineMarkdown(li, listMatch[1] ?? '');
      listEl.appendChild(li);
      continue;
    }

    flushList();
    paragraphLines.push(trimmed);
  }

  if (inCodeBlock) {
    flushCode();
  }
  flushParagraph();
  flushList();
}
