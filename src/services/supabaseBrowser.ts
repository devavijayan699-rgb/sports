import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function isPlaceholder(val: string): boolean {
  const t = val.trim();
  if (!t) return true;
  if (/^(MY|YOUR)_[A-Z0-9_]+$/i.test(t)) return true;
  if (t.includes('your-project.supabase.co') || t === 'REPLACE_ME') return true;
  return false;
}

/**
 * Verifies a JWT token is NOT a Supabase service_role key before allowing browser usage.
 */
function isServiceRoleJwt(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(atob(base64)) as { role?: string };
    return decoded?.role === 'service_role';
  } catch {
    return false;
  }
}

let cachedBrowserClient: SupabaseClient | null = null;

/**
 * Browser-safe Supabase client using import.meta.env and the public ANON key ONLY.
 * Explicitly refuses any service_role key to guarantee zero privileged key exposure in the browser.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (cachedBrowserClient) return cachedBrowserClient;

  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const anonKey =
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

  if (isPlaceholder(url) || isPlaceholder(anonKey)) {
    return null;
  }
  if (!url.startsWith('https://')) {
    return null;
  }
  if (isServiceRoleJwt(anonKey)) {
    console.error(
      '[Security] Refused to initialize browser Supabase client with a service_role key. Use VITE_SUPABASE_ANON_KEY only.',
    );
    return null;
  }

  cachedBrowserClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedBrowserClient;
}
