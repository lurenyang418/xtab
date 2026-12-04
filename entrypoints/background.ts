import {
  addPrompt,
  addSearchEngine,
  addShortcut,
  getData,
  importData,
  moveShortcut,
  removePrompt,
  removeSearchEngine,
  removeShortcut,
  reorderShortcuts,
  setDefaultSearchEngine,
  updateNote,
  updatePrompt,
  updateSearchEngine,
  updateSettings,
  updateShortcut,
} from '../lib/storage';
import type { AppData } from '../lib/types';
import type { RequestMessage, ResponseMessage } from '../lib/messages';

function ok(data: AppData, message?: string): ResponseMessage {
  return { ok: true, data, message };
}

function fail(message: string): ResponseMessage {
  return { ok: false, message };
}

async function onMessage(request: RequestMessage): Promise<ResponseMessage> {
  try {
    switch (request.type) {
      case 'data:get': {
        return ok(await getData());
      }
      case 'data:import': {
        return ok(await importData(request.payload));
      }
      case 'settings:update': {
        return ok(await updateSettings(request.payload));
      }
      case 'note:update': {
        return ok(await updateNote(request.payload.note));
      }
      case 'search:add': {
        return ok(await addSearchEngine(request.payload));
      }
      case 'search:update': {
        return ok(await updateSearchEngine(request.payload));
      }
      case 'search:remove': {
        return ok(await removeSearchEngine(request.payload.id));
      }
      case 'search:setDefault': {
        return ok(await setDefaultSearchEngine(request.payload.id));
      }
      case 'shortcut:add': {
        return ok(await addShortcut(request.payload));
      }
      case 'shortcut:update': {
        return ok(await updateShortcut(request.payload));
      }
      case 'shortcut:remove': {
        return ok(await removeShortcut(request.payload.id));
      }
      case 'shortcut:move': {
        return ok(await moveShortcut(request.payload.id, request.payload.direction));
      }
      case 'shortcut:reorder': {
        return ok(await reorderShortcuts(request.payload.orderedIds));
      }
      case 'prompt:add': {
        return ok(await addPrompt(request.payload));
      }
      case 'prompt:update': {
        return ok(await updatePrompt(request.payload));
      }
      case 'prompt:remove': {
        return ok(await removePrompt(request.payload.id));
      }
      default:
        return fail('Unsupported action');
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    return fail(message);
  }
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((request: RequestMessage) => onMessage(request));
});
