import { sendMessage } from '../../lib/api';
import type { AppData, SearchEngine, Shortcut } from '../../lib/types';

const SVG_NS = 'http://www.w3.org/2000/svg';

type IconKind = 'star' | 'edit' | 'delete' | 'up' | 'down' | 'plus' | 'check';

const SHORTCUT_TONE_COUNT = 8;

let currentData: AppData | null = null;
let selectedEngineId = '';
let editingEngineId = '';
let editingShortcutId = '';
let engineFormOpen = false;
let shortcutFormOpen = false;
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

function setDrawerOpen(open: boolean): void {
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

function setEngineFormState(open: boolean, engine: SearchEngine | null = null): void {
  if (open && shortcutFormOpen) {
    setShortcutFormState(false);
  }
  engineFormOpen = open;
  editingEngineId = open ? (engine?.id ?? '') : '';

  const nameInput = document.querySelector<HTMLInputElement>('#engineName');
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

  for (const item of sortShortcuts(shortcuts)) {
    const anchor = document.createElement('a');
    anchor.className = 'shortcut-item';
    anchor.href = item.url;
    anchor.title = item.title;

    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.dataset.tone = String(getShortcutToneIndex(`${item.title}|${item.url}`));
    badge.textContent = getShortcutMonogram(item.title);

    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = item.title;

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
    text.textContent = engine.name;

    option.append(check, text);
    option.addEventListener('click', () => {
      selectedEngineId = engine.id;
      if (currentData) {
        renderEngineSelect(currentData);
      }
      setEngineMenuOpen(false);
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
    const title = document.createElement('strong');
    title.textContent = engine.name;
    title.title = engine.name;
    const desc = document.createElement('small');
    desc.textContent = engine.searchUrl;
    desc.title = engine.searchUrl;
    meta.append(title, desc);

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

    const meta = document.createElement('main');
    const title = document.createElement('strong');
    title.textContent = shortcut.title;
    title.title = shortcut.title;
    const desc = document.createElement('small');
    desc.textContent = shortcut.url;
    desc.title = shortcut.url;
    meta.append(title, desc);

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

    actions.append(up, down, edit, remove);
    item.append(meta, actions);
    list.appendChild(item);
  }
}

function applyData(data: AppData): void {
  currentData = data;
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

function bindInteractions(): void {
  const openDrawer = document.querySelector<HTMLButtonElement>('#openManageDrawer');
  const closeDrawer = document.querySelector<HTMLButtonElement>('#closeManageDrawer');
  const overlay = document.querySelector<HTMLDivElement>('#manageDrawerOverlay');
  openDrawer?.addEventListener('click', () => setDrawerOpen(true));
  closeDrawer?.addEventListener('click', () => setDrawerOpen(false));
  overlay?.addEventListener('click', () => setDrawerOpen(false));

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
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (engineFormOpen || shortcutFormOpen) {
        setEngineFormState(false);
        setShortcutFormState(false);
        return;
      }
      setEngineMenuOpen(false);
      setDrawerOpen(false);
    }
  });

  const searchForm = document.querySelector<HTMLFormElement>('#searchForm');
  const queryInput = document.querySelector<HTMLInputElement>('#queryInput');
  searchForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!currentData || !queryInput) {
      return;
    }

    const keyword = queryInput.value.trim();
    if (!keyword) {
      return;
    }

    const active = getActiveEngine(currentData);
    if (!active) {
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
          payload: { id: editingEngineId, name, searchUrl },
        })
      : await sendMessage({ type: 'search:add', payload: { name, searchUrl } });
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
          payload: { id: editingShortcutId, title, url },
        })
      : await sendMessage({ type: 'shortcut:add', payload: { title, url } });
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
  bindInteractions();
  const response = await sendMessage({ type: 'data:get' });
  if (!response.ok || !response.data) {
    return;
  }

  applyData(response.data);
}

main().catch((error) => {
  console.error(error);
});
