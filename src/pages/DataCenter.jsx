import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiDatabase as Database,
  FiGrid as LayoutDashboard,
  FiClipboard as ClipboardList,
  FiShield as ShieldCheck,
  FiUsers as Users,
  FiFileText as FileSpreadsheet,
  FiRepeat as ArrowRightLeft,
  FiSettings as Settings,
  FiPlus as Plus,
  FiUpload as Upload,
  FiDownload as Download,
  FiSearch as Search,
  FiRefreshCw as RefreshCw,
  FiEye as Eye,
  FiEdit2 as Edit2,
  FiSend as Send,
  FiLayers as Layers,
  FiX as X,
  FiFilter as Filter,
} from 'react-icons/fi';
import { useAppContext } from '../AppContext';
import ReusableTable from '../component/reusable/table';
import {
  getMyDataCenterAccess,
  getDataCenterDashboard,
  getCollectedRecords,
  getValidationQueue,
  getCommunityQueue,
  getAllDataCenterRecords,
  getDataCenterImportBatches,
  downloadDataCenterBatchErrors,
  getAllDataCenterTransferHistory,
  transferDataCenterRecordToLeads,
  exportDataCenterRecordsCsv,
} from '../Services/dataCenter/dataCenterService';
import {
  getStatesDropdown,
  getGradesDropdown,
  getBoardsDropdown,
  getStreamsDropdown,
  getCourseTypesDropdown,
  getCoursesDropdown,
  getProgramsDropdown,
  getLeadSourcesDropdown,
  getUsersDropdown,
} from '../Services/drop-down/dropDownService';
import { getAcademicSessions } from '../Services/reports/reportService';
import DataCenterBulkImportModal from '../component/dataCenter/DataCenterBulkImportModal';
import DataCenterRecordModal from '../component/dataCenter/DataCenterRecordModal';
import DataCenterAdminConfigTab from '../component/dataCenter/DataCenterAdminConfigTab';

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

const HeaderLabel = ({ dotClass = 'bg-cyan-300', label }) => (
  <span className="inline-flex items-center gap-1.5 font-bold text-white" style={{ color: '#ffffff' }}>
    <span className={`w-2 h-2 rounded-full ${dotClass}`} />
    <span>{label}</span>
  </span>
);

const STAGE_BADGE = {
  COLLECTED: 'bg-blue-50 text-blue-700 border-blue-200',
  VALIDATION: 'bg-purple-50 text-purple-700 border-purple-200',
  COMMUNITY: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const VALIDATION_BADGE = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  VALIDATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  WRONG_NUMBER: 'bg-orange-50 text-orange-800 border-orange-200',
  BAD: 'bg-rose-50 text-rose-700 border-rose-200',
};

const COMMUNITY_BADGE = {
  NOT_STARTED: 'bg-gray-100 text-gray-600 border-gray-200',
  PENDING: 'bg-sky-50 text-sky-700 border-sky-200',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  TRANSFERRED: 'bg-teal-50 text-teal-800 border-teal-200',
};

