import { sendMessage } from '../../lib/api';
import {
  SHORTCUT_TONE_COUNT,
  type AppData,
  type SearchEngine,
  type Shortcut,
  type ThemeMode,
} from '../../lib/types';

const SVG_NS = 'http://www.w3.org/2000/svg';
const THEME_CACHE_KEY = 'pintab:resolved-theme';
const TONE_LABELS = ['蓝色', '青色', '紫色', '琥珀', '玫红', '翠绿', '天蓝', '珊瑚'] as const;

type IconKind =
  | 'star'
  | 'edit'
  | 'delete'
  | 'up'
  | 'down'
  | 'plus'
  | 'check'
  | 'grip'
  | 'theme-auto'
  | 'theme-light'
  | 'theme-dark';

const systemLightQuery = window.matchMedia('(prefers-color-scheme: light)');

let currentData: AppData | null = null;
let selectedEngineId = '';
let editingEngineId = '';
let editingShortcutId = '';
let selectedShortcutTone: number | undefined;
let engineFormOpen = false;
let shortcutFormOpen = false;
let contextShortcutId = '';
let draggingShortcutId = '';
let configStatusTimer: number | null = null;

function sortEngines(list: SearchEngine[]): SearchEngine[] {
  return [...list].sort((a, b) => a.order - b.order);
}

function sortShortcuts(list: Shortcut[]): Shortcut[] {
  return [...list].sort((a, b) => a.order - b.order);
}

function createSvgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

