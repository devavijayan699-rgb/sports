import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Database, RefreshCw, XCircle } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import type { HealthStatusPayload } from '../domain/types';
import type { NavTab } from '../components/LayoutHeader';

interface HealthViewProps {
  onNavigate: (tab: NavTab, path?: string) => void;
}

export function HealthView({ onNavigate }: HealthViewProps) {
  const [health, setHealth] = useState<HealthStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runCheck = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await apiClient.fetchHealthStatus();
      setHealth(payload);
    } catch (err) {
      setHealth(null);
      setError(
        err instanceof Error ? err.message : 'Unable to reach /api/health.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
        <div>
          <p className="text-xs font-medium lowercase text-[#553C9A]">
            System Connectivity Check · /health
          </p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#14101F] mt-1">
            Portal Data Health
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void runCheck()}
          disabled={loading}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Re-check Connection
        </button>
      </div>

      {loading && !health ? (
        <div className="p-6 bg-[#F4F0FA] text-sm text-[#4A4458]">
          Checking live data store connection and reading sample team row…
        </div>
      ) : error || !health?.ok ? (
        <section
          role="alert"
          className="p-6 bg-red-50 space-y-3"
        >
          <div className="flex items-center gap-2 text-red-900 font-semibold">
            <XCircle className="w-5 h-5" />
            <span>Connection Error</span>
          </div>
          <p className="text-sm text-red-900">
            {error ?? health?.error ?? 'Database check returned an error.'}
          </p>
        </section>
      ) : (
        <section className="bg-[#F4F0FA] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-emerald-900 font-semibold">
              <CheckCircle2 className="w-5 h-5" />
              <span data-testid="health-status-label">{health.status}</span>
            </div>
            <span className="text-xs font-mono text-[#4A4458]">
              Checked {new Date(health.checkedAt).toLocaleString('en-IN')}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-5 bg-[#FFFFFF]">
              <dt className="text-xs text-[#4A4458] flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-[#553C9A]" />
                Active Storage Mode
              </dt>
              <dd className="font-mono font-semibold text-[#14101F] mt-1">
                {health.backendMode === 'supabase'
                  ? 'Supabase PostgreSQL'
                  : 'Local Preview Store Fallback (run supabase/schema.sql to activate Supabase)'}
              </dd>
            </div>

            <div className="p-5 bg-[#FFFFFF]">
              <dt className="text-xs text-[#4A4458]">Sample Row Read (`houses`)</dt>
              <dd className="font-mono font-semibold text-[#14101F] mt-1">
                {health.sampleTeam
                  ? `${health.sampleTeam.name} (${health.sampleTeam.colourName}) · ${health.sampleTeam.id}`
                  : 'No house rows returned'}
              </dd>
            </div>

            <div className="p-5 bg-[#FFFFFF]">
              <dt className="text-xs text-[#4A4458]">Official Dataset Counts</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#14101F] mt-1">
                {health.counts.houses} houses · {health.counts.events} events ·{' '}
                {health.counts.venues} venue · {health.counts.publishedResults}{' '}
                published results
              </dd>
            </div>

            <div className="p-5 bg-[#FFFFFF]">
              <dt className="text-xs text-[#4A4458]">Official Resource Kit Version</dt>
              <dd className="font-mono font-semibold text-[#14101F] mt-1">
                v{health.dataVersion}
              </dd>
            </div>
          </dl>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('overview', '/')}
              className="min-h-[44px] inline-flex items-center text-sm font-semibold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
            >
              ← Return to Invictus 2.0 Home
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
