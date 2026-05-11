export type ThemeMode = 'light' | 'dark' | 'auto';

export interface SearchEngine {
  id: string;
  name: string;
  searchUrl: string;
  isDefault: boolean;
  order: number;
}

export interface Shortcut {
  id: string;
  title: string;
  url: string;
  order: number;
}

export interface UserSettings {
  theme: ThemeMode;
}

export interface AppData {
  schemaVersion: number;
  updatedAt: string;
  searchEngines: SearchEngine[];
  shortcuts: Shortcut[];
  settings: UserSettings;
}

export const STORAGE_KEY = 'xtab:data';

export const DEFAULT_ENGINES: SearchEngine[] = [
  {
    id: 'google',
    name: 'Google',
    searchUrl: 'https://www.google.com/search?q={query}',
    isDefault: true,
    order: 0,
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    searchUrl: 'https://duckduckgo.com/?q={query}',
    isDefault: false,
    order: 1,
  },
];

export const DEFAULT_SHORTCUTS: Shortcut[] = [
  { id: 'gmail', title: 'Gmail', url: 'https://mail.google.com/', order: 0 },
  { id: 'outlook', title: 'Outlook', url: 'https://outlook.live.com/', order: 1 },
];

export const DEFAULT_DATA: AppData = {
  schemaVersion: 1,
  updatedAt: new Date(0).toISOString(),
  searchEngines: DEFAULT_ENGINES,
  shortcuts: DEFAULT_SHORTCUTS,
  settings: {
    theme: 'auto',
  },
};
