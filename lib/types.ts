export type ThemeMode = 'light' | 'dark' | 'auto';
export type AiMode = 'web' | 'api';

export const SHORTCUT_TONE_COUNT = 8;

export interface SearchEngine {
  id: string;
  name: string;
  searchUrl: string;
  keyword?: string;
  isDefault: boolean;
  order: number;
}

export interface Shortcut {
  id: string;
  title: string;
  url: string;
  icon?: string;
  tone?: number;
  order: number;
}

export interface PromptTemplate {
  id: string;
  keyword: string;
  name: string;
  template: string;
  order: number;
}

export interface AiApiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface UserSettings {
  theme: ThemeMode;
  openShortcutsInNewTab?: boolean;
  aiMode?: AiMode;
  aiWebUrl?: string;
  aiApi?: AiApiConfig;
}

export interface AppData {
  schemaVersion: number;
  updatedAt: string;
  searchEngines: SearchEngine[];
  shortcuts: Shortcut[];
  prompts: PromptTemplate[];
  settings: UserSettings;
}

export const STORAGE_KEY = 'xtab:data';

export const DEFAULT_AI_WEB_URL = 'https://chatgpt.com/?q={query}';

export const DEFAULT_ENGINES: SearchEngine[] = [
  {
    id: 'google',
    name: 'Google',
    searchUrl: 'https://www.google.com/search?q={query}',
    keyword: 'g',
    isDefault: true,
    order: 0,
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    searchUrl: 'https://duckduckgo.com/?q={query}',
    keyword: 'd',
    isDefault: false,
    order: 1,
  },
];

export const DEFAULT_SHORTCUTS: Shortcut[] = [
  { id: 'gmail', title: 'Gmail', url: 'https://mail.google.com/', order: 0 },
  { id: 'outlook', title: 'Outlook', url: 'https://outlook.live.com/', order: 1 },
];

export const DEFAULT_PROMPTS: PromptTemplate[] = [
  {
    id: 'prompt-translate',
    keyword: 'tr',
    name: '翻译',
    template: '请将以下内容翻译成自然流畅的中文，如已是中文则翻译成地道英文：\n\n{query}',
    order: 0,
  },
  {
    id: 'prompt-cmd',
    keyword: 'cmd',
    name: '命令',
    template: '请只给出最简洁的命令行指令及一句话说明：\n\n{query}',
    order: 1,
  },
  {
    id: 'prompt-polish',
    keyword: 'sum',
    name: '润色',
    template: '请用简洁要点总结或润色以下内容：\n\n{query}',
    order: 2,
  },
];

export const DEFAULT_DATA: AppData = {
  schemaVersion: 1,
  updatedAt: new Date(0).toISOString(),
  searchEngines: DEFAULT_ENGINES,
  shortcuts: DEFAULT_SHORTCUTS,
  prompts: DEFAULT_PROMPTS,
  settings: {
    theme: 'auto',
    openShortcutsInNewTab: false,
    aiMode: 'web',
    aiWebUrl: DEFAULT_AI_WEB_URL,
  },
};
