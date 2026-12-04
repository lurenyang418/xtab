import {
  DEFAULT_AI_WEB_URL,
  DEFAULT_DATA,
  SHORTCUT_TONE_COUNT,
  STORAGE_KEY,
  type AiApiConfig,
  type AiMode,
  type AppData,
  type PromptTemplate,
  type SearchEngine,
  type Shortcut,
  type ThemeMode,
  type UserSettings,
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'auto';
}

function isAiMode(value: unknown): value is AiMode {
  return value === 'web' || value === 'api';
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

function normalizeKeyword(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const cleaned = value.trim().toLowerCase().replace(/\s+/g, '');
  return cleaned ? cleaned.slice(0, 12) : undefined;
}

function normalizeIcon(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const cleaned = value.trim();
  if (!cleaned) {
    return undefined;
  }
  return Array.from(cleaned).slice(0, 2).join('');
}

function normalizeTone(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return undefined;
  }
  return value >= 0 && value < SHORTCUT_TONE_COUNT ? value : undefined;
}

function normalizeAiApi(value: unknown): AiApiConfig | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const baseUrl = typeof value.baseUrl === 'string' ? value.baseUrl.trim().replace(/\/+$/, '') : '';
  const apiKey = typeof value.apiKey === 'string' ? value.apiKey.trim() : '';
  const model = typeof value.model === 'string' ? value.model.trim() : '';

  if (!baseUrl && !model && !apiKey) {
    return undefined;
  }
  if (!baseUrl || !isHttpUrl(baseUrl)) {
    throw new Error('AI API Base URL 必须是有效的 HTTP/HTTPS 地址');
  }
  if (!model) {
    throw new Error('请填写 AI 模型名称');
  }

  return { baseUrl, apiKey, model };
}

