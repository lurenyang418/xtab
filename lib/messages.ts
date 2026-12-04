import type { AppData, UserSettings } from './types';

export type RequestMessage =
  | { type: 'data:get' }
  | { type: 'data:import'; payload: unknown }
  | { type: 'settings:update'; payload: Partial<UserSettings> }
  | { type: 'note:update'; payload: { note: string } }
  | { type: 'search:add'; payload: { name: string; searchUrl: string; keyword?: string } }
  | {
      type: 'search:update';
      payload: { id: string; name: string; searchUrl: string; keyword?: string };
    }
  | { type: 'search:remove'; payload: { id: string } }
  | { type: 'search:setDefault'; payload: { id: string } }
  | { type: 'shortcut:add'; payload: { title: string; url: string; icon?: string; tone?: number } }
  | {
      type: 'shortcut:update';
      payload: { id: string; title: string; url: string; icon?: string; tone?: number };
    }
  | { type: 'shortcut:remove'; payload: { id: string } }
  | { type: 'shortcut:move'; payload: { id: string; direction: 'up' | 'down' } }
  | { type: 'shortcut:reorder'; payload: { orderedIds: string[] } }
  | { type: 'prompt:add'; payload: { keyword: string; name: string; template: string } }
  | {
      type: 'prompt:update';
      payload: { id: string; keyword: string; name: string; template: string };
    }
  | { type: 'prompt:remove'; payload: { id: string } };

export interface ResponseMessage {
  ok: boolean;
  data?: AppData;
  message?: string;
}
