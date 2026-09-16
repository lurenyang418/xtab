import { sendMessage } from '../../lib/api';
import type { AppData, SearchEngine, Shortcut } from '../../lib/types';

let currentData: AppData | null = null;
let selectedEngineId = '';
let editingEngineId = '';
let editingShortcutId = '';

function sortEngines(list: SearchEngine[]): SearchEngine[] {
  return [...list].sort((a, b) => a.order - b.order);
}

function sortShortcuts(list: Shortcut[]): Shortcut[] {
  return [...list].sort((a, b) => a.order - b.order);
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
}

function setEngineMenuOpen(open: boolean): void {
  const wrap = document.querySelector<HTMLElement>('.engine-wrap');
  const toggle = document.querySelector<HTMLButtonElement>('#engineToggle');
  wrap?.classList.toggle('open', open);
  toggle?.setAttribute('aria-expanded', open ? 'true' : 'false');
}

function setEngineEdit(engine: SearchEngine | null): void {
  editingEngineId = engine?.id ?? '';

  const nameInput = document.querySelector<HTMLInputElement>('#engineName');
  const urlInput = document.querySelector<HTMLInputElement>('#engineUrl');
  const form = document.querySelector<HTMLFormElement>('#engineForm');
  const submit = document.querySelector<HTMLButtonElement>('#engineForm button[type="submit"]');
  const cancel = document.querySelector<HTMLButtonElement>('#cancelEngineEdit');

  form?.classList.toggle('editing', Boolean(engine));
  if (nameInput) {
    nameInput.value = engine?.name ?? '';
  }
  if (urlInput) {
    urlInput.value = engine?.searchUrl ?? '';
  }
  if (submit) {
    submit.textContent = engine ? '保存修改' : '添加引擎';
  }
  if (cancel) {
    cancel.hidden = !engine;
  }
}

function setShortcutEdit(shortcut: Shortcut | null): void {
  editingShortcutId = shortcut?.id ?? '';

  const titleInput = document.querySelector<HTMLInputElement>('#shortcutTitle');
  const urlInput = document.querySelector<HTMLInputElement>('#shortcutUrl');
  const form = document.querySelector<HTMLFormElement>('#shortcutForm');
  const submit = document.querySelector<HTMLButtonElement>('#shortcutForm button[type="submit"]');
  const cancel = document.querySelector<HTMLButtonElement>('#cancelShortcutEdit');

  form?.classList.toggle('editing', Boolean(shortcut));
  if (titleInput) {
    titleInput.value = shortcut?.title ?? '';
  }
  if (urlInput) {
    urlInput.value = shortcut?.url ?? '';
  }
  if (submit) {
    submit.textContent = shortcut ? '保存修改' : '添加快捷方式';
  }
  if (cancel) {
    cancel.hidden = !shortcut;
  }
}

