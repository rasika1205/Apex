import { supabase } from './supabase';

/** Set VITE_API_URL when the backend does not run on this computer. */
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

/** What the server tells the visitor, for example that a resume is missing. */
export class Problem extends Error {}
export const problemOf = (error: unknown) => (error instanceof Problem ? error.message : null);

/** The free server sleeps when nobody visits. This wakes it up while the visitor is still reading or signing in. */
export const wakeServer = () => void fetch(`${API_URL}/health`).catch(() => undefined);

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  json?: unknown;
  form?: FormData;
}

export async function api<T>(path: string, { method, json, form }: RequestOptions = {}): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const response = await fetch(API_URL + path, {
    method: method ?? (json !== undefined || form ? 'POST' : 'GET'),
    headers: {
      ...(session && { Authorization: `Bearer ${session.access_token}` }),
      ...(json !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: form ?? (json === undefined ? undefined : JSON.stringify(json)),
  });
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({}));
    throw typeof error === 'string' && error ? new Problem(error) : new Error(`${path} answered with status ${response.status}`);
  }
  return response.json();
}
