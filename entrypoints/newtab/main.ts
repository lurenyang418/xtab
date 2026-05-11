import { sendMessage } from '../../lib/api';
import type { AppData, SearchEngine, Shortcut } from '../../lib/types';

let currentData: AppData | null = null;
let selectedEngineId = '';

function sortEngines(list: SearchEngine[]): SearchEngine[] {
  return [...list].sort((a, b) => a.order - b.order);
}

function sortShortcuts(list: Shortcut[]): Shortcut[] {
  return [...list].sort((a, b) => a.order - b.order);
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

function getActiveEngine(data: AppData): SearchEngine | undefined {
  return data.searchEngines.find((engine) => engine.id === selectedEngineId)
    ?? data.searchEngines.find((engine) => engine.isDefault)
    ?? data.searchEngines[0];
}

function renderMainShortcuts(shortcuts: Shortcut[]): void {
  const grid = document.querySelector<HTMLDivElement>('#shortcutGrid');
  if (!grid) {
    return;
  }

  grid.innerHTML = '';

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
  selectedEngineId = engines.some((engine) => engine.id === selectedEngineId) ? selectedEngineId : (fallback ?? '');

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

    if (!engine.isDefault) {
      const setDefault = document.createElement('button');
      setDefault.type = 'button';
      setDefault.textContent = '设默认';
      setDefault.addEventListener('click', async () => {
        const response = await sendMessage({ type: 'search:setDefault', payload: { id: engine.id } });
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
      const response = await sendMessage({ type: 'search:remove', payload: { id: engine.id } });
      if (response.ok && response.data) {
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

    const up = document.createElement('button');
    up.type = 'button';
    up.textContent = '上移';
    up.addEventListener('click', async () => {
      const response = await sendMessage({ type: 'shortcut:move', payload: { id: shortcut.id, direction: 'up' } });
      if (response.ok && response.data) {
        applyData(response.data);
      }
    });

    const down = document.createElement('button');
    down.type = 'button';
    down.textContent = '下移';
    down.addEventListener('click', async () => {
      const response = await sendMessage({ type: 'shortcut:move', payload: { id: shortcut.id, direction: 'down' } });
      if (response.ok && response.data) {
        applyData(response.data);
      }
    });

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '删除';
    remove.addEventListener('click', async () => {
      const response = await sendMessage({ type: 'shortcut:remove', payload: { id: shortcut.id } });
      if (response.ok && response.data) {
        applyData(response.data);
      }
    });

    actions.append(up, down, remove);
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

function bindInteractions(): void {
  const openDrawer = document.querySelector<HTMLButtonElement>('#openManageDrawer');
  const closeDrawer = document.querySelector<HTMLButtonElement>('#closeManageDrawer');
  const overlay = document.querySelector<HTMLDivElement>('#manageDrawerOverlay');
  openDrawer?.addEventListener('click', () => setDrawerOpen(true));
  closeDrawer?.addEventListener('click', () => setDrawerOpen(false));
  overlay?.addEventListener('click', () => setDrawerOpen(false));

  const engineToggle = document.querySelector<HTMLButtonElement>('#engineToggle');
  engineToggle?.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = document.querySelector<HTMLElement>('.engine-wrap')?.classList.contains('open') ?? false;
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

    window.location.href = active.searchUrl.replace('{query}', encodeURIComponent(keyword));
  });

  searchForm?.addEventListener('reset', () => {
    requestAnimationFrame(() => {
      queryInput?.focus();
    });
  });

  const engineForm = document.querySelector<HTMLFormElement>('#engineForm');
  engineForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = (document.querySelector<HTMLInputElement>('#engineName')?.value ?? '').trim();
    const searchUrl = (document.querySelector<HTMLInputElement>('#engineUrl')?.value ?? '').trim();
    if (!name || !searchUrl || !searchUrl.includes('{query}')) {
      return;
    }

    const response = await sendMessage({ type: 'search:add', payload: { name, searchUrl } });
    if (response.ok && response.data) {
      applyData(response.data);
      engineForm.reset();
    }
  });

  const shortcutForm = document.querySelector<HTMLFormElement>('#shortcutForm');
  shortcutForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = (document.querySelector<HTMLInputElement>('#shortcutTitle')?.value ?? '').trim();
    const url = (document.querySelector<HTMLInputElement>('#shortcutUrl')?.value ?? '').trim();
    if (!title || !url) {
      return;
    }

    const response = await sendMessage({ type: 'shortcut:add', payload: { title, url } });
    if (response.ok && response.data) {
      applyData(response.data);
      shortcutForm.reset();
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
