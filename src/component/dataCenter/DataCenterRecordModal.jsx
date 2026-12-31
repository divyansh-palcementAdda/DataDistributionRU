import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiX as X,
  FiSave as Save,
  FiCheckCircle as CheckCircle2,
  FiPhoneOff as PhoneOff,
  FiSlash as Ban,
  FiSend as Send,
  FiClock as History,
  FiShield as Shield,
  FiUserCheck as UserCheck,
  FiAlertTriangle as AlertTriangle,
  FiLock as Lock,
} from 'react-icons/fi';
import {
  createCollectedRecord,
  updateCollectedRecord,
  updateValidationRecord,
  applyValidationDecision,
  updateCommunityRecord,
  markCommunityComplete,
  assignDataCenterStageOwner,
  getDataCenterStageHistory,
  getDataCenterAuditHistory,
  getDataCenterRecordTransferHistory,
} from '../../Services/dataCenter/dataCenterService';
import { getCitiesDropdown } from '../../Services/drop-down/dropDownService';
import { evaluateStageReadiness } from './dataCenterValidation';

const formatDateTime = (val) => {
  if (!val) return '-';
  try {
    return new Date(val).toLocaleString();
  } catch {
    return val;
  }
};

const toDateInput = (val) => (val ? String(val).slice(0, 10) : '');
const toDateTimeLocal = (val) => (val ? String(val).slice(0, 16) : '');

const STUDENT_CATEGORY_OPTIONS = [
  'General',
  'OBC',
  'OBC (NCL)',
  'SC',
  'ST',
  'EWS',
  'SC/ST',
  'SEBC',
  'VJ / NT',
  'SBC',
  'Minority',
  'PwD / Divyang',
  'Defence / Ex-Servicemen',
  'Sports Quota',
  'Kashmiri Migrant',
  'NRI / Foreign National',
  'Other',
];

const getAcademicSessionOptions = (backendSessions = [], currentVal = '') => {
  const seen = new Set();
  const options = [];
  const addOpt = (val, label) => {
    if (!val || seen.has(val)) return;
    seen.add(val);
    options.push({ value: val, label: label || val });
  };
  (backendSessions || []).forEach((s) => {
    if (typeof s === 'string') {
      addOpt(s, s);
    } else if (s?.sessionId) {
      addOpt(s.sessionId, s.isCurrent ? `${s.sessionId} (Current)` : s.sessionId);
    }
  });
  const baseYear = new Date().getFullYear();
  for (let y = baseYear + 4; y >= baseYear - 6; y--) {
    const endShort = String(y + 1).slice(-2);
    addOpt(`${y}-${endShort}`, `${y}-${endShort}`);
  }
  if (currentVal && !seen.has(currentVal)) {
    addOpt(currentVal, currentVal);
  }
  return options;
};

const getPassingYearOptions = (currentVal = '') => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let y = currentYear + 5; y >= 1990; y--) {
    years.push(String(y));
  }
  if (currentVal && !years.includes(String(currentVal))) {
    years.unshift(String(currentVal));
  }
  return years;
};

const buildInitialForm = (record) => ({
  fullName: record?.fullName || '',
  studentPhone: record?.studentPhone || '',
  phoneOwnershipType: record?.phoneOwnershipType || 'STUDENT',
  parentGuardianPhone: record?.parentGuardianPhone || '',
  alternatePhoneNumber: record?.alternatePhoneNumber || '',
  email: record?.email || '',
  state: record?.state || '',
  city: record?.city || '',
  country: record?.country || 'India',
  address: record?.address || '',
  preferredStudyState: record?.preferredStudyState || '',
  preferredStudyCity: record?.preferredStudyCity || '',
  dateOfBirth: toDateInput(record?.dateOfBirth),
  gender: record?.gender || '',
  gradeId: record?.grade?.id || '',
  boardId: record?.board?.id || '',
  streamId: record?.stream?.id || '',
  courseTypeId: record?.courseType?.id || '',
  courseId: record?.course?.id || '',
  interestedCourseIds: (record?.interestedCourses || []).map((c) => c.id),
  programId: record?.program?.id || '',
  programIds: (record?.programs || []).map((p) => p.id),
  specialization: record?.specialization || '',
  school: record?.school || '',
  studentCategory: record?.studentCategory || '',
  academicSession: record?.academicSession || '',
  academicYear: record?.academicYear || '',
  passingYear: record?.passingYear || '',
  currentAcademicStatus: record?.currentAcademicStatus || '',
  sourceId: record?.source?.id || '',
  collectionSource: record?.collectionSource || '',
  originalImportSource: record?.originalImportSource || '',
  collectionCampaign: record?.collectionCampaign || '',
  sourceRemarks: record?.sourceRemarks || '',
  validationRemarks: record?.validationRemarks || '',
  communityRemarks: record?.communityRemarks || '',
  lastContactedAt: toDateTimeLocal(record?.lastContactedAt),
  nextFollowUpDate: toDateTimeLocal(record?.nextFollowUpDate),
});