function getActiveEngine(data: AppData): SearchEngine | undefined {
  return (
    data.searchEngines.find((engine) => engine.id === selectedEngineId) ??
    data.searchEngines.find((engine) => engine.isDefault) ??
    data.searchEngines[0]
  );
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
    empty.textContent = '添加快捷方式';
    empty.addEventListener('click', () => {
      setDrawerOpen(true);
      setShortcutEdit(null);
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
    badge.textContent = item.title.slice(0, 2).toUpperCase();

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
    check.textContent = '✓';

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

function renderEngineList(engines: SearchEngine[]): void {
  const list = document.querySelector<HTMLUListElement>('#engineList');
  if (!list) {
    return;
  }

  list.innerHTML = '';
  for (const engine of sortEngines(engines)) {
    const item = document.createElement('li');
    item.className = 'drawer-item';

    const meta = document.createElement('main');
    const title = document.createElement('strong');
    title.textContent = engine.name + (engine.isDefault ? ' (默认)' : '');
    const desc = document.createElement('small');
    desc.textContent = engine.searchUrl;
    meta.append(title, desc);

    const actions = document.createElement('div');
    actions.className = 'drawer-actions';

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = '编辑';
    edit.addEventListener('click', () => {
      setEngineEdit(engine);
      document.querySelector<HTMLInputElement>('#engineName')?.focus();
    });
    actions.appendChild(edit);

    if (!engine.isDefault) {
      const setDefault = document.createElement('button');
      setDefault.type = 'button';
      setDefault.textContent = '设默认';
      setDefault.addEventListener('click', async () => {
        const response = await sendMessage({
          type: 'search:setDefault',
          payload: { id: engine.id },
        });
        if (response.ok && response.data) {
          applyData(response.data);
        }
      });
      actions.appendChild(setDefault);
    }

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '删除';
    remove.addEventListener('click', async () => {
      const response = await sendMessage({
        type: 'search:remove',
        payload: { id: engine.id },
      });
      if (response.ok && response.data) {
        if (editingEngineId === engine.id) {
          setEngineEdit(null);
        }
        applyData(response.data);
      }
    });
    actions.appendChild(remove);

    item.append(meta, actions);
    list.appendChild(item);
  }
}

function renderShortcutList(shortcuts: Shortcut[]): void {
  const list = document.querySelector<HTMLUListElement>('#shortcutList');
  if (!list) {
    return;
  }

  list.innerHTML = '';
  for (const shortcut of sortShortcuts(shortcuts)) {
    const item = document.createElement('li');
    item.className = 'drawer-item';

    const meta = document.createElement('main');
    const title = document.createElement('strong');
    title.textContent = shortcut.title;
    const desc = document.createElement('small');
    desc.textContent = shortcut.url;
    meta.append(title, desc);

    const actions = document.createElement('div');
    actions.className = 'drawer-actions';

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = '编辑';
    edit.addEventListener('click', () => {
      setShortcutEdit(shortcut);
      document.querySelector<HTMLInputElement>('#shortcutTitle')?.focus();
    });

    const up = document.createElement('button');
    up.type = 'button';
    up.textContent = '上移';
    up.addEventListener('click', async () => {
      const response = await sendMessage({
        type: 'shortcut:move',
        payload: { id: shortcut.id, direction: 'up' },
      });
      if (response.ok && response.data) {
        applyData(response.data);
      }
    });

    const down = document.createElement('button');
    down.type = 'button';
    down.textContent = '下移';
    down.addEventListener('click', async () => {
      const response = await sendMessage({
        type: 'shortcut:move',
        payload: { id: shortcut.id, direction: 'down' },
      });
      if (response.ok && response.data) {
        applyData(response.data);
      }
    });

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '删除';
    remove.addEventListener('click', async () => {
      const response = await sendMessage({
        type: 'shortcut:remove',
        payload: { id: shortcut.id },
      });
      if (response.ok && response.data) {
        if (editingShortcutId === shortcut.id) {
          setShortcutEdit(null);
        }
        applyData(response.data);
      }
    });

    actions.append(edit, up, down, remove);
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
  if (status) {
    status.textContent = message;
    status.classList.toggle('error', isError);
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

    setEngineEdit(null);
    setShortcutEdit(null);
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

  const engineForm = document.querySelector<HTMLFormElement>('#engineForm');
  const engineUrlInput = document.querySelector<HTMLInputElement>('#engineUrl');
  engineUrlInput?.addEventListener('input', () => {
    engineUrlInput.setCustomValidity('');
  });

  const cancelEngineEdit = document.querySelector<HTMLButtonElement>('#cancelEngineEdit');
  cancelEngineEdit?.addEventListener('click', () => {
    setEngineEdit(null);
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
      setEngineEdit(null);
      applyData(response.data);
      engineForm.reset();
    } else if (editingEngineId) {
      engineUrlInput?.setCustomValidity(response.message ?? '保存搜索引擎失败');
      engineUrlInput?.reportValidity();
    }
  });

  const shortcutForm = document.querySelector<HTMLFormElement>('#shortcutForm');
  const shortcutUrlInput = document.querySelector<HTMLInputElement>('#shortcutUrl');
  shortcutUrlInput?.addEventListener('input', () => {
    shortcutUrlInput.setCustomValidity('');
  });

  const cancelShortcutEdit = document.querySelector<HTMLButtonElement>('#cancelShortcutEdit');
  cancelShortcutEdit?.addEventListener('click', () => {
    setShortcutEdit(null);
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
      setShortcutEdit(null);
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
