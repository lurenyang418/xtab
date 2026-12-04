import type { AiApiConfig } from './types';

export interface EnginePreset {
  name: string;
  keyword: string;
  searchUrl: string;
}

export interface AiWebPreset {
  name: string;
  url: string;
}

export interface AiApiPreset {
  name: string;
  baseUrl: string;
  model: string;
}

export const ENGINE_PRESETS: EnginePreset[] = [
  { name: 'Google', keyword: 'g', searchUrl: 'https://www.google.com/search?q={query}' },
  { name: 'DuckDuckGo', keyword: 'd', searchUrl: 'https://duckduckgo.com/?q={query}' },
  { name: 'Bing', keyword: 'b', searchUrl: 'https://www.bing.com/search?q={query}' },
  { name: 'GitHub', keyword: 'gh', searchUrl: 'https://github.com/search?q={query}' },
  { name: 'MDN', keyword: 'mdn', searchUrl: 'https://developer.mozilla.org/search?q={query}' },
  {
    name: 'YouTube',
    keyword: 'yt',
    searchUrl: 'https://www.youtube.com/results?search_query={query}',
  },
  { name: 'B站', keyword: 'bl', searchUrl: 'https://search.bilibili.com/all?keyword={query}' },
  { name: 'Perplexity', keyword: 'p', searchUrl: 'https://www.perplexity.ai/search?q={query}' },
  { name: 'ChatGPT', keyword: 'c', searchUrl: 'https://chatgpt.com/?q={query}' },
  { name: 'Claude', keyword: 'cl', searchUrl: 'https://claude.ai/new?q={query}' },
];

export const AI_WEB_PRESETS: AiWebPreset[] = [
  { name: 'ChatGPT', url: 'https://chatgpt.com/?q={query}' },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/search?q={query}' },
  { name: 'Claude', url: 'https://claude.ai/new?q={query}' },
  { name: 'DeepSeek', url: 'https://chat.deepseek.com/?q={query}' },
];

export const AI_API_PRESETS: AiApiPreset[] = [
  { name: 'Ollama', baseUrl: 'http://localhost:11434/v1', model: 'llama3.2' },
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
];

const IPV4_RE = /^(\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:[/?#].*)?$/;
const LOCALHOST_RE = /^localhost(?::\d+)?(?:[/?#].*)?$/i;
const DOMAIN_RE =
  /^[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*\.[a-z]{2,}(?::\d+)?(?:[/?#].*)?$/i;

export function parseDirectUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value || /\s/.test(value)) {
    return null;
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
    } catch {
      return null;
    }
  }

  if (LOCALHOST_RE.test(value) || IPV4_RE.test(value)) {
    try {
      return new URL(`http://${value}`).toString();
    } catch {
      return null;
    }
  }

  if (DOMAIN_RE.test(value)) {
    try {
      return new URL(`https://${value}`).toString();
    } catch {
      return null;
    }
  }

  return null;
}

export function getOriginPattern(baseUrl: string): string | null {
  try {
    const url = new URL(baseUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    return `${url.protocol}//${url.hostname}/*`;
  } catch {
    return null;
  }
}

export async function ensureOriginPermission(baseUrl: string): Promise<boolean> {
  const originPattern = getOriginPattern(baseUrl);
  if (!originPattern) {
    return false;
  }

  if (!browser.permissions) {
    return true;
  }

  try {
    return await browser.permissions.request({ origins: [originPattern] });
  } catch {
    return false;
  }
}

export interface StreamDelta {
  content: string;
  reasoning: string;
}

function readStringField(obj: Record<string, unknown> | undefined, keys: string[]): string {
  if (!obj) {
    return '';
  }
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === 'string' && value.length > 0) {
      return value;
    }
  }
  return '';
}

function extractStreamDelta(payload: unknown): StreamDelta {
  if (typeof payload !== 'object' || payload === null) {
    return { content: '', reasoning: '' };
  }
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return { content: '', reasoning: '' };
  }
  const first = choices[0] as {
    delta?: Record<string, unknown>;
    message?: Record<string, unknown>;
  };
  const source = first.delta ?? first.message;
  return {
    content: readStringField(source, ['content']),
    reasoning: readStringField(source, ['reasoning', 'reasoning_content']),
  };
}

export function splitInlineThink(raw: string): { reasoning: string; answer: string } {
  const thinkParts: string[] = [];
  let cursor = 0;
  let answer = '';

  while (cursor < raw.length) {
    const openIdx = raw.indexOf('<think>', cursor);
    if (openIdx < 0) {
      answer += raw.slice(cursor);
      break;
    }
    answer += raw.slice(cursor, openIdx);
    const start = openIdx + '<think>'.length;
    const closeIdx = raw.indexOf('</think>', start);
    if (closeIdx < 0) {
      thinkParts.push(raw.slice(start));
      break;
    }
    thinkParts.push(raw.slice(start, closeIdx));
    cursor = closeIdx + '</think>'.length;
  }

  return {
    reasoning: thinkParts.join('\n').trim(),
    answer: answer.trimStart(),
  };
}

export async function streamQuickAnswer(options: {
  api: AiApiConfig;
  prompt: string;
  signal: AbortSignal;
  onDelta: (delta: StreamDelta) => void;
}): Promise<void> {
  const endpoint = `${options.api.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.api.apiKey) {
    headers.Authorization = `Bearer ${options.api.apiKey}`;
  }

  const isLocal = /localhost|127\.0\.0\.1/i.test(options.api.baseUrl);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: options.signal,
      body: JSON.stringify({
        model: options.api.model,
        stream: true,
        messages: [
          {
            role: 'system',
            content: '你是一个简洁高效的新标签页助手，请直接给出准确、精炼的中文回答。',
          },
          { role: 'user', content: options.prompt },
        ],
      }),
    });
  } catch (error) {
    if (options.signal.aborted) {
      return;
    }
    throw new Error(
      isLocal
        ? '无法连接本地接口，请确认 Ollama 已启动并设置 OLLAMA_ORIGINS=*'
        : error instanceof Error
          ? `请求失败：${error.message}`
          : '网络请求失败',
    );
  }

  if (!response.ok) {
    if (response.status === 403 && isLocal) {
      throw new Error('接口返回 403 Forbidden：请为 Ollama 设置 OLLAMA_ORIGINS="*" 并重启服务');
    }
    let detail = `${response.status} ${response.statusText}`;
    try {
      const errorJson = (await response.json()) as { error?: { message?: string } };
      if (errorJson.error?.message) {
        detail = errorJson.error.message;
      }
    } catch {
      // Fall back to HTTP status text.
    }
    throw new Error(`接口返回错误：${detail}`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!response.body || !contentType.includes('text/event-stream')) {
    const data = (await response.json()) as unknown;
    const delta = extractStreamDelta(data);
    if (delta.content || delta.reasoning) {
      options.onDelta(delta);
    }
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) {
        continue;
      }
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') {
        continue;
      }
      try {
        const parsed = JSON.parse(data) as unknown;
        const delta = extractStreamDelta(parsed);
        if (delta.content || delta.reasoning) {
          options.onDelta(delta);
        }
      } catch {
        // Ignore partial or non-JSON SSE keep-alive frames.
      }
    }
  }
}
