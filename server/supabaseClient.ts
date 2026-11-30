import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseEnvConfig {
  url: string;
  serviceRoleKey: string;
  storageBucket: string;
}

const DEFAULT_STORAGE_BUCKET = 'invictus-media';

function isPlaceholderValue(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/^MY_[A-Z0-9_]+$/i.test(trimmed)) return true;
  if (/^YOUR_[A-Z0-9_]+$/i.test(trimmed)) return true;
  if (
    trimmed === 'REPLACE_ME' ||
    trimmed === 'CHANGE_ME' ||
    trimmed.includes('your-project.supabase.co')
  ) {
    return true;
  }
  return false;
}

export function sanitizeStorageBucketName(rawBucket: string | undefined): string {
  const candidate = (rawBucket ?? '').trim().toLowerCase();
  if (!candidate || isPlaceholderValue(candidate)) {
    return DEFAULT_STORAGE_BUCKET;
  }
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(candidate)) {
    return DEFAULT_STORAGE_BUCKET;
  }
  return candidate;
}

export function resolveSupabaseConfig(
  env: Record<string, string | undefined> = process.env,
): SupabaseEnvConfig | null {
  const rawUrl = (env.SUPABASE_URL ?? '').trim();
  const rawKey = (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

  if (isPlaceholderValue(rawUrl) || isPlaceholderValue(rawKey)) {
    return null;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== 'https:') {
    return null;
  }

  return {
    url: parsedUrl.origin,
    serviceRoleKey: rawKey,
    storageBucket: sanitizeStorageBucketName(env.SUPABASE_STORAGE_BUCKET),
  };
}

export function extractStoragePathFromPublicUrl(
  imageUrl: string | null | undefined,
  bucketName: string,
): string | null {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  const marker = `/storage/v1/object/public/${bucketName}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = imageUrl.slice(idx + marker.length).split('?')[0].trim();
  if (!rawPath || rawPath.includes('..') || rawPath.startsWith('/')) {
    return null;
  }
  return decodeURIComponent(rawPath);
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export function getSupabaseAdminClient(): {
  client: SupabaseClient;
  config: SupabaseEnvConfig;
} | null {
  const config = resolveSupabaseConfig(process.env);
  if (!config) return null;

  const key = `${config.url}|${config.storageBucket}`;
  if (!cachedClient || cachedConfigKey !== key) {
    cachedClient = createClient(config.url, config.serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    cachedConfigKey = key;
  }

  return { client: cachedClient, config };
}
