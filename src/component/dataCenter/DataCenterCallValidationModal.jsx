import { useEffect, useMemo, useState } from 'react';
import {
  FiPhoneCall as PhoneCall,
  FiPhoneOff as PhoneOff,
  FiCheckCircle as CheckCircle2,
  FiSlash as Ban,
  FiX as X,
  FiArrowLeft as ArrowLeft,
  FiAlertTriangle as AlertTriangle,
  FiEdit2 as Edit2,
} from 'react-icons/fi';
import {
  applyValidationDecision,
  markCommunityComplete,
} from '../../Services/dataCenter/dataCenterService';

const WRONG_NUMBER_PRESETS = [
  'Invalid / non-existent number',
  'Belongs to another person',
  'Repeatedly switched off / not reachable',
  'Disconnected / incoming barred',
];

const BAD_DATA_PRESETS = [
  'Fake / spam / junk student entry',
  'Not a genuine applicant',
  'Abusive / prank caller',
  'Duplicate or irrelevant student data',
];

const VALIDATED_PRESETS = [
  'Phone verified & student confirmed details',
  'Academic details confirmed — ready for Community',
];

const COMMUNITY_PRESETS = [
  'Student counseled & ready for Leads CRM transfer',
  'Course & fee details shared, student interested',
];

const DataCenterCallValidationModal = ({
  open,
  record,
  accessSummary,
  onClose,
  onSuccess,
  onOpenEditModal,
  showToast,
}) => {
  const [selectedStageAction, setSelectedStageAction] = useState(null); // null | 'VALIDATED' | 'WRONG_NUMBER' | 'BAD' | 'COMMUNITY_COMPLETE'
  const [reasonText, setReasonText] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedStageAction(null);
      setReasonText('');
      setReasonError('');
    }
  }, [open, record?.id]);

  const effectivePerms = useMemo(
    () => new Set(accessSummary?.effectivePermissions || []),
    [accessSummary]
  );

  const hasPerm = (p) => !!accessSummary?.adminAccess || effectivePerms.has(p);

  const missingValidationFields = useMemo(() => {
    if (!record) return [];
    const reqList = [
      { label: 'Full Name', ok: Boolean(record.fullName?.trim()) },
      { label: 'Student Phone', ok: Boolean(record.studentPhone?.trim()) },
      { label: 'State', ok: Boolean(record.state?.trim()) },
      { label: 'City', ok: Boolean(record.city?.trim()) },
      { label: 'Board', ok: Boolean(record.board?.id) },
      { label: 'Stream', ok: Boolean(record.stream?.id) },
    ];
    return reqList.filter((item) => !item.ok).map((item) => item.label);
  }, [record]);

  if (!open || !record) return null;

  const isValidationPhase = record.currentStage === 'COLLECTED' || record.currentStage === 'VALIDATION';
  const isCommunityPhase = record.currentStage === 'COMMUNITY';

  const canValidate = isValidationPhase && hasPerm('DATA_CENTER_MARK_VALIDATED');
  const canWrongNumber = isValidationPhase && hasPerm('DATA_CENTER_MARK_WRONG_NUMBER');
  const canBad = isValidationPhase && hasPerm('DATA_CENTER_MARK_BAD');
  const canCommunityComplete =
    isCommunityPhase &&
    record.communityStatus !== 'COMPLETED' &&
    !record.transferredToLead &&
    hasPerm('DATA_CENTER_MARK_COMMUNITY');

  const canEditFields =
    accessSummary?.adminAccess ||
    effectivePerms.has('DATA_CENTER_VIEW_ALL') ||
    (record.currentStage === 'COLLECTED' &&
      (hasPerm('DATA_CENTER_UPDATE_COLLECTED') || hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA'))) ||
    (record.currentStage === 'VALIDATION' && hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA')) ||
    (record.currentStage === 'COMMUNITY' && hasPerm('DATA_CENTER_UPDATE_COMMUNITY_DATA'));

  const studentName = record.fullName || 'Student Record';
  const phone = record.studentPhone || '';
  const initials = String(studentName).trim().slice(0, 2).toUpperCase() || 'DC';

  const handleSelectAction = (actionKey) => {
    setSelectedStageAction(actionKey);
    setReasonError('');
    if (actionKey === 'VALIDATED') {
      setReasonText(record.validationRemarks || '');
    } else if (actionKey === 'COMMUNITY_COMPLETE') {
      setReasonText(record.communityRemarks || '');
    } else {
      setReasonText(record.rejectionReason || '');
    }
  };

  const handleConfirmSubmit = async () => {
    if (!selectedStageAction) return;

    if (
      (selectedStageAction === 'WRONG_NUMBER' || selectedStageAction === 'BAD') &&
      !reasonText.trim()
    ) {
      setReasonError('Please enter or select a reason before confirming.');
      return;
    }

    if (selectedStageAction === 'VALIDATED' && missingValidationFields.length > 0) {
      setReasonError(
        `Missing mandatory fields (${missingValidationFields.join(', ')}). Fill them in Edit modal before confirming.`
      );
      return;
    }

    try {
      setSubmitting(true);
      setReasonError('');
      let updated;
      if (selectedStageAction === 'COMMUNITY_COMPLETE') {
        updated = await markCommunityComplete(record.id, {
          communityRemarks: reasonText.trim() || undefined,
        });
        showToast?.('Marked Community Complete — ready for Lead Transfer', 'success');
      } else {
        updated = await applyValidationDecision(record.id, {
          outcome: selectedStageAction,
          rejectionReason:
            selectedStageAction === 'WRONG_NUMBER' || selectedStageAction === 'BAD'
              ? reasonText.trim()
              : undefined,
          validationRemarks:
            selectedStageAction === 'VALIDATED' ? reasonText.trim() || undefined : record.validationRemarks || undefined,
        });
        showToast?.(
          selectedStageAction === 'VALIDATED'
            ? 'Marked Validated and moved to Community stage'
            : `Marked as ${selectedStageAction.replace('_', ' ')}`,
          'success'
        );
      }
      onSuccess?.(updated);
      onClose?.();
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to update Data Center stage';
      setReasonError(msg);
      showToast?.(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const stageConfig = {
    VALIDATED: {
      title: 'Confirm Validated & Move to Community',
      subtitle: 'Provide optional call verification remarks, then confirm moving this student to Community.',
      label: 'Validation Remarks (Optional)',
      placeholder: 'Enter notes from validation call...',
      presets: VALIDATED_PRESETS,
      btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      required: false,
    },
    WRONG_NUMBER: {
      title: 'Confirm Wrong Number',
      subtitle: 'Specify why this phone number was marked as Wrong Number before saving.',
      label: 'Reason for Wrong Number *',
      placeholder: 'Enter exact reason (e.g. number belongs to someone else)...',
      presets: WRONG_NUMBER_PRESETS,
      btnClass: 'bg-amber-600 hover:bg-amber-700 text-white',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      required: true,
    },
    BAD: {
      title: 'Confirm Bad Data',
      subtitle: 'Specify why this student record should be marked as Bad Data before saving.',
      label: 'Reason for Bad Data *',
      placeholder: 'Enter exact reason (e.g. spam / fake lead)...',
      presets: BAD_DATA_PRESETS,
      btnClass: 'bg-red-600 hover:bg-red-700 text-white',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      required: true,
    },
    COMMUNITY_COMPLETE: {
      title: 'Confirm Community Complete',
      subtitle: 'Add counseling/enrichment remarks and confirm record readiness for Leads CRM transfer.',
      label: 'Community Enrichment Remarks (Optional)',
      placeholder: 'Enter counseling notes or course interest remarks...',
      presets: COMMUNITY_PRESETS,
      btnClass: 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white',
      badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      required: false,
    },
  };

  const activeCfg = selectedStageAction ? stageConfig[selectedStageAction] : null;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      onClick={() => !submitting && onClose?.()}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">Call &amp; Stage Action</h2>
              <p className="text-xs text-indigo-100 mt-0.5">
                {record.recordCode} • Stage: {record.currentStage} ({record.validationStatus})
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Student Phone Card */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold flex items-center justify-center text-sm">
                {initials}
              </div>
              <div>
                <div className="text-sm font-bold text-gray-900">{studentName}</div>
                <div className="text-xs font-mono text-gray-600 mt-0.5">
                  {phone || 'No phone visible'}
                </div>
              </div>
            </div>
            {canEditFields && onOpenEditModal && (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onOpenEditModal(record);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" /> Edit
              </button>
            )}
          </div>

          {/* STEP 1: Select Stage Outcome */}
          {!selectedStageAction && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Select Call / Stage Outcome
              </h3>

              {isValidationPhase && missingValidationFields.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Missing before Validation:{' '}
                      <strong>{missingValidationFields.join(', ')}</strong>
                    </span>
                  </div>
                  {canEditFields && onOpenEditModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        onOpenEditModal(record);
                      }}
                      className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-semibold hover:bg-amber-700 cursor-pointer"
                    >
                      Fill Fields
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5">
                {canValidate && (
                  <button
                    type="button"
                    onClick={() => handleSelectAction('VALIDATED')}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-left transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <div>
                        <div className="text-sm font-bold text-emerald-900">
                          Mark Validated &amp; Advance to Community
                        </div>
                        <div className="text-xs text-emerald-700">
                          Phone &amp; mandatory details verified — moves record to Community stage
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {canWrongNumber && (
                  <button
                    type="button"
                    onClick={() => handleSelectAction('WRONG_NUMBER')}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-left transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <PhoneOff className="w-5 h-5 text-amber-600 shrink-0" />
                      <div>
                        <div className="text-sm font-bold text-amber-900">Mark Wrong Number</div>
                        <div className="text-xs text-amber-700">
                          Invalid, disconnected, or mismatched number (asks reason &amp; confirms)
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {canBad && (
                  <button
                    type="button"
                    onClick={() => handleSelectAction('BAD')}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-left transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Ban className="w-5 h-5 text-rose-600 shrink-0" />
                      <div>
                        <div className="text-sm font-bold text-rose-900">Mark Bad Data</div>
                        <div className="text-xs text-rose-700">
                          Fake, spam, or non-genuine entry (asks reason &amp; confirms)
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {canCommunityComplete && (
                  <button
                    type="button"
                    onClick={() => handleSelectAction('COMMUNITY_COMPLETE')}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-left transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0" />
                      <div>
                        <div className="text-sm font-bold text-indigo-900">Mark Community Complete</div>
                        <div className="text-xs text-indigo-700">
                          Counseling &amp; enrichment finished — ready for Lead Transfer
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {!canValidate && !canWrongNumber && !canBad && !canCommunityComplete && (
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-600 text-center">
                    No stage decision actions available for this record in its current state ({record.currentStage} / {record.communityStatus}).
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: Reason Input + Confirmation Step for Clicked Stage */}
          {activeCfg && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${activeCfg.badgeClass}`}>
                  {activeCfg.title}
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setSelectedStageAction(null);
                    setReasonError('');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-gray-900 bg-transparent border-none cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Change Outcome
                </button>
              </div>

              <p className="text-xs text-gray-500">{activeCfg.subtitle}</p>

              {selectedStageAction === 'VALIDATED' && missingValidationFields.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                  <span>
                    Missing mandatory validation field(s): <strong>{missingValidationFields.join(', ')}</strong>
                  </span>
                  {canEditFields && onOpenEditModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        onOpenEditModal(record);
                      }}
                      className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-semibold hover:bg-amber-700 cursor-pointer"
                    >
                      Fill Fields Now
                    </button>
                  )}
                </div>
              )}

              {/* Quick Reason Presets */}
              <div className="flex flex-wrap gap-1.5">
                {activeCfg.presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setReasonText(preset);
                      setReasonError('');
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
                      reasonText === preset
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  {activeCfg.label}
                </label>
                <textarea
                  rows={3}
                  value={reasonText}
                  onChange={(e) => {
                    setReasonText(e.target.value);
                    if (reasonError) setReasonError('');
                  }}
                  placeholder={activeCfg.placeholder}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {reasonError && (
                  <p className="text-xs text-rose-600 font-medium mt-1">{reasonError}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelectedStageAction(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmSubmit}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg shadow-xs disabled:opacity-50 cursor-pointer ${activeCfg.btnClass}`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Saving...' : 'Confirm & Save'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DataCenterCallValidationModal;
