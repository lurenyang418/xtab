import { DEFAULT_DATA, STORAGE_KEY, type AppData, type SearchEngine, type Shortcut } from './types';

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
      ...(input?.settings ?? {}),
    },
    searchEngines: sortByOrder(input?.searchEngines ?? cloneDefaults().searchEngines),
    shortcuts: sortByOrder(input?.shortcuts ?? cloneDefaults().shortcuts),
  };

  if (!merged.searchEngines.some((engine) => engine.isDefault) && merged.searchEngines.length > 0) {
    merged.searchEngines[0].isDefault = true;
  }

  return merged;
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

export async function updateData(mutator: (current: AppData) => AppData): Promise<AppData> {
  const current = await getData();
  const next = normalizeData(mutator(current));
  await setData(next);
  return next;
}

export async function addSearchEngine(payload: Omit<SearchEngine, 'id' | 'order' | 'isDefault'>): Promise<AppData> {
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

export async function updateSearchEngine(payload: Pick<SearchEngine, 'id' | 'name' | 'searchUrl'>): Promise<AppData> {
  return updateData((current) => {
    if (!current.searchEngines.some((engine) => engine.id === payload.id)) {
      throw new Error('搜索引擎不存在');
    }

    return {
      ...current,
      searchEngines: current.searchEngines.map((engine) => (
        engine.id === payload.id
          ? { ...engine, name: payload.name, searchUrl: payload.searchUrl }
          : engine
      )),
    };
  });
}

export async function removeSearchEngine(id: string): Promise<AppData> {
  return updateData((current) => {
    const searchEngines = current.searchEngines
      .filter((engine) => engine.id !== id)
      .map((engine, index) => ({ ...engine, order: index }));

    if (!searchEngines.some((engine) => engine.isDefault) && searchEngines.length > 0) {
      searchEngines[0].isDefault = true;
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

export async function updateShortcut(payload: Pick<Shortcut, 'id' | 'title' | 'url'>): Promise<AppData> {
  return updateData((current) => {
    if (!current.shortcuts.some((item) => item.id === payload.id)) {
      throw new Error('快捷方式不存在');
    }

    return {
      ...current,
      shortcuts: current.shortcuts.map((item) => (
        item.id === payload.id
          ? { ...item, title: payload.title, url: payload.url }
          : item
      )),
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
    [swapped[index], swapped[targetIndex]] = [swapped[targetIndex], swapped[index]];

    return {
      ...current,
      shortcuts: swapped.map((item, order) => ({ ...item, order })),
    };
  });
}
