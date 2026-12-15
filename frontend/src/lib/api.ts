import type { ProblemDetail } from '@/types/api';

export class ApiError extends Error {
  status: number;
  problem: ProblemDetail;

  constructor(status: number, problem: ProblemDetail) {
    super(problem.detail || problem.title || `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }
}

const LANG_KEY = 'findsport.lang';

export function getStoredLang(): 'RU' | 'EN' {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
      return window.localStorage.getItem(LANG_KEY) === 'EN' ? 'EN' : 'RU';
    }
  } catch {
    // storage unavailable
  }
  return 'RU';
}

export function setStoredLang(lang: 'RU' | 'EN'): void {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem(LANG_KEY, lang);
    }
  } catch {
    // storage unavailable
  }
}

function readCsrfCookie(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureCsrfToken(): Promise<string | null> {
  let token = readCsrfCookie();
  if (!token) {
    await fetch('/api/v1/system/status', { credentials: 'same-origin' });
    token = readCsrfCookie();
  }
  return token;
}

async function safeParseJson(text: string): Promise<unknown> {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text.slice(0, 200) };
  }
}

async function execute<T>(method: string, url: string, body?: unknown, retried = false): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': getStoredLang() === 'EN' ? 'en-US,en;q=0.9' : 'ru-RU,ru;q=0.9',
  };

  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = await ensureCsrfToken();
    if (csrf) {
      headers['X-XSRF-TOKEN'] = csrf;
    }
  }

  const isFormData = body instanceof FormData;
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined || isFormData ? (body as BodyInit | undefined) : JSON.stringify(body),
  });

  if (response.status === 403 && !retried && method !== 'GET') {
    await fetch('/api/v1/system/status', { credentials: 'same-origin' });
    const refreshed = readCsrfCookie();
    if (refreshed && refreshed !== headers['X-XSRF-TOKEN']) {
      return execute<T>(method, url, body, true);
    }
  }

  const text = await response.text();
  const data = await safeParseJson(text);

  if (!response.ok) {
    const problem: ProblemDetail =
      data && typeof data === 'object' ? (data as ProblemDetail) : { status: response.status };
    throw new ApiError(response.status, problem);
  }

  return data as T;
}

export const api = {
  get: <T>(url: string) => execute<T>('GET', url),
  post: <T>(url: string, body?: unknown) => execute<T>('POST', url, body),
  put: <T>(url: string, body?: unknown) => execute<T>('PUT', url, body),
  del: <T>(url: string, body?: unknown) => execute<T>('DELETE', url, body),
};
