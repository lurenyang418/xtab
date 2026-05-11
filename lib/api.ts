import type { RequestMessage, ResponseMessage } from './messages';
import type { AppData } from './types';

export async function sendMessage(request: RequestMessage): Promise<ResponseMessage> {
  const response = (await browser.runtime.sendMessage(request)) as ResponseMessage;
  return response;
}

export async function getAppData(): Promise<AppData> {
  const response = await sendMessage({ type: 'data:get' });
  if (!response.ok || !response.data) {
    throw new Error(response.message ?? 'Failed to fetch app data');
  }

  return response.data;
}