function createIconSvg(kind: IconKind): SVGSVGElement {
  const svg = createSvgElement('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });

  switch (kind) {
    case 'star':
      svg.appendChild(
        createSvgElement('polygon', {
          points:
            '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2',
        }),
      );
      break;
    case 'edit':
      svg.append(
        createSvgElement('path', { d: 'M12 20h9' }),
        createSvgElement('path', {
          d: 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z',
        }),
      );
      break;
    case 'delete':
      svg.append(
        createSvgElement('path', { d: 'M3 6h18' }),
        createSvgElement('path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }),
        createSvgElement('path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }),
      );
      break;
    case 'up':
      svg.appendChild(createSvgElement('polyline', { points: '18 15 12 9 6 15' }));
      break;
    case 'down':
      svg.appendChild(createSvgElement('polyline', { points: '6 9 12 15 18 9' }));
      break;
    case 'plus':
      svg.append(
        createSvgElement('line', { x1: '12', y1: '5', x2: '12', y2: '19' }),
        createSvgElement('line', { x1: '5', y1: '12', x2: '19', y2: '12' }),
      );
      break;
    case 'check':
      svg.appendChild(createSvgElement('polyline', { points: '20 6 9 17 4 12' }));
      break;
    case 'grip':
      svg.append(
        createSvgElement('circle', { cx: '9', cy: '6', r: '1.5' }),
        createSvgElement('circle', { cx: '15', cy: '6', r: '1.5' }),
        createSvgElement('circle', { cx: '9', cy: '12', r: '1.5' }),
        createSvgElement('circle', { cx: '15', cy: '12', r: '1.5' }),
        createSvgElement('circle', { cx: '9', cy: '18', r: '1.5' }),
        createSvgElement('circle', { cx: '15', cy: '18', r: '1.5' }),
      );
      break;
    case 'theme-auto':
      svg.append(
        createSvgElement('circle', { cx: '12', cy: '12', r: '8' }),
        createSvgElement('path', { d: 'M12 4a8 8 0 0 1 0 16Z', fill: 'currentColor' }),
      );
      break;
    case 'theme-light':
      svg.append(
        createSvgElement('circle', { cx: '12', cy: '12', r: '4' }),
        createSvgElement('line', { x1: '12', y1: '2', x2: '12', y2: '4.5' }),
        createSvgElement('line', { x1: '12', y1: '19.5', x2: '12', y2: '22' }),
        createSvgElement('line', { x1: '4.93', y1: '4.93', x2: '6.7', y2: '6.7' }),
        createSvgElement('line', { x1: '17.3', y1: '17.3', x2: '19.07', y2: '19.07' }),
        createSvgElement('line', { x1: '2', y1: '12', x2: '4.5', y2: '12' }),
        createSvgElement('line', { x1: '19.5', y1: '12', x2: '22', y2: '12' }),
        createSvgElement('line', { x1: '4.93', y1: '19.07', x2: '6.7', y2: '17.3' }),
        createSvgElement('line', { x1: '17.3', y1: '6.7', x2: '19.07', y2: '4.93' }),
      );
      break;
    case 'theme-dark':
      svg.appendChild(
        createSvgElement('path', {
          d: 'M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z',
        }),
      );
      break;
  }

  return svg;
}

function createActionButton(options: {
  icon: IconKind;
  label: string;
  className?: string;
  disabled?: boolean;
  onClick: () => void | Promise<void>;
}): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `icon-btn icon-btn-sm${options.className ? ` ${options.className}` : ''}`;
  button.title = options.label;
  button.setAttribute('aria-label', options.label);
  button.disabled = Boolean(options.disabled);
  button.appendChild(createIconSvg(options.icon));
  button.addEventListener('click', () => {
    void options.onClick();
  });
  return button;
}

function normalizeHttpUrl(value: string): string | null {
  const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'auto') {
    return systemLightQuery.matches ? 'light' : 'dark';
  }
  return mode;
}

function applyTheme(mode: ThemeMode): void {
  const resolved = resolveTheme(mode);
  document.documentElement.dataset.theme = resolved;
  try {
    window.localStorage.setItem(THEME_CACHE_KEY, resolved);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
  renderThemeButton(mode);
}

function applyCachedTheme(): void {
  try {
    const cached = window.localStorage.getItem(THEME_CACHE_KEY);
    if (cached === 'light' || cached === 'dark') {
      document.documentElement.dataset.theme = cached;
      return;
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
  document.documentElement.dataset.theme = resolveTheme('auto');
}

function renderThemeButton(mode: ThemeMode): void {
  const button = document.querySelector<HTMLButtonElement>('#themeToggle');
  if (!button) {
    return;
  }

  const labelMap: Record<ThemeMode, string> = {
    auto: '主题：跟随系统（点击切换）',
    light: '主题：浅色（点击切换）',
    dark: '主题：深色（点击切换）',
  };
  const iconMap: Record<ThemeMode, IconKind> = {
    auto: 'theme-auto',
    light: 'theme-light',
    dark: 'theme-dark',
  };

  button.title = labelMap[mode];
  button.setAttribute('aria-label', labelMap[mode]);
  button.replaceChildren(createIconSvg(iconMap[mode]));
}

function renderNewTabButton(enabled: boolean): void {
  const button = document.querySelector<HTMLButtonElement>('#toggleNewTab');
  if (!button) {
    return;
  }

  const label = enabled ? '新标签页打开快捷方式：开' : '新标签页打开快捷方式：关';
  button.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  button.title = label;
  button.setAttribute('aria-label', label);
}

function nextThemeMode(current: ThemeMode): ThemeMode {
  if (current === 'auto') {
    return 'light';
  }
  if (current === 'light') {
    return 'dark';
  }
  return 'auto';
}

function closeContextMenu(): void {
  contextShortcutId = '';
  const menu = document.querySelector<HTMLDivElement>('#shortcutContextMenu');
  if (menu) {
    menu.hidden = true;
  }
}

function openContextMenu(shortcut: Shortcut, x: number, y: number): void {
  const menu = document.querySelector<HTMLDivElement>('#shortcutContextMenu');
  if (!menu) {
    return;
  }

  contextShortcutId = shortcut.id;
  menu.hidden = false;

  const rect = menu.getBoundingClientRect();
  const maxX = Math.max(8, window.innerWidth - rect.width - 8);
  const maxY = Math.max(8, window.innerHeight - rect.height - 8);
  menu.style.left = `${Math.min(x, maxX)}px`;
  menu.style.top = `${Math.min(y, maxY)}px`;
}

function isDrawerOpen(): boolean {
  return document.body.classList.contains('drawer-open');
}

function setDrawerOpen(open: boolean): void {
  closeContextMenu();
  document.body.classList.toggle('drawer-open', open);
  const drawer = document.querySelector<HTMLElement>('#manageDrawer');
  const overlay = document.querySelector<HTMLElement>('#manageDrawerOverlay');
  drawer?.setAttribute('aria-hidden', open ? 'false' : 'true');
  overlay?.setAttribute('aria-hidden', open ? 'false' : 'true');
  if (!open) {
    setEngineFormState(false);
    setShortcutFormState(false);
    setConfigStatus('');
  }
}

function setEngineMenuOpen(open: boolean): void {
  const wrap = document.querySelector<HTMLElement>('.engine-wrap');
  const toggle = document.querySelector<HTMLButtonElement>('#engineToggle');
  wrap?.classList.toggle('open', open);
  toggle?.setAttribute('aria-expanded', open ? 'true' : 'false');
}

function renderTonePicker(): void {
  const picker = document.querySelector<HTMLDivElement>('#shortcutTonePicker');
  if (!picker) {
    return;
  }

  picker.innerHTML = '';

  const autoButton = document.createElement('button');
  autoButton.type = 'button';
  autoButton.className = `tone-swatch tone-swatch-auto${selectedShortcutTone === undefined ? ' is-selected' : ''}`;
  autoButton.title = '自动配色';
  autoButton.setAttribute('aria-label', '自动配色');
  autoButton.setAttribute('role', 'radio');
  autoButton.setAttribute('aria-checked', selectedShortcutTone === undefined ? 'true' : 'false');
  autoButton.addEventListener('click', () => {
    selectedShortcutTone = undefined;
    renderTonePicker();
  });
  picker.appendChild(autoButton);

  for (let tone = 0; tone < SHORTCUT_TONE_COUNT; tone += 1) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `tone-swatch${selectedShortcutTone === tone ? ' is-selected' : ''}`;
    button.dataset.tone = String(tone);
    const label = TONE_LABELS[tone] ?? `配色 ${tone + 1}`;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', selectedShortcutTone === tone ? 'true' : 'false');
    button.addEventListener('click', () => {
      selectedShortcutTone = tone;
      renderTonePicker();
    });
    picker.appendChild(button);
  }
}

function setEngineFormState(open: boolean, engine: SearchEngine | null = null): void {
  if (open && shortcutFormOpen) {
    setShortcutFormState(false);
  }
  engineFormOpen = open;
  editingEngineId = open ? (engine?.id ?? '') : '';

  const nameInput = document.querySelector<HTMLInputElement>('#engineName');
  const keywordInput = document.querySelector<HTMLInputElement>('#engineKeyword');
  const urlInput = document.querySelector<HTMLInputElement>('#engineUrl');
  const form = document.querySelector<HTMLFormElement>('#engineForm');
  const toggle = document.querySelector<HTMLButtonElement>('#toggleEngineForm');
  const submit = document.querySelector<HTMLButtonElement>('#engineForm button[type="submit"]');

  if (form) {
    form.hidden = !open;
    form.classList.toggle('editing', open && Boolean(engine));
    if (open) {
      form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
  if (toggle) {
    const label = open ? '收起表单' : '添加搜索引擎';
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
  }
  if (nameInput) {
    nameInput.value = open ? (engine?.name ?? '') : '';
  }
  if (keywordInput) {
    keywordInput.value = open ? (engine?.keyword ?? '') : '';
  }
  if (urlInput) {
    urlInput.setCustomValidity('');
    urlInput.value = open ? (engine?.searchUrl ?? '') : '';
  }
  if (submit) {
    const submitLabel = engine ? '保存修改' : '添加搜索引擎';
    submit.title = submitLabel;
    submit.setAttribute('aria-label', submitLabel);
  }
  if (currentData) {
    renderEngineList(currentData.searchEngines);
  }
}

function setShortcutFormState(open: boolean, shortcut: Shortcut | null = null): void {
  if (open && engineFormOpen) {
    setEngineFormState(false);
  }
  shortcutFormOpen = open;
  editingShortcutId = open ? (shortcut?.id ?? '') : '';
  selectedShortcutTone = open ? shortcut?.tone : undefined;

  const iconInput = document.querySelector<HTMLInputElement>('#shortcutIcon');
  const titleInput = document.querySelector<HTMLInputElement>('#shortcutTitle');
  const urlInput = document.querySelector<HTMLInputElement>('#shortcutUrl');
  const form = document.querySelector<HTMLFormElement>('#shortcutForm');
  const toggle = document.querySelector<HTMLButtonElement>('#toggleShortcutForm');
  const submit = document.querySelector<HTMLButtonElement>('#shortcutForm button[type="submit"]');

  if (form) {
    form.hidden = !open;
    form.classList.toggle('editing', open && Boolean(shortcut));
    if (open) {
      form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
  if (toggle) {
    const label = open ? '收起表单' : '添加快捷方式';
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
  }
  if (iconInput) {
    iconInput.value = open ? (shortcut?.icon ?? '') : '';
  }
  if (titleInput) {
    titleInput.value = open ? (shortcut?.title ?? '') : '';
  }
  if (urlInput) {
    urlInput.setCustomValidity('');
    urlInput.value = open ? (shortcut?.url ?? '') : '';
  }
  if (submit) {
    const submitLabel = shortcut ? '保存修改' : '添加快捷方式';
    submit.title = submitLabel;
    submit.setAttribute('aria-label', submitLabel);
  }
  renderTonePicker();
  if (currentData) {
    renderShortcutList(currentData.shortcuts);
  }
}

function getActiveEngine(data: AppData): SearchEngine | undefined {
  return (
    data.searchEngines.find((engine) => engine.id === selectedEngineId) ??
    data.searchEngines.find((engine) => engine.isDefault) ??
    data.searchEngines[0]
  );
}

function cycleActiveEngine(step: 1 | -1): void {
  if (!currentData || currentData.searchEngines.length <= 1) {
    return;
  }

  const engines = sortEngines(currentData.searchEngines);
  const currentIndex = engines.findIndex((engine) => engine.id === selectedEngineId);
  const baseIndex = currentIndex >= 0 ? currentIndex : 0;
  const nextIndex = (baseIndex + step + engines.length) % engines.length;
  const nextEngine = engines[nextIndex];
  if (nextEngine) {
    selectedEngineId = nextEngine.id;
    renderEngineSelect(currentData);
  }
}

function findEngineByKeyword(data: AppData, token: string): SearchEngine | undefined {
  const normalized = token.trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }
  return sortEngines(data.searchEngines).find(
    (engine) => engine.keyword?.toLowerCase() === normalized,
  );
}

function getShortcutToneIndex(seed: string): number {
  let hash = 0;
  for (const ch of seed) {
    hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  }
  return hash % SHORTCUT_TONE_COUNT;
}

function getShortcutMonogram(title: string): string {
  return Array.from(title.trim()).slice(0, 2).join('').toUpperCase();
}

function isEmojiLike(value: string): boolean {
  return /\p{Extended_Pictographic}/u.test(value);
}

function openShortcutUrl(url: string, forceNewTab = false): void {
  const openInNewTab = forceNewTab || Boolean(currentData?.settings.openShortcutsInNewTab);
  if (openInNewTab) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  window.location.href = url;
}

async function reorderShortcutsByDrop(
  sourceId: string,
  targetId: string,
  insertAfter: boolean,
): Promise<void> {
  if (!currentData || !sourceId || !targetId || sourceId === targetId) {
    return;
  }

  const sortedIds = sortShortcuts(currentData.shortcuts).map((item) => item.id);
  const withoutSource = sortedIds.filter((id) => id !== sourceId);
  const targetIndex = withoutSource.indexOf(targetId);
  if (targetIndex < 0) {
    return;
  }

  const insertIndex = insertAfter ? targetIndex + 1 : targetIndex;
  withoutSource.splice(insertIndex, 0, sourceId);

  if (withoutSource.every((id, index) => id === sortedIds[index])) {
    return;
  }

  const response = await sendMessage({
    type: 'shortcut:reorder',
    payload: { orderedIds: withoutSource },
  });
  if (response.ok && response.data) {
    applyData(response.data);
  }
}

function renderMainShortcuts(shortcuts: Shortcut[]): void {
  const grid = document.querySelector<HTMLDivElement>('#shortcutGrid');
  if (!grid) {
    return;
  }

  grid.innerHTML = '';

  if (shortcuts.length === 0) {
    const empty = document.createElement('button');
    empty.type = 'button';
    empty.className = 'shortcut-empty';
    empty.title = '添加快捷方式';
    empty.setAttribute('aria-label', '添加快捷方式');
    empty.appendChild(createIconSvg('plus'));
    empty.addEventListener('click', () => {
      setDrawerOpen(true);
      setShortcutFormState(true, null);
      document.querySelector<HTMLInputElement>('#shortcutTitle')?.focus();
    });
    grid.appendChild(empty);
    return;
  }

  const openInNewTab = Boolean(currentData?.settings.openShortcutsInNewTab);

  for (const [index, item] of sortShortcuts(shortcuts).entries()) {
    const anchor = document.createElement('a');
    anchor.className = 'shortcut-item';
    anchor.href = item.url;
    anchor.title = index < 9 ? `${item.title} (Alt+${index + 1})` : item.title;
    anchor.draggable = true;
    if (openInNewTab) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }

    const badge = document.createElement('span');
    const displayIcon = item.icon?.trim() || getShortcutMonogram(item.title);
    const tone = item.tone ?? getShortcutToneIndex(`${item.title}|${item.url}`);
    badge.className = `badge${isEmojiLike(displayIcon) ? ' is-emoji' : ''}`;
    badge.dataset.tone = String(tone);
    badge.textContent = displayIcon;

    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = item.title;

    anchor.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      openContextMenu(item, event.clientX, event.clientY);
    });

    anchor.addEventListener('dragstart', (event) => {
      draggingShortcutId = item.id;
      anchor.classList.add('is-dragging');
      event.dataTransfer?.setData('text/plain', item.id);
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
      }
    });

    anchor.addEventListener('dragover', (event) => {
      if (!draggingShortcutId || draggingShortcutId === item.id) {
        return;
      }
      event.preventDefault();
      anchor.classList.add('is-drag-over');
    });

    anchor.addEventListener('dragleave', () => {
      anchor.classList.remove('is-drag-over');
    });

    anchor.addEventListener('drop', (event) => {
      event.preventDefault();
      anchor.classList.remove('is-drag-over');
      if (!draggingShortcutId || draggingShortcutId === item.id || !currentData) {
        return;
      }
      const sorted = sortShortcuts(currentData.shortcuts);
      const sourceIndex = sorted.findIndex((entry) => entry.id === draggingShortcutId);
      const targetIndex = sorted.findIndex((entry) => entry.id === item.id);
      void reorderShortcutsByDrop(draggingShortcutId, item.id, sourceIndex < targetIndex);
    });

    anchor.addEventListener('dragend', () => {
      draggingShortcutId = '';
      anchor.classList.remove('is-dragging');
      for (const el of grid.querySelectorAll('.is-drag-over')) {
        el.classList.remove('is-drag-over');
      }
    });

    anchor.append(badge, label);
    grid.appendChild(anchor);
  }
}

function renderEngineSelect(data: AppData): void {
  const menu = document.querySelector<HTMLUListElement>('#engineMenu');
  const label = document.querySelector<HTMLSpanElement>('#engineLabel');
  if (!menu) {
    return;
  }

  const engines = sortEngines(data.searchEngines);
  const fallback = engines.find((engine) => engine.isDefault)?.id ?? engines[0]?.id;
  selectedEngineId = engines.some((engine) => engine.id === selectedEngineId)
    ? selectedEngineId
    : (fallback ?? '');

  menu.innerHTML = '';
  for (const engine of engines) {
    const item = document.createElement('li');
    const option = document.createElement('button');
    option.type = 'button';
    option.className = `engine-option${engine.id === selectedEngineId ? ' active' : ''}`;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', engine.id === selectedEngineId ? 'true' : 'false');

    const check = document.createElement('span');
    check.className = 'check';
    check.appendChild(createIconSvg('check'));

    const text = document.createElement('span');
    text.className = 'engine-option-name';
    text.textContent = engine.name;

    option.append(check, text);
    if (engine.keyword) {
      const kbd = document.createElement('span');
      kbd.className = 'engine-option-kbd';
      kbd.textContent = engine.keyword;
      option.appendChild(kbd);
    }

    option.addEventListener('click', () => {
      selectedEngineId = engine.id;
      if (currentData) {
        renderEngineSelect(currentData);
      }
      setEngineMenuOpen(false);
      document.querySelector<HTMLInputElement>('#queryInput')?.focus();
    });

    item.appendChild(option);
    menu.appendChild(item);
  }

  const active = engines.find((engine) => engine.id === selectedEngineId);
  if (label) {
    label.textContent = active?.name ?? '选择';
  }
}

function createEmptyListItem(label: string, onClick: () => void): HTMLLIElement {
  const empty = document.createElement('li');
  empty.className = 'drawer-empty';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'drawer-empty-btn';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.appendChild(createIconSvg('plus'));
  button.addEventListener('click', onClick);

  empty.appendChild(button);
  return empty;
}

function renderEngineList(engines: SearchEngine[]): void {
  const list = document.querySelector<HTMLUListElement>('#engineList');
  const count = document.querySelector<HTMLSpanElement>('#engineCount');
  if (count) {
    count.textContent = String(engines.length);
  }
  if (!list) {
    return;
  }

  const sorted = sortEngines(engines);
  list.innerHTML = '';

  if (sorted.length === 0) {
    list.appendChild(
      createEmptyListItem('添加搜索引擎', () => {
        setEngineFormState(true, null);
        document.querySelector<HTMLInputElement>('#engineName')?.focus();
      }),
    );
    return;
  }

  for (const engine of sorted) {
    const isEditing = engineFormOpen && editingEngineId === engine.id;
    const item = document.createElement('li');
    item.className = `drawer-item${isEditing ? ' is-editing' : ''}`;

    const meta = document.createElement('main');
    const titleRow = document.createElement('div');
    titleRow.className = 'drawer-item-title-row';

    const title = document.createElement('strong');
    title.textContent = engine.name;
    title.title = engine.name;
    titleRow.appendChild(title);

    if (engine.keyword) {
      const kbd = document.createElement('span');
      kbd.className = 'drawer-item-kbd';
      kbd.textContent = engine.keyword;
      kbd.title = `搜索简写：${engine.keyword}`;
      titleRow.appendChild(kbd);
    }

    const desc = document.createElement('small');
    desc.textContent = engine.searchUrl;
    desc.title = engine.searchUrl;
    meta.append(titleRow, desc);

    const actions = document.createElement('div');
    actions.className = 'drawer-actions';

    const setDefault = createActionButton({
      icon: 'star',
      label: engine.isDefault ? '当前默认引擎' : '设为默认',
      className: `icon-btn-star${engine.isDefault ? ' is-active' : ''}`,
      disabled: engine.isDefault,
      onClick: async () => {
        const response = await sendMessage({
          type: 'search:setDefault',
          payload: { id: engine.id },
        });
        if (response.ok && response.data) {
          applyData(response.data);
        }
      },
    });

    const edit = createActionButton({
      icon: 'edit',
      label: isEditing ? '收起编辑' : '编辑',
      className: isEditing ? 'is-active' : undefined,
      onClick: () => {
        if (isEditing) {
          setEngineFormState(false);
          return;
        }
        setEngineFormState(true, engine);
        document.querySelector<HTMLInputElement>('#engineName')?.focus();
      },
    });

    const remove = createActionButton({
      icon: 'delete',
      label: '删除',
      className: 'icon-btn-danger',
      onClick: async () => {
        const response = await sendMessage({
          type: 'search:remove',
          payload: { id: engine.id },
        });
        if (response.ok && response.data) {
          if (editingEngineId === engine.id) {
            setEngineFormState(false);
          }
          applyData(response.data);
        }
      },
    });

    actions.append(setDefault, edit, remove);
    item.append(meta, actions);
    list.appendChild(item);
  }
}

function clearDrawerDragIndicators(list: HTMLElement): void {
  for (const el of list.querySelectorAll('.is-drag-over-before, .is-drag-over-after')) {
    el.classList.remove('is-drag-over-before', 'is-drag-over-after');
  }
}

function renderShortcutList(shortcuts: Shortcut[]): void {
  const list = document.querySelector<HTMLUListElement>('#shortcutList');
  const count = document.querySelector<HTMLSpanElement>('#shortcutCount');
  if (count) {
    count.textContent = String(shortcuts.length);
  }
  if (!list) {
    return;
  }

  const sorted = sortShortcuts(shortcuts);
  list.innerHTML = '';

  if (sorted.length === 0) {
    list.appendChild(
      createEmptyListItem('添加快捷方式', () => {
        setShortcutFormState(true, null);
        document.querySelector<HTMLInputElement>('#shortcutTitle')?.focus();
      }),
    );
    return;
  }

  for (const [index, shortcut] of sorted.entries()) {
    const isEditing = shortcutFormOpen && editingShortcutId === shortcut.id;
    const item = document.createElement('li');
    item.className = `drawer-item${isEditing ? ' is-editing' : ''}`;
    item.draggable = true;

    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.title = '拖拽排序';
    handle.setAttribute('aria-hidden', 'true');
    handle.appendChild(createIconSvg('grip'));

    const meta = document.createElement('main');
    const titleRow = document.createElement('div');
    titleRow.className = 'drawer-item-title-row';

    if (shortcut.icon) {
      const iconSpan = document.createElement('span');
      iconSpan.className = 'drawer-item-badge';
      iconSpan.textContent = shortcut.icon;
      titleRow.appendChild(iconSpan);
    }

    const title = document.createElement('strong');
    title.textContent = shortcut.title;
    title.title = shortcut.title;
    titleRow.appendChild(title);

    const desc = document.createElement('small');
    desc.textContent = shortcut.url;
    desc.title = shortcut.url;
    meta.append(titleRow, desc);

    const actions = document.createElement('div');
    actions.className = 'drawer-actions';

    const up = createActionButton({
      icon: 'up',
      label: '上移',
      disabled: index === 0,
      onClick: async () => {
        const response = await sendMessage({
          type: 'shortcut:move',
          payload: { id: shortcut.id, direction: 'up' },
        });
        if (response.ok && response.data) {
          applyData(response.data);
        }
      },
    });

    const down = createActionButton({
      icon: 'down',
      label: '下移',
      disabled: index === sorted.length - 1,
      onClick: async () => {
        const response = await sendMessage({
          type: 'shortcut:move',
          payload: { id: shortcut.id, direction: 'down' },
        });
        if (response.ok && response.data) {
          applyData(response.data);
        }
      },
    });

    const edit = createActionButton({
      icon: 'edit',
      label: isEditing ? '收起编辑' : '编辑',
      className: isEditing ? 'is-active' : undefined,
      onClick: () => {
        if (isEditing) {
          setShortcutFormState(false);
          return;
        }
        setShortcutFormState(true, shortcut);
        document.querySelector<HTMLInputElement>('#shortcutTitle')?.focus();
      },
    });

    const remove = createActionButton({
      icon: 'delete',
      label: '删除',
      className: 'icon-btn-danger',
      onClick: async () => {
        const response = await sendMessage({
          type: 'shortcut:remove',
          payload: { id: shortcut.id },
        });
        if (response.ok && response.data) {
          if (editingShortcutId === shortcut.id) {
            setShortcutFormState(false);
          }
          applyData(response.data);
        }
      },
    });

    item.addEventListener('dragstart', (event) => {
      if ((event.target as HTMLElement | null)?.closest('.drawer-actions')) {
        event.preventDefault();
        return;
      }
      draggingShortcutId = shortcut.id;
      item.classList.add('is-dragging');
      event.dataTransfer?.setData('text/plain', shortcut.id);
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
      }
    });

    item.addEventListener('dragover', (event) => {
      if (!draggingShortcutId || draggingShortcutId === shortcut.id) {
        return;
      }
      event.preventDefault();
      const rect = item.getBoundingClientRect();
      const insertAfter = event.clientY > rect.top + rect.height / 2;
      item.classList.toggle('is-drag-over-before', !insertAfter);
      item.classList.toggle('is-drag-over-after', insertAfter);
    });

    item.addEventListener('dragleave', () => {
      item.classList.remove('is-drag-over-before', 'is-drag-over-after');
    });

    item.addEventListener('drop', (event) => {
      event.preventDefault();
      const rect = item.getBoundingClientRect();
      const insertAfter = event.clientY > rect.top + rect.height / 2;
      clearDrawerDragIndicators(list);
      if (!draggingShortcutId || draggingShortcutId === shortcut.id) {
        return;
      }
      void reorderShortcutsByDrop(draggingShortcutId, shortcut.id, insertAfter);
    });

    item.addEventListener('dragend', () => {
      draggingShortcutId = '';
      item.classList.remove('is-dragging');
      clearDrawerDragIndicators(list);
    });

    actions.append(up, down, edit, remove);
    item.append(handle, meta, actions);
    list.appendChild(item);
  }
}

function applyData(data: AppData): void {
  currentData = data;
  applyTheme(data.settings.theme);
  renderNewTabButton(Boolean(data.settings.openShortcutsInNewTab));
  renderEngineSelect(data);
  renderMainShortcuts(data.shortcuts);
  renderEngineList(data.searchEngines);
  renderShortcutList(data.shortcuts);
}

function setConfigStatus(message: string, isError = false): void {
  const status = document.querySelector<HTMLParagraphElement>('#configStatus');
  if (!status) {
    return;
  }

  if (configStatusTimer !== null) {
    window.clearTimeout(configStatusTimer);
    configStatusTimer = null;
  }

  if (!message) {
    status.textContent = '';
    status.classList.remove('error');
    status.hidden = true;
    return;
  }

  status.textContent = message;
  status.classList.toggle('error', isError);
  status.hidden = false;

  if (!isError) {
    configStatusTimer = window.setTimeout(() => {
      status.textContent = '';
      status.hidden = true;
      configStatusTimer = null;
    }, 3500);
  }
}

function exportConfig(): void {
  if (!currentData) {
    return;
  }

  const content = JSON.stringify(currentData, null, 2);
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `pintab-config-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  setConfigStatus('配置已导出');
}

async function importConfig(file: File): Promise<void> {
  try {
    const content = await file.text();
    const imported = JSON.parse(content) as unknown;
    const response = await sendMessage({
      type: 'data:import',
      payload: imported,
    });
    if (!response.ok || !response.data) {
      setConfigStatus(response.message ?? '导入配置失败', true);
      return;
    }

    setEngineFormState(false);
    setShortcutFormState(false);
    document.querySelector<HTMLFormElement>('#engineForm')?.reset();
    document.querySelector<HTMLFormElement>('#shortcutForm')?.reset();
    applyData(response.data);
    setConfigStatus('配置已导入');
  } catch (error) {
    setConfigStatus(error instanceof SyntaxError ? '配置文件不是有效 JSON' : '导入配置失败', true);
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function bindInteractions(): void {
  const openDrawer = document.querySelector<HTMLButtonElement>('#openManageDrawer');
  const closeDrawer = document.querySelector<HTMLButtonElement>('#closeManageDrawer');
  const overlay = document.querySelector<HTMLDivElement>('#manageDrawerOverlay');
  openDrawer?.addEventListener('click', () => setDrawerOpen(true));
  closeDrawer?.addEventListener('click', () => setDrawerOpen(false));
  overlay?.addEventListener('click', () => setDrawerOpen(false));

  const themeToggle = document.querySelector<HTMLButtonElement>('#themeToggle');
  themeToggle?.addEventListener('click', async () => {
    const current = currentData?.settings.theme ?? 'auto';
    const next = nextThemeMode(current);
    applyTheme(next);
    const response = await sendMessage({
      type: 'settings:update',
      payload: { theme: next },
    });
    if (response.ok && response.data) {
      applyData(response.data);
    }
  });

  systemLightQuery.addEventListener('change', () => {
    if ((currentData?.settings.theme ?? 'auto') === 'auto') {
      applyTheme('auto');
    }
  });

  const toggleNewTab = document.querySelector<HTMLButtonElement>('#toggleNewTab');
  toggleNewTab?.addEventListener('click', async () => {
    const next = !currentData?.settings.openShortcutsInNewTab;
    const response = await sendMessage({
      type: 'settings:update',
      payload: { openShortcutsInNewTab: next },
    });
    if (response.ok && response.data) {
      applyData(response.data);
    }
  });

  const exportButton = document.querySelector<HTMLButtonElement>('#exportConfig');
  const importButton = document.querySelector<HTMLButtonElement>('#importConfig');
  const importFile = document.querySelector<HTMLInputElement>('#importConfigFile');
  exportButton?.addEventListener('click', exportConfig);
  importButton?.addEventListener('click', () => importFile?.click());
  importFile?.addEventListener('change', async () => {
    const file = importFile.files?.[0];
    importFile.value = '';
    if (file) {
      if (!window.confirm('导入配置将覆盖当前的搜索引擎和快捷方式，是否继续？')) {
        setConfigStatus('已取消导入');
        return;
      }
      await importConfig(file);
    }
  });

  const contextMenu = document.querySelector<HTMLDivElement>('#shortcutContextMenu');
  contextMenu?.addEventListener('click', async (event) => {
    const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>(
      'button[data-action]',
    );
    const action = button?.dataset.action;
    if (!action || !contextShortcutId || !currentData) {
      return;
    }

    const shortcut = currentData.shortcuts.find((item) => item.id === contextShortcutId);
    closeContextMenu();
    if (!shortcut) {
      return;
    }

    if (action === 'open-tab') {
      window.open(shortcut.url, '_blank', 'noopener,noreferrer');
    } else if (action === 'edit') {
      setDrawerOpen(true);
      setShortcutFormState(true, shortcut);
      document.querySelector<HTMLInputElement>('#shortcutTitle')?.focus();
    } else if (action === 'delete') {
      const response = await sendMessage({
        type: 'shortcut:remove',
        payload: { id: shortcut.id },
      });
      if (response.ok && response.data) {
        applyData(response.data);
      }
    }
  });

  const engineToggle = document.querySelector<HTMLButtonElement>('#engineToggle');
  engineToggle?.addEventListener('click', (event) => {
    event.stopPropagation();
    const open =
      document.querySelector<HTMLElement>('.engine-wrap')?.classList.contains('open') ?? false;
    setEngineMenuOpen(!open);
  });

  document.addEventListener('click', (event) => {
    const target = event.target as Node;
    const wrap = document.querySelector<HTMLElement>('.engine-wrap');
    if (!wrap?.contains(target)) {
      setEngineMenuOpen(false);
    }
    if (contextMenu && !contextMenu.contains(target)) {
      closeContextMenu();
    }
  });

  window.addEventListener('resize', closeContextMenu);
  window.addEventListener('scroll', closeContextMenu, true);
  window.addEventListener('blur', closeContextMenu);

  const searchForm = document.querySelector<HTMLFormElement>('#searchForm');
  const queryInput = document.querySelector<HTMLInputElement>('#queryInput');

  queryInput?.addEventListener('keydown', (event) => {
    if (
      event.key === 'Tab' &&
      !queryInput.value &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      cycleActiveEngine(event.shiftKey ? -1 : 1);
    }
  });

  queryInput?.addEventListener('input', () => {
    if (!currentData) {
      return;
    }
    const match = /^(\S+)\s(.*)$/.exec(queryInput.value);
    if (!match) {
      return;
    }
    const matchedEngine = findEngineByKeyword(currentData, match[1] ?? '');
    if (matchedEngine) {
      selectedEngineId = matchedEngine.id;
      renderEngineSelect(currentData);
      queryInput.value = match[2] ?? '';
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (contextShortcutId) {
        closeContextMenu();
        return;
      }
      if (engineFormOpen || shortcutFormOpen) {
        setEngineFormState(false);
        setShortcutFormState(false);
        return;
      }
      setEngineMenuOpen(false);
      setDrawerOpen(false);
      return;
    }

    if (
      event.key === '/' &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !isDrawerOpen() &&
      !isEditableElement(event.target)
    ) {
      event.preventDefault();
      queryInput?.focus();
      return;
    }

    if (event.altKey && !event.ctrlKey && !event.metaKey && !isDrawerOpen() && currentData) {
      const digitMatch = /^Digit([1-9])$/.exec(event.code);
      if (digitMatch) {
        const index = Number(digitMatch[1]) - 1;
        const shortcut = sortShortcuts(currentData.shortcuts)[index];
        if (shortcut) {
          event.preventDefault();
          openShortcutUrl(shortcut.url, event.shiftKey);
        }
      }
    }
  });

  searchForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!currentData || !queryInput) {
      return;
    }

    let keyword = queryInput.value.trim();
    if (!keyword) {
      return;
    }

    let active = getActiveEngine(currentData);
    const prefixMatch = /^(\S+)\s+(.+)$/.exec(keyword);
    if (prefixMatch) {
      const matched = findEngineByKeyword(currentData, prefixMatch[1] ?? '');
      if (matched) {
        active = matched;
        keyword = (prefixMatch[2] ?? '').trim();
      }
    }

    if (!active || !keyword) {
      return;
    }

    window.location.href = active.searchUrl.replaceAll('{query}', encodeURIComponent(keyword));
  });

  searchForm?.addEventListener('reset', () => {
    requestAnimationFrame(() => {
      queryInput?.focus();
    });
  });

  const toggleEngineForm = document.querySelector<HTMLButtonElement>('#toggleEngineForm');
  toggleEngineForm?.addEventListener('click', () => {
    if (engineFormOpen) {
      setEngineFormState(false);
      return;
    }
    setEngineFormState(true, null);
    document.querySelector<HTMLInputElement>('#engineName')?.focus();
  });

  const engineForm = document.querySelector<HTMLFormElement>('#engineForm');
  const engineUrlInput = document.querySelector<HTMLInputElement>('#engineUrl');
  engineUrlInput?.addEventListener('input', () => {
    engineUrlInput.setCustomValidity('');
  });

  const cancelEngineEdit = document.querySelector<HTMLButtonElement>('#cancelEngineEdit');
  cancelEngineEdit?.addEventListener('click', () => {
    setEngineFormState(false);
    engineForm?.reset();
  });

  engineForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = (document.querySelector<HTMLInputElement>('#engineName')?.value ?? '').trim();
    const keyword = (
      document.querySelector<HTMLInputElement>('#engineKeyword')?.value ?? ''
    ).trim();
    const rawSearchUrl = (engineUrlInput?.value ?? '').trim();
    const searchUrl = normalizeHttpUrl(rawSearchUrl);
    if (!name) {
      return;
    }
    if (!searchUrl || !searchUrl.includes('{query}')) {
      engineUrlInput?.setCustomValidity('搜索 URL 必须有效，并包含 {query} 占位符。');
      engineUrlInput?.reportValidity();
      return;
    }
    if (engineUrlInput) {
      engineUrlInput.setCustomValidity('');
      engineUrlInput.value = searchUrl;
    }

    const response = editingEngineId
      ? await sendMessage({
          type: 'search:update',
          payload: { id: editingEngineId, name, searchUrl, keyword },
        })
      : await sendMessage({ type: 'search:add', payload: { name, searchUrl, keyword } });
    if (response.ok && response.data) {
      setEngineFormState(false);
      applyData(response.data);
      engineForm.reset();
    } else if (editingEngineId) {
      engineUrlInput?.setCustomValidity(response.message ?? '保存搜索引擎失败');
      engineUrlInput?.reportValidity();
    }
  });

  const toggleShortcutForm = document.querySelector<HTMLButtonElement>('#toggleShortcutForm');
  toggleShortcutForm?.addEventListener('click', () => {
    if (shortcutFormOpen) {
      setShortcutFormState(false);
      return;
    }
    setShortcutFormState(true, null);
    document.querySelector<HTMLInputElement>('#shortcutTitle')?.focus();
  });

  const shortcutForm = document.querySelector<HTMLFormElement>('#shortcutForm');
  const shortcutUrlInput = document.querySelector<HTMLInputElement>('#shortcutUrl');
  shortcutUrlInput?.addEventListener('input', () => {
    shortcutUrlInput.setCustomValidity('');
  });

  const cancelShortcutEdit = document.querySelector<HTMLButtonElement>('#cancelShortcutEdit');
  cancelShortcutEdit?.addEventListener('click', () => {
    setShortcutFormState(false);
    shortcutForm?.reset();
  });

  shortcutForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const icon = (document.querySelector<HTMLInputElement>('#shortcutIcon')?.value ?? '').trim();
    const titleInput = document.querySelector<HTMLInputElement>('#shortcutTitle');
    const urlInput = document.querySelector<HTMLInputElement>('#shortcutUrl');
    const title = (titleInput?.value ?? '').trim();
    const rawUrl = (urlInput?.value ?? '').trim();
    const url = normalizeHttpUrl(rawUrl);
    if (!title) {
      return;
    }
    if (!url) {
      urlInput?.setCustomValidity('请输入有效 URL，可省略 https://。');
      urlInput?.reportValidity();
      return;
    }
    if (urlInput) {
      urlInput.setCustomValidity('');
      urlInput.value = url;
    }

    const response = editingShortcutId
      ? await sendMessage({
          type: 'shortcut:update',
          payload: { id: editingShortcutId, title, url, icon, tone: selectedShortcutTone },
        })
      : await sendMessage({
          type: 'shortcut:add',
          payload: { title, url, icon, tone: selectedShortcutTone },
        });
    if (response.ok && response.data) {
      setShortcutFormState(false);
      applyData(response.data);
      shortcutForm.reset();
    } else if (editingShortcutId) {
      urlInput?.setCustomValidity(response.message ?? '保存快捷方式失败');
      urlInput?.reportValidity();
    }
  });
}

async function main(): Promise<void> {
  applyCachedTheme();
  renderThemeButton('auto');
  renderTonePicker();
  bindInteractions();

  const response = await sendMessage({ type: 'data:get' });
  if (!response.ok || !response.data) {
    return;
  }

  applyData(response.data);
  if (!isDrawerOpen()) {
    document.querySelector<HTMLInputElement>('#queryInput')?.focus();
  }
}

main().catch((error) => {
  console.error(error);
});
