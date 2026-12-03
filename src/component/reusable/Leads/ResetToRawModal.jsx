import React, { useState, useEffect, useMemo, useRef } from 'react';
import { FiAlertTriangle, FiCheckCircle, FiRotateCcw, FiShield, FiTrash2, FiX } from 'react-icons/fi';
import { usePermissions } from '../../../PermissionContext';
import { resetLeadToRaw, bulkResetLeadsToRaw } from '../../../Services/lead/leadService';
import {
  ELIGIBLE_RESET_STATUS_CODES,
  getNormalizedLeadStatusCode,
  getLeadStatusDisplayName,
  isLeadEligibleForRawReset,
  computeBulkResetSelectionSummary,
} from '../../../utils/leadResetHelpers';

export {
  ELIGIBLE_RESET_STATUS_CODES,
  getNormalizedLeadStatusCode,
  getLeadStatusDisplayName,
  isLeadEligibleForRawReset,
};

const ResetToRawModal = ({
  isOpen,
  onClose,
  mode = 'single', // 'single' | 'bulk'
  lead = null,
  selectedLeads = [],
  selectedLeadIds = [],
  onSuccess,
  showToast,
}) => {
  const { hasPermission } = usePermissions();
  const canClearHistory = hasPermission('LEAD_STATUS_HISTORY_CLEAR');

  const [step, setStep] = useState('select'); // 'select' | 'confirm_clear' | 'result'
  const [historyHandling, setHistoryHandling] = useState('PRESERVE');
  const [reason, setReason] = useState('');
  const [clearAcknowledged, setClearAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bulkResult, setBulkResult] = useState(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep('select');
    setHistoryHandling('PRESERVE');
    setReason('');
    setClearAcknowledged(false);
    setSubmitting(false);
    setError('');
    setBulkResult(null);
    inFlightRef.current = false;
  }, [isOpen]);

  const bulkSummary = useMemo(() => {
    if (mode !== 'bulk') return { total: 0, eligibleCount: 0, ineligibleCount: 0, uniqueIds: [] };
    return computeBulkResetSelectionSummary(selectedLeads, selectedLeadIds);
  }, [mode, selectedLeads, selectedLeadIds]);

  if (!isOpen) return null;

  const singleLeadId = typeof lead?.id === 'object' ? lead.id?.id : (lead?.id || lead?.leadId);
  const effectivePolicy = canClearHistory ? historyHandling : 'PRESERVE';

  const executeReset = async () => {
    if (inFlightRef.current || submitting) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setError('');

    try {
      const payload = {
        historyHandling: effectivePolicy,
        reason: reason.trim() || undefined,
      };

      if (mode === 'single') {
        const res = await resetLeadToRaw(singleLeadId, payload);
        if (res?.data?.success) {
          showToast?.(
            effectivePolicy === 'CLEAR'
              ? 'Lead reset to RAW and status history cleared'
              : 'Lead reset to RAW with status history preserved',
            'success'
          );
          await onSuccess?.(res.data.data);
          onClose();
        } else {
          setError(res?.data?.message || 'Failed to reset lead to RAW.');
        }
      } else {
        const res = await bulkResetLeadsToRaw({
          leadIds: bulkSummary.uniqueIds,
          ...payload,
        });
        const data = res?.data?.data;
        if (res?.data?.success && data) {
          setBulkResult(data);
          setStep('result');
          if (data.successfulCount > 0) {
            showToast?.(
              `Reset ${data.successfulCount} of ${data.totalRequested} lead(s) to RAW`,
              'success'
            );
            await onSuccess?.(data);
          } else {
            showToast?.('No leads were reset to RAW. Review batch details.', 'warning');
          }
        } else {
          setError(res?.data?.message || 'Failed to bulk reset leads to RAW.');
        }
      }
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to reset lead(s) to RAW.';
      setError(msg);
      showToast?.(msg, 'error');
    } finally {
      setSubmitting(false);
      inFlightRef.current = false;
    }
  };

  const handlePrimarySubmit = () => {
    setError('');
    if (mode === 'bulk' && bulkSummary.eligibleCount === 0) {
      setError('None of the selected leads have an eligible status (NOT_INTERESTED, BAD, or FINALLY_NOT_CONNECTED).');
      return;
    }
    if (effectivePolicy === 'CLEAR' && step === 'select') {
      setClearAcknowledged(false);
      setStep('confirm_clear');
      return;
    }
    executeReset();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300">
              <FiRotateCcw size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-wide">
                {mode === 'bulk' ? 'Reset Selected Leads to RAW' : 'Reset Lead to RAW'}
              </h3>
              <p className="text-[11px] text-slate-300">
                Admin status reset with explicit history control
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer bg-transparent border-none disabled:opacity-40"
            title="Close"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
              <FiAlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 'select' && (
            <>
              {/* Target / Summary Card */}
              {mode === 'single' ? (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lead</div>
                    <div className="font-bold text-slate-800 mt-0.5 truncate" title={lead?.fullName}>
                      {lead?.fullName || 'N/A'}
                    </div>
                    {lead?.leadCode && (
                      <div className="text-[11px] text-slate-500 font-mono">{lead.leadCode}</div>
                    )}
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Current Status</div>
                    <div className="mt-1">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                        {getLeadStatusDisplayName(lead)}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Target Status</div>
                    <div className="mt-1">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
                        Raw (RAW)
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Selected</div>
                      <div className="text-lg font-extrabold text-slate-800 mt-0.5">{bulkSummary.total}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-[10px] font-bold uppercase text-emerald-600">Eligible</div>
                      <div className="text-lg font-extrabold text-emerald-700 mt-0.5">{bulkSummary.eligibleCount}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <div className="text-[10px] font-bold uppercase text-amber-600">Ineligible</div>
                      <div className="text-lg font-extrabold text-amber-700 mt-0.5">{bulkSummary.ineligibleCount}</div>
                    </div>
                  </div>
                  {bulkSummary.ineligibleCount > 0 && (
                    <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200 text-[11px] text-amber-900">
                      Only leads in <strong>Not Interested</strong>, <strong>Bad</strong>, or <strong>Finally Not Connected</strong> can be reset to <strong>RAW</strong>. Ineligible leads will be skipped and reported in the batch summary.
                    </div>
                  )}
                </div>
              )}

              {/* History Handling Options */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Status History Handling
                </label>
                <div className="space-y-2.5">
                  <label
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      effectivePolicy === 'PRESERVE'
                        ? 'border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500/30'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="historyHandling"
                      value="PRESERVE"
                      checked={effectivePolicy === 'PRESERVE'}
                      onChange={() => setHistoryHandling('PRESERVE')}
                      className="mt-0.5 accent-indigo-600 cursor-pointer"
                    />
                    <div className="flex-1 text-xs">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <FiShield size={13} className="text-indigo-600" />
                        <span>Preserve Existing Status History</span>
                      </div>
                      <p className="text-slate-600 mt-0.5 leading-relaxed">
                        Retains every previous status history entry and appends a new transition to <strong>RAW</strong> recorded under your admin account.
                      </p>
                    </div>
                  </label>

                  {canClearHistory && (
                    <label
                      className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                        effectivePolicy === 'CLEAR'
                          ? 'border-rose-500 bg-rose-50/60 ring-1 ring-rose-500/30'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="historyHandling"
                        value="CLEAR"
                        checked={effectivePolicy === 'CLEAR'}
                        onChange={() => setHistoryHandling('CLEAR')}
                        className="mt-0.5 accent-rose-600 cursor-pointer"
                      />
                      <div className="flex-1 text-xs">
                        <div className="font-bold text-rose-900 flex items-center gap-1.5">
                          <FiTrash2 size={13} className="text-rose-600" />
                          <span>Clear Complete Status History</span>
                        </div>
                        <p className="text-rose-800/80 mt-0.5 leading-relaxed">
                          Permanently removes the status history journey for the reset lead(s) while keeping the lead, assignments, follow-ups, notes, and independent audit logs intact.
                        </p>
                      </div>
                    </label>
                  )}
                </div>
              </div>

              {/* Reason / Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Reset Reason <span className="font-normal text-slate-400">(optional, max 500 chars)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Enter reason for resetting lead(s) back to RAW..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 resize-none"
                />
              </div>
            </>
          )}

          {step === 'confirm_clear' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm text-rose-800">
                  <FiAlertTriangle size={18} className="text-rose-600 shrink-0" />
                  <span>Confirm Permanent Status History Deletion</span>
                </div>
                <p className="text-xs leading-relaxed">
                  You selected <strong>Clear Complete Status History</strong> while resetting{' '}
                  {mode === 'bulk' ? (
                    <strong>{bulkSummary.eligibleCount} eligible lead(s)</strong>
                  ) : (
                    <strong>{lead?.fullName || lead?.leadCode || 'this lead'}</strong>
                  )}{' '}
                  to <strong>RAW</strong>.
                </p>
                <ul className="text-xs list-disc pl-5 space-y-1 text-rose-800">
                  <li>All existing status history records for the reset lead(s) will be permanently removed.</li>
                  <li>This action cannot be undone from the status history timeline.</li>
                  <li>Lead profile, counselor assignment, assignment history, follow-ups, notes, and system audit logs will remain preserved.</li>
                </ul>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={clearAcknowledged}
                  onChange={(e) => setClearAcknowledged(e.target.checked)}
                  className="w-4 h-4 accent-rose-600 cursor-pointer"
                />
                <span>I understand that the complete status history journey will be cleared and logged to the audit trail.</span>
              </label>
            </div>
          )}

          {step === 'result' && bulkResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Requested</div>
                  <div className="text-base font-extrabold text-slate-800">{bulkResult.totalRequested}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold uppercase text-emerald-600">Succeeded</div>
                  <div className="text-base font-extrabold text-emerald-700">{bulkResult.successfulCount}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[10px] font-bold uppercase text-amber-600">Skipped</div>
                  <div className="text-base font-extrabold text-amber-700">{bulkResult.skippedCount}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                  <div className="text-[10px] font-bold uppercase text-rose-600">Failed</div>
                  <div className="text-base font-extrabold text-rose-700">{bulkResult.failedCount}</div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-2 px-3 font-bold">Lead</th>
                      <th className="py-2 px-3 font-bold">Prev Status</th>
                      <th className="py-2 px-3 font-bold">Outcome</th>
                      <th className="py-2 px-3 font-bold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(bulkResult.results || []).map((item, idx) => (
                      <tr key={`${item.leadId || 'null'}-${idx}`} className="hover:bg-slate-50">
                        <td className="py-2 px-3">
                          <div className="font-semibold text-slate-800">{item.leadName || item.leadCode || item.leadId}</div>
                          {item.leadCode && <div className="text-[10px] text-slate-400 font-mono">{item.leadCode}</div>}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{item.previousStatus || '-'}</td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.outcome === 'SUCCESS'
                                ? 'bg-emerald-100 text-emerald-700'
                                : item.outcome === 'SKIPPED'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {item.outcome}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-500">
                          {item.outcome === 'SUCCESS'
                            ? `Reset to ${item.resultingStatus || 'Raw'}${item.clearedHistoryCount > 0 ? ` (${item.clearedHistoryCount} history cleared)` : ''}`
                            : item.failureReason || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          {step === 'select' && (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePrimarySubmit}
                disabled={submitting || (mode === 'bulk' && bulkSummary.eligibleCount === 0)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white rounded-xl transition-all cursor-pointer border-none disabled:opacity-50 disabled:cursor-not-allowed ${
                  effectivePolicy === 'CLEAR'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {submitting ? (
                  <span>Processing...</span>
                ) : effectivePolicy === 'CLEAR' ? (
                  <span>Continue to Clear Confirmation</span>
                ) : (
                  <>
                    <FiCheckCircle size={14} />
                    <span>Reset to RAW</span>
                  </>
                )}
              </button>
            </>
          )}

          {step === 'confirm_clear' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep('select');
                  setError('');
                }}
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                Back
              </button>
              <button
                type="button"
                onClick={executeReset}
                disabled={submitting || !clearAcknowledged}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all cursor-pointer border-none disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FiTrash2 size={14} />
                <span>{submitting ? 'Resetting...' : 'Confirm Clear History & Reset to RAW'}</span>
              </button>
            </>
          )}

          {step === 'result' && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer border-none"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetToRawModal;
