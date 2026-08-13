import type { AppData } from './types';

export type RequestMessage =
  | { type: 'data:get' }
  | { type: 'data:import'; payload: unknown }
  | { type: 'search:add'; payload: { name: string; searchUrl: string } }
  | { type: 'search:update'; payload: { id: string; name: string; searchUrl: string } }
  | { type: 'search:remove'; payload: { id: string } }
  | { type: 'search:setDefault'; payload: { id: string } }
  | { type: 'shortcut:add'; payload: { title: string; url: string } }
  | { type: 'shortcut:update'; payload: { id: string; title: string; url: string } }
  | { type: 'shortcut:remove'; payload: { id: string } }
  | { type: 'shortcut:move'; payload: { id: string; direction: 'up' | 'down' } };

export interface ResponseMessage {
  ok: boolean;
  data?: AppData;
  message?: string;
}