const DataCenterRecordModal = ({
  open,
  mode, // 'create' | 'COLLECTED' | 'VALIDATION' | 'COMMUNITY' | 'ALL'
  editOnly = false,
  highlightFieldKeys = [],
  record,
  accessSummary,
  masters, // { states, grades, boards, streams, courseTypes, courses, programs, users }
  onClose,
  onSaved,
  onRequestTransfer,
  showToast,
}) => {
  const fieldRefs = useRef({});
  const [form, setForm] = useState(() => buildInitialForm(record));
  const [cities, setCities] = useState([]);
  const [preferredCities, setPreferredCities] = useState([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState('details'); // 'details' | 'stageHistory' | 'auditHistory' | 'transferHistory'
  const [stageHistory, setStageHistory] = useState([]);
  const [auditHistory, setAuditHistory] = useState([]);
  const [transferHistory, setTransferHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Validation Outcome controls
  const [rejectionReason, setRejectionReason] = useState(record?.rejectionReason || '');
  const [replacePhoneChecked, setReplacePhoneChecked] = useState(false);
  const [newStudentPhone, setNewStudentPhone] = useState('');

  // Admin Assign owner
  const [assignStage, setAssignStage] = useState(record?.currentStage || 'VALIDATION');
  const [assignUserId, setAssignUserId] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');

  useEffect(() => {
    if (open) {
      setForm(buildInitialForm(record));
      setRejectionReason(record?.rejectionReason || '');
      setReplacePhoneChecked(false);
      setNewStudentPhone('');
      setActiveSubTab('details');
      setStageHistory([]);
      setAuditHistory([]);
      setTransferHistory([]);
      setAssignStage(record?.currentStage || 'VALIDATION');
    }
  }, [open, record]);

  // Synchronize City options with selected State
  useEffect(() => {
    if (!open || !form.state) {
      setCities([]);
      return;
    }
    let cancelled = false;
    setLoadingCities(true);
    getCitiesDropdown(form.state)
      .then((res) => {
        if (cancelled) return;
        const list = res?.data || res || [];
        setCities(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setCities([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingCities(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, form.state]);

  // Synchronize Preferred Study City options with selected Preferred Study State
  useEffect(() => {
    if (!open || !form.preferredStudyState) {
      setPreferredCities([]);
      return;
    }
    let cancelled = false;
    getCitiesDropdown(form.preferredStudyState)
      .then((res) => {
        if (cancelled) return;
        const list = res?.data || res || [];
        setPreferredCities(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setPreferredCities([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, form.preferredStudyState]);

  const effectivePerms = useMemo(
    () => new Set(accessSummary?.effectivePermissions || []),
    [accessSummary]
  );

  const stageForConfig =
    mode === 'create'
      ? 'COLLECTED'
      : mode === 'VALIDATION'
      ? 'VALIDATION'
      : record?.currentStage || mode;
  const stageFieldMap = useMemo(() => {
    const map = {};
    (accessSummary?.stageFieldConfigs || []).forEach((cfg) => {
      if (cfg.stage === stageForConfig) {
        map[cfg.fieldKey] = cfg;
      }
    });
    return map;
  }, [accessSummary, stageForConfig]);

  const hasPerm = (perm) => accessSummary?.adminAccess || effectivePerms.has(perm);
  const canReadField = (key) => {
    if (accessSummary?.adminAccess) return true;
    if (stageFieldMap[key] && stageFieldMap[key].visibleByDefault === false) return false;
    return !!accessSummary?.readableFields?.[key];
  };
  const canWriteField = (key) => {
    if (accessSummary?.adminAccess) return true;
    if (stageFieldMap[key] && stageFieldMap[key].editableByDefault === false) return false;
    if (mode === 'create') {
      return canReadField(key) && (!!accessSummary?.writableFields?.[key] || key === 'studentPhone');
    }
    return !!accessSummary?.writableFields?.[key];
  };

  const COLLECTED_FORM_KEYS = useMemo(
    () => new Set(['fullName', 'studentPhone', 'collectionSource', 'stream']),
    []
  );
  const VALIDATION_FORM_KEYS = useMemo(
    () => new Set(['fullName', 'studentPhone', 'state', 'city', 'stream', 'board', 'school', 'validationRemarks']),
    []
  );

  const isMandatory = (key) => {
    if (stageForConfig === 'COLLECTED') {
      return key === 'studentPhone' || key === 'collectionSource';
    }
    if (stageForConfig === 'VALIDATION') {
      return ['fullName', 'studentPhone', 'city', 'state', 'stream', 'board'].includes(key);
    }
    if (stageFieldMap[key]) return !!stageFieldMap[key].mandatoryForCompletion;
    return false;
  };

  const isStageVisible = (key) => {
    if (stageForConfig === 'COLLECTED' && !COLLECTED_FORM_KEYS.has(key)) return false;
    if (stageForConfig === 'VALIDATION' && !VALIDATION_FORM_KEYS.has(key)) return false;
    if (accessSummary?.adminAccess) return true;
    if (stageFieldMap[key] && stageFieldMap[key].visibleByDefault === false) return false;
    return canReadField(key);
  };

  const isFieldDisabled = (key) => !canWriteField(key);

  const loadHistories = async (tab) => {
    if (!record?.id) return;
    setActiveSubTab(tab);
    try {
      setLoadingHistory(true);
      if (tab === 'stageHistory') {
        const res = await getDataCenterStageHistory(record.id);
        setStageHistory(Array.isArray(res) ? res : []);
      } else if (tab === 'auditHistory') {
        const res = await getDataCenterAuditHistory(record.id);
        setAuditHistory(Array.isArray(res) ? res : []);
      } else if (tab === 'transferHistory') {
        const res = await getDataCenterRecordTransferHistory(record.id);
        setTransferHistory(Array.isArray(res) ? res : []);
      }
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Unable to load history', 'error');
    } finally {
      setLoadingHistory(false);
    }
  };

  const liveReadiness = useMemo(
    () =>
      evaluateStageReadiness({
        form,
        record,
        accessSummary,
        stage: stageForConfig,
        validCitiesForState: cities,
      }),
    [form, record, accessSummary, stageForConfig, cities]
  );

  const missingHighlightSet = useMemo(() => {
    const merged = new Set(highlightFieldKeys || []);
    if (stageForConfig === 'VALIDATION') {
      liveReadiness.missingKeys.forEach((k) => merged.add(k));
    }
    return merged;
  }, [highlightFieldKeys, stageForConfig, liveReadiness.missingKeys]);

  // Focus first missing highlighted field when opened via Fill Fields
  useEffect(() => {
    if (!open || !highlightFieldKeys || highlightFieldKeys.length === 0) return;
    const timer = setTimeout(() => {
      for (const k of highlightFieldKeys) {
        const el = fieldRefs.current[k];
        if (el && !el.disabled && typeof el.focus === 'function') {
          el.focus();
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          break;
        }
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [open, highlightFieldKeys]);

  const inputHighlightClass = (key) =>
    missingHighlightSet.has(key)
      ? 'border-amber-400 ring-2 ring-amber-200 bg-amber-50/30'
      : '';

  const buildSanitizedPayload = () => {
    const payload = {};
    const setTextIfWritable = (permKey, dtoKey, value) => {
      if (!canWriteField(permKey)) return;
      const trimmed = value?.trim() || '';
      payload[dtoKey] = mode === 'create' ? (trimmed === '' ? null : trimmed) : trimmed;
    };
    const setIfWritable = (permKey, dtoKey, value) => {
      if (!canWriteField(permKey)) return;
      payload[dtoKey] = value === '' ? null : value;
    };

    setTextIfWritable('fullName', 'fullName', form.fullName);
    if (canWriteField('studentPhone')) {
      const effectivePhone =
        form.phoneOwnershipType === 'PARENT_OR_GUARDIAN' && replacePhoneChecked && newStudentPhone.trim()
          ? newStudentPhone.trim()
          : form.studentPhone?.trim();
      payload.studentPhone = effectivePhone || null;
      payload.phoneOwnershipType = form.phoneOwnershipType;
    }
    setTextIfWritable('parentGuardianPhone', 'parentGuardianPhone', form.parentGuardianPhone);
    setTextIfWritable('alternatePhoneNumber', 'alternatePhoneNumber', form.alternatePhoneNumber);
    setTextIfWritable('email', 'email', form.email);
    setTextIfWritable('state', 'state', form.state);
    setTextIfWritable('city', 'city', form.city);
    setTextIfWritable('country', 'country', form.country);
    setTextIfWritable('address', 'address', form.address);

    if (canWriteField('preferredLocation')) {
      payload.preferredStudyState = mode === 'create' ? (form.preferredStudyState || null) : (form.preferredStudyState || '');
      payload.preferredStudyCity = mode === 'create' ? (form.preferredStudyCity || null) : (form.preferredStudyCity || '');
    }
    if (canWriteField('personalDetails')) {
      payload.dateOfBirth = form.dateOfBirth || null;
      payload.gender = mode === 'create' ? (form.gender || null) : (form.gender || '');
    }
    setIfWritable('grade', 'gradeId', form.gradeId || null);
    setIfWritable('board', 'boardId', form.boardId || null);
    setIfWritable('stream', 'streamId', form.streamId || null);
    setIfWritable('courseType', 'courseTypeId', form.courseTypeId || null);
    setIfWritable('course', 'courseId', form.courseId || null);
    if (canWriteField('interestedCourses')) {
      payload.interestedCourseIds = form.interestedCourseIds || [];
    }
    if (canWriteField('program')) {
      payload.programId = form.programId || null;
      payload.programIds = form.programIds || [];
    }
    setTextIfWritable('specialization', 'specialization', form.specialization);
    setTextIfWritable('school', 'school', form.school);
    if (canWriteField('academicDetails')) {
      payload.studentCategory = mode === 'create' ? (form.studentCategory?.trim() || null) : (form.studentCategory?.trim() || '');
      payload.academicSession = mode === 'create' ? (form.academicSession?.trim() || null) : (form.academicSession?.trim() || '');
      payload.academicYear = mode === 'create' ? (form.academicYear?.trim() || null) : (form.academicYear?.trim() || '');
      payload.passingYear = form.passingYear ? Number(form.passingYear) : null;
      payload.currentAcademicStatus = mode === 'create' ? (form.currentAcademicStatus?.trim() || null) : (form.currentAcademicStatus?.trim() || '');
    }
    if (canWriteField('collectionSource')) {
      payload.sourceId = form.sourceId || null;
      payload.collectionSource = mode === 'create' ? (form.collectionSource?.trim() || null) : (form.collectionSource?.trim() || '');
      if (stageForConfig !== 'COLLECTED') {
        payload.originalImportSource = mode === 'create' ? (form.originalImportSource?.trim() || null) : (form.originalImportSource?.trim() || '');
        payload.collectionCampaign = mode === 'create' ? (form.collectionCampaign?.trim() || null) : (form.collectionCampaign?.trim() || '');
        payload.sourceRemarks = mode === 'create' ? (form.sourceRemarks?.trim() || null) : (form.sourceRemarks?.trim() || '');
      }
    }
    setTextIfWritable('validationRemarks', 'validationRemarks', form.validationRemarks);
    setTextIfWritable('communityRemarks', 'communityRemarks', form.communityRemarks);
    if (canWriteField('followUp')) {
      payload.lastContactedAt = form.lastContactedAt || null;
      payload.nextFollowUpDate = form.nextFollowUpDate || null;
    }
    return payload;
  };

  const handleSaveDetails = async () => {
    try {
      setSaving(true);
      const payload = buildSanitizedPayload();
      let savedRecord = null;
      if (mode === 'create') {
        if (!form.studentPhone?.trim()) {
          showToast?.('Student phone number is required', 'error');
          return;
        }
        if (!form.sourceId && !form.collectionSource?.trim()) {
          showToast?.('Active Source selection is required', 'error');
          return;
        }
        savedRecord = await createCollectedRecord(payload);
        showToast?.('Collected record created and queued for validation', 'success');
      } else if (
        record.currentStage === 'VALIDATION' ||
        (record.currentStage === 'COLLECTED' &&
          (mode === 'VALIDATION' || (!hasPerm('DATA_CENTER_UPDATE_COLLECTED') && hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA'))))
      ) {
        savedRecord = await updateValidationRecord(record.id, payload);
        showToast?.('Validation data saved', 'success');
      } else if (record.currentStage === 'COLLECTED') {
        savedRecord = await updateCollectedRecord(record.id, payload);
        showToast?.('Collected record updated', 'success');
      } else {
        savedRecord = await updateCommunityRecord(record.id, payload);
        showToast?.('Community enrichment saved', 'success');
      }
      onSaved?.(savedRecord);
      onClose?.();
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to save record', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleValidationDecision = async (outcome) => {
    if ((outcome === 'WRONG_NUMBER' || outcome === 'BAD') && !rejectionReason.trim()) {
      showToast?.(`Please provide a rejection reason for ${outcome.replace('_', ' ')}`, 'error');
      return;
    }
    if (form.phoneOwnershipType === 'PARENT_OR_GUARDIAN' && replacePhoneChecked && !newStudentPhone.trim()) {
      showToast?.('Enter the actual Student Phone Number before replacing parent phone', 'error');
      return;
    }
    try {
      setSaving(true);
      const updates = buildSanitizedPayload();
      await applyValidationDecision(record.id, {
        outcome,
        rejectionReason: rejectionReason.trim() || undefined,
        validationRemarks: form.validationRemarks?.trim() || undefined,
        updates,
      });
      showToast?.(
        outcome === 'VALIDATED'
          ? 'Student validated & moved to Community stage'
          : `Record marked as ${outcome.replace('_', ' ')}`,
        'success'
      );
      onSaved?.();
      onClose?.();
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Validation decision failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCommunityComplete = async () => {
    try {
      setSaving(true);
      const updates = buildSanitizedPayload();
      await markCommunityComplete(record.id, {
        communityRemarks: form.communityRemarks?.trim() || undefined,
        updates,
      });
      showToast?.('Record marked as Community Complete and ready for Lead transfer', 'success');
      onSaved?.();
      onClose?.();
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to complete Community enrichment', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAssignOwner = async () => {
    if (!assignUserId) {
      showToast?.('Select a user to assign', 'error');
      return;
    }
    try {
      setSaving(true);
      await assignDataCenterStageOwner(record.id, {
        stage: assignStage,
        assignedToUserId: assignUserId,
        remarks: assignRemarks.trim() || undefined,
      });
      showToast?.('Stage owner updated', 'success');
      onSaved?.();
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to assign stage owner', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const canSaveInCurrentMode =
    mode === 'create'
      ? hasPerm('DATA_CENTER_CREATE_COLLECTED')
      : record?.currentStage === 'COLLECTED'
        ? hasPerm('DATA_CENTER_UPDATE_COLLECTED') || hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA')
        : record?.currentStage === 'VALIDATION'
          ? hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA')
          : hasPerm('DATA_CENTER_UPDATE_COMMUNITY_DATA');

  const labelWithReq = (label, key) => {
    const writable = canWriteField(key);
    const stageRuleReadOnly = stageFieldMap[key]?.editableByDefault === false;
    return (
      <span className="inline-flex items-center gap-1.5">
        <span>
          {label} {isMandatory(key) && <span className="text-rose-600 font-bold">*</span>}
        </span>
        {mode !== 'create' && !writable && (
          <span
            title={stageRuleReadOnly ? `Read-only in ${stageForConfig} stage` : 'No write permission'}
            className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200 inline-flex items-center gap-0.5 font-normal"
          >
            <Lock className="w-2.5 h-2.5" /> Read-only
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden border border-gray-200">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold">
                {mode === 'create'
                  ? 'Add Collected Student Record'
                  : `${record?.recordCode || 'Record'} — ${record?.fullName || record?.studentPhone || 'Student'}`}
              </h2>
              {record?.currentStage && (
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-white/20 text-white">
                  {record.currentStage}
                </span>
              )}
              {record?.transferredToLead && (
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-400/30 text-white">
                  Transferred: {record.transferredLeadCode}
                </span>
              )}
            </div>
            {record?.originalCollectedPhone && (
              <p className="text-xs text-amber-200 mt-0.5">
                Original collected phone preserved in audit trail: <span className="font-mono">{record.originalCollectedPhone}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Subtabs when viewing existing record without editOnly */}
        {!editOnly && mode !== 'create' && record?.id && (
          <div className="flex items-center gap-1 px-6 pt-2 border-b bg-slate-50/70 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveSubTab('details')}
              className={`px-3 py-2 rounded-t-lg border-b-2 ${activeSubTab === 'details'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              Student & Workflow Form
            </button>
            <button
              type="button"
              onClick={() => loadHistories('stageHistory')}
              className={`px-3 py-2 rounded-t-lg border-b-2 inline-flex items-center gap-1 ${activeSubTab === 'stageHistory'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
            >
              <History className="w-3.5 h-3.5" /> Stage History
            </button>
            {(hasPerm('DATA_CENTER_VIEW_AUDIT') || hasPerm('DATA_CENTER_VIEW_VALIDATION_QUEUE') || hasPerm('DATA_CENTER_VIEW_COMMUNITY')) && (
              <button
                type="button"
                onClick={() => loadHistories('auditHistory')}
                className={`px-3 py-2 rounded-t-lg border-b-2 inline-flex items-center gap-1 ${activeSubTab === 'auditHistory'
                    ? 'border-indigo-600 text-indigo-700 bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Shield className="w-3.5 h-3.5" /> Audit Trail
              </button>
            )}
            {(hasPerm('DATA_CENTER_TRANSFER_TO_LEADS') || hasPerm('DATA_CENTER_VIEW_AUDIT') || hasPerm('DATA_CENTER_VIEW_COMMUNITY')) && (
              <button
                type="button"
                onClick={() => loadHistories('transferHistory')}
                className={`px-3 py-2 rounded-t-lg border-b-2 inline-flex items-center gap-1 ${activeSubTab === 'transferHistory'
                    ? 'border-indigo-600 text-indigo-700 bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Send className="w-3.5 h-3.5" /> Lead Transfer History
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {activeSubTab === 'details' && (
            <>
              {mode !== 'create' && (
                <div className={`p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  stageForConfig === 'VALIDATION' && !liveReadiness.isValid
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                }`}>
                  <span>
                    <strong>Editing Stage: {stageForConfig}</strong> — Fields marked with <span className="text-rose-600 font-bold">*</span> are mandatory for this stage.
                    {stageForConfig === 'VALIDATION' && !liveReadiness.isValid && (
                      <span className="ml-1 font-medium">
                        Missing/invalid: <strong>{liveReadiness.missingFields.map((f) => f.label).join(', ')}</strong>
                      </span>
                    )}
                    {stageForConfig === 'VALIDATION' && liveReadiness.isValid && (
                      <span className="ml-1 text-emerald-700 font-semibold">All mandatory validation fields complete.</span>
                    )}
                  </span>
                </div>
              )}
              {/* Section 1: Basic Student & Contact Info */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Student & Contact Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {isStageVisible('fullName') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Full Name', 'fullName')}
                      </label>
                      <input
                        ref={(el) => { fieldRefs.current.fullName = el; }}
                        type="text"
                        disabled={isFieldDisabled('fullName')}
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                        placeholder="Student full name"
                        className={`w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100 ${inputHighlightClass('fullName')}`}
                      />
                    </div>
                  )}

                  {isStageVisible('studentPhone') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Student / Primary Phone', 'studentPhone')}
                      </label>
                      <input
                        ref={(el) => { fieldRefs.current.studentPhone = el; }}
                        type="text"
                        disabled={isFieldDisabled('studentPhone')}
                        value={form.studentPhone}
                        onChange={(e) => setForm({ ...form, studentPhone: e.target.value })}
                        placeholder="10-digit phone number"
                        className={`w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100 font-mono ${inputHighlightClass('studentPhone')}`}
                      />
                    </div>
                  )}

                  {stageForConfig !== 'COLLECTED' && isStageVisible('studentPhone') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Phone Ownership
                      </label>
                      <select
                        disabled={isFieldDisabled('studentPhone')}
                        value={form.phoneOwnershipType}
                        onChange={(e) => setForm({ ...form, phoneOwnershipType: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                      >
                        <option value="STUDENT">Student's Own Number</option>
                        <option value="PARENT_OR_GUARDIAN">Parent / Guardian Number</option>
                        <option value="UNKNOWN">Unknown</option>
                      </select>
                    </div>
                  )}

                  {mode !== 'create' && form.phoneOwnershipType === 'PARENT_OR_GUARDIAN' && !isFieldDisabled('studentPhone') && (
                    <div className="sm:col-span-2 lg:col-span-3 p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-amber-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={replacePhoneChecked}
                          onChange={(e) => setReplacePhoneChecked(e.target.checked)}
                        />
                        Current phone belongs to Parent/Guardian — replace Primary Phone with actual Student Phone (current number moves to Parent/Guardian Phone & Original Collected Phone audit)
                      </label>
                      {replacePhoneChecked && (
                        <input
                          type="text"
                          value={newStudentPhone}
                          onChange={(e) => setNewStudentPhone(e.target.value)}
                          placeholder="Enter Student's actual 10-digit phone number"
                          className="w-full sm:w-80 px-3 py-1.5 text-sm border rounded-lg bg-white font-mono"
                        />
                      )}
                    </div>
                  )}

                  {isStageVisible('parentGuardianPhone') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Parent / Guardian Phone', 'parentGuardianPhone')}
                      </label>
                      <input
                        type="text"
                        disabled={isFieldDisabled('parentGuardianPhone')}
                        value={form.parentGuardianPhone}
                        onChange={(e) => setForm({ ...form, parentGuardianPhone: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100 font-mono"
                      />
                    </div>
                  )}

                  {isStageVisible('alternatePhoneNumber') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Alternate Phone', 'alternatePhoneNumber')}
                      </label>
                      <input
                        type="text"
                        disabled={isFieldDisabled('alternatePhoneNumber')}
                        value={form.alternatePhoneNumber}
                        onChange={(e) => setForm({ ...form, alternatePhoneNumber: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100 font-mono"
                      />
                    </div>
                  )}

                  {isStageVisible('email') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Email Address', 'email')}
                      </label>
                      <input
                        type="email"
                        disabled={isFieldDisabled('email')}
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  )}

                  {isStageVisible('state') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('State (Master Synchronized)', 'state')}
                      </label>
                      <select
                        ref={(el) => { fieldRefs.current.state = el; }}
                        disabled={isFieldDisabled('state')}
                        value={form.state}
                        onChange={(e) => setForm({ ...form, state: e.target.value, city: '' })}
                        className={`w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100 ${inputHighlightClass('state')}`}
                      >
                        <option value="">-- Select State --</option>
                        {(masters.states || []).map((st, idx) => {
                          const label = typeof st === 'string' ? st : (st?.name || st?.code || '');
                          return (
                            <option key={st?.id || st?.code || label || idx} value={label}>
                              {label}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  {isStageVisible('city') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('City (Synced with State)', 'city')}
                      </label>
                      <select
                        ref={(el) => { fieldRefs.current.city = el; }}
                        disabled={isFieldDisabled('city') || !form.state || loadingCities}
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        className={`w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100 ${inputHighlightClass('city')}`}
                      >
                        <option value="">
                          {!form.state ? '-- Select State First --' : loadingCities ? 'Loading cities...' : '-- Select City --'}
                        </option>
                        {cities.map((c, idx) => {
                          const label = typeof c === 'string' ? c : (c?.name || c?.code || '');
                          return (
                            <option key={c?.id || c?.code || label || idx} value={label}>
                              {label}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  {isStageVisible('country') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Country', 'country')}
                      </label>
                      <input
                        type="text"
                        disabled={isFieldDisabled('country')}
                        value={form.country}
                        onChange={(e) => setForm({ ...form, country: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  )}

                  {isStageVisible('address') && (
                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Address', 'address')}
                      </label>
                      <input
                        type="text"
                        disabled={isFieldDisabled('address')}
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  )}

                  {isStageVisible('preferredLocation') && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          {labelWithReq('Preferred Study State', 'preferredLocation')}
                        </label>
                        <select
                          disabled={isFieldDisabled('preferredLocation')}
                          value={form.preferredStudyState}
                          onChange={(e) =>
                            setForm({ ...form, preferredStudyState: e.target.value, preferredStudyCity: '' })
                          }
                          className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                        >
                          <option value="">-- Select State --</option>
                          {(masters.states || []).map((st, idx) => {
                            const label = typeof st === 'string' ? st : (st?.name || st?.code || '');
                            return (
                              <option key={st?.id || st?.code || label || idx} value={label}>
                                {label}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Preferred Study City
                        </label>
                        <select
                          disabled={isFieldDisabled('preferredLocation') || !form.preferredStudyState}
                          value={form.preferredStudyCity}
                          onChange={(e) => setForm({ ...form, preferredStudyCity: e.target.value })}
                          className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                        >
                          <option value="">
                            {!form.preferredStudyState ? '-- Select State First --' : '-- Select City --'}
                          </option>
                          {preferredCities.map((c, idx) => {
                            const label = typeof c === 'string' ? c : (c?.name || c?.code || '');
                            return (
                              <option key={c?.id || c?.code || label || idx} value={label}>
                                {label}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </>
                  )}

                  {isStageVisible('personalDetails') && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          {labelWithReq('Date of Birth', 'personalDetails')}
                        </label>
                        <input
                          type="date"
                          disabled={isFieldDisabled('personalDetails')}
                          value={form.dateOfBirth}
                          onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                          className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                        <select
                          disabled={isFieldDisabled('personalDetails')}
                          value={form.gender}
                          onChange={(e) => setForm({ ...form, gender: e.target.value })}
                          className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                        >
                          <option value="">-- Select --</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Section 2: Academic & Course Master Details */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Academic & Program Preferences (Canonical Masters)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {isStageVisible('grade') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Grade / Class', 'grade')}
                      </label>
                      <select
                        disabled={isFieldDisabled('grade')}
                        value={form.gradeId}
                        onChange={(e) => setForm({ ...form, gradeId: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                      >
                        <option value="">-- Select Grade --</option>
                        {(masters.grades || []).map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {isStageVisible('board') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Board / Specialization', 'board')}
                      </label>
                      <select
                        ref={(el) => { fieldRefs.current.board = el; }}
                        disabled={isFieldDisabled('board')}
                        value={form.boardId}
                        onChange={(e) => setForm({ ...form, boardId: e.target.value })}
                        className={`w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100 ${inputHighlightClass('board')}`}
                      >
                        <option value="">-- Select Board --</option>
                        {(masters.boards || []).map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {isStageVisible('stream') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Stream', 'stream')}
                      </label>
                      <select
                        ref={(el) => { fieldRefs.current.stream = el; }}
                        disabled={isFieldDisabled('stream')}
                        value={form.streamId}
                        onChange={(e) => setForm({ ...form, streamId: e.target.value })}
                        className={`w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100 ${inputHighlightClass('stream')}`}
                      >
                        <option value="">-- Select Stream --</option>
                        {(masters.streams || []).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {isStageVisible('courseType') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Course Type', 'courseType')}
                      </label>
                      <select
                        disabled={isFieldDisabled('courseType')}
                        value={form.courseTypeId}
                        onChange={(e) => setForm({ ...form, courseTypeId: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                      >
                        <option value="">-- Select Course Type --</option>
                        {(masters.courseTypes || []).map((ct) => (
                          <option key={ct.id} value={ct.id}>
                            {ct.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {isStageVisible('program') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Primary Program', 'program')}
                      </label>
                      <select
                        disabled={isFieldDisabled('program')}
                        value={form.programId}
                        onChange={(e) => setForm({ ...form, programId: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                      >
                        <option value="">-- Select Program --</option>
                        {(masters.programs || []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {isStageVisible('course') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Primary Course', 'course')}
                      </label>
                      <select
                        disabled={isFieldDisabled('course')}
                        value={form.courseId}
                        onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                      >
                        <option value="">-- Select Course --</option>
                        {(masters.courses || []).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {isStageVisible('school') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('School', 'school')}
                      </label>
                      <input
                        ref={(el) => { fieldRefs.current.school = el; }}
                        type="text"
                        disabled={isFieldDisabled('school')}
                        value={form.school}
                        onChange={(e) => setForm({ ...form, school: e.target.value })}
                        placeholder="School / Institution name (optional)"
                        className={`w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100 ${inputHighlightClass('school')}`}
                      />
                    </div>
                  )}

                  {isStageVisible('specialization') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Specialization Note', 'specialization')}
                      </label>
                      <input
                        type="text"
                        disabled={isFieldDisabled('specialization')}
                        value={form.specialization}
                        onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  )}

                  {isStageVisible('interestedCourses') && (
                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Interested Courses (Multi-select)', 'interestedCourses')}
                      </label>
                      <div className="flex flex-wrap gap-2 p-2.5 border rounded-lg max-h-32 overflow-y-auto bg-slate-50">
                        {(masters.courses || []).map((c) => {
                          const selected = form.interestedCourseIds.includes(c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              disabled={isFieldDisabled('interestedCourses')}
                              onClick={() => {
                                if (isFieldDisabled('interestedCourses')) return;
                                setForm((prev) => ({
                                  ...prev,
                                  interestedCourseIds: selected
                                    ? prev.interestedCourseIds.filter((id) => id !== c.id)
                                    : [...prev.interestedCourseIds, c.id],
                                }));
                              }}
                              className={`px-2.5 py-1 rounded-full text-xs border transition ${selected
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                } disabled:opacity-60`}
                            >
                              {c.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {isStageVisible('academicDetails') && (() => {
                    const categoryOptions =
                      form.studentCategory && !STUDENT_CATEGORY_OPTIONS.includes(form.studentCategory)
                        ? [form.studentCategory, ...STUDENT_CATEGORY_OPTIONS]
                        : STUDENT_CATEGORY_OPTIONS;
                    const sessionOptions = getAcademicSessionOptions(masters?.academicSessions, form.academicSession);
                    const passingYearOptions = getPassingYearOptions(form.passingYear);
                    return (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            {labelWithReq('Student Category', 'academicDetails')}
                          </label>
                          <select
                            disabled={isFieldDisabled('academicDetails')}
                            value={form.studentCategory}
                            onChange={(e) => setForm({ ...form, studentCategory: e.target.value })}
                            className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                          >
                            <option value="">-- Select Student Category --</option>
                            {categoryOptions.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Academic Session
                          </label>
                          <select
                            disabled={isFieldDisabled('academicDetails')}
                            value={form.academicSession}
                            onChange={(e) => setForm({ ...form, academicSession: e.target.value })}
                            className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                          >
                            <option value="">-- Select Academic Session --</option>
                            {sessionOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Passing Year
                          </label>
                          <select
                            disabled={isFieldDisabled('academicDetails')}
                            value={form.passingYear === '' || form.passingYear === null ? '' : String(form.passingYear)}
                            onChange={(e) => setForm({ ...form, passingYear: e.target.value })}
                            className="w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100"
                          >
                            <option value="">-- Select Passing Year --</option>
                            {passingYearOptions.map((yr) => (
                              <option key={yr} value={yr}>
                                {yr}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Section 3: Source, Remarks, Follow-up */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Source, Remarks & Stage Notes
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {isStageVisible('collectionSource') && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          {labelWithReq('Source', 'collectionSource')}
                        </label>
                        <select
                          ref={(el) => { fieldRefs.current.collectionSource = el; }}
                          disabled={isFieldDisabled('collectionSource')}
                          value={form.sourceId || ''}
                          onChange={(e) => {
                            const selectedId = e.target.value;
                            const found = (masters.leadSources || []).find((ls) => ls.id === selectedId);
                            setForm({
                              ...form,
                              sourceId: selectedId,
                              collectionSource: found ? found.name : '',
                            });
                          }}
                          className={`w-full px-3 py-2 text-sm border rounded-lg bg-white disabled:bg-slate-100 ${inputHighlightClass('collectionSource')}`}
                        >
                          <option value="">-- Select Active Source --</option>
                          {(masters.leadSources || []).map((ls) => (
                            <option key={ls.id} value={ls.id}>
                              {ls.name} {ls.code ? `(${ls.code})` : ''}
                            </option>
                          ))}
                        </select>
                        {!form.sourceId && form.collectionSource && (
                          <p className="text-[11px] text-amber-700 mt-0.5">
                            Current legacy source: {form.collectionSource}
                          </p>
                        )}
                      </div>
                      {stageForConfig !== 'COLLECTED' && (
                        <>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Collection Campaign</label>
                            <input
                              type="text"
                              disabled={isFieldDisabled('collectionSource')}
                              value={form.collectionCampaign}
                              onChange={(e) => setForm({ ...form, collectionCampaign: e.target.value })}
                              className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Collection Remarks</label>
                            <input
                              type="text"
                              disabled={isFieldDisabled('collectionSource')}
                              value={form.sourceRemarks}
                              onChange={(e) => setForm({ ...form, sourceRemarks: e.target.value })}
                              className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                            />
                          </div>
                        </>
                      )}
                    </>
                  )}

                  {isStageVisible('validationRemarks') && (
                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Validation Remarks', 'validationRemarks')}
                      </label>
                      <textarea
                        rows={2}
                        disabled={isFieldDisabled('validationRemarks')}
                        value={form.validationRemarks}
                        onChange={(e) => setForm({ ...form, validationRemarks: e.target.value })}
                        placeholder="Notes captured during phone/details validation"
                        className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  )}

                  {isStageVisible('communityRemarks') && (
                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {labelWithReq('Community Remarks / Counseling Notes', 'communityRemarks')}
                      </label>
                      <textarea
                        rows={2}
                        disabled={isFieldDisabled('communityRemarks')}
                        value={form.communityRemarks}
                        onChange={(e) => setForm({ ...form, communityRemarks: e.target.value })}
                        placeholder="Community engagement notes, interests, and readiness details"
                        className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  )}

                  {isStageVisible('followUp') && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Last Contacted At</label>
                        <input
                          type="datetime-local"
                          disabled={isFieldDisabled('followUp')}
                          value={form.lastContactedAt}
                          onChange={(e) => setForm({ ...form, lastContactedAt: e.target.value })}
                          className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Next Follow-Up Date</label>
                        <input
                          type="datetime-local"
                          disabled={isFieldDisabled('followUp')}
                          value={form.nextFollowUpDate}
                          onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })}
                          className="w-full px-3 py-2 text-sm border rounded-lg disabled:bg-slate-100"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Validation Outcome Decision Panel */}
              {!editOnly &&
                mode !== 'create' &&
                (record?.currentStage === 'COLLECTED' || record?.currentStage === 'VALIDATION') &&
                (hasPerm('DATA_CENTER_MARK_VALIDATED') ||
                  hasPerm('DATA_CENTER_MARK_WRONG_NUMBER') ||
                  hasPerm('DATA_CENTER_MARK_BAD')) && (
                  <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-indigo-900">
                        Validation Outcome Decision
                      </h4>
                      <span className="text-xs text-indigo-700">
                        Current: <strong>{record.validationStatus}</strong>
                      </span>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Rejection Reason (required for Wrong Number or Bad Data)
                      </label>
                      <input
                        type="text"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g. Disconnected number, invalid person, duplicate spam..."
                        className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {hasPerm('DATA_CENTER_MARK_VALIDATED') && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleValidationDecision('VALIDATED')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Mark Validated & Move to Community
                        </button>
                      )}
                      {hasPerm('DATA_CENTER_MARK_WRONG_NUMBER') && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleValidationDecision('WRONG_NUMBER')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          <PhoneOff className="w-4 h-4" />
                          Mark Wrong Number
                        </button>
                      )}
                      {hasPerm('DATA_CENTER_MARK_BAD') && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleValidationDecision('BAD')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          <Ban className="w-4 h-4" />
                          Mark Bad Data
                        </button>
                      )}
                    </div>
                  </div>
                )}

              {/* Community Stage Actions & Controlled Lead Transfer */}
              {!editOnly && mode !== 'create' && record?.currentStage === 'COMMUNITY' && (
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-emerald-900">
                      Community Stage Actions
                    </h4>
                    <p className="text-xs text-emerald-700">
                      Status: <strong>{record.communityStatus}</strong>
                      {record.transferredToLead
                        ? ` — Already transferred to Leads (${record.transferredLeadCode})`
                        : ' — Leads table remains untouched until explicit transfer'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {hasPerm('DATA_CENTER_MARK_COMMUNITY') &&
                      record.communityStatus !== 'COMPLETED' &&
                      !record.transferredToLead && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleCommunityComplete}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Mark Community Complete
                        </button>
                      )}
                    {hasPerm('DATA_CENTER_TRANSFER_TO_LEADS') && !record.transferredToLead && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => onRequestTransfer?.(record)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <Send className="w-4 h-4" />
                        Transfer to Leads CRM
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Admin / Supervisor Stage Owner Assignment */}
              {!editOnly && mode !== 'create' && hasPerm('DATA_CENTER_MANAGE_STAGE_ASSIGNMENTS') && (
                <div className="p-4 rounded-xl border bg-slate-50 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-indigo-600" />
                    Stage Ownership Assignment
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Stage</label>
                      <select
                        value={assignStage}
                        onChange={(e) => setAssignStage(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border rounded-lg bg-white"
                      >
                        <option value="COLLECTED">COLLECTED</option>
                        <option value="VALIDATION">VALIDATION</option>
                        <option value="COMMUNITY">COMMUNITY</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Assign User</label>
                      <select
                        value={assignUserId}
                        onChange={(e) => setAssignUserId(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border rounded-lg bg-white"
                      >
                        <option value="">-- Select User --</option>
                        {(masters.users || []).map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.roleName || u.role?.name || u.username})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Assignment Note</label>
                      <input
                        type="text"
                        value={assignRemarks}
                        onChange={(e) => setAssignRemarks(e.target.value)}
                        placeholder="Optional note"
                        className="w-full px-3 py-1.5 text-xs border rounded-lg bg-white"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={saving || !assignUserId}
                      onClick={handleAssignOwner}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50"
                    >
                      Assign Stage Owner
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Stage History Tab */}
          {activeSubTab === 'stageHistory' && (
            <div className="space-y-2">
              {loadingHistory ? (
                <p className="text-sm text-slate-500">Loading stage history...</p>
              ) : stageHistory.length === 0 ? (
                <p className="text-sm text-slate-500">No stage transitions recorded.</p>
              ) : (
                <table className="w-full text-xs text-left border rounded-xl overflow-hidden">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2">When</th>
                      <th className="px-3 py-2">From Stage</th>
                      <th className="px-3 py-2">To Stage</th>
                      <th className="px-3 py-2">Validation Status</th>
                      <th className="px-3 py-2">Changed By</th>
                      <th className="px-3 py-2">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {stageHistory.map((h) => (
                      <tr key={h.id}>
                        <td className="px-3 py-2">{formatDateTime(h.changedAt)}</td>
                        <td className="px-3 py-2">{h.fromStage || 'NEW'}</td>
                        <td className="px-3 py-2 font-semibold">{h.toStage}</td>
                        <td className="px-3 py-2">{h.toValidationStatus || '-'}</td>
                        <td className="px-3 py-2">{h.changedByUsername || '-'}</td>
                        <td className="px-3 py-2">{h.remarks || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Audit History Tab */}
          {activeSubTab === 'auditHistory' && (
            <div className="space-y-2">
              {loadingHistory ? (
                <p className="text-sm text-slate-500">Loading audit log...</p>
              ) : auditHistory.length === 0 ? (
                <p className="text-sm text-slate-500">No audit events recorded.</p>
              ) : (
                <table className="w-full text-xs text-left border rounded-xl overflow-hidden">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2">Time</th>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Field</th>
                      <th className="px-3 py-2">Old → New</th>
                      <th className="px-3 py-2">Actor</th>
                      <th className="px-3 py-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {auditHistory.map((a) => (
                      <tr key={a.id}>
                        <td className="px-3 py-2">{formatDateTime(a.performedAt)}</td>
                        <td className="px-3 py-2 font-semibold">{a.actionType}</td>
                        <td className="px-3 py-2">{a.fieldName || '-'}</td>
                        <td className="px-3 py-2 font-mono">
                          {a.oldValue || '-'} → {a.newValue || '-'}
                        </td>
                        <td className="px-3 py-2">{a.performedByUsername || '-'}</td>
                        <td className="px-3 py-2">{a.details || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Lead Transfer History Tab */}
          {activeSubTab === 'transferHistory' && (
            <div className="space-y-2">
              {loadingHistory ? (
                <p className="text-sm text-slate-500">Loading transfer history...</p>
              ) : transferHistory.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 border text-xs text-slate-600 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-slate-400" />
                  This Data Center record has not been transferred to Leads CRM yet.
                </div>
              ) : (
                <table className="w-full text-xs text-left border rounded-xl overflow-hidden">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2">Time</th>
                      <th className="px-3 py-2">Outcome</th>
                      <th className="px-3 py-2">Lead Code</th>
                      <th className="px-3 py-2">Transfer Source</th>
                      <th className="px-3 py-2">Transferred By</th>
                      <th className="px-3 py-2">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {transferHistory.map((t) => (
                      <tr key={t.id}>
                        <td className="px-3 py-2">{formatDateTime(t.transferredAt)}</td>
                        <td className="px-3 py-2 font-semibold">{t.transferOutcome}</td>
                        <td className="px-3 py-2 font-mono">{t.transferredLeadCode || '-'}</td>
                        <td className="px-3 py-2">{t.assignedLeadSourceName || '-'}</td>
                        <td className="px-3 py-2">{t.transferredByUsername || '-'}</td>
                        <td className="px-3 py-2">{t.failureReason || t.remarks || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 cursor-pointer"
          >
            Close
          </button>
          {activeSubTab === 'details' && canSaveInCurrentMode && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveDetails}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : mode === 'create' ? 'Save Collected Record' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default DataCenterRecordModal;