const DataCenter = () => {
  const navigate = useNavigate();
  const { showToast } = useAppContext();

  const [accessSummary, setAccessSummary] = useState(null);
  const [loadingAccess, setLoadingAccess] = useState(true);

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

  const [activeTab, setActiveTab] = useState('');

  // Dashboard state
  const [dashboardStats, setDashboardStats] = useState(null);
  const [dashFilters, setDashFilters] = useState({
    fromDate: '',
    toDate: '',
    collectionSource: '',
    gradeId: '',
    boardId: '',
    streamId: '',
    courseTypeId: '',
    programId: '',
    stage: '',
    validationStatus: '',
  });
  const [loadingDash, setLoadingDash] = useState(false);

  // Stage lists shared pagination & filter state
  const [recordsData, setRecordsData] = useState({ content: [], totalElements: 0, totalPages: 0, page: 0 });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [search, setSearch] = useState('');
  const [validationStatusFilter, setValidationStatusFilter] = useState('PENDING');
  const [communityStatusFilter, setCommunityStatusFilter] = useState('');
  const [transferredFilter, setTransferredFilter] = useState('');
  const [allStageFilter, setAllStageFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [boardFilter, setBoardFilter] = useState('');
  const [streamFilter, setStreamFilter] = useState('');
  const [loadingList, setLoadingList] = useState(false);

  // Import batches & transfer history state
  const [batchesData, setBatchesData] = useState({ content: [], totalElements: 0, totalPages: 0 });
  const [transfersData, setTransfersData] = useState({ content: [], totalElements: 0, totalPages: 0 });

  // Modals (Create / Edit Collected/Stage Record + Bulk Excel Import + Transfer to Leads)
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [recordModalState, setRecordModalState] = useState({ open: false, mode: 'create', editOnly: false, record: null });
  const [transferModal, setTransferModal] = useState({ open: false, record: null });
  const [transferSourceId, setTransferSourceId] = useState('');
  const [transferSourceDetails, setTransferSourceDetails] = useState('');
  const [transferRemarks, setTransferRemarks] = useState('');
  const [transferring, setTransferring] = useState(false);

  const loadAccess = useCallback(async () => {
    try {
      setLoadingAccess(true);
      const data = await getMyDataCenterAccess();
      setAccessSummary(data);
      return data;
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to load Data Center access profile', 'error');
      return null;
    } finally {
      setLoadingAccess(false);
    }
  }, [showToast]);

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
          getLeadSourcesDropdown().catch(() => []),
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
    loadAccess();
    loadMasters();
  }, [loadAccess, loadMasters]);

  const effectivePerms = useMemo(
    () => new Set(accessSummary?.effectivePermissions || []),
    [accessSummary]
  );

  const hasPerm = useCallback(
    (p) => !!accessSummary?.adminAccess || effectivePerms.has(p),
    [accessSummary, effectivePerms]
  );

  const canReadField = useCallback(
    (fieldKey) => !!accessSummary?.adminAccess || !!accessSummary?.readableFields?.[fieldKey],
    [accessSummary]
  );

  const tabs = useMemo(() => {
    if (!accessSummary) return [];
    const list = [];
    if (
      hasPerm('DATA_CENTER_DASHBOARD_VIEW') ||
      hasPerm('DATA_CENTER_VIEW_COLLECTION_STATS') ||
      hasPerm('DATA_CENTER_VIEW_VALIDATION_STATS') ||
      hasPerm('DATA_CENTER_VIEW_COMMUNITY_STATS') ||
      hasPerm('DATA_CENTER_VIEW_ALL')
    ) {
      list.push({ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard });
    }
    if (
      hasPerm('DATA_CENTER_VIEW_COLLECTED') ||
      hasPerm('DATA_CENTER_CREATE_COLLECTED') ||
      hasPerm('DATA_CENTER_BULK_UPLOAD') ||
      hasPerm('DATA_CENTER_VIEW_ALL')
    ) {
      list.push({ id: 'collected', label: 'Collected Data', icon: ClipboardList });
    }
    if (hasPerm('DATA_CENTER_VIEW_VALIDATION_QUEUE') || hasPerm('DATA_CENTER_VIEW_ALL')) {
      list.push({ id: 'validation', label: 'Validation Queue', icon: ShieldCheck });
    }
    if (hasPerm('DATA_CENTER_VIEW_COMMUNITY') || hasPerm('DATA_CENTER_VIEW_ALL')) {
      list.push({ id: 'community', label: 'Community Enrichment', icon: Users });
    }
    if (hasPerm('DATA_CENTER_VIEW_ALL')) {
      list.push({ id: 'all', label: 'All Records & Export', icon: Layers });
    }
    if (hasPerm('DATA_CENTER_BULK_UPLOAD') || hasPerm('DATA_CENTER_VIEW_AUDIT') || hasPerm('DATA_CENTER_VIEW_ALL')) {
      list.push({ id: 'batches', label: 'Import Batches', icon: FileSpreadsheet });
    }
    if (hasPerm('DATA_CENTER_TRANSFER_TO_LEADS') || hasPerm('DATA_CENTER_VIEW_AUDIT') || hasPerm('DATA_CENTER_VIEW_ALL')) {
      list.push({ id: 'transfers', label: 'Transfer History', icon: ArrowRightLeft });
    }
    if (
      hasPerm('DATA_CENTER_MANAGE_FIELD_PERMISSIONS') ||
      hasPerm('DATA_CENTER_MANAGE_STAGE_CONFIG') ||
      hasPerm('DATA_CENTER_MANAGE_CONFIGURATION')
    ) {
      list.push({ id: 'config', label: 'Configuration & RBAC', icon: Settings });
    }
    return list;
  }, [accessSummary, hasPerm]);

  useEffect(() => {
    if (tabs.length > 0 && (!activeTab || !tabs.some((t) => t.id === activeTab))) {
      setActiveTab(tabs[0].id);
    }
  }, [tabs, activeTab]);

  const fetchActiveTabData = useCallback(async () => {
    if (!activeTab || !accessSummary) return;

    if (activeTab === 'dashboard') {
      try {
        setLoadingDash(true);
        const stats = await getDataCenterDashboard(dashFilters);
        setDashboardStats(stats);
      } catch (err) {
        showToast?.(err?.response?.data?.message || 'Failed to load dashboard stats', 'error');
      } finally {
        setLoadingDash(false);
      }
      return;
    }

    if (activeTab === 'batches') {
      try {
        setLoadingList(true);
        const res = await getDataCenterImportBatches({ page, size });
        setBatchesData(res || { content: [], totalElements: 0, totalPages: 0 });
      } catch (err) {
        showToast?.(err?.response?.data?.message || 'Failed to load import batches', 'error');
      } finally {
        setLoadingList(false);
      }
      return;
    }

    if (activeTab === 'transfers') {
      try {
        setLoadingList(true);
        const res = await getAllDataCenterTransferHistory({ page, size });
        setTransfersData(res || { content: [], totalElements: 0, totalPages: 0 });
      } catch (err) {
        showToast?.(err?.response?.data?.message || 'Failed to load transfer history', 'error');
      } finally {
        setLoadingList(false);
      }
      return;
    }

    if (['collected', 'validation', 'community', 'all'].includes(activeTab)) {
      try {
        setLoadingList(true);
        let res;
        if (activeTab === 'collected') {
          if (!hasPerm('DATA_CENTER_VIEW_COLLECTED') && !hasPerm('DATA_CENTER_VIEW_ALL')) {
            setRecordsData({ content: [], totalElements: 0, totalPages: 0, page: 0 });
            return;
          }
          res = await getCollectedRecords({
            page,
            size,
            search: search.trim() || undefined,
            gradeId: gradeFilter || undefined,
            boardId: boardFilter || undefined,
            streamId: streamFilter || undefined,
          });
        } else if (activeTab === 'validation') {
          res = await getValidationQueue({
            page,
            size,
            search: search.trim() || undefined,
            validationStatus: validationStatusFilter || undefined,
            gradeId: gradeFilter || undefined,
            boardId: boardFilter || undefined,
            streamId: streamFilter || undefined,
          });
        } else if (activeTab === 'community') {
          res = await getCommunityQueue({
            page,
            size,
            search: search.trim() || undefined,
            communityStatus: communityStatusFilter || undefined,
            transferredToLead: transferredFilter === '' ? undefined : transferredFilter === 'true',
            gradeId: gradeFilter || undefined,
            boardId: boardFilter || undefined,
            streamId: streamFilter || undefined,
          });
        } else if (activeTab === 'all') {
          res = await getAllDataCenterRecords({
            page,
            size,
            search: search.trim() || undefined,
            stage: allStageFilter || undefined,
            validationStatus: validationStatusFilter || undefined,
            communityStatus: communityStatusFilter || undefined,
            gradeId: gradeFilter || undefined,
            boardId: boardFilter || undefined,
            streamId: streamFilter || undefined,
          });
        }
        setRecordsData(res || { content: [], totalElements: 0, totalPages: 0, page: 0 });
      } catch (err) {
        showToast?.(err?.response?.data?.message || 'Failed to load Data Center records', 'error');
      } finally {
        setLoadingList(false);
      }
    }
  }, [
    activeTab,
    accessSummary,
    dashFilters,
    page,
    size,
    search,
    validationStatusFilter,
    communityStatusFilter,
    transferredFilter,
    allStageFilter,
    gradeFilter,
    boardFilter,
    streamFilter,
    hasPerm,
    showToast,
  ]);

  useEffect(() => {
    fetchActiveTabData();
  }, [fetchActiveTabData]);

  const handleTabSwitch = (nextTab) => {
    setPage(0);
    if (nextTab === 'all') {
      setValidationStatusFilter('');
    } else if (nextTab === 'validation' && !validationStatusFilter) {
      setValidationStatusFilter('PENDING');
    }
    setActiveTab(nextTab);
  };

  const handleOpenTransfer = (rec) => {
    setTransferSourceId('');
    setTransferSourceDetails('');
    setTransferRemarks('');
    setTransferModal({ open: true, record: rec });
  };

  const handleConfirmTransfer = async () => {
    if (!transferSourceId) {
      showToast?.('Please select the Lead Source to assign at transfer time', 'error');
      return;
    }
    try {
      setTransferring(true);
      const res = await transferDataCenterRecordToLeads(transferModal.record.id, {
        leadSourceId: transferSourceId,
        sourceDetails: transferSourceDetails.trim() || undefined,
        remarks: transferRemarks.trim() || undefined,
      });
      showToast?.(
        res?.message || `Transferred to Leads (${res?.leadCode || 'Success'})`,
        res?.alreadyTransferred ? 'info' : 'success'
      );
      setTransferModal({ open: false, record: null });
      fetchActiveTabData();
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Transfer to Leads failed', 'error');
    } finally {
      setTransferring(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await exportDataCenterRecordsCsv({
        stage: allStageFilter || undefined,
        validationStatus: validationStatusFilter || undefined,
        communityStatus: communityStatusFilter || undefined,
        search: search.trim() || undefined,
      });
      showToast?.('Data Center CSV exported (honoring field permissions)', 'success');
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to export CSV', 'error');
    }
  };

  const recordColumns = useMemo(() => {
    const cols = [
      {
        key: 'sno',
        header: (
          <span className="inline-flex items-center gap-1 font-bold text-white" style={{ color: '#ffffff' }}>
            <span className="text-indigo-200 font-bold">#</span>
            <span>S.No</span>
          </span>
        ),
        render: (_, __, index) => (
          <span className="font-semibold text-gray-500 text-xs font-mono">
            {page * size + index + 1}
          </span>
        ),
      },
      {
        key: 'recordInfo',
        header: <HeaderLabel dotClass="bg-cyan-300" label="Student Info" />,
        render: (_, rec) => (
          <div className="space-y-0.5">
            {canReadField('fullName') ? (
              <button
                type="button"
                onClick={() => navigate(`/data-center/${rec.id}`)}
                className="font-semibold text-gray-900 hover:text-indigo-700 hover:underline text-left block bg-transparent border-none p-0 cursor-pointer"
              >
                {rec.fullName || <span className="text-gray-400 italic font-normal">Name not captured</span>}
              </button>
            ) : null}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigate(`/data-center/${rec.id}`)}
                className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[11px] font-semibold hover:bg-indigo-100 border border-indigo-100 cursor-pointer"
              >
                {rec.recordCode}
              </button>
              {rec.importBatchCode && (
                <span className="text-[10px] font-mono text-gray-400">{rec.importBatchCode}</span>
              )}
            </div>
            {canReadField('email') && rec.email && (
              <div className="text-[11px] text-gray-500">{rec.email}</div>
            )}
          </div>
        ),
      },
    ];

    if (canReadField('studentPhone')) {
      cols.push({
        key: 'studentPhone',
        header: <HeaderLabel dotClass="bg-blue-300" label="Phone" />,
        render: (_, rec) => (
          <div>
            <div className="font-mono text-xs font-semibold text-gray-800">
              {rec.studentPhone || '-'}
            </div>
            {rec.phoneOwnershipType && rec.phoneOwnershipType !== 'UNKNOWN' && (
              <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200 font-medium">
                {rec.phoneOwnershipType.replace(/_/g, ' ')}
              </span>
            )}
          </div>
        ),
      });
    }

    if (canReadField('city') || canReadField('state')) {
      cols.push({
        key: 'location',
        header: <HeaderLabel dotClass="bg-emerald-300" label="Location" />,
        render: (_, rec) => (
          <span className="text-xs text-gray-700">
            {[canReadField('city') ? rec.city : null, canReadField('state') ? rec.state : null]
              .filter(Boolean)
              .join(', ') || <span className="text-gray-400">-</span>}
          </span>
        ),
      });
    }

    cols.push({
      key: 'academic',
      header: <HeaderLabel dotClass="bg-purple-300" label="Academic" />,
      render: (_, rec) => {
        const items = [
          canReadField('grade') ? rec.grade?.name : null,
          canReadField('board') ? rec.board?.name : null,
          canReadField('stream') ? rec.stream?.name : null,
          canReadField('course') ? rec.course?.name : null,
        ].filter(Boolean);
        return items.length > 0 ? (
          <div className="flex flex-wrap gap-1 max-w-[230px]">
            {items.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100"
              >
                {item}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-gray-400 text-xs">-</span>
        );
      },
    });

    if (canReadField('collectionSource')) {
      cols.push({
        key: 'collectionSource',
        header: <HeaderLabel dotClass="bg-amber-300" label="Source" />,
        render: (_, rec) => (
          <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-gray-100 text-gray-700 border border-gray-200">
            {rec.collectionSource || rec.originalImportSource || 'Direct'}
          </span>
        ),
      });
    }

    cols.push({
      key: 'workflowStatus',
      header: <HeaderLabel dotClass="bg-pink-300" label="Stage & Status" />,
      render: (_, rec) => (
        <div className="space-y-1">
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
              STAGE_BADGE[rec.currentStage] || 'bg-gray-100 text-gray-700 border-gray-200'
            }`}
          >
            {rec.currentStage}
          </span>
          <div className="flex flex-wrap gap-1">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                VALIDATION_BADGE[rec.validationStatus] || 'bg-gray-100 text-gray-700 border-gray-200'
              }`}
            >
              Val: {rec.validationStatus}
            </span>
            {rec.currentStage === 'COMMUNITY' && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  COMMUNITY_BADGE[rec.communityStatus] || 'bg-gray-100 text-gray-700 border-gray-200'
                }`}
              >
                {rec.transferredToLead ? `Lead: ${rec.transferredLeadCode}` : `Com: ${rec.communityStatus}`}
              </span>
            )}
          </div>
        </div>
      ),
    });

    cols.push({
      key: 'actions',
      header: <HeaderLabel dotClass="bg-white/80" label="Actions" />,
      render: (_, rec) => {
        const canEditRow =
          accessSummary?.adminAccess ||
          effectivePerms.has('DATA_CENTER_VIEW_ALL') ||
          (rec.currentStage === 'COLLECTED' &&
            (hasPerm('DATA_CENTER_UPDATE_COLLECTED') || hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA'))) ||
          (rec.currentStage === 'VALIDATION' && hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA')) ||
          (rec.currentStage === 'COMMUNITY' && hasPerm('DATA_CENTER_UPDATE_COMMUNITY_DATA'));

        const modalEditMode =
          activeTab === 'validation'
            ? 'VALIDATION'
            : rec.currentStage === 'COLLECTED' &&
              !hasPerm('DATA_CENTER_UPDATE_COLLECTED') &&
              hasPerm('DATA_CENTER_UPDATE_VALIDATION_DATA')
            ? 'VALIDATION'
            : rec.currentStage;

        return (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => navigate(`/data-center/${rec.id}`)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              {activeTab === 'validation'
                ? 'Validate'
                : activeTab === 'community'
                ? 'Enrich'
                : 'Details'}
            </button>
            {canEditRow && (
              <button
                type="button"
                title={`Edit (${modalEditMode})`}
                onClick={() =>
                  setRecordModalState({
                    open: true,
                    mode: modalEditMode,
                    editOnly: true,
                    record: rec,
                  })
                }
                className="p-1.5 rounded-lg text-gray-500 hover:text-amber-600 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-colors cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            )}
            {rec.currentStage === 'COMMUNITY' &&
              hasPerm('DATA_CENTER_TRANSFER_TO_LEADS') &&
              !rec.transferredToLead && (
                <button
                  type="button"
                  onClick={() => handleOpenTransfer(rec)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Transfer
                </button>
              )}
          </div>
        );
      },
    });

    return cols;
  }, [page, size, canReadField, navigate, activeTab, hasPerm, accessSummary, effectivePerms]);

  const batchColumns = useMemo(
    () => [
      {
        key: 'batchCode',
        header: <HeaderLabel dotClass="bg-cyan-300" label="Batch Code" />,
        render: (val) => (
          <span className="font-mono text-xs font-bold text-indigo-700">{val}</span>
        ),
      },
      {
        key: 'fileName',
        header: <HeaderLabel dotClass="bg-blue-300" label="File Name" />,
        render: (val) => <span className="text-xs font-medium text-gray-800">{val}</span>,
      },
      {
        key: 'source',
        header: <HeaderLabel dotClass="bg-purple-300" label="Source / Campaign" />,
        render: (_, b) => (
          <span className="text-xs text-gray-600">
            {[b.collectionSource, b.collectionCampaign].filter(Boolean).join(' / ') || '-'}
          </span>
        ),
      },
      {
        key: 'counts',
        header: <HeaderLabel dotClass="bg-emerald-300" label="Import Counts" />,
        render: (_, b) => (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {b.acceptedRows} Accepted
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              {b.duplicateRows} Dup
            </span>
            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
              {b.failedRows} Err
            </span>
            <span className="text-gray-400 font-normal">/ {b.totalRows}</span>
          </div>
        ),
      },
      {
        key: 'uploadedByName',
        header: <HeaderLabel dotClass="bg-amber-300" label="Uploaded By" />,
        render: (val, b) => (
          <div>
            <div className="text-xs font-medium text-gray-800">{val || '-'}</div>
            <div className="text-[11px] text-gray-400">{formatDateTime(b.uploadedAt)}</div>
          </div>
        ),
      },
      {
        key: 'errorReport',
        header: <HeaderLabel dotClass="bg-white/80" label="Report" />,
        render: (_, b) =>
          b.duplicateRows > 0 || b.failedRows > 0 ? (
            <button
              type="button"
              onClick={() => downloadDataCenterBatchErrors(b.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Errors CSV
            </button>
          ) : (
            <span className="text-xs text-emerald-600 font-medium">Clean</span>
          ),
      },
    ],
    []
  );

  const transferColumns = useMemo(
    () => [
      {
        key: 'transferredAt',
        header: <HeaderLabel dotClass="bg-cyan-300" label="Timestamp" />,
        render: (val) => <span className="text-xs text-gray-600">{formatDateTime(val)}</span>,
      },
      {
        key: 'recordCode',
        header: <HeaderLabel dotClass="bg-blue-300" label="Data Center Record" />,
        render: (val, t) => (
          <button
            type="button"
            onClick={() => t.recordId && navigate(`/data-center/${t.recordId}`)}
            className="font-mono text-xs font-bold text-indigo-700 hover:underline bg-transparent border-none p-0 cursor-pointer"
          >
            {val}
          </button>
        ),
      },
      {
        key: 'transferredLeadCode',
        header: <HeaderLabel dotClass="bg-emerald-300" label="Target Lead" />,
        render: (val, t) =>
          val ? (
            <button
              type="button"
              onClick={() => t.transferredLeadId && navigate(`/lead-detail/${t.transferredLeadId}`)}
              className="font-mono text-xs font-bold text-emerald-700 hover:underline bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 cursor-pointer"
            >
              {val}
            </button>
          ) : (
            <span className="text-gray-400 text-xs">-</span>
          ),
      },
      {
        key: 'assignedLeadSourceName',
        header: <HeaderLabel dotClass="bg-purple-300" label="Transfer Source" />,
        render: (val) => (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-gray-100 text-gray-700 border border-gray-200">
            {val || '-'}
          </span>
        ),
      },
      {
        key: 'transferOutcome',
        header: <HeaderLabel dotClass="bg-amber-300" label="Outcome" />,
        render: (val) => (
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
              val === 'SUCCESS'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : val === 'ALREADY_TRANSFERRED'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            {val}
          </span>
        ),
      },
      {
        key: 'transferredByUsername',
        header: <HeaderLabel dotClass="bg-pink-300" label="Transferred By" />,
        render: (val) => <span className="text-xs text-gray-700">{val || '-'}</span>,
      },
      {
        key: 'notes',
        header: <HeaderLabel dotClass="bg-white/80" label="Notes" />,
        render: (_, t) => (
          <span className="text-xs text-gray-600">{t.failureReason || t.remarks || '-'}</span>
        ),
      },
    ],
    [navigate]
  );

  if (loadingAccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] gap-3">
        <RefreshCw className="w-7 h-7 animate-spin text-blue-600" />
        <span className="text-sm font-medium text-gray-500">Loading Data Center workspace...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Main Header Card matching DDS theme */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-sm shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 leading-tight">
                Data Center — Student Data Container
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Structured 3-stage collection pipeline:{' '}
                <span className="font-semibold text-blue-700">Collected Data</span> &rarr;{' '}
                <span className="font-semibold text-purple-700">Validation</span> &rarr;{' '}
                <span className="font-semibold text-emerald-700">Community</span> &rarr; Controlled Lead Transfer
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {hasPerm('DATA_CENTER_CREATE_COLLECTED') && (
              <button
                type="button"
                onClick={() => setRecordModalState({ open: true, mode: 'create', editOnly: false, record: null })}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Collected Record
              </button>
            )}
            {hasPerm('DATA_CENTER_BULK_UPLOAD') && (
              <button
                type="button"
                onClick={() => setBulkModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 hover:from-indigo-700 hover:to-purple-700 rounded-lg shadow-xs transition-all cursor-pointer"
              >
                <Upload className="w-4 h-4" /> Bulk Excel Import
              </button>
            )}
            {(hasPerm('DATA_CENTER_EXPORT') || hasPerm('DATA_CENTER_VIEW_ALL')) && activeTab === 'all' && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-600" /> Export Authorized CSV
              </button>
            )}
          </div>
        </div>

        {/* Navigation Pill Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-gray-100">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabSwitch(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:border-gray-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center gap-2 mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">
              <Filter className="w-3.5 h-3.5 text-indigo-600" />
              Stage Analytics Filters
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">From Date</label>
                <input
                  type="date"
                  value={dashFilters.fromDate}
                  onChange={(e) => setDashFilters((p) => ({ ...p, fromDate: e.target.value }))}
                  className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">To Date</label>
                <input
                  type="date"
                  value={dashFilters.toDate}
                  onChange={(e) => setDashFilters((p) => ({ ...p, toDate: e.target.value }))}
                  className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">Grade</label>
                <select
                  value={dashFilters.gradeId}
                  onChange={(e) => setDashFilters((p) => ({ ...p, gradeId: e.target.value }))}
                  className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">All Grades</option>
                  {masters.grades.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">Board</label>
                <select
                  value={dashFilters.boardId}
                  onChange={(e) => setDashFilters((p) => ({ ...p, boardId: e.target.value }))}
                  className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">All Boards</option>
                  {masters.boards.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">Stream</label>
                <select
                  value={dashFilters.streamId}
                  onChange={(e) => setDashFilters((p) => ({ ...p, streamId: e.target.value }))}
                  className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">All Streams</option>
                  {masters.streams.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() =>
                    setDashFilters({
                      fromDate: '',
                      toDate: '',
                      collectionSource: '',
                      gradeId: '',
                      boardId: '',
                      streamId: '',
                      courseTypeId: '',
                      programId: '',
                      stage: '',
                      validationStatus: '',
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-300 bg-gray-50 text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            </div>
          </div>

          {loadingDash ? (
            <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-sm text-gray-500">
              Loading Data Center stage metrics...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {dashboardStats?.totalCollected !== null && dashboardStats?.totalCollected !== undefined && (
                <StatCard label="Total Collected Data" value={dashboardStats.totalCollected} tone="blue" icon={ClipboardList} />
              )}
              {dashboardStats?.pendingValidation !== null && dashboardStats?.pendingValidation !== undefined && (
                <StatCard label="Pending Validation" value={dashboardStats.pendingValidation} tone="indigo" icon={ShieldCheck} />
              )}
              {dashboardStats?.validated !== null && dashboardStats?.validated !== undefined && (
                <StatCard label="Validated Students" value={dashboardStats.validated} tone="emerald" icon={ShieldCheck} />
              )}
              {dashboardStats?.wrongNumber !== null && dashboardStats?.wrongNumber !== undefined && (
                <StatCard label="Wrong Number" value={dashboardStats.wrongNumber} tone="amber" icon={ShieldCheck} />
              )}
              {dashboardStats?.badData !== null && dashboardStats?.badData !== undefined && (
                <StatCard label="Bad Data" value={dashboardStats.badData} tone="rose" icon={ShieldCheck} />
              )}
              {dashboardStats?.pendingCommunity !== null && dashboardStats?.pendingCommunity !== undefined && (
                <StatCard label="Pending Community Enrichment" value={dashboardStats.pendingCommunity} tone="purple" icon={Users} />
              )}
              {dashboardStats?.communityCompleted !== null && dashboardStats?.communityCompleted !== undefined && (
                <StatCard label="Community Completed" value={dashboardStats.communityCompleted} tone="emerald" icon={Users} />
              )}
              {dashboardStats?.readyForLeadTransfer !== null && dashboardStats?.readyForLeadTransfer !== undefined && (
                <StatCard label="Ready for Lead Transfer" value={dashboardStats.readyForLeadTransfer} tone="indigo" icon={Send} />
              )}
              {dashboardStats?.transferredToLeads !== null && dashboardStats?.transferredToLeads !== undefined && (
                <StatCard label="Transferred to Leads CRM" value={dashboardStats.transferredToLeads} tone="teal" icon={ArrowRightLeft} />
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB: COLLECTED / VALIDATION / COMMUNITY / ALL */}
      {['collected', 'validation', 'community', 'all'].includes(activeTab) && (
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[230px]">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setPage(0);
                  setSearch(e.target.value);
                }}
                placeholder="Search student name, phone, city, or record code..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {activeTab === 'all' && (
              <select
                value={allStageFilter}
                onChange={(e) => {
                  setPage(0);
                  setAllStageFilter(e.target.value);
                }}
                className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="">All Stages</option>
                <option value="COLLECTED">COLLECTED</option>
                <option value="VALIDATION">VALIDATION</option>
                <option value="COMMUNITY">COMMUNITY</option>
              </select>
            )}

            {(activeTab === 'validation' || activeTab === 'all') && (
              <select
                value={validationStatusFilter}
                onChange={(e) => {
                  setPage(0);
                  setValidationStatusFilter(e.target.value);
                }}
                className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="">All Validation Statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="VALIDATED">VALIDATED</option>
                <option value="WRONG_NUMBER">WRONG_NUMBER</option>
                <option value="BAD">BAD</option>
              </select>
            )}

            {(activeTab === 'community' || activeTab === 'all') && (
              <>
                <select
                  value={communityStatusFilter}
                  onChange={(e) => {
                    setPage(0);
                    setCommunityStatusFilter(e.target.value);
                  }}
                  className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  <option value="">All Community Statuses</option>
                  <option value="PENDING">PENDING</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
                {activeTab === 'community' && (
                  <select
                    value={transferredFilter}
                    onChange={(e) => {
                      setPage(0);
                      setTransferredFilter(e.target.value);
                    }}
                    className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                  >
                    <option value="">All Transfer States</option>
                    <option value="false">Not Yet Transferred</option>
                    <option value="true">Transferred to Leads</option>
                  </select>
                )}
              </>
            )}

            <select
              value={gradeFilter}
              onChange={(e) => {
                setPage(0);
                setGradeFilter(e.target.value);
              }}
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
            >
              <option value="">All Grades</option>
              {masters.grades.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>

            <select
              value={boardFilter}
              onChange={(e) => {
                setPage(0);
                setBoardFilter(e.target.value);
              }}
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
            >
              <option value="">All Boards</option>
              {masters.boards.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>

            <select
              value={streamFilter}
              onChange={(e) => {
                setPage(0);
                setStreamFilter(e.target.value);
              }}
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
            >
              <option value="">All Streams</option>
              {masters.streams.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
            <ReusableTable
              columns={recordColumns}
              data={recordsData?.content || []}
              isServerSide
              totalElements={recordsData?.totalElements || 0}
              totalPages={recordsData?.totalPages || 0}
              currentPage={page + 1}
              rowsPerPage={size}
              onPageChange={(nextPage) => setPage(Math.max(0, nextPage - 1))}
              onRowsPerPageChange={(nextSize) => {
                setPage(0);
                setSize(nextSize);
              }}
              emptyMessage={
                loadingList
                  ? 'Loading Data Center records...'
                  : 'No Data Center records match your current filters.'
              }
            />
          </div>
        </div>
      )}

      {/* TAB: IMPORT BATCHES */}
      {activeTab === 'batches' && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
          <ReusableTable
            columns={batchColumns}
            data={batchesData?.content || []}
            isServerSide
            totalElements={batchesData?.totalElements || 0}
            totalPages={batchesData?.totalPages || 0}
            currentPage={page + 1}
            rowsPerPage={size}
            onPageChange={(nextPage) => setPage(Math.max(0, nextPage - 1))}
            onRowsPerPageChange={(nextSize) => {
              setPage(0);
              setSize(nextSize);
            }}
            emptyMessage={loadingList ? 'Loading import batches...' : 'No bulk import batches recorded yet.'}
          />
        </div>
      )}

      {/* TAB: TRANSFER HISTORY */}
      {activeTab === 'transfers' && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
          <ReusableTable
            columns={transferColumns}
            data={transfersData?.content || []}
            isServerSide
            totalElements={transfersData?.totalElements || 0}
            totalPages={transfersData?.totalPages || 0}
            currentPage={page + 1}
            rowsPerPage={size}
            onPageChange={(nextPage) => setPage(Math.max(0, nextPage - 1))}
            onRowsPerPageChange={(nextSize) => {
              setPage(0);
              setSize(nextSize);
            }}
            emptyMessage={loadingList ? 'Loading transfer logs...' : 'No Lead transfers recorded yet.'}
          />
        </div>
      )}

      {/* TAB: ADMIN CONFIG & USER OVERRIDES */}
      {activeTab === 'config' && (
        <DataCenterAdminConfigTab
          users={masters.users}
          accessSummary={accessSummary}
          onRefreshAccess={loadAccess}
          showToast={showToast}
        />
      )}

      {/* Bulk Import Modal */}
      <DataCenterBulkImportModal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        onImportSuccess={fetchActiveTabData}
        showToast={showToast}
      />

      {/* Add / Stage-Aware Edit Record Modal */}
      <DataCenterRecordModal
        open={recordModalState.open}
        mode={recordModalState.mode}
        editOnly={recordModalState.editOnly}
        record={recordModalState.record}
        accessSummary={accessSummary}
        masters={masters}
        onClose={() => setRecordModalState({ open: false, mode: 'create', editOnly: false, record: null })}
        onSaved={fetchActiveTabData}
        showToast={showToast}
      />

      {/* Controlled Transfer to Leads Modal */}
      {transferModal.open && transferModal.record && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-200">
            <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5" />
                <div>
                  <h3 className="text-base font-bold">Transfer to Leads CRM</h3>
                  <p className="text-xs text-indigo-100 font-mono">{transferModal.record.recordCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTransferModal({ open: false, record: null })}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                Student: <strong>{transferModal.record.fullName || 'N/A'}</strong> ({transferModal.record.studentPhone})
                <br />
                Creates a canonical Lead via the standard Leads service while retaining Data Center audit &amp; transfer history.
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Assign Lead Source at Transfer Time *
                </label>
                <select
                  value={transferSourceId}
                  onChange={(e) => setTransferSourceId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                  placeholder="e.g. Data Center Community Batch Q4"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                  placeholder="Optional remarks stored in transfer audit history"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-gray-200 bg-gray-50">
              <button
                type="button"
                onClick={() => setTransferModal({ open: false, record: null })}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={transferring || !transferSourceId}
                onClick={handleConfirmTransfer}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-xs disabled:opacity-50 cursor-pointer"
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

const StatCard = ({ label, value, tone = 'blue', icon: Icon }) => {
  const iconTone = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    purple: 'bg-purple-50 text-purple-600 border-purple-100',
    teal: 'bg-teal-50 text-teal-600 border-teal-100',
  };
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs hover:shadow-md transition-all flex items-center justify-between gap-3">
      <div>
        <p className="text-xs font-semibold text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
      </div>
      {Icon && (
        <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${iconTone[tone] || iconTone.blue}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
};

export default DataCenter;
