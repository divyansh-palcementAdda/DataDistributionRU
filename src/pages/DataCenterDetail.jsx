import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  FiArrowLeft as ArrowLeft,
  FiEdit2 as Edit2,
  FiPhone as Phone,
  FiX as X,
  FiCheckCircle as CheckCircle2,
  FiSend as Send,
  FiClock as History,
  FiShield as Shield,
  FiUserCheck as UserCheck,
  FiAlertTriangle as AlertTriangle,
  FiRefreshCw as RefreshCw,
  FiExternalLink as ExternalLink,
  FiUser as UserIcon,
  FiBookOpen as BookOpen,
  FiFileText as FileText,
} from 'react-icons/fi';
import { useAppContext } from '../AppContext';
import DataCenterRecordModal from '../component/dataCenter/DataCenterRecordModal';
import DataCenterCallValidationModal from '../component/dataCenter/DataCenterCallValidationModal';
import {
  getMyDataCenterAccess,
  getDataCenterSources,
  getDataCenterRecordById,
  markCommunityComplete,
  assignDataCenterStageOwner,
  getDataCenterStageHistory,
  getDataCenterAuditHistory,
  getDataCenterRecordTransferHistory,
  transferDataCenterRecordToLeads,
} from '../Services/dataCenter/dataCenterService';
import {
  getStatesDropdown,
  getGradesDropdown,
  getBoardsDropdown,
  getStreamsDropdown,
  getCourseTypesDropdown,
  getCoursesDropdown,
  getProgramsDropdown,
  getUsersDropdown,
} from '../Services/drop-down/dropDownService';
import { getAcademicSessions } from '../Services/reports/reportService';

const extractList = (res) => {
  const raw = res?.data?.data ?? res?.data ?? res;
  return Array.isArray(raw) ? raw : [];
};

const formatDateTime = (val) => {
  if (!val) return '-';
  try {
    return new Date(val).toLocaleString();
  } catch {
    return val;
  }
};

const STAGE_PILL = {
  COLLECTED: 'bg-blue-50 text-blue-700 border-blue-200',
  VALIDATION: 'bg-purple-50 text-purple-700 border-purple-200',
  COMMUNITY: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const VALIDATION_PILL = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  VALIDATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  WRONG_NUMBER: 'bg-orange-50 text-orange-800 border-orange-200',
  BAD: 'bg-rose-50 text-rose-700 border-rose-200',
};

const DataCenterDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useAppContext();

  const [record, setRecord] = useState(null);
  const [accessSummary, setAccessSummary] = useState(null);
  const [masters, setMasters] = useState({
    states: [],
    grades: [],
    boards: [],
    streams: [],
    courseTypes: [],
    courses: [],
    programs: [],
    leadSources: [],
    users: [],
    academicSessions: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Modals (Edit Modal + Call & Stage Decision Modal)
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [callModalOpen, setCallModalOpen] = useState(false);
  const [savingDecision, setSavingDecision] = useState(false);

  // History tabs
  const [activeTab, setActiveTab] = useState('details'); // 'details' | 'stageHistory' | 'auditHistory' | 'transferHistory'
  const [stageHistory, setStageHistory] = useState([]);
  const [auditHistory, setAuditHistory] = useState([]);
  const [transferHistory, setTransferHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [editModalMode, setEditModalMode] = useState('COLLECTED');
  const [editHighlightKeys, setEditHighlightKeys] = useState([]);

  // Stage ownership assignment
  const [assignStage, setAssignStage] = useState('VALIDATION');
  const [assignUserId, setAssignUserId] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');

  // Controlled Transfer modal
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferSourceId, setTransferSourceId] = useState('');
  const [transferSourceDetails, setTransferSourceDetails] = useState('');
  const [transferRemarks, setTransferRemarks] = useState('');
  const [transferring, setTransferring] = useState(false);

  const loadAll = useCallback(async (isInitial = true) => {
    try {
      if (isInitial) setLoading(true);
      else setRefreshing(true);
      setLoadError('');
      const [rec, access] = await Promise.all([
        getDataCenterRecordById(id),
        getMyDataCenterAccess(),
      ]);
      setRecord(rec);
      setAccessSummary(access);
      setAssignStage(rec?.currentStage || 'VALIDATION');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Unable to load Data Center record details';
      setLoadError(msg);
      showToast?.(msg, 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, showToast]);

  const loadMasters = useCallback(async () => {
    try {
      const [states, grades, boards, streams, courseTypes, courses, programs, leadSources, users, academicSessions] =
        await Promise.all([
          getStatesDropdown().catch(() => []),
          getGradesDropdown().catch(() => []),
          getBoardsDropdown().catch(() => []),
          getStreamsDropdown().catch(() => []),
          getCourseTypesDropdown().catch(() => []),
          getCoursesDropdown().catch(() => []),
          getProgramsDropdown().catch(() => []),
          getDataCenterSources().catch(() => []),
          getUsersDropdown().catch(() => []),
          getAcademicSessions().catch(() => []),
        ]);
      setMasters({
        states: extractList(states),
        grades: extractList(grades),
        boards: extractList(boards),
        streams: extractList(streams),
        courseTypes: extractList(courseTypes),
        courses: extractList(courses),
        programs: extractList(programs),
        leadSources: extractList(leadSources),
        users: extractList(users),
        academicSessions: extractList(academicSessions),
      });
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    loadAll(true);
    loadMasters();
  }, [loadAll, loadMasters]);

  const effectivePerms = useMemo(
    () => new Set(accessSummary?.effectivePermissions || []),
    [accessSummary]
  );

  const hasPerm = useCallback(
    (p) => !!accessSummary?.adminAccess || effectivePerms.has(p),
    [accessSummary, effectivePerms]
  );

  const stageForConfig = record?.currentStage || 'COLLECTED';

  const stageFieldMap = useMemo(() => {
    const map = {};
    (accessSummary?.stageFieldConfigs || []).forEach((cfg) => {
      if (cfg.stage === stageForConfig) {
        map[cfg.fieldKey] = cfg;
      }
    });
    return map;
  }, [accessSummary, stageForConfig]);

  const canReadField = (key) => {
    if (stageForConfig === 'COLLECTED' && !accessSummary?.adminAccess) {
      if (!['fullName', 'studentPhone', 'collectionSource', 'stream', 'auditInfo'].includes(key)) {
        return false;
      }
    }
    if (stageForConfig === 'VALIDATION' && !accessSummary?.adminAccess) {
      if (!['fullName', 'studentPhone', 'city', 'state', 'stream', 'board', 'school', 'validationRemarks', 'collectionSource', 'auditInfo'].includes(key)) {
        return false;
      }
    }
    if (accessSummary?.adminAccess) return true;
    if (stageFieldMap[key] && stageFieldMap[key].visibleByDefault === false) return false;
    return !!accessSummary?.readableFields?.[key];
  };

  const canEditCurrentStageRecord = useMemo(() => {
    if (!record || !accessSummary) return false;
    if (accessSummary.adminAccess || effectivePerms.has('DATA_CENTER_VIEW_ALL')) return true;
    if (record.currentStage === 'COLLECTED') {
      return hasPerm('DATA_CENTER_UPDATE_COLLECTED') || hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA');
    }
    if (record.currentStage === 'VALIDATION') return hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA');
    if (record.currentStage === 'COMMUNITY') return hasPerm('DATA_CENTER_UPDATE_COMMUNITY_DATA');
    return false;
  }, [record, accessSummary, effectivePerms, hasPerm]);

  const canOpenCallModal = useMemo(() => {
    if (!record || !accessSummary) return false;
    const isValPhase = record.currentStage === 'COLLECTED' || record.currentStage === 'VALIDATION';
    if (
      isValPhase &&
      (hasPerm('DATA_CENTER_MARK_VALIDATED') ||
        hasPerm('DATA_CENTER_MARK_WRONG_NUMBER') ||
        hasPerm('DATA_CENTER_MARK_BAD'))
    ) {
      return true;
    }
    return (
      record.currentStage === 'COMMUNITY' &&
      record.communityStatus !== 'COMPLETED' &&
      !record.transferredToLead &&
      hasPerm('DATA_CENTER_MARK_COMMUNITY')
    );
  }, [record, accessSummary, hasPerm]);

  const openStageEditModal = (preferredStage = null, missingKeys = []) => {
    const targetMode =
      preferredStage ||
      (record?.currentStage === 'COLLECTED' &&
      !hasPerm('DATA_CENTER_UPDATE_COLLECTED') &&
      hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA')
        ? 'VALIDATION'
        : record?.currentStage || 'COLLECTED');
    setEditModalMode(targetMode);
    setEditHighlightKeys(Array.isArray(missingKeys) ? missingKeys : []);
    setEditModalOpen(true);
  };

  const stageEditButtonLabel =
    stageForConfig === 'COLLECTED'
      ? 'Edit Collected Data'
      : stageForConfig === 'VALIDATION'
      ? 'Edit Validation Data'
      : 'Edit Community Data';

  const initials = useMemo(() => {
    const src = record?.fullName || record?.studentPhone || 'DC';
    return String(src).trim().slice(0, 2).toUpperCase();
  }, [record]);

  const loadHistoryTab = async (tab) => {
    setActiveTab(tab);
    if (!record?.id || tab === 'details') return;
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
      showToast?.(err?.response?.data?.message || 'Failed to load history', 'error');
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleCommunityComplete = async () => {
    if (!record) return;
    try {
      setSavingDecision(true);
      const updated = await markCommunityComplete(record.id, {
        communityRemarks: record.communityRemarks || undefined,
      });
      setRecord(updated);
      showToast?.('Marked Community Complete — ready for Lead Transfer', 'success');
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to complete Community enrichment', 'error');
    } finally {
      setSavingDecision(false);
    }
  };

  const handleAssignOwner = async () => {
    if (!assignUserId || !record) return;
    try {
      setSavingDecision(true);
      const updated = await assignDataCenterStageOwner(record.id, {
        stage: assignStage,
        assignedToUserId: assignUserId,
        remarks: assignRemarks.trim() || undefined,
      });
      setRecord(updated);
      setAssignRemarks('');
      showToast?.('Stage ownership updated', 'success');
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to assign owner', 'error');
    } finally {
      setSavingDecision(false);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!transferSourceId || !record) return;
    try {
      setTransferring(true);
      const res = await transferDataCenterRecordToLeads(record.id, {
        leadSourceId: transferSourceId,
        sourceDetails: transferSourceDetails.trim() || undefined,
        remarks: transferRemarks.trim() || undefined,
      });
      showToast?.(
        res?.message || `Transferred to Leads (${res?.leadCode || 'Success'})`,
        res?.alreadyTransferred ? 'info' : 'success'
      );
      setTransferModalOpen(false);
      await loadAll(false);
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Lead transfer failed', 'error');
    } finally {
      setTransferring(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[380px] gap-3">
        <RefreshCw className="w-7 h-7 animate-spin text-blue-600" />
        <span className="text-sm font-medium text-gray-500">Loading Data Center record details...</span>
      </div>
    );
  }

  if (loadError || !record) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center max-w-lg mx-auto my-10 shadow-xs space-y-4">
        <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-gray-900">Record Unavailable</h2>
        <p className="text-sm text-gray-500">{loadError || 'Record not found or access denied.'}</p>
        <button
          type="button"
          onClick={() => navigate('/data-center')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Data Center
        </button>
      </div>
    );
  }

  return (
    <div className="block pb-12 space-y-5">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/data-center')}
            className="p-2 hover:bg-gray-100 rounded-xl transition-colors text-gray-600 hover:text-gray-900 bg-white border border-gray-200 cursor-pointer"
            title="Back to Data Center"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">Data Center Record Details</h1>
            <button
              type="button"
              onClick={() => loadAll(false)}
              disabled={refreshing}
              className="p-1.5 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
              title="Refresh Record"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canOpenCallModal && (
            <button
              type="button"
              onClick={() => setCallModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5" />
              Call
            </button>
          )}
          {canEditCurrentStageRecord && (
            <button
              type="button"
              onClick={() => openStageEditModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 hover:from-indigo-700 hover:to-purple-700 shadow-xs cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              {stageEditButtonLabel}
            </button>
          )}
        </div>
      </div>

      {/* SECTION A: Identity Overview Card matching LeadDetail.jsx */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-base font-bold shadow-xs shrink-0">
              {canReadField('fullName') ? initials : '?'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 className="text-lg font-bold text-gray-900 tracking-tight">
                  {canReadField('fullName') ? (record.fullName || record.studentPhone || 'Student Record') : 'Protected Student'}
                </h2>
                <span className="text-xs font-semibold font-mono px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 border border-gray-200">
                  {record.recordCode}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STAGE_PILL[record.currentStage] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  Stage: {record.currentStage}
                </span>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${VALIDATION_PILL[record.validationStatus] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                  Validation: {record.validationStatus}
                </span>
                {record.currentStage === 'COMMUNITY' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Community: {record.communityStatus}
                  </span>
                )}
                {record.transferredToLead && (
                  <button
                    type="button"
                    onClick={() => navigate(`/lead-detail/${record.transferredLeadId}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 cursor-pointer"
                  >
                    Transferred Lead: {record.transferredLeadCode} <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>

              {record.originalCollectedPhone && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 mt-2 inline-block">
                  Original collected phone preserved in audit trail:{' '}
                  <span className="font-mono font-semibold">{record.originalCollectedPhone}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Sub-tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`px-3.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
              activeTab === 'details'
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-indigo-600 shadow-2xs'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            Profile &amp; Stage Workflow
          </button>
          <button
            type="button"
            onClick={() => loadHistoryTab('stageHistory')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
              activeTab === 'stageHistory'
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-indigo-600 shadow-2xs'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Stage History
          </button>
          {(hasPerm('DATA_CENTER_VIEW_AUDIT') ||
            hasPerm('DATA_CENTER_VIEW_VALIDATION_QUEUE') ||
            hasPerm('DATA_CENTER_VIEW_COMMUNITY')) && (
            <button
              type="button"
              onClick={() => loadHistoryTab('auditHistory')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                activeTab === 'auditHistory'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-indigo-600 shadow-2xs'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Shield className="w-3.5 h-3.5" /> Audit Trail
            </button>
          )}
          {(hasPerm('DATA_CENTER_TRANSFER_TO_LEADS') ||
            hasPerm('DATA_CENTER_VIEW_AUDIT') ||
            hasPerm('DATA_CENTER_VIEW_COMMUNITY')) && (
            <button
              type="button"
              onClick={() => loadHistoryTab('transferHistory')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                activeTab === 'transferHistory'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-indigo-600 shadow-2xs'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Send className="w-3.5 h-3.5" /> Lead Transfer History
            </button>
          )}
        </div>
      </div>

      {/* MAIN READ-ONLY DETAIL VIEW */}
      {activeTab === 'details' && (
        <div className="space-y-5">
          {/* Section 1: Student & Contact Info */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-2.5 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
              <UserIcon className="w-4 h-4 text-blue-600" />
              <span>Student &amp; Contact Details</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {canReadField('fullName') && <FieldValue label="Full Name" value={record.fullName} />}
              {canReadField('studentPhone') && (
                <>
                  <FieldValue label="Student / Primary Phone" value={record.studentPhone} mono />
                  <FieldValue
                    label="Phone Ownership"
                    value={record.phoneOwnershipType ? record.phoneOwnershipType.replace(/_/g, ' ') : '-'}
                  />
                </>
              )}
              {canReadField('parentGuardianPhone') && (
                <FieldValue label="Parent / Guardian Phone" value={record.parentGuardianPhone} mono />
              )}
              {canReadField('alternatePhoneNumber') && (
                <FieldValue label="Alternate Phone" value={record.alternatePhoneNumber} mono />
              )}
              {canReadField('email') && <FieldValue label="Email Address" value={record.email} />}
              {canReadField('state') && <FieldValue label="State" value={record.state} />}
              {canReadField('city') && <FieldValue label="City" value={record.city} />}
              {canReadField('country') && <FieldValue label="Country" value={record.country} />}
              {canReadField('address') && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <FieldValue label="Address" value={record.address} />
                </div>
              )}
              {canReadField('preferredLocation') && (
                <>
                  <FieldValue label="Preferred Study State" value={record.preferredStudyState} />
                  <FieldValue label="Preferred Study City" value={record.preferredStudyCity} />
                </>
              )}
              {canReadField('personalDetails') && (
                <>
                  <FieldValue label="Date of Birth" value={record.dateOfBirth} />
                  <FieldValue label="Gender" value={record.gender} />
                </>
              )}
            </div>
          </div>

          {/* Section 2: Academic & Course Preferences */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-2.5 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>Academic &amp; Course Preferences</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {canReadField('grade') && <FieldValue label="Grade / Class" value={record.grade?.name} />}
              {canReadField('board') && <FieldValue label="Board / Specialization" value={record.board?.name} />}
              {canReadField('stream') && <FieldValue label="Stream" value={record.stream?.name} />}
              {canReadField('school') && <FieldValue label="School" value={record.school} />}
              {canReadField('courseType') && <FieldValue label="Course Type" value={record.courseType?.name} />}
              {canReadField('program') && <FieldValue label="Primary Program" value={record.program?.name} />}
              {canReadField('course') && <FieldValue label="Primary Course" value={record.course?.name} />}
              {canReadField('specialization') && <FieldValue label="Specialization Note" value={record.specialization} />}
              {canReadField('interestedCourses') && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1.5">
                    Interested Courses
                  </label>
                  <div className="flex flex-wrap gap-1.5 min-h-[24px] items-center">
                    {(record.interestedCourses || []).length === 0 ? (
                      <span className="text-sm text-gray-400">-</span>
                    ) : (
                      record.interestedCourses.map((c) => (
                        <span key={c.id} className="px-2.5 py-0.5 rounded-md text-xs bg-indigo-50 text-indigo-700 border border-indigo-100 font-medium">
                          {c.name}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              )}
              {canReadField('academicDetails') && (
                <>
                  <FieldValue label="Student Category" value={record.studentCategory} />
                  <FieldValue label="Academic Session" value={record.academicSession} />
                  <FieldValue label="Passing Year" value={record.passingYear} />
                </>
              )}
            </div>
          </div>

          {/* Section 3: Source, Stage Remarks & Ownership */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-2.5 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
              <FileText className="w-4 h-4 text-purple-600" />
              <span>Source, Stage Remarks &amp; Ownership</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {canReadField('collectionSource') && (
                <>
                  <FieldValue label="Collection Source" value={record.collectionSource} />
                  <FieldValue label="Collection Campaign" value={record.collectionCampaign} />
                  <FieldValue label="Collection Remarks" value={record.sourceRemarks} />
                </>
              )}
              {canReadField('validationRemarks') && (
                <>
                  <div className="sm:col-span-2">
                    <FieldValue label="Validation Remarks" value={record.validationRemarks} />
                  </div>
                  <FieldValue label="Rejection Reason" value={record.rejectionReason} />
                </>
              )}
              {canReadField('communityRemarks') && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <FieldValue label="Community Remarks / Counseling Notes" value={record.communityRemarks} />
                </div>
              )}
              {canReadField('followUp') && (
                <>
                  <FieldValue label="Last Contacted At" value={formatDateTime(record.lastContactedAt)} />
                  <FieldValue label="Next Follow-Up Date" value={formatDateTime(record.nextFollowUpDate)} />
                </>
              )}
              {canReadField('auditInfo') && (
                <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-gray-100 text-xs text-gray-600">
                  <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200">
                    <span className="text-[11px] uppercase tracking-wide text-gray-400 block">Collected By</span>
                    <strong className="text-gray-800">{record.collectedByUser?.name || record.createdBy || '-'}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200">
                    <span className="text-[11px] uppercase tracking-wide text-gray-400 block">Validated By</span>
                    <strong className="text-gray-800">{record.validatedByUser?.name || '-'}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200">
                    <span className="text-[11px] uppercase tracking-wide text-gray-400 block">Community Owner</span>
                    <strong className="text-gray-800">{record.communityOwnerUser?.name || '-'}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200">
                    <span className="text-[11px] uppercase tracking-wide text-gray-400 block">Current Stage Owner</span>
                    <strong className="text-gray-800">{record.currentAssignedUser?.name || '-'}</strong>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Workflow Decision Panel — COMMUNITY STAGE */}
          {record.currentStage === 'COMMUNITY' && (
            <div className="bg-white border border-emerald-200 rounded-xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-emerald-900">Community Stage &amp; Lead Transfer</h3>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Community Status: <strong>{record.communityStatus}</strong>
                  {record.transferredToLead
                    ? ` — Transferred to Leads as ${record.transferredLeadCode}`
                    : ' — Remains isolated in Data Center until explicit Lead Transfer'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {hasPerm('DATA_CENTER_MARK_COMMUNITY') &&
                  record.communityStatus !== 'COMPLETED' &&
                  !record.transferredToLead && (
                    <button
                      type="button"
                      disabled={savingDecision}
                      onClick={handleCommunityComplete}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Mark Community Complete
                    </button>
                  )}
                {hasPerm('DATA_CENTER_TRANSFER_TO_LEADS') && !record.transferredToLead && (
                  <button
                    type="button"
                    disabled={savingDecision}
                    onClick={() => {
                      setTransferSourceId('');
                      setTransferSourceDetails('');
                      setTransferRemarks('');
                      setTransferModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Transfer to Leads CRM
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Stage Ownership Assignment Panel */}
          {hasPerm('DATA_CENTER_MANAGE_STAGE_ASSIGNMENTS') && (
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-2.5 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
                <UserCheck className="w-4 h-4 text-indigo-600" />
                <span>Stage Ownership Assignment</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Stage</label>
                  <select
                    value={assignStage}
                    onChange={(e) => setAssignStage(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                  >
                    <option value="COLLECTED">COLLECTED</option>
                    <option value="VALIDATION">VALIDATION</option>
                    <option value="COMMUNITY">COMMUNITY</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Assign User</label>
                  <select
                    value={assignUserId}
                    onChange={(e) => setAssignUserId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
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
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Note</label>
                  <input
                    type="text"
                    value={assignRemarks}
                    onChange={(e) => setAssignRemarks(e.target.value)}
                    placeholder="Optional assignment remark"
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                  />
                </div>
                <button
                  type="button"
                  disabled={savingDecision || !assignUserId}
                  onClick={handleAssignOwner}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  Assign Stage Owner
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* HISTORY TABS */}
      {activeTab === 'stageHistory' && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
          {loadingHistory ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading stage history...</div>
          ) : stageHistory.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">No stage transitions recorded.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white">
                  <tr>
                    <th className="px-4 py-3 font-bold">When</th>
                    <th className="px-4 py-3 font-bold">From Stage</th>
                    <th className="px-4 py-3 font-bold">To Stage</th>
                    <th className="px-4 py-3 font-bold">Validation Status</th>
                    <th className="px-4 py-3 font-bold">Changed By</th>
                    <th className="px-4 py-3 font-bold">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {stageHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-indigo-50/30">
                      <td className="px-4 py-3 text-gray-600">{formatDateTime(h.changedAt)}</td>
                      <td className="px-4 py-3 text-gray-700">{h.fromStage || 'NEW'}</td>
                      <td className="px-4 py-3 font-semibold text-indigo-700">{h.toStage}</td>
                      <td className="px-4 py-3 text-gray-700">{h.toValidationStatus || '-'}</td>
                      <td className="px-4 py-3 text-gray-700">{h.changedByUsername || '-'}</td>
                      <td className="px-4 py-3 text-gray-600">{h.remarks || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'auditHistory' && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
          {loadingHistory ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading audit trail...</div>
          ) : auditHistory.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">No audit events recorded.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white">
                  <tr>
                    <th className="px-4 py-3 font-bold">Time</th>
                    <th className="px-4 py-3 font-bold">Action</th>
                    <th className="px-4 py-3 font-bold">Field</th>
                    <th className="px-4 py-3 font-bold">Old &rarr; New</th>
                    <th className="px-4 py-3 font-bold">Actor</th>
                    <th className="px-4 py-3 font-bold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {auditHistory.map((a) => (
                    <tr key={a.id} className="hover:bg-indigo-50/30">
                      <td className="px-4 py-3 text-gray-600">{formatDateTime(a.performedAt)}</td>
                      <td className="px-4 py-3 font-semibold text-indigo-700">{a.actionType}</td>
                      <td className="px-4 py-3 text-gray-700">{a.fieldName || '-'}</td>
                      <td className="px-4 py-3 font-mono text-gray-700">{a.oldValue || '-'} &rarr; {a.newValue || '-'}</td>
                      <td className="px-4 py-3 text-gray-700">{a.performedByUsername || '-'}</td>
                      <td className="px-4 py-3 text-gray-600">{a.details || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'transferHistory' && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
          {loadingHistory ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading transfer history...</div>
          ) : transferHistory.length === 0 ? (
            <div className="p-6 text-xs text-gray-600 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-gray-400" />
              This record has not been transferred to Leads CRM yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white">
                  <tr>
                    <th className="px-4 py-3 font-bold">Time</th>
                    <th className="px-4 py-3 font-bold">Outcome</th>
                    <th className="px-4 py-3 font-bold">Lead Code</th>
                    <th className="px-4 py-3 font-bold">Transfer Lead Source</th>
                    <th className="px-4 py-3 font-bold">Transferred By</th>
                    <th className="px-4 py-3 font-bold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {transferHistory.map((t) => (
                    <tr key={t.id} className="hover:bg-indigo-50/30">
                      <td className="px-4 py-3 text-gray-600">{formatDateTime(t.transferredAt)}</td>
                      <td className="px-4 py-3 font-semibold text-indigo-700">{t.transferOutcome}</td>
                      <td className="px-4 py-3 font-mono text-emerald-700">{t.transferredLeadCode || '-'}</td>
                      <td className="px-4 py-3 text-gray-700">{t.assignedLeadSourceName || '-'}</td>
                      <td className="px-4 py-3 text-gray-700">{t.transferredByUsername || '-'}</td>
                      <td className="px-4 py-3 text-gray-600">{t.failureReason || t.remarks || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Stage-Aware Edit Modal */}
      <DataCenterRecordModal
        open={editModalOpen}
        mode={editModalMode}
        editOnly
        highlightFieldKeys={editHighlightKeys}
        record={record}
        accessSummary={accessSummary}
        masters={masters}
        onClose={() => {
          setEditModalOpen(false);
          setEditHighlightKeys([]);
        }}
        onSaved={(updatedRecord) => {
          if (updatedRecord?.id) {
            setRecord(updatedRecord);
          }
          loadAll(false);
        }}
        showToast={showToast}
      />

      {/* Call & Stage Decision Modal */}
      <DataCenterCallValidationModal
        open={callModalOpen}
        record={record}
        accessSummary={accessSummary}
        onClose={() => setCallModalOpen(false)}
        onSuccess={() => loadAll(false)}
        onOpenEditModal={(rec, missingKeys = []) =>
          openStageEditModal(
            rec?.currentStage === 'COMMUNITY' ? 'COMMUNITY' : 'VALIDATION',
            missingKeys
          )
        }
        showToast={showToast}
      />

      {/* Controlled Transfer Modal */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-200">
            <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5" />
                <div>
                  <h3 className="text-base font-bold">Transfer to Leads CRM</h3>
                  <p className="text-xs text-indigo-100 font-mono">{record.recordCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Assign Lead Source at Transfer Time *
                </label>
                <select
                  value={transferSourceId}
                  onChange={(e) => setTransferSourceId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                >
                  <option value="">-- Select Lead Source --</option>
                  {masters.leadSources.map((ls) => (
                    <option key={ls.id} value={ls.id}>
                      {ls.name} ({ls.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Lead Source Details (optional)
                </label>
                <input
                  type="text"
                  value={transferSourceDetails}
                  onChange={(e) => setTransferSourceDetails(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Transfer Remarks (optional)
                </label>
                <textarea
                  rows={2}
                  value={transferRemarks}
                  onChange={(e) => setTransferRemarks(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-gray-200 bg-gray-50">
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={transferring || !transferSourceId}
                onClick={handleConfirmTransfer}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {transferring ? 'Transferring...' : 'Confirm Transfer to Leads'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const FieldValue = ({ label, value, mono = false }) => (
  <div>
    <label className="block text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1">
      {label}
    </label>
    <div
      className={`text-sm font-medium text-gray-900 min-h-[24px] py-0.5 ${
        mono ? 'font-mono' : ''
      }`}
    >
      {value !== null && value !== undefined && String(value).trim() !== '' ? (
        value
      ) : (
        <span className="text-gray-400 font-normal">-</span>
      )}
    </div>
  </div>
);

export default DataCenterDetail;
