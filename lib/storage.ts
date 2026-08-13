import {
  DEFAULT_DATA,
  STORAGE_KEY,
  type AppData,
  type SearchEngine,
  type Shortcut,
  type ThemeMode,
} from './types';

const storage = browser.storage.local;

function nowIso(): string {
  return new Date().toISOString();
}

function cloneDefaults(): AppData {
  return structuredClone(DEFAULT_DATA);
}

function sortByOrder<T extends { order: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.order - b.order);
}

function normalizeData(input: Partial<AppData> | undefined): AppData {
  const merged: AppData = {
    ...cloneDefaults(),
    ...input,
    settings: {
      ...cloneDefaults().settings,
      ...input?.settings,
    },
    searchEngines: sortByOrder(input?.searchEngines ?? cloneDefaults().searchEngines),
    shortcuts: sortByOrder(input?.shortcuts ?? cloneDefaults().shortcuts),
  };

  if (!merged.searchEngines.some((engine) => engine.isDefault) && merged.searchEngines.length > 0) {
    merged.searchEngines[0]!.isDefault = true;
  }

  return merged;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'auto';
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidOrder(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

function parseImportedData(input: unknown): Partial<AppData> {
  if (!isRecord(input)) {
    throw new Error('配置文件格式无效');
  }

  if (input.schemaVersion !== undefined && input.schemaVersion !== DEFAULT_DATA.schemaVersion) {
    throw new Error('配置文件版本不受支持');
  }

  const engines = input.searchEngines;
  const shortcuts = input.shortcuts;
  const settings = input.settings;

  if (!Array.isArray(engines) || !Array.isArray(shortcuts) || !isRecord(settings)) {
    throw new Error('配置文件缺少必要字段');
  }

  const importedEngines: SearchEngine[] = engines.map((engine) => {
    if (
      !isRecord(engine) ||
      typeof engine.id !== 'string' ||
      typeof engine.name !== 'string' ||
      typeof engine.searchUrl !== 'string' ||
      typeof engine.isDefault !== 'boolean' ||
      typeof engine.order !== 'number'
    ) {
      throw new Error('配置文件中的搜索引擎格式无效');
    }
    if (!engine.id.trim() || !engine.name.trim()) {
      throw new Error('配置文件中的搜索引擎名称或 ID 无效');
    }
    if (!engine.searchUrl.includes('{query}') || !isHttpUrl(engine.searchUrl)) {
      throw new Error('搜索引擎 URL 必须是 HTTP/HTTPS 地址，并包含 {query}');
    }
    if (!isValidOrder(engine.order)) {
      throw new Error('配置文件中的搜索引擎排序无效');
    }
    return {
      id: engine.id,
      name: engine.name,
      searchUrl: engine.searchUrl,
      isDefault: engine.isDefault,
      order: engine.order,
    };
  });

  const importedShortcuts: Shortcut[] = shortcuts.map((shortcut) => {
    if (
      !isRecord(shortcut) ||
      typeof shortcut.id !== 'string' ||
      typeof shortcut.title !== 'string' ||
      typeof shortcut.url !== 'string' ||
      typeof shortcut.order !== 'number'
    ) {
      throw new Error('配置文件中的快捷方式格式无效');
    }
    if (!shortcut.id.trim() || !shortcut.title.trim() || !isHttpUrl(shortcut.url)) {
      throw new Error('配置文件中的快捷方式 URL 无效');
    }
    if (!isValidOrder(shortcut.order)) {
      throw new Error('配置文件中的快捷方式排序无效');
    }
    return {
      id: shortcut.id,
      title: shortcut.title,
      url: shortcut.url,
      order: shortcut.order,
    };
  });

  const engineIds = new Set(importedEngines.map((engine) => engine.id));
  if (engineIds.size !== importedEngines.length) {
    throw new Error('配置文件中的搜索引擎 ID 不能重复');
  }

  const shortcutIds = new Set(importedShortcuts.map((shortcut) => shortcut.id));
  if (shortcutIds.size !== importedShortcuts.length) {
    throw new Error('配置文件中的快捷方式 ID 不能重复');
  }

  if (importedEngines.filter((engine) => engine.isDefault).length > 1) {
    throw new Error('配置文件只能设置一个默认搜索引擎');
  }

  if (!isThemeMode(settings.theme)) {
    throw new Error('配置文件中的主题设置无效');
  }

  return {
    schemaVersion: DEFAULT_DATA.schemaVersion,
    searchEngines: importedEngines,
    shortcuts: importedShortcuts,
    settings: { theme: settings.theme },
  };
}

export async function getData(): Promise<AppData> {
  const raw = await storage.get(STORAGE_KEY);
  const existing = raw[STORAGE_KEY] as Partial<AppData> | undefined;
  const data = normalizeData(existing);

  if (!existing) {
    await setData(data);
  }

  return data;
}

export async function setData(data: AppData): Promise<void> {
  data.updatedAt = nowIso();
  await storage.set({ [STORAGE_KEY]: data });
}

export async function importData(input: unknown): Promise<AppData> {
  const data = normalizeData(parseImportedData(input));
  await setData(data);
  return data;
}

export async function updateData(mutator: (current: AppData) => AppData): Promise<AppData> {
  const current = await getData();
  const next = normalizeData(mutator(current));
  await setData(next);
  return next;
}

export async function addSearchEngine(
  payload: Omit<SearchEngine, 'id' | 'order' | 'isDefault'>,
): Promise<AppData> {
  return updateData((current) => {
    const id = `engine-${crypto.randomUUID()}`;
    const order = current.searchEngines.length;
    const item: SearchEngine = {
      id,
      name: payload.name,
      searchUrl: payload.searchUrl,
      order,
      isDefault: false,
    };

    return {
      ...current,
      searchEngines: [...current.searchEngines, item],
    };
  });
}

export async function updateSearchEngine(
  payload: Pick<SearchEngine, 'id' | 'name' | 'searchUrl'>,
): Promise<AppData> {
  return updateData((current) => {
    if (!current.searchEngines.some((engine) => engine.id === payload.id)) {
      throw new Error('搜索引擎不存在');
    }

    return {
      ...current,
      searchEngines: current.searchEngines.map((engine) =>
        engine.id === payload.id
          ? { ...engine, name: payload.name, searchUrl: payload.searchUrl }
          : engine,
      ),
    };
  });
}

export async function removeSearchEngine(id: string): Promise<AppData> {
  return updateData((current) => {
    const searchEngines = current.searchEngines
      .filter((engine) => engine.id !== id)
      .map((engine, index) => ({ ...engine, order: index }));

    if (!searchEngines.some((engine) => engine.isDefault) && searchEngines.length > 0) {
      searchEngines[0]!.isDefault = true;
    }

    return {
      ...current,
      searchEngines,
    };
  });
}

export async function setDefaultSearchEngine(id: string): Promise<AppData> {
  return updateData((current) => ({
    ...current,
    searchEngines: current.searchEngines.map((engine) => ({
      ...engine,
      isDefault: engine.id === id,
    })),
  }));
}

export async function addShortcut(payload: Omit<Shortcut, 'id' | 'order'>): Promise<AppData> {
  return updateData((current) => {
    const item: Shortcut = {
      id: `shortcut-${crypto.randomUUID()}`,
      title: payload.title,
      url: payload.url,
      order: current.shortcuts.length,
    };

    return {
      ...current,
      shortcuts: [...current.shortcuts, item],
    };
  });
}

export async function updateShortcut(
  payload: Pick<Shortcut, 'id' | 'title' | 'url'>,
): Promise<AppData> {
  return updateData((current) => {
    if (!current.shortcuts.some((item) => item.id === payload.id)) {
      throw new Error('快捷方式不存在');
    }

    return {
      ...current,
      shortcuts: current.shortcuts.map((item) =>
        item.id === payload.id ? { ...item, title: payload.title, url: payload.url } : item,
      ),
    };
  });
}

export async function removeShortcut(id: string): Promise<AppData> {
  return updateData((current) => ({
    ...current,
    shortcuts: current.shortcuts
      .filter((item) => item.id !== id)
      .map((item, index) => ({ ...item, order: index })),
  }));
}

export async function moveShortcut(id: string, direction: 'up' | 'down'): Promise<AppData> {
  return updateData((current) => {
    const list = sortByOrder(current.shortcuts);
    const index = list.findIndex((item) => item.id === id);
    if (index < 0) {
      return current;
    }

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) {
      return current;
    }

    const swapped = [...list];
    [swapped[index]!, swapped[targetIndex]!] = [swapped[targetIndex]!, swapped[index]!];

    return {
      ...current,
      shortcuts: swapped.map((item, order) => ({ ...item, order })),
    };
  });
}
