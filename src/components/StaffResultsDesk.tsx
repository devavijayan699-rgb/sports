import { useState, type FormEvent } from 'react';
import { validateResultInput } from '../domain/resultValidation';
import { apiClient, type StaffWorkspacePayload } from '../services/apiClient';
import type {
  EventResult,
  House,
  HouseId,
  MedalAward,
  ResultStatus,
  WorkflowStatus,
} from '../domain/types';

interface StaffResultsDeskProps {
  token: string;
  workspace: StaffWorkspacePayload;
  houses: House[];
  onRefresh: () => Promise<void>;
}

export function StaffResultsDesk({
  token,
  workspace,
  houses,
  onRefresh,
}: StaffResultsDeskProps) {
  const role = workspace.user.role;

  // Result entry form state
  const [eventId, setEventId] = useState(
    workspace.events[0]?.event_id ?? 'ath-boys-01',
  );
  const [houseId, setHouseId] = useState<HouseId>('group-a');
  const [competitor, setCompetitor] = useState('');
  const [position, setPosition] = useState('1');
  const [performance, setPerformance] = useState('');
  const [resultType, setResultType] =
    useState<EventResult['result_type']>('time');
  const [resultStatus, setResultStatus] = useState<ResultStatus>('FINISHED');
  const [medalAward, setMedalAward] = useState<MedalAward>('gold');
  const [notes, setNotes] = useState('');
  const [isDemo, setIsDemo] = useState(false);

  // Workflow filters, reason prompts & edit state
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [reasonPrompt, setReasonPrompt] = useState<{
    resultId: string;
    targetStatus: 'returned' | 'unpublished';
  } | null>(null);
  const [reasonInput, setReasonInput] = useState('');

  // Inline edit state for draft / returned results (T5)
  const [editingResult, setEditingResult] = useState<EventResult | null>(null);
  const [editCompetitor, setEditCompetitor] = useState('');
  const [editHouseId, setEditHouseId] = useState<HouseId>('group-a');
  const [editPos, setEditPos] = useState('1');
  const [editPerf, setEditPerf] = useState('');
  const [editType, setEditType] = useState<EventResult['result_type']>('time');
  const [editStatus, setEditStatus] = useState<ResultStatus>('FINISHED');
  const [editMedal, setEditMedal] = useState<MedalAward>('gold');
  const [editNotes, setEditNotes] = useState('');

  const [correctTarget, setCorrectTarget] = useState<EventResult | null>(null);
  const [correctPos, setCorrectPos] = useState('1');
  const [correctPerf, setCorrectPerf] = useState('');
  const [correctStatus, setCorrectStatus] = useState<ResultStatus>('FINISHED');
  const [correctMedal, setCorrectMedal] = useState<MedalAward>('gold');
  const [correctReason, setCorrectReason] = useState('');

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const getEventName = (id: string) => {
    const ev = workspace.events.find((e) => e.event_id === id);
    return ev ? `${ev.displayName ?? ev.event_name} (${ev.gender_group})` : id;
  };
  const getHouseName = (id: string) =>
    houses.find((h) => h.id === id)?.name ?? id;

  const handleCreateResult = async (submitImmediately: boolean) => {
    setNotice(null);

    const parsedPosition =
      resultStatus === 'FINISHED' ? Number(position) : null;
    const validation = validateResultInput({
      competitorOrTeam: competitor,
      resultStatus,
      resultType,
      performance,
      position: parsedPosition,
    });
    if (!validation.valid) {
      setNotice({
        type: 'err',
        text: validation.error ?? 'Invalid result entry. Nothing was saved.',
      });
      return;
    }

    setBusy(true);
    try {
      await apiClient.createResult(token, {
        event_id: eventId,
        house_id: houseId,
        competitor_or_team: competitor.trim(),
        position: parsedPosition,
        performance: validation.normalizedPerformance,
        result_type: resultType,
        result_status: resultStatus,
        medal_award: resultStatus === 'FINISHED' ? medalAward : 'none',
        notes,
        isDemo,
        submit: submitImmediately,
      });
      setCompetitor('');
      setPerformance('');
      setNotes('');
      setNotice({
        type: 'ok',
        text: submitImmediately
          ? 'Result submitted for Administrator approval. Public standings remain unchanged until published.'
          : 'Result saved as Draft. Submit it when ready for review.',
      });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save result.',
      });
    } finally {
      setBusy(false);
    }
  };

  const openEditDraft = (res: EventResult) => {
    setEditingResult(res);
    setEditCompetitor(res.competitor_or_team);
    setEditHouseId(res.house_id);
    setEditPos(res.position ? String(res.position) : '');
    setEditPerf(res.performance);
    setEditType(res.result_type);
    setEditStatus(res.result_status);
    setEditMedal(res.medal_award);
    setEditNotes(res.notes ?? '');
  };

  const handleSaveEditDraft = async (resubmit: boolean) => {
    if (!editingResult) return;
    setNotice(null);

    const parsedPosition = editStatus === 'FINISHED' ? Number(editPos) : null;
    const validation = validateResultInput({
      competitorOrTeam: editCompetitor,
      resultStatus: editStatus,
      resultType: editType,
      performance: editPerf,
      position: parsedPosition,
    });
    if (!validation.valid) {
      setNotice({
        type: 'err',
        text: validation.error ?? 'Invalid mark. Fix before saving.',
      });
      return;
    }

    setBusy(true);
    try {
      await apiClient.updateResultDraft(token, editingResult.result_id, {
        competitor_or_team: editCompetitor.trim(),
        house_id: editHouseId,
        position: parsedPosition,
        performance: validation.normalizedPerformance,
        result_type: editType,
        result_status: editStatus,
        medal_award: editStatus === 'FINISHED' ? editMedal : 'none',
        notes: editNotes,
        submit: resubmit,
      });
      const updatedId = editingResult.result_id;
      setEditingResult(null);
      setNotice({
        type: 'ok',
        text: resubmit
          ? `Result ${updatedId} updated and resubmitted for approval.`
          : `Result ${updatedId} updated.`,
      });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update result.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (
    resultId: string,
    targetStatus: WorkflowStatus,
    reason?: string,
  ) => {
    setNotice(null);
    if (
      (targetStatus === 'returned' || targetStatus === 'unpublished') &&
      (!reason || reason.trim().length < 3)
    ) {
      setNotice({
        type: 'err',
        text: `A reason (at least 3 characters) is required to mark a result as ${targetStatus}.`,
      });
      return;
    }
    setBusy(true);
    try {
      await apiClient.transitionResultWorkflow(token, resultId, {
        targetStatus,
        reason,
      });
      setReasonPrompt(null);
      setReasonInput('');
      setNotice({
        type: 'ok',
        text: `Result ${resultId} moved to ${targetStatus}.`,
      });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Workflow transition denied.',
      });
    } finally {
      setBusy(false);
    }
  };

  const openCorrection = (res: EventResult) => {
    setCorrectTarget(res);
    setCorrectPos(res.position ? String(res.position) : '');
    setCorrectPerf(res.performance);
    setCorrectStatus(res.result_status);
    setCorrectMedal(res.medal_award);
    setCorrectReason('');
  };

  const handleSubmitCorrection = async (e: FormEvent) => {
    e.preventDefault();
    if (!correctTarget) return;
    setNotice(null);
    const parsedPosition =
      correctStatus === 'FINISHED' ? Number(correctPos) : null;
    const validation = validateResultInput({
      competitorOrTeam: correctTarget.competitor_or_team,
      resultStatus: correctStatus,
      resultType: correctTarget.result_type,
      performance: correctPerf,
      position: parsedPosition,
    });
    if (!validation.valid) {
      setNotice({
        type: 'err',
        text: validation.error ?? 'Invalid correction value.',
      });
      return;
    }

    setBusy(true);
    try {
      await apiClient.correctResult(token, correctTarget.result_id, {
        position: parsedPosition,
        performance: validation.normalizedPerformance,
        result_status: correctStatus,
        medal_award: correctStatus === 'FINISHED' ? correctMedal : 'none',
        reason: correctReason,
      });
      setCorrectTarget(null);
      setNotice({
        type: 'ok',
        text: `Official correction recorded on ${correctTarget.result_id}. Revision incremented and public totals recalculated.`,
      });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Correction failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const filteredResults = workspace.results.filter((r) =>
    statusFilter === 'all' ? true : r.workflow_status === statusFilter,
  );

  return (
    <div className="space-y-8">
      {notice && (
        <p
          role={notice.type === 'err' ? 'alert' : 'status'}
          className={`text-sm p-3.5 ${
            notice.type === 'ok'
              ? 'bg-[#F4F0FA] text-[#14101F]'
              : 'bg-red-50 text-red-900'
          }`}
        >
          {notice.text}
        </p>
      )}

      {role === 'judge' && (
        <div className="p-4 bg-[#F4F0FA] text-xs sm:text-sm text-[#14101F]">
          <strong>Judge Scope (Database Profile):</strong> You are assigned to{' '}
          <strong>{workspace.events.length}</strong> event
          {workspace.events.length === 1 ? '' : 's'}. You can only enter,
          edit drafts/returned records, and submit results for your assigned
          events. Judges cannot approve or publish results.
        </div>
      )}

      {/* 1. Judge / Staff Score Entry Form */}
      <section className="bg-[#F4F0FA] p-6 space-y-5">
        <div className="pb-1">
          <h2 className="font-display text-2xl font-extrabold text-[#14101F]">
            Record Event Result
          </h2>
          <p className="text-xs text-[#4A4458] mt-0.5">
            All new entries begin as <strong>Draft</strong> or{' '}
            <strong>Submitted</strong>.{' '}
            {role === 'judge'
              ? 'Judges cannot approve or publish official results.'
              : role === 'organiser'
                ? 'Organisers can return issues but cannot approve or publish results.'
                : 'Even administrators advance results through Submitted → Approved → Published.'}
          </p>
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void handleCreateResult(true);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="res-event"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                {role === 'judge' ? 'Assigned Official Event' : 'Official Event'}
              </label>
              <select
                id="res-event"
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                {workspace.events.map((ev) => (
                  <option key={ev.event_id} value={ev.event_id}>
                    {ev.displayName ?? ev.event_name} ({ev.gender_group} · {ev.scoring_category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="res-house"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                House
              </label>
              <select
                id="res-house"
                value={houseId}
                onChange={(e) => setHouseId(e.target.value as HouseId)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                {houses.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.group})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="res-competitor"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Competitor or Team Name
              </label>
              <input
                id="res-competitor"
                type="text"
                value={competitor}
                onChange={(e) => setCompetitor(e.target.value)}
                placeholder="e.g. PATRIOT Relay A or Athlete Name"
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] placeholder:text-[#4A4458] focus:outline-2 focus:outline-[#553C9A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label
                htmlFor="res-status"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Result Status
              </label>
              <select
                id="res-status"
                value={resultStatus}
                onChange={(e) => setResultStatus(e.target.value as ResultStatus)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="FINISHED">FINISHED</option>
                <option value="DNS">DNS (0 pts)</option>
                <option value="DNF">DNF (0 pts)</option>
                <option value="DQ">DQ (0 pts)</option>
                <option value="WITHDRAWN">WITHDRAWN (0 pts)</option>
                <option value="UNRANKED">UNRANKED (0 pts)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="res-position"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Position (Same # for ties)
              </label>
              <input
                id="res-position"
                type="number"
                min={1}
                max={50}
                disabled={resultStatus !== 'FINISHED'}
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFFFFF] text-[#14101F] disabled:opacity-50 focus:outline-2 focus:outline-[#553C9A]"
              />
            </div>

            <div>
              <label
                htmlFor="res-performance"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Time / Distance / Score
              </label>
              <input
                id="res-performance"
                type="text"
                value={performance}
                onChange={(e) => setPerformance(e.target.value)}
                placeholder="e.g. 00:11.42 or 5.85 m"
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFFFFF] text-[#14101F] placeholder:text-[#4A4458] focus:outline-2 focus:outline-[#553C9A]"
              />
            </div>

            <div>
              <label
                htmlFor="res-type"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Measurement Type
              </label>
              <select
                id="res-type"
                value={resultType}
                onChange={(e) =>
                  setResultType(e.target.value as EventResult['result_type'])
                }
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="time">Time</option>
                <option value="distance">Distance</option>
                <option value="height">Height</option>
                <option value="score">Score</option>
                <option value="rank">Rank Only</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="res-medal"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Explicit Medal Award
              </label>
              <select
                id="res-medal"
                disabled={resultStatus !== 'FINISHED'}
                value={medalAward}
                onChange={(e) => setMedalAward(e.target.value as MedalAward)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] disabled:opacity-50 focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="gold">Gold</option>
                <option value="silver">Silver</option>
                <option value="bronze">Bronze</option>
                <option value="none">None</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div>
              <label
                htmlFor="res-notes"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Judge Notes / Evidence Reference (Optional)
              </label>
              <input
                id="res-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Photo-finish verified, lane 4"
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] placeholder:text-[#4A4458] focus:outline-2 focus:outline-[#553C9A]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#4A4458] pt-4 cursor-pointer">
              <input
                type="checkbox"
                checked={isDemo}
                onChange={(e) => setIsDemo(e.target.checked)}
              />
              Mark as DEMO Sample (excluded from Official publication)
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors disabled:opacity-50 cursor-pointer"
            >
              Submit Result
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreateResult(false)}
              className="px-4 py-2 text-sm font-medium bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors disabled:opacity-50 cursor-pointer"
            >
              Save as Draft
            </button>
          </div>
        </form>
      </section>

      {/* 2. Approval Pipeline Queue (Draft -> Submitted -> Approved -> Published + Returned / Unpublished) */}
      <section className="bg-[#FFFFFF] overflow-hidden space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#14101F]">
              Results Approval &amp; Publication Pipeline ({filteredResults.length})
            </h2>
            <p className="text-xs text-[#4A4458] mt-0.5">
              Lifecycle: Draft → Submitted → Approved (Admin) → Published
              (Admin), plus Returned (reason required) &amp; Unpublished (Admin,
              reason required).
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4F0FA] overflow-x-auto">
            {(
              [
                'all',
                'draft',
                'submitted',
                'approved',
                'published',
                'returned',
                'unpublished',
              ] as const
            ).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#553C9A] text-[#FFFFFF]'
                    : 'text-[#4A4458] hover:text-[#14101F]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F0FA] text-[#4A4458] text-xs">
              <tr>
                <th className="py-3 px-4 font-semibold">Event, Competitor &amp; History</th>
                <th className="py-3 px-4 font-semibold">House</th>
                <th className="py-3 px-4 font-semibold text-right">Pos / Mark</th>
                <th className="py-3 px-4 font-semibold">Workflow State</th>
                <th className="py-3 px-4 font-semibold text-right">Role Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredResults.map((res) => (
                <tr key={res.result_id} className="align-top even:bg-[#F4F0FA]/45">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-[#14101F]">
                      {getEventName(res.event_id)}
                    </p>
                    <p className="text-xs text-[#4A4458] mt-0.5">
                      {res.competitor_or_team} ·{' '}
                      <span className="font-mono text-[#4A4458]">
                        {res.result_id} · Rev {res.revision}
                      </span>
                      {res.isDemo ? (
                        <span className="ml-1.5 px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] font-mono font-semibold">
                          DEMO
                        </span>
                      ) : null}
                    </p>
                    {res.rejection_reason && (
                      <p className="text-xs text-red-700 mt-1 font-medium">
                        {res.workflow_status === 'unpublished'
                          ? 'Unpublish reason: '
                          : 'Returned reason: '}
                        {res.rejection_reason}
                      </p>
                    )}

                    {/* Full Step-by-Step Workflow History (T5) */}
                    {res.reviewHistory.length > 0 && (
                      <details className="mt-2 text-[11px] text-[#4A4458]">
                        <summary className="cursor-pointer font-mono text-[#553C9A] hover:underline">
                          History ({res.reviewHistory.length} step
                          {res.reviewHistory.length === 1 ? '' : 's'})
                        </summary>
                        <ol className="mt-1.5 space-y-1 pl-4 list-decimal">
                          {res.reviewHistory.map((h, idx) => (
                            <li key={`${res.result_id}-h-${idx}`}>
                              <span className="font-mono uppercase font-semibold text-[#14101F]">
                                {h.action}
                              </span>{' '}
                              by {h.byName} ({h.byRole}) · Rev {h.revision} ·{' '}
                              {new Date(h.at).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                              {h.reason ? ` — "${h.reason}"` : ''}
                            </li>
                          ))}
                        </ol>
                      </details>
                    )}

                    {/* Inline Edit Form for draft / returned results (T5) */}
                    {editingResult?.result_id === res.result_id && (
                      <div className="mt-3 p-3.5 bg-[#F4F0FA] space-y-3">
                        <p className="text-xs font-semibold text-[#14101F]">
                          Edit &amp; Fix Result ({res.result_id})
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            aria-label="Edit competitor name"
                            value={editCompetitor}
                            onChange={(e) => setEditCompetitor(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                          />
                          <select
                            aria-label="Edit house"
                            value={editHouseId}
                            onChange={(e) => setEditHouseId(e.target.value as HouseId)}
                            className="px-2.5 py-1.5 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                          >
                            {houses.map((h) => (
                              <option key={h.id} value={h.id}>
                                {h.name}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Edit result status"
                            value={editStatus}
                            onChange={(e) =>
                              setEditStatus(e.target.value as ResultStatus)
                            }
                            className="px-2.5 py-1.5 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                          >
                            <option value="FINISHED">FINISHED</option>
                            <option value="DNS">DNS</option>
                            <option value="DNF">DNF</option>
                            <option value="DQ">DQ</option>
                            <option value="WITHDRAWN">WITHDRAWN</option>
                            <option value="UNRANKED">UNRANKED</option>
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            aria-label="Edit position"
                            disabled={editStatus !== 'FINISHED'}
                            value={editPos}
                            onChange={(e) => setEditPos(e.target.value)}
                            className="px-2.5 py-1.5 text-xs font-mono bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                          />
                          <input
                            type="text"
                            aria-label="Edit performance mark"
                            value={editPerf}
                            onChange={(e) => setEditPerf(e.target.value)}
                            className="px-2.5 py-1.5 text-xs font-mono bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                          />
                          <select
                            aria-label="Edit measurement type"
                            value={editType}
                            onChange={(e) =>
                              setEditType(e.target.value as EventResult['result_type'])
                            }
                            className="px-2.5 py-1.5 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                          >
                            <option value="time">Time</option>
                            <option value="distance">Distance</option>
                            <option value="height">Height</option>
                            <option value="score">Score</option>
                            <option value="rank">Rank Only</option>
                          </select>
                          <select
                            aria-label="Edit medal award"
                            disabled={editStatus !== 'FINISHED'}
                            value={editMedal}
                            onChange={(e) => setEditMedal(e.target.value as MedalAward)}
                            className="px-2.5 py-1.5 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                          >
                            <option value="gold">Gold</option>
                            <option value="silver">Silver</option>
                            <option value="bronze">Bronze</option>
                            <option value="none">None</option>
                          </select>
                          <input
                            type="text"
                            aria-label="Edit notes"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Optional notes"
                            className="px-2.5 py-1.5 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSaveEditDraft(true)}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                          >
                            Save &amp; Resubmit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSaveEditDraft(false)}
                            className="px-3 py-1.5 text-xs font-medium bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
                          >
                            Save Draft
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingResult(null)}
                            className="px-2.5 py-1.5 text-xs text-[#4A4458] hover:text-[#14101F] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-[#4A4458] whitespace-nowrap">
                    {getHouseName(res.house_id)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    <p className="font-semibold text-[#14101F]">
                      {res.result_status === 'FINISHED'
                        ? `#${res.position}`
                        : res.result_status}{' '}
                      · {res.performance}
                    </p>
                    <p className="text-xs text-[#4A4458] capitalize">
                      Medal: {res.medal_award}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                    <span
                      className={`font-semibold uppercase ${
                        res.workflow_status === 'published'
                          ? 'text-[#553C9A]'
                          : res.workflow_status === 'approved'
                            ? 'text-[#14101F]'
                            : res.workflow_status === 'returned' ||
                                res.workflow_status === 'unpublished'
                              ? 'text-red-700'
                              : 'text-[#4A4458]'
                      }`}
                    >
                      {res.workflow_status}
                    </span>
                    <p className="text-[#4A4458] mt-0.5">
                      {res.workflow_status === 'published' && res.approved
                        ? 'Public & counts'
                        : 'Hidden from public'}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      {(res.workflow_status === 'draft' ||
                        res.workflow_status === 'returned') && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEditDraft(res)}
                            className="px-2.5 py-1.5 text-xs font-medium bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
                          >
                            Edit &amp; Fix
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleTransition(res.result_id, 'submitted')
                            }
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                          >
                            {res.workflow_status === 'returned'
                              ? 'Resubmit'
                              : 'Submit'}
                          </button>
                        </>
                      )}

                      {res.workflow_status === 'submitted' && role === 'admin' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void handleTransition(res.result_id, 'approved')
                          }
                          className="px-2.5 py-1.5 text-xs font-semibold bg-[#14101F] text-[#FFFFFF] hover:bg-[#553C9A] transition-colors cursor-pointer"
                        >
                          Approve
                        </button>
                      )}

                      {res.workflow_status === 'submitted' &&
                        (role === 'organiser' || role === 'admin') && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setReasonPrompt({
                                resultId: res.result_id,
                                targetStatus: 'returned',
                              });
                              setReasonInput('');
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium bg-red-50 text-red-900 hover:bg-red-100 cursor-pointer transition-colors"
                          >
                            Return
                          </button>
                        )}

                      {res.workflow_status === 'approved' && role === 'admin' && (
                        <>
                          {!res.isDemo && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleTransition(res.result_id, 'published')
                              }
                              className="px-2.5 py-1.5 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                            >
                              Publish
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setReasonPrompt({
                                resultId: res.result_id,
                                targetStatus: 'returned',
                              });
                              setReasonInput('');
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium bg-red-50 text-red-900 hover:bg-red-100 cursor-pointer transition-colors"
                          >
                            Return
                          </button>
                        </>
                      )}

                      {res.workflow_status === 'published' && role === 'admin' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openCorrection(res)}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
                          >
                            Correct (Rev {res.revision + 1})
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setReasonPrompt({
                                resultId: res.result_id,
                                targetStatus: 'unpublished',
                              });
                              setReasonInput('');
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium bg-red-50 text-red-900 hover:bg-red-100 cursor-pointer transition-colors"
                          >
                            Unpublish
                          </button>
                        </>
                      )}

                      {res.workflow_status === 'unpublished' && role === 'admin' && (
                        <>
                          {!res.isDemo && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleTransition(res.result_id, 'published')
                              }
                              className="px-2.5 py-1.5 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                            >
                              Re-publish
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setReasonPrompt({
                                resultId: res.result_id,
                                targetStatus: 'returned',
                              });
                              setReasonInput('');
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium bg-red-50 text-red-900 hover:bg-red-100 cursor-pointer transition-colors"
                          >
                            Return to Judge
                          </button>
                        </>
                      )}
                    </div>

                    {/* Inline Mandatory Reason Box for Return (T5) or Unpublish (T8) */}
                    {reasonPrompt?.resultId === res.result_id && (
                      <div className="mt-3 p-3 bg-[#F4F0FA] text-left space-y-2">
                        <label
                          htmlFor={`reason-${res.result_id}`}
                          className="block text-xs font-semibold text-[#14101F]"
                        >
                          {reasonPrompt.targetStatus === 'unpublished'
                            ? 'Mandatory reason for unpublishing (removes from public standings)'
                            : 'Mandatory reason for returning to Judge'}
                        </label>
                        <input
                          id={`reason-${res.result_id}`}
                          type="text"
                          value={reasonInput}
                          onChange={(e) => setReasonInput(e.target.value)}
                          placeholder={
                            reasonPrompt.targetStatus === 'unpublished'
                              ? 'e.g. Photo-finish review requested'
                              : 'e.g. Confirm lane timing sheet'
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleTransition(
                                res.result_id,
                                reasonPrompt.targetStatus,
                                reasonInput,
                              )
                            }
                            className="px-2.5 py-1 text-xs font-semibold bg-red-700 text-white cursor-pointer"
                          >
                            {reasonPrompt.targetStatus === 'unpublished'
                              ? 'Confirm Unpublish'
                              : 'Confirm Return'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReasonPrompt(null);
                              setReasonInput('');
                            }}
                            className="px-2.5 py-1 text-xs text-[#4A4458] hover:text-[#14101F] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Admin Attributable Correction Modal (A07) */}
      {correctTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="correct-result-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14101F]/65 p-4"
        >
          <form
            onSubmit={handleSubmitCorrection}
            className="w-full max-w-lg bg-[#FFFFFF] p-6 space-y-4"
          >
            <div>
              <p className="text-xs font-mono text-[#4A4458]">
                Attributable Revision · Current Rev {correctTarget.revision} → Rev{' '}
                {correctTarget.revision + 1}
              </p>
              <h3
                id="correct-result-title"
                className="font-display text-2xl font-extrabold text-[#14101F] mt-0.5"
              >
                Correct Published Result ({correctTarget.competitor_or_team})
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="corr-status"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Result Status
                </label>
                <select
                  id="corr-status"
                  value={correctStatus}
                  onChange={(e) => setCorrectStatus(e.target.value as ResultStatus)}
                  className="w-full px-3 py-2 text-sm bg-[#F4F0FA] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                >
                  <option value="FINISHED">FINISHED</option>
                  <option value="DQ">DQ (0 pts)</option>
                  <option value="DNS">DNS (0 pts)</option>
                  <option value="DNF">DNF (0 pts)</option>
                  <option value="WITHDRAWN">WITHDRAWN (0 pts)</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="corr-pos"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Corrected Position
                </label>
                <input
                  id="corr-pos"
                  type="number"
                  min={1}
                  max={50}
                  disabled={correctStatus !== 'FINISHED'}
                  value={correctPos}
                  onChange={(e) => setCorrectPos(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F4F0FA] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>
              <div>
                <label
                  htmlFor="corr-perf"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Corrected Mark / Score
                </label>
                <input
                  id="corr-perf"
                  type="text"
                  value={correctPerf}
                  onChange={(e) => setCorrectPerf(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F4F0FA] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>
              <div>
                <label
                  htmlFor="corr-medal"
                  className="block text-xs font-semibold text-[#4A4458] mb-1"
                >
                  Corrected Medal
                </label>
                <select
                  id="corr-medal"
                  disabled={correctStatus !== 'FINISHED'}
                  value={correctMedal}
                  onChange={(e) => setCorrectMedal(e.target.value as MedalAward)}
                  className="w-full px-3 py-2 text-sm bg-[#F4F0FA] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                >
                  <option value="gold">Gold</option>
                  <option value="silver">Silver</option>
                  <option value="bronze">Bronze</option>
                  <option value="none">None</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="corr-reason"
                className="block text-xs font-semibold text-[#4A4458] mb-1"
              >
                Mandatory Audit Reason (Preserved Permanently)
              </label>
              <textarea
                id="corr-reason"
                required
                minLength={5}
                rows={3}
                value={correctReason}
                onChange={(e) => setCorrectReason(e.target.value)}
                placeholder="Explain why this revision is being issued (e.g. Photo-finish appeal upheld by Jury)."
                className="w-full px-3 py-2 text-sm bg-[#F4F0FA] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCorrectTarget(null)}
                className="px-4 py-2 text-sm font-medium text-[#4A4458] hover:text-[#14101F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
              >
                Save Revision &amp; Recalculate
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