function normalizeData(input: Partial<AppData> | undefined): AppData {
  const defaults = cloneDefaults();
  const merged: AppData = {
    ...defaults,
    ...input,
    settings: {
      ...defaults.settings,
      ...input?.settings,
    },
    searchEngines: sortByOrder(input?.searchEngines ?? defaults.searchEngines),
    shortcuts: sortByOrder(input?.shortcuts ?? defaults.shortcuts),
    prompts: sortByOrder(input?.prompts ?? defaults.prompts),
  };

  if (!merged.settings.aiWebUrl) {
    merged.settings.aiWebUrl = DEFAULT_AI_WEB_URL;
  }

  if (!isAiMode(input?.settings?.aiMode)) {
    merged.settings.aiMode =
      merged.settings.aiApi?.baseUrl && merged.settings.aiApi.model ? 'api' : 'web';
  }

  if (!merged.searchEngines.some((engine) => engine.isDefault) && merged.searchEngines.length > 0) {
    merged.searchEngines[0]!.isDefault = true;
  }

  return merged;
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
  const prompts = input.prompts;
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
    if (engine.keyword !== undefined && typeof engine.keyword !== 'string') {
      throw new Error('配置文件中的搜索引擎简写无效');
    }
    const keyword = normalizeKeyword(engine.keyword);
    return {
      id: engine.id,
      name: engine.name,
      searchUrl: engine.searchUrl,
      ...(keyword ? { keyword } : {}),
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
    if (shortcut.icon !== undefined && typeof shortcut.icon !== 'string') {
      throw new Error('配置文件中的快捷方式图标无效');
    }
    if (shortcut.tone !== undefined && normalizeTone(shortcut.tone) === undefined) {
      throw new Error('配置文件中的快捷方式配色无效');
    }
    const icon = normalizeIcon(shortcut.icon);
    const tone = normalizeTone(shortcut.tone);
    return {
      id: shortcut.id,
      title: shortcut.title,
      url: shortcut.url,
      ...(icon ? { icon } : {}),
      ...(tone !== undefined ? { tone } : {}),
      order: shortcut.order,
    };
  });

  let importedPrompts: PromptTemplate[] | undefined;
  if (prompts !== undefined) {
    if (!Array.isArray(prompts)) {
      throw new Error('配置文件中的 Prompt 模板格式无效');
    }
    importedPrompts = prompts.map((prompt) => {
      if (
        !isRecord(prompt) ||
        typeof prompt.id !== 'string' ||
        typeof prompt.keyword !== 'string' ||
        typeof prompt.name !== 'string' ||
        typeof prompt.template !== 'string' ||
        typeof prompt.order !== 'number'
      ) {
        throw new Error('配置文件中的 Prompt 模板格式无效');
      }
      const keyword = normalizeKeyword(prompt.keyword);
      if (!prompt.id.trim() || !keyword || !prompt.name.trim() || !prompt.template.trim()) {
        throw new Error('配置文件中的 Prompt 模板字段不完整');
      }
      if (!isValidOrder(prompt.order)) {
        throw new Error('配置文件中的 Prompt 模板排序无效');
      }
      return {
        id: prompt.id,
        keyword,
        name: prompt.name.trim(),
        template: prompt.template.trim(),
        order: prompt.order,
      };
    });

    const promptIds = new Set(importedPrompts.map((prompt) => prompt.id));
    if (promptIds.size !== importedPrompts.length) {
      throw new Error('配置文件中的 Prompt ID 不能重复');
    }
  }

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

  if (
    settings.openShortcutsInNewTab !== undefined &&
    typeof settings.openShortcutsInNewTab !== 'boolean'
  ) {
    throw new Error('配置文件中的快捷方式打开方式无效');
  }

  let aiWebUrl = DEFAULT_AI_WEB_URL;
  if (settings.aiWebUrl !== undefined) {
    if (
      typeof settings.aiWebUrl !== 'string' ||
      !isHttpUrl(settings.aiWebUrl) ||
      !settings.aiWebUrl.includes('{query}')
    ) {
      throw new Error('配置文件中的 AI 网页 URL 无效');
    }
    aiWebUrl = settings.aiWebUrl;
  }

  let aiApi: AiApiConfig | undefined;
  if (settings.aiApi !== undefined) {
    aiApi = normalizeAiApi(settings.aiApi);
  }

  let aiMode: AiMode = aiApi ? 'api' : 'web';
  if (settings.aiMode !== undefined) {
    if (!isAiMode(settings.aiMode)) {
      throw new Error('配置文件中的 AI 模式设置无效');
    }
    aiMode = settings.aiMode;
  }

  return {
    schemaVersion: DEFAULT_DATA.schemaVersion,
    searchEngines: importedEngines,
    shortcuts: importedShortcuts,
    ...(importedPrompts !== undefined ? { prompts: importedPrompts } : {}),
    settings: {
      theme: settings.theme,
      openShortcutsInNewTab: settings.openShortcutsInNewTab ?? false,
      aiMode,
      aiWebUrl,
      ...(aiApi ? { aiApi } : {}),
    },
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

export async function updateSettings(patch: Partial<UserSettings>): Promise<AppData> {
  return updateData((current) => {
    const nextSettings: UserSettings = { ...current.settings };

    if (patch.theme !== undefined) {
      if (!isThemeMode(patch.theme)) {
        throw new Error('主题设置无效');
      }
      nextSettings.theme = patch.theme;
    }

    if (patch.openShortcutsInNewTab !== undefined) {
      nextSettings.openShortcutsInNewTab = Boolean(patch.openShortcutsInNewTab);
    }

    if (patch.aiMode !== undefined) {
      if (!isAiMode(patch.aiMode)) {
        throw new Error('AI 模式设置无效');
      }
      nextSettings.aiMode = patch.aiMode;
    }

    if (patch.aiWebUrl !== undefined) {
      const trimmed = patch.aiWebUrl.trim();
      if (!trimmed) {
        nextSettings.aiWebUrl = DEFAULT_AI_WEB_URL;
      } else {
        if (!isHttpUrl(trimmed) || !trimmed.includes('{query}')) {
          throw new Error('AI 网页 URL 必须有效并包含 {query}');
        }
        nextSettings.aiWebUrl = trimmed;
      }
    }

    if ('aiApi' in patch) {
      const normalized = normalizeAiApi(patch.aiApi);
      if (normalized) {
        nextSettings.aiApi = normalized;
      } else {
        delete nextSettings.aiApi;
      }
    }

    return {
      ...current,
      settings: nextSettings,
    };
  });
}

export async function addSearchEngine(
  payload: Omit<SearchEngine, 'id' | 'order' | 'isDefault'>,
): Promise<AppData> {
  return updateData((current) => {
    const id = `engine-${crypto.randomUUID()}`;
    const order = current.searchEngines.length;
    const keyword = normalizeKeyword(payload.keyword);
    const item: SearchEngine = {
      id,
      name: payload.name,
      searchUrl: payload.searchUrl,
      ...(keyword ? { keyword } : {}),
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
  payload: Pick<SearchEngine, 'id' | 'name' | 'searchUrl' | 'keyword'>,
): Promise<AppData> {
  return updateData((current) => {
    if (!current.searchEngines.some((engine) => engine.id === payload.id)) {
      throw new Error('搜索引擎不存在');
    }

    const keyword = normalizeKeyword(payload.keyword);
    return {
      ...current,
      searchEngines: current.searchEngines.map((engine) => {
        if (engine.id !== payload.id) {
          return engine;
        }
        const next: SearchEngine = {
          id: engine.id,
          name: payload.name,
          searchUrl: payload.searchUrl,
          isDefault: engine.isDefault,
          order: engine.order,
        };
        if (keyword) {
          next.keyword = keyword;
        }
        return next;
      }),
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
    const icon = normalizeIcon(payload.icon);
    const tone = normalizeTone(payload.tone);
    const item: Shortcut = {
      id: `shortcut-${crypto.randomUUID()}`,
      title: payload.title,
      url: payload.url,
      ...(icon ? { icon } : {}),
      ...(tone !== undefined ? { tone } : {}),
      order: current.shortcuts.length,
    };

    return {
      ...current,
      shortcuts: [...current.shortcuts, item],
    };
  });
}

export async function updateShortcut(
  payload: Pick<Shortcut, 'id' | 'title' | 'url' | 'icon' | 'tone'>,
): Promise<AppData> {
  return updateData((current) => {
    if (!current.shortcuts.some((item) => item.id === payload.id)) {
      throw new Error('快捷方式不存在');
    }

    const icon = normalizeIcon(payload.icon);
    const tone = normalizeTone(payload.tone);
    return {
      ...current,
      shortcuts: current.shortcuts.map((item) => {
        if (item.id !== payload.id) {
          return item;
        }
        const next: Shortcut = {
          id: item.id,
          title: payload.title,
          url: payload.url,
          order: item.order,
        };
        if (icon) {
          next.icon = icon;
        }
        if (tone !== undefined) {
          next.tone = tone;
        }
        return next;
      }),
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

export async function reorderShortcuts(orderedIds: string[]): Promise<AppData> {
  return updateData((current) => {
    const sorted = sortByOrder(current.shortcuts);
    const byId = new Map(sorted.map((item) => [item.id, item]));
    const reordered: Shortcut[] = [];
    const seen = new Set<string>();

    for (const id of orderedIds) {
      const found = byId.get(id);
      if (found && !seen.has(id)) {
        reordered.push(found);
        seen.add(id);
      }
    }

    for (const item of sorted) {
      if (!seen.has(item.id)) {
        reordered.push(item);
      }
    }

    return {
      ...current,
      shortcuts: reordered.map((item, order) => ({ ...item, order })),
    };
  });
}

export async function addPrompt(payload: Omit<PromptTemplate, 'id' | 'order'>): Promise<AppData> {
  return updateData((current) => {
    const keyword = normalizeKeyword(payload.keyword);
    const name = payload.name.trim();
    const template = payload.template.trim();
    if (!keyword || !name || !template) {
      throw new Error('请填写完整的 Prompt 简写、名称和模板');
    }

    const item: PromptTemplate = {
      id: `prompt-${crypto.randomUUID()}`,
      keyword,
      name,
      template,
      order: current.prompts.length,
    };

    return {
      ...current,
      prompts: [...current.prompts, item],
    };
  });
}

export async function updatePrompt(
  payload: Pick<PromptTemplate, 'id' | 'keyword' | 'name' | 'template'>,
): Promise<AppData> {
  return updateData((current) => {
    if (!current.prompts.some((item) => item.id === payload.id)) {
      throw new Error('Prompt 模板不存在');
    }

    const keyword = normalizeKeyword(payload.keyword);
    const name = payload.name.trim();
    const template = payload.template.trim();
    if (!keyword || !name || !template) {
      throw new Error('请填写完整的 Prompt 简写、名称和模板');
    }

    return {
      ...current,
      prompts: current.prompts.map((item) =>
        item.id === payload.id ? { ...item, keyword, name, template } : item,
      ),
    };
  });
}

export async function removePrompt(id: string): Promise<AppData> {
  return updateData((current) => ({
    ...current,
    prompts: current.prompts
      .filter((item) => item.id !== id)
      .map((item, index) => ({ ...item, order: index })),
  }));
}
