import { useCallback, useEffect, useState } from 'react';
import { LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  apiClient,
  type AuthConfigStatus,
  type StaffWorkspacePayload,
} from '../services/apiClient';
import type {
  AuthSessionUser,
  House,
  ScoringSchemeConfig,
} from '../domain/types';
import type { PortalRouteScope } from '../App';
import { StaffAuthGate } from '../components/StaffAuthGate';
import { StaffResultsDesk } from '../components/StaffResultsDesk';
import { StaffOperationsDesk } from '../components/StaffOperationsDesk';
import { StaffMediaArchiveDesk } from '../components/StaffMediaArchiveDesk';

interface StaffPortalViewProps {
  token: string | null;
  staffUser: AuthSessionUser | null;
  houses: House[];
  portalScope: PortalRouteScope;
  redirectNotice?: string | null;
  onSwitchScope: (scope: PortalRouteScope) => void;
  onSignedIn: (token: string, user: AuthSessionUser) => void;
  onSignOut: () => void;
  onPublicDataChanged: () => Promise<void>;
}

type DeskTab =
  | 'results'
  | 'fixtures'
  | 'schedule'
  | 'entries'
  | 'content'
  | 'media'
  | 'settings'
  | 'audit';

export function StaffPortalView({
  token,
  staffUser,
  houses,
  portalScope,
  redirectNotice,
  onSwitchScope,
  onSignedIn,
  onSignOut,
  onPublicDataChanged,
}: StaffPortalViewProps) {
  const [authStatus, setAuthStatus] = useState<AuthConfigStatus | null>(null);
  const [workspace, setWorkspace] = useState<StaffWorkspacePayload | null>(null);
  const [activeTab, setActiveTab] = useState<DeskTab>('results');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [collegeNameInput, setCollegeNameInput] = useState('');
  const [scoringMode, setScoringMode] = useState<ScoringSchemeConfig['status']>('CONFIRMED');
  const [judgeAssignedIds, setJudgeAssignedIds] = useState<string[]>([]);

  const loadAuthStatus = useCallback(async () => {
    const status = await apiClient.fetchAuthStatus();
    setAuthStatus(status);
  }, []);

  const loadWorkspace = useCallback(async () => {
    if (!token) {
      setWorkspace(null);
      return;
    }
    const ws = await apiClient.fetchStaffWorkspace(token);
    setWorkspace(ws);
    setCollegeNameInput(ws.settings.collegeName ?? '');
    const judgeProfile = ws.profiles?.find((p) => p.role === 'judge');
    if (judgeProfile) {
      setJudgeAssignedIds(judgeProfile.assignedEventIds);
    }
  }, [token]);

  useEffect(() => {
    setActiveTab('results');
  }, [staffUser?.role]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        await loadAuthStatus();
        if (token) {
          await loadWorkspace();
        } else {
          setWorkspace(null);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Unable to load portal.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [token, loadAuthStatus, loadWorkspace]);

  const handleRefreshAll = async () => {
    await Promise.all([loadWorkspace(), onPublicDataChanged()]);
  };

  if (loading && !authStatus) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 text-sm text-[#4A4458]">
        Loading Staff Portal...
      </div>
    );
  }

  if (!token || !staffUser) {
    return authStatus ? (
      <StaffAuthGate
        authStatus={authStatus}
        redirectNotice={redirectNotice}
        onStatusRefresh={loadAuthStatus}
        onSignedIn={onSignedIn}
      />
    ) : (
      <div className="max-w-xl mx-auto my-12 px-4 text-sm text-red-800">
        {error ?? 'Unable to connect to authentication service.'}
      </div>
    );
  }

  // Strict client route guard (backed by server RBAC & database transition_result) — T10
  const isRouteDenied =
    (portalScope === 'admin' && staffUser.role !== 'admin') ||
    (portalScope === 'organiser' && staffUser.role === 'judge');

  if (isRouteDenied) {
    return (
      <div className="max-w-xl mx-auto my-16 px-4">
        <section
          role="alert"
          className="bg-red-50 p-6 sm:p-8 space-y-4"
        >
          <div className="inline-flex items-center gap-2 text-xs font-medium lowercase text-red-800">
            <ShieldAlert className="w-4 h-4" />
            <span>Access Denied · Role Authorisation</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#14101F]">
            Not allowed
          </h1>
          <p className="text-sm text-[#4A4458] leading-relaxed">
            Your signed-in profile (<strong className="text-[#14101F]">{staffUser.role}</strong> —{' '}
            {staffUser.displayName}) does not have permission to access{' '}
            <span className="font-mono text-[#14101F]">/{portalScope}</span>. Role boundaries
            are enforced in both route guards and the database.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onSwitchScope(staffUser.role)}
              className="px-4 py-2 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
            >
              Return to{' '}
              {staffUser.role === 'judge'
                ? 'Judge Officiating Desk'
                : 'Organiser Operations Workspace'}
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspace(null);
                onSignOut();
              }}
              className="px-4 py-2 text-sm font-medium bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 text-sm text-[#4A4458]">
        Loading {staffUser.role} workspace...
      </div>
    );
  }

  const role = workspace.user.role;
  const availableTabs: Array<{ id: DeskTab; label: string }> =
    role === 'judge'
      ? [{ id: 'results', label: 'Judge Score Entry & Submissions' }]
      : role === 'organiser'
        ? [
            { id: 'results', label: 'Results Review (Return Issues)' },
            { id: 'fixtures', label: 'Fixtures & Brackets' },
            { id: 'schedule', label: 'Schedule & Live Status' },
            { id: 'entries', label: 'Entries & Eligibility' },
            { id: 'content', label: 'Notices & Moderation' },
            { id: 'media', label: 'Media & Archive' },
            { id: 'audit', label: 'Audit Trail' },
          ]
        : [
            { id: 'results', label: 'Approvals, Publishing & Corrections' },
            { id: 'fixtures', label: 'Fixtures & Brackets' },
            { id: 'schedule', label: 'Schedule & Live Status' },
            { id: 'entries', label: 'Entries & Eligibility' },
            { id: 'content', label: 'Publishing & Moderation' },
            { id: 'media', label: 'Media & Archive' },
            { id: 'settings', label: 'Edition Settings & Profiles' },
            { id: 'audit', label: `Audit Trail (${workspace.auditLog.length})` },
          ];

  const effectiveTab = availableTabs.some((t) => t.id === activeTab)
    ? activeTab
    : 'results';

  const pendingSubmissions = workspace.results.filter(
    (r) => r.workflow_status === 'submitted',
  ).length;
  const readyToPublish = workspace.results.filter(
    (r) => r.workflow_status === 'approved',
  ).length;
  const pendingCommunity = workspace.communityMessages.filter(
    (c) => c.status === 'pending',
  ).length;
  const draftMedia = workspace.mediaStories.filter(
    (m) => m.status === 'draft',
  ).length;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 pb-20">
      {/* Staff Workspace Header */}
      <div className="bg-[#F4F0FA] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium lowercase text-[#553C9A]">
            Signed in as {role} · {workspace.user.displayName} · Profile RBAC Active
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#14101F] mt-0.5">
            {role === 'admin'
              ? 'Administrator Governance Dashboard'
              : role === 'organiser'
                ? 'Organiser Operations Workspace'
                : 'Judge Officiating Desk'}
          </h1>
          <p className="text-xs text-[#4A4458] mt-1">
            {pendingSubmissions} submitted awaiting admin approval ·{' '}
            {readyToPublish} approved awaiting publication
            {role === 'judge'
              ? ` · Assigned to ${workspace.events.length} official event${workspace.events.length === 1 ? '' : 's'}`
              : ` · ${pendingCommunity} pending community posts · ${draftMedia} draft media items`}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setWorkspace(null);
              onSignOut();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#14101F] text-[#FFFFFF] hover:bg-[#553C9A] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Workspace Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Staff workspace tabs"
        className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F4F0FA]"
      >
        {availableTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={effectiveTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
              effectiveTab === tab.id
                ? 'bg-[#553C9A] text-[#FFFFFF]'
                : 'text-[#4A4458] hover:text-[#14101F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {effectiveTab === 'results' && (
        <StaffResultsDesk
          token={token}
          workspace={workspace}
          houses={houses}
          onRefresh={handleRefreshAll}
        />
      )}

      {(effectiveTab === 'fixtures' ||
        effectiveTab === 'schedule' ||
        effectiveTab === 'entries' ||
        effectiveTab === 'content') && (
        <StaffOperationsDesk
          token={token}
          workspace={workspace}
          houses={houses}
          activeSection={effectiveTab}
          onRefresh={handleRefreshAll}
        />
      )}

      {effectiveTab === 'media' && role !== 'judge' && (
        <StaffMediaArchiveDesk
          token={token}
          workspace={workspace}
          houses={houses}
          onRefresh={handleRefreshAll}
        />
      )}

      {/* Admin Edition Settings & Role Profiles (A01 & A06) */}
      {effectiveTab === 'settings' && role === 'admin' && (
        <section className="bg-[#FFFFFF] space-y-6">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#14101F]">
              Edition Settings, Scoring Mode &amp; Judge Event Assignments
            </h2>
            <p className="text-xs text-[#4A4458] mt-0.5">
              Control public provisional status, scoring display mode (Official,
              TBA, or DEMO), host institution label, and database profile event
              assignments.
            </p>
          </div>

          {settingsMsg && (
            <p className="text-sm p-3 bg-[#F4F0FA] text-[#14101F]">
              {settingsMsg}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 bg-[#F4F0FA] space-y-3">
              <p className="text-sm font-semibold text-[#14101F]">
                Championship Standings Status
              </p>
              <p className="text-xs text-[#4A4458]">
                Currently:{' '}
                <strong className="text-[#14101F]">
                  {workspace.settings.standingsFinalised
                    ? 'FINALISED (Official Final)'
                    : 'PROVISIONAL'}
                </strong>
              </p>
              <button
                type="button"
                onClick={async () => {
                  await apiClient.updateSettings(token, {
                    standingsFinalised: !workspace.settings.standingsFinalised,
                  });
                  setSettingsMsg(
                    `Standings status switched to ${
                      !workspace.settings.standingsFinalised
                        ? 'FINALISED'
                        : 'PROVISIONAL'
                    }.`,
                  );
                  await handleRefreshAll();
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
              >
                {workspace.settings.standingsFinalised
                  ? 'Revert to Provisional Indicator'
                  : 'Mark Championship Standings Finalised'}
              </button>
            </div>

            <div className="p-5 bg-[#F4F0FA] space-y-3">
              <label
                htmlFor="scoring-mode-select"
                className="block text-sm font-semibold text-[#14101F]"
              >
                Points Scheme Display Mode (T7)
              </label>
              <div className="flex gap-2">
                <select
                  id="scoring-mode-select"
                  value={scoringMode}
                  onChange={(e) =>
                    setScoringMode(e.target.value as ScoringSchemeConfig['status'])
                  }
                  className="flex-1 px-3 py-2 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                >
                  <option value="CONFIRMED">Confirmed Official v2.0 (10/6/4, 15/9/6, 20/12/8)</option>
                  <option value="TBA">To Be Announced (Hide Points, Show Medals Only)</option>
                  <option value="DEMO">DEMO Test Scheme (Show DEMO Banner)</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.updateSettings(token, {
                      scoringSchemeStatus: scoringMode,
                    });
                    setSettingsMsg(`Scoring display mode switched to ${scoringMode}.`);
                    await handleRefreshAll();
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="p-5 bg-[#F4F0FA] space-y-3 md:col-span-2">
              <label
                htmlFor="college-name-input"
                className="block text-sm font-semibold text-[#14101F]"
              >
                Host Institution Name (Optional — blank shows &ldquo;To be announced&rdquo;)
              </label>
              <div className="flex gap-2">
                <input
                  id="college-name-input"
                  type="text"
                  value={collegeNameInput}
                  onChange={(e) => setCollegeNameInput(e.target.value)}
                  placeholder="Leave blank to display To be announced"
                  className="flex-1 px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.updateSettings(token, {
                      collegeName: collegeNameInput || null,
                    });
                    setSettingsMsg('Host institution name updated.');
                    await handleRefreshAll();
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          </div>

          {/* Judge Profile Assigned Events (Database profiles table — T1) */}
          <div className="p-5 bg-[#F4F0FA] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#14101F]">
                  Judge Profile — Assigned Events ({judgeAssignedIds.length} of{' '}
                  {workspace.events.length})
                </p>
                <p className="text-xs text-[#4A4458]">
                  Judges only see and submit results for events assigned here in
                  the database <span className="font-mono">profiles</span> table.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiClient.updateProfileAssignments(
                    token,
                    'judge',
                    judgeAssignedIds,
                  );
                  setSettingsMsg(
                    `Saved ${judgeAssignedIds.length} assigned events to Judge profile.`,
                  );
                  await handleRefreshAll();
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
              >
                Save Judge Assignments
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
              {workspace.events.map((ev) => {
                const checked = judgeAssignedIds.includes(ev.event_id);
                return (
                  <label
                    key={ev.event_id}
                    className="flex items-center gap-2 text-xs bg-[#FFFFFF] px-2.5 py-1.5 cursor-pointer text-[#14101F]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setJudgeAssignedIds((prev) =>
                          e.target.checked
                            ? [...prev, ev.event_id]
                            : prev.filter((id) => id !== ev.event_id),
                        );
                      }}
                    />
                    <span className="truncate">
                      {ev.displayName ?? ev.event_name} ({ev.gender_group})
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="p-5 bg-[#F4F0FA] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#4A4458] max-w-xl">
                <p className="font-semibold text-[#14101F]">
                  Demo Data Management &amp; Go-Live Cleanup
                </p>
                <p className="mt-0.5">
                  Restore fresh clearly-labelled DEMO fixtures/athletes for rehearsals,
                  purge all DEMO rows before opening day (preserving official data), or
                  reset all operational records to the Official Kit seed.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiClient.resetDemoData(token);
                    setSettingsMsg(
                      `Restored ${res.demoEntries} DEMO athletes and ${res.demoResults} DEMO results. Official records preserved.`,
                    );
                    await handleRefreshAll();
                  }}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
                >
                  Reset DEMO Data Only
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiClient.purgeDemoData(token);
                    setSettingsMsg(
                      `Purged DEMO data (${res.removedEntries} entries, ${res.removedResults} results, ${res.removedAnnouncements} notices). Official records preserved.`,
                    );
                    await handleRefreshAll();
                  }}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#FCB632] text-[#14101F] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Purge All DEMO Data
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.resetSeed(token);
                    setSettingsMsg('Operational records reset to pristine Official Kit seed.');
                    await handleRefreshAll();
                  }}
                  className="px-3.5 py-2 text-xs font-semibold bg-red-50 text-red-900 hover:bg-red-100 transition-colors cursor-pointer"
                >
                  Full Seed Reset
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Immutable Audit Trail (A01 & A07) */}
      {effectiveTab === 'audit' && role !== 'judge' && (
        <section className="bg-[#FFFFFF] overflow-x-auto space-y-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#14101F]">
              Immutable Operations &amp; Corrections Audit Trail
            </h2>
            <p className="text-xs text-[#4A4458] mt-0.5">
              Every login, score entry, workflow transition, fixture update,
              moderation decision, and post-publication correction is recorded
              with timestamp and actor attribution.
            </p>
          </div>
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-[#F4F0FA] text-[#4A4458] text-xs">
              <tr>
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Actor</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Summary &amp; Audit Reason</th>
              </tr>
            </thead>
            <tbody>
              {workspace.auditLog.map((log) => (
                <tr key={log.id} className="align-top even:bg-[#F4F0FA]/45">
                  <td className="py-3 px-4 font-mono text-xs text-[#4A4458] whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <p className="font-semibold text-[#14101F]">{log.actorName}</p>
                    <p className="text-[11px] uppercase font-mono text-[#553C9A]">
                      {log.actorRole}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#14101F] whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-3 px-4 text-[#4A4458]">
                    <p>{log.summary}</p>
                    {log.reason && (
                      <p className="text-xs text-[#4A4458] mt-1">
                        Reason: <em>{log.reason}</em>
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
