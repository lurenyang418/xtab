import { sendMessage } from '../../lib/api';
import type { AppData, SearchEngine, Shortcut } from '../../lib/types';

let currentData: AppData | null = null;

function text(selector: string, value: string): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) {
    return;
  }

  el.textContent = value;
}

function setHint(value: string): void {
  text('#syncState', value);
}

function setDrawerOpen(open: boolean): void {
  document.body.classList.toggle('drawer-open', open);
  const drawer = document.querySelector<HTMLElement>('#engineDrawer');
  const overlay = document.querySelector<HTMLElement>('#engineDrawerOverlay');

  if (drawer) {
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
  }
  if (overlay) {
    overlay.setAttribute('aria-hidden', open ? 'false' : 'true');
  }
}

function renderEngineList(engines: SearchEngine[]): void {
  const list = document.querySelector<HTMLUListElement>('#engineList');
  if (!list) {
    return;
  }

  list.innerHTML = '';
  for (const engine of [...engines].sort((a, b) => a.order - b.order)) {
    const item = document.createElement('li');
    item.className = 'item';

    const meta = document.createElement('main');
    const title = document.createElement('strong');
    title.textContent = engine.name + (engine.isDefault ? ' (默认)' : '');
    const desc = document.createElement('small');
    desc.textContent = engine.searchUrl;
    meta.append(title, desc);

    const actions = document.createElement('div');
    actions.className = 'item-actions';

    if (!engine.isDefault) {
      const setDefault = document.createElement('button');
      setDefault.textContent = '设为默认';
      setDefault.addEventListener('click', async () => {
        const response = await sendMessage({ type: 'search:setDefault', payload: { id: engine.id } });
        if (response.ok && response.data) {
          applyData(response.data);
        }
      });
      actions.appendChild(setDefault);
    }

    const remove = document.createElement('button');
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
  const sorted = [...shortcuts].sort((a, b) => a.order - b.order);

  for (const itemData of sorted) {
    const item = document.createElement('li');
    item.className = 'item';

    const meta = document.createElement('main');
    const title = document.createElement('strong');
    title.textContent = itemData.title;
    const desc = document.createElement('small');
    desc.textContent = itemData.url;
    meta.append(title, desc);

    const actions = document.createElement('div');
    actions.className = 'item-actions';

    const up = document.createElement('button');
    up.textContent = '上移';
    up.addEventListener('click', async () => {
      const response = await sendMessage({ type: 'shortcut:move', payload: { id: itemData.id, direction: 'up' } });
      if (response.ok && response.data) {
        applyData(response.data);
      }
    });

    const down = document.createElement('button');
    down.textContent = '下移';
    down.addEventListener('click', async () => {
      const response = await sendMessage({ type: 'shortcut:move', payload: { id: itemData.id, direction: 'down' } });
      if (response.ok && response.data) {
        applyData(response.data);
      }
    });

    const remove = document.createElement('button');
    remove.textContent = '删除';
    remove.addEventListener('click', async () => {
      const response = await sendMessage({ type: 'shortcut:remove', payload: { id: itemData.id } });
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

  renderEngineList(data.searchEngines);
  renderShortcutList(data.shortcuts);
}

function bindEvents(): void {
  const openEngineDrawer = document.querySelector<HTMLButtonElement>('#openEngineDrawer');
  openEngineDrawer?.addEventListener('click', () => setDrawerOpen(true));

  const closeEngineDrawer = document.querySelector<HTMLButtonElement>('#closeEngineDrawer');
  closeEngineDrawer?.addEventListener('click', () => setDrawerOpen(false));

  const drawerOverlay = document.querySelector<HTMLDivElement>('#engineDrawerOverlay');
  drawerOverlay?.addEventListener('click', () => setDrawerOpen(false));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setDrawerOpen(false);
    }
  });

  const engineForm = document.querySelector<HTMLFormElement>('#engineForm');
  engineForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = (document.querySelector<HTMLInputElement>('#engineName')?.value ?? '').trim();
    const searchUrl = (document.querySelector<HTMLInputElement>('#engineUrl')?.value ?? '').trim();

    if (!name || !searchUrl || !searchUrl.includes('{query}')) {
      setHint('搜索引擎 URL 必须包含 {query} 占位符。');
      return;
    }

    const response = await sendMessage({ type: 'search:add', payload: { name, searchUrl } });
    if (response.ok && response.data) {
      applyData(response.data);
      engineForm.reset();
    } else {
      setHint(response.message ?? '添加搜索引擎失败');
    }
  });

  const shortcutForm = document.querySelector<HTMLFormElement>('#shortcutForm');
  shortcutForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = (document.querySelector<HTMLInputElement>('#shortcutTitle')?.value ?? '').trim();
    const url = (document.querySelector<HTMLInputElement>('#shortcutUrl')?.value ?? '').trim();

    if (!title || !url) {
      setHint('请填写快捷方式标题和 URL。');
      return;
    }

    const response = await sendMessage({ type: 'shortcut:add', payload: { title, url } });
    if (response.ok && response.data) {
      applyData(response.data);
      shortcutForm.reset();
    } else {
      setHint(response.message ?? '添加快捷方式失败');
    }
  });
}

async function main(): Promise<void> {
  bindEvents();
  const response = await sendMessage({ type: 'data:get' });
  if (response.ok && response.data) {
    applyData(response.data);
  } else {
    setHint(response.message ?? '加载数据失败');
  }
}

main().catch((error) => {
  setHint(error instanceof Error ? error.message : 'Unexpected error');
});
