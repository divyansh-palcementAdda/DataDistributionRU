import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiEdit2, FiEye, FiPower, FiTrash2 } from 'react-icons/fi';
import { useAppContext } from '../../AppContext';
import { usePermissions } from '../../PermissionContext';
import CustomButton from '../../component/reusable/CustomButton';
import CustomInput from '../../component/reusable/CustomInput';
import DeleteModal from '../../component/reusable/deleteModel';
import MultiSelectDropdown from '../../component/reusable/MultiSelectDropdown';
import {
  createAllocationRule,
  deleteAllocationRule,
  exportAllocationAttemptLogsCsv,
  fetchAllocationMasterDropdowns,
  getAllocationAttemptLogs,
  getAllocationEngineConfig,
  getAllocationRules,
  getSynchronizedRuleFilterOptions,
  toggleAllocationRule,
  updateAllocationEngineConfig,
  updateAllocationRule,
} from '../../Services/allocation/allocationRulesService';

const RESULT_STATUS_BADGES = {
  ALLOCATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UNALLOCATED: 'bg-rose-50 text-rose-700 border-rose-200',
  SKIPPED: 'bg-amber-50 text-amber-700 border-amber-200',
  NO_MATCHING_RULE: 'bg-gray-100 text-gray-700 border-gray-300',
  RULE_CONFLICT: 'bg-orange-50 text-orange-700 border-orange-200',
  CONFIGURATION_ERROR: 'bg-red-50 text-red-700 border-red-200',
};

const FAILURE_REASON_OPTIONS = [
  'RAW_DAILY_LIMIT_REACHED',
  'FOLLOWUP_DAILY_LIMIT_REACHED',
  'BOTH_DAILY_LIMITS_REACHED',
  'USER_INACTIVE',
  'USER_NOT_ELIGIBLE',
  'USER_NOT_IN_CONFIGURED_DEPARTMENT',
  'DEPARTMENT_INACTIVE',
  'DEPARTMENT_HAS_NO_USERS',
  'ALL_DEPARTMENT_USERS_SKIPPED',
  'ALL_TARGET_USERS_SKIPPED',
  'RULE_CONFIGURATION_INVALID',
  'NO_MATCHING_RULE',
  'EQUAL_PRIORITY_RULE_CONFLICT',
];

const EMPTY_FORM = {
  ruleName: '',
  description: '',
  enabled: true,
  priority: 1,
  targetType: 'USER',
  targetUserIds: [],
  targetDepartmentIds: [],
  programIds: [],
  courseIds: [],
  courseTypeIds: [],
  boardIds: [],
  streamIds: [],
  gradeIds: [],
  leadSourceIds: [],
};

const toStrArray = (arr, fallbackSingle) => {
  if (Array.isArray(arr) && arr.length > 0) {
    return Array.from(new Set(arr.filter(Boolean).map(String)));
  }
  return fallbackSingle ? [String(fallbackSingle)] : [];
};

const buildFallbackLabelMap = (rule) => {
  const map = {};
  const addItems = (items) => {
    if (!Array.isArray(items)) return;
    items.forEach((it) => {
      if (it?.id && it?.name) {
        map[String(it.id)] = it.name;
      }
    });
  };
  addItems(rule?.programs);
  addItems(rule?.courses);
  addItems(rule?.courseTypes);
  addItems(rule?.boards);
  addItems(rule?.streams);
  addItems(rule?.grades);
  addItems(rule?.leadSources);
  return map;
};

const formatDateTime = (val) => {
  if (!val) return '-';
  try {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return val;
  }
};

const AllocationRules = () => {
  const { showToast } = useAppContext();
  const { hasPermission } = usePermissions();

  const canViewRules = hasPermission('LEAD_ALLOCATION_RULE_VIEW');
  const canCreateRule = hasPermission('LEAD_ALLOCATION_RULE_CREATE');
  const canUpdateRule = hasPermission('LEAD_ALLOCATION_RULE_UPDATE');
  const canDeleteRule = hasPermission('LEAD_ALLOCATION_RULE_DELETE');
  const canToggleRule = hasPermission('LEAD_ALLOCATION_RULE_ENABLE_DISABLE');
  const canViewLogs = hasPermission('LEAD_ALLOCATION_LOG_VIEW');
  const canExportLogs = hasPermission('LEAD_ALLOCATION_LOG_EXPORT');
  const canViewConfig = hasPermission('LEAD_ALLOCATION_CONFIGURATION_VIEW');
  const canUpdateConfig = hasPermission('LEAD_ALLOCATION_CONFIGURATION_UPDATE');

  const [activeTab, setActiveTab] = useState(canViewRules ? 'rules' : 'logs');

  // Master dropdown options populated dynamically from backend
  const [masters, setMasters] = useState({
    programs: [],
    courses: [],
    leadSources: [],
    grades: [],
    courseTypes: [],
    boards: [],
    streams: [],
    departments: [],
    users: [],
  });

  // Engine Config state
  const [engineConfig, setEngineConfig] = useState(null);
  const [configSaving, setConfigSaving] = useState(false);

  // Rules List state
  const [rules, setRules] = useState([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesPage, setRulesPage] = useState(0);
  const [rulesTotalPages, setRulesTotalPages] = useState(0);
  const [rulesTotalElements, setRulesTotalElements] = useState(0);
  const [rulesSortBy, setRulesSortBy] = useState('priority');
  const [rulesSortDir, setRulesSortDir] = useState('ASC');
  const [ruleFilters, setRuleFilters] = useState({
    search: '',
    enabled: '',
    targetType: '',
    programId: '',
    courseId: '',
    leadSourceId: '',
    gradeId: '',
    courseTypeId: '',
    boardId: '',
    streamId: '',
  });

  // Rule Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [ruleForm, setRuleForm] = useState(EMPTY_FORM);
  const [syncedOptions, setSyncedOptions] = useState(null);
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncWarnings, setSyncWarnings] = useState([]);
  const [invalidSelections, setInvalidSelections] = useState({
    programIds: [],
    courseIds: [],
    courseTypeIds: [],
  });
  const [conditionFallbackLabels, setConditionFallbackLabels] = useState({});
  const syncSeqRef = useRef(0);
  const autoPruneOnChangeRef = useRef(false);
  const showToastRef = useRef(showToast);
  const [userPickerDeptFilter, setUserPickerDeptFilter] = useState('');
  const [userPickerSearch, setUserPickerSearch] = useState('');
  const [deptPickerSearch, setDeptPickerSearch] = useState('');
  const [savingRule, setSavingRule] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingRule, setDeletingRule] = useState(false);

  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  // Attempt Logs state
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsPage, setLogsPage] = useState(0);
  const [logsTotalPages, setLogsTotalPages] = useState(0);
  const [logsTotalElements, setLogsTotalElements] = useState(0);
  const [logFilters, setLogFilters] = useState({
    fromDate: '',
    toDate: '',
    search: '',
    leadSourceId: '',
    courseId: '',
    departmentId: '',
    userId: '',
    ruleId: '',
    resultStatus: '',
    failureReason: '',
  });
  const [selectedLogDetail, setSelectedLogDetail] = useState(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAllocationMasterDropdowns()
      .then((data) => {
        if (active) setMasters(data);
      })
      .catch(() => { });

    if (canViewConfig) {
      getAllocationEngineConfig()
        .then((cfg) => {
          if (active) setEngineConfig(cfg);
        })
        .catch(() => { });
    }
    return () => {
      active = false;
    };
  }, [canViewConfig]);

  const loadRules = useCallback(async () => {
    if (!canViewRules) return;
    setRulesLoading(true);
    try {
      const params = {
        page: rulesPage,
        size: 10,
        sortBy: rulesSortBy,
        sortDir: rulesSortDir,
        search: ruleFilters.search.trim() || undefined,
        enabled: ruleFilters.enabled === '' ? undefined : ruleFilters.enabled === 'true',
        targetType: ruleFilters.targetType || undefined,
        programId: ruleFilters.programId || undefined,
        courseId: ruleFilters.courseId || undefined,
        leadSourceId: ruleFilters.leadSourceId || undefined,
        gradeId: ruleFilters.gradeId || undefined,
        courseTypeId: ruleFilters.courseTypeId || undefined,
        boardId: ruleFilters.boardId || undefined,
        streamId: ruleFilters.streamId || undefined,
      };
      const data = await getAllocationRules(params);
      setRules(data?.content || []);
      setRulesTotalPages(data?.totalPages || 0);
      setRulesTotalElements(data?.totalElements || 0);
    } catch (err) {
      showToast(err?.message || 'Failed to load allocation rules.', 'error');
    } finally {
      setRulesLoading(false);
    }
  }, [canViewRules, rulesPage, rulesSortBy, rulesSortDir, ruleFilters, showToast]);

  const loadLogs = useCallback(async () => {
    if (!canViewLogs) return;
    setLogsLoading(true);
    try {
      const params = {
        page: logsPage,
        size: 10,
        sortBy: 'attemptTime',
        sortDir: 'DESC',
        fromDate: logFilters.fromDate || undefined,
        toDate: logFilters.toDate || undefined,
        search: logFilters.search.trim() || undefined,
        leadSourceId: logFilters.leadSourceId || undefined,
        courseId: logFilters.courseId || undefined,
        departmentId: logFilters.departmentId || undefined,
        userId: logFilters.userId || undefined,
        ruleId: logFilters.ruleId || undefined,
        resultStatus: logFilters.resultStatus || undefined,
        failureReason: logFilters.failureReason || undefined,
      };
      const data = await getAllocationAttemptLogs(params);
      setLogs(data?.content || []);
      setLogsTotalPages(data?.totalPages || 0);
      setLogsTotalElements(data?.totalElements || 0);
    } catch (err) {
      showToast(err?.message || 'Failed to load allocation logs.', 'error');
    } finally {
      setLogsLoading(false);
    }
  }, [canViewLogs, logsPage, logFilters, showToast]);

  useEffect(() => {
    if (activeTab === 'rules') {
      loadRules();
    } else {
      loadLogs();
    }
  }, [activeTab, loadRules, loadLogs]);

  const handleToggleEngine = async () => {
    if (!canUpdateConfig || !engineConfig || configSaving) return;
    setConfigSaving(true);
    try {
      const updated = await updateAllocationEngineConfig({
        rulesEngineEnabled: !engineConfig.rulesEngineEnabled,
      });
      setEngineConfig(updated);
      showToast(
        `Lead Auto-Allocation Rules Engine ${updated.rulesEngineEnabled ? 'enabled' : 'disabled'}.`,
        'success'
      );
    } catch (err) {
      showToast(err?.message || 'Failed to update rules engine setting.', 'error');
    } finally {
      setConfigSaving(false);
    }
  };

  const syncConditionKey = useMemo(() => {
    if (!isModalOpen) return '';
    return [
      ruleForm.programIds.join(','),
      ruleForm.courseIds.join(','),
      ruleForm.courseTypeIds.join(','),
    ].join('|');
  }, [isModalOpen, ruleForm.programIds, ruleForm.courseIds, ruleForm.courseTypeIds]);

  useEffect(() => {
    if (!isModalOpen) return;
    let active = true;
    const seq = ++syncSeqRef.current;
    setSyncLoading(true);

    getSynchronizedRuleFilterOptions({
      programIds: ruleForm.programIds,
      courseIds: ruleForm.courseIds,
      courseTypeIds: ruleForm.courseTypeIds,
      boardIds: ruleForm.boardIds,
      streamIds: ruleForm.streamIds,
    })
      .then((res) => {
        if (!active || seq !== syncSeqRef.current) return;
        setSyncedOptions(res || null);

        const invalidProg = Array.isArray(res?.invalidProgramIds) ? res.invalidProgramIds.map(String) : [];
        const invalidCourse = Array.isArray(res?.invalidCourseIds) ? res.invalidCourseIds.map(String) : [];
        const invalidType = Array.isArray(res?.invalidCourseTypeIds) ? res.invalidCourseTypeIds.map(String) : [];
        setSyncWarnings(Array.isArray(res?.warnings) ? res.warnings : []);

        if (autoPruneOnChangeRef.current && (invalidProg.length > 0 || invalidCourse.length > 0 || invalidType.length > 0)) {
          const invalidProgSet = new Set(invalidProg);
          const invalidCourseSet = new Set(invalidCourse);
          const invalidTypeSet = new Set(invalidType);
          setRuleForm((prev) => ({
            ...prev,
            programIds: prev.programIds.filter((id) => !invalidProgSet.has(String(id))),
            courseIds: prev.courseIds.filter((id) => !invalidCourseSet.has(String(id))),
            courseTypeIds: prev.courseTypeIds.filter((id) => !invalidTypeSet.has(String(id))),
          }));
          setInvalidSelections({ programIds: [], courseIds: [], courseTypeIds: [] });
          showToastRef.current?.(
            'Incompatible selections were removed automatically to match master relationships.',
            'info'
          );
        } else {
          setInvalidSelections({
            programIds: invalidProg,
            courseIds: invalidCourse,
            courseTypeIds: invalidType,
          });
        }
      })
      .catch(() => {
        if (active && seq === syncSeqRef.current) {
          setSyncedOptions(null);
        }
      })
      .finally(() => {
        if (active && seq === syncSeqRef.current) {
          setSyncLoading(false);
        }
      });

    return () => {
      active = false;
    };
    // Intentionally keyed by primitive syncConditionKey to prevent reference-loop re-fetches
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModalOpen, syncConditionKey]);

  const refreshMastersOnModalOpen = async () => {
    try {
      const fresh = await fetchAllocationMasterDropdowns();
      setMasters(fresh);
    } catch {
      // keep existing masters if refresh fails
    }
  };

  const openCreateModal = () => {
    setEditingRule(null);
    autoPruneOnChangeRef.current = false;
    setConditionFallbackLabels({});
    setInvalidSelections({ programIds: [], courseIds: [], courseTypeIds: [] });
    setSyncWarnings([]);
    setSyncedOptions(null);
    setRuleForm(EMPTY_FORM);
    setUserPickerDeptFilter('');
    setUserPickerSearch('');
    setDeptPickerSearch('');
    setIsModalOpen(true);
    refreshMastersOnModalOpen();
  };

  const openEditModal = (rule) => {
    setEditingRule(rule);
    autoPruneOnChangeRef.current = false;
    setConditionFallbackLabels(buildFallbackLabelMap(rule));
    setInvalidSelections({ programIds: [], courseIds: [], courseTypeIds: [] });
    setSyncWarnings([]);
    setSyncedOptions(null);
    const initialUserIds = Array.isArray(rule.targetUserIds) && rule.targetUserIds.length > 0
      ? rule.targetUserIds
      : (rule.targetUserId ? [rule.targetUserId] : []);
    const initialDeptIds = Array.isArray(rule.targetDepartmentIds) && rule.targetDepartmentIds.length > 0
      ? rule.targetDepartmentIds
      : (rule.targetDepartmentId ? [rule.targetDepartmentId] : []);
    setRuleForm({
      ruleName: rule.ruleName || '',
      description: rule.description || '',
      enabled: rule.enabled !== false,
      priority: rule.priority ?? 1,
      targetType: rule.targetType || 'USER',
      targetUserIds: initialUserIds,
      targetDepartmentIds: initialDeptIds,
      programIds: toStrArray(rule.programIds, rule.programId),
      courseIds: toStrArray(rule.courseIds, rule.courseId),
      courseTypeIds: toStrArray(rule.courseTypeIds, rule.courseTypeId),
      boardIds: toStrArray(rule.boardIds, rule.boardId),
      streamIds: toStrArray(rule.streamIds, rule.streamId),
      gradeIds: toStrArray(rule.gradeIds, rule.gradeId),
      leadSourceIds: toStrArray(rule.leadSourceIds, rule.leadSourceId),
    });
    setUserPickerDeptFilter('');
    setUserPickerSearch('');
    setDeptPickerSearch('');
    setIsModalOpen(true);
    refreshMastersOnModalOpen();
  };

  const updateSyncedConditionField = (fieldName, nextIds) => {
    autoPruneOnChangeRef.current = true;
    setRuleForm((prev) => ({
      ...prev,
      [fieldName]: nextIds,
    }));
  };

  const toggleTargetUserId = (userId) => {
    setRuleForm((prev) => {
      const exists = prev.targetUserIds.includes(userId);
      return {
        ...prev,
        targetUserIds: exists
          ? prev.targetUserIds.filter((id) => id !== userId)
          : [...prev.targetUserIds, userId],
      };
    });
  };

  const toggleTargetDepartmentId = (deptId) => {
    setRuleForm((prev) => {
      const exists = prev.targetDepartmentIds.includes(deptId);
      return {
        ...prev,
        targetDepartmentIds: exists
          ? prev.targetDepartmentIds.filter((id) => id !== deptId)
          : [...prev.targetDepartmentIds, deptId],
      };
    });
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    if (savingRule) return;

    if (!ruleForm.ruleName.trim()) {
      showToast('Rule name is required.', 'error');
      return;
    }
    const parsedPriority = Number.parseInt(ruleForm.priority, 10);
    if (!parsedPriority || parsedPriority < 1) {
      showToast('Priority must be a positive integer (>= 1).', 'error');
      return;
    }
    if (ruleForm.targetType === 'USER' && (!ruleForm.targetUserIds || ruleForm.targetUserIds.length === 0)) {
      showToast('Please select at least one target user.', 'error');
      return;
    }
    if (ruleForm.targetType === 'DEPARTMENT' && (!ruleForm.targetDepartmentIds || ruleForm.targetDepartmentIds.length === 0)) {
      showToast('Please select at least one target department.', 'error');
      return;
    }

    if (
      invalidSelections.programIds.length > 0 ||
      invalidSelections.courseIds.length > 0 ||
      invalidSelections.courseTypeIds.length > 0
    ) {
      showToast('Please remove incompatible Program / Course / Course Type selections before saving.', 'error');
      return;
    }

    const payload = {
      ruleName: ruleForm.ruleName.trim(),
      description: ruleForm.description.trim() || null,
      enabled: Boolean(ruleForm.enabled),
      priority: parsedPriority,
      targetType: ruleForm.targetType,
      targetUserId: ruleForm.targetType === 'USER' && ruleForm.targetUserIds.length === 1
        ? ruleForm.targetUserIds[0] : null,
      targetUserIds: ruleForm.targetType === 'USER' ? ruleForm.targetUserIds : [],
      targetDepartmentId: ruleForm.targetType === 'DEPARTMENT' && ruleForm.targetDepartmentIds.length === 1
        ? ruleForm.targetDepartmentIds[0] : null,
      targetDepartmentIds: ruleForm.targetType === 'DEPARTMENT' ? ruleForm.targetDepartmentIds : [],
      programIds: ruleForm.programIds,
      courseIds: ruleForm.courseIds,
      courseId: ruleForm.courseIds.length === 1 ? ruleForm.courseIds[0] : null,
      leadSourceIds: ruleForm.leadSourceIds,
      leadSourceId: ruleForm.leadSourceIds.length === 1 ? ruleForm.leadSourceIds[0] : null,
      gradeIds: ruleForm.gradeIds,
      gradeId: ruleForm.gradeIds.length === 1 ? ruleForm.gradeIds[0] : null,
      courseTypeIds: ruleForm.courseTypeIds,
      courseTypeId: ruleForm.courseTypeIds.length === 1 ? ruleForm.courseTypeIds[0] : null,
      boardIds: ruleForm.boardIds,
      streamIds: ruleForm.streamIds,
      streamId: ruleForm.streamIds.length === 1 ? ruleForm.streamIds[0] : null,
    };

    setSavingRule(true);
    try {
      if (editingRule) {
        await updateAllocationRule(editingRule.id, payload);
        showToast('Allocation rule updated successfully.', 'success');
      } else {
        await createAllocationRule(payload);
        showToast('Allocation rule created successfully.', 'success');
      }
      setIsModalOpen(false);
      loadRules();
    } catch (err) {
      showToast(err?.message || 'Failed to save allocation rule.', 'error');
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRule = async (rule) => {
    if (!canToggleRule) return;
    try {
      await toggleAllocationRule(rule.id, !rule.enabled);
      showToast(`Rule "${rule.ruleName}" ${!rule.enabled ? 'enabled' : 'disabled'}.`, 'success');
      loadRules();
    } catch (err) {
      showToast(err?.message || 'Failed to toggle rule status.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deletingRule) return;
    setDeletingRule(true);
    try {
      await deleteAllocationRule(deleteTarget.id);
      showToast(`Rule "${deleteTarget.ruleName}" deleted.`, 'success');
      setDeleteTarget(null);
      loadRules();
    } catch (err) {
      showToast(err?.message || 'Failed to delete rule.', 'error');
    } finally {
      setDeletingRule(false);
    }
  };

  const handleExportLogs = async () => {
    if (!canExportLogs || exportingCsv) return;
    setExportingCsv(true);
    try {
      const params = {
        fromDate: logFilters.fromDate || undefined,
        toDate: logFilters.toDate || undefined,
        search: logFilters.search.trim() || undefined,
        leadSourceId: logFilters.leadSourceId || undefined,
        courseId: logFilters.courseId || undefined,
        departmentId: logFilters.departmentId || undefined,
        userId: logFilters.userId || undefined,
        ruleId: logFilters.ruleId || undefined,
        resultStatus: logFilters.resultStatus || undefined,
        failureReason: logFilters.failureReason || undefined,
      };
      const blob = await exportAllocationAttemptLogsCsv(params);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'text/csv;charset=utf-8;' }));
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', 'lead-allocation-logs.csv');
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('Allocation logs exported.', 'success');
    } catch (err) {
      showToast(err?.message || 'Failed to export allocation logs.', 'error');
    } finally {
      setExportingCsv(false);
    }
  };

  const renderConditionBadges = (rule) => {
    const groups = [
      { label: 'Program', items: rule.programs, fallback: rule.programName },
      { label: 'Course', items: rule.courses, fallback: rule.courseName },
      { label: 'Type', items: rule.courseTypes, fallback: rule.courseTypeName },
      { label: 'Specialization', items: rule.boards, fallback: rule.boardName },
      { label: 'Stream', items: rule.streams, fallback: rule.streamName },
      { label: 'Grade', items: rule.grades, fallback: rule.gradeName },
      { label: 'Source', items: rule.leadSources, fallback: rule.leadSourceName },
    ];
    const badges = [];
    groups.forEach(({ label, items, fallback }) => {
      if (Array.isArray(items) && items.length > 0) {
        const names = items.map((x) => x.name).filter(Boolean).join(', ');
        if (names) badges.push(`${label}: ${names}`);
      } else if (fallback) {
        badges.push(`${label}: ${fallback}`);
      }
    });
    if (badges.length === 0) {
      return <span className="text-xs text-gray-400 italic">Any (Catch-all)</span>;
    }
    return (
      <div className="flex flex-wrap gap-1">
        {badges.map((text) => (
          <span
            key={text}
            className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-blue-50 text-blue-700 border border-blue-200"
          >
            {text}
          </span>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm animate-fadeIn">
      {/* Header & Engine Configuration Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-gray-200">
        <div>
          <h2 className="text-base font-bold text-gray-900">Lead Auto-Allocation Rules Engine</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Configure dynamic multi-select routing rules by Program, Course, Course Type, Specialization, Stream, Grade, and Source.
          </p>
        </div>

        {engineConfig && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-gray-100 text-gray-700 border border-gray-200">
              Max Current RAW: {engineConfig.maxCurrentRawLeads} | Max Today Follow-ups: {engineConfig.maxDailyFollowUps}
            </span>
            {canUpdateConfig && (
              <CustomButton
                variant={engineConfig.rulesEngineEnabled ? 'outline' : 'primary'}
                onClick={handleToggleEngine}
                disabled={configSaving}
              >
                {engineConfig.rulesEngineEnabled ? 'Disable Engine' : 'Enable Engine'}
              </CustomButton>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between gap-3 mt-4 mb-4">
        <div className="flex gap-2">
          {canViewRules && (
            <button
              type="button"
              onClick={() => setActiveTab('rules')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${activeTab === 'rules'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
            >
              Allocation Rules ({rulesTotalElements})
            </button>
          )}
          {canViewLogs && (
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${activeTab === 'logs'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
            >
              Allocation Audit &amp; Failure Logs ({logsTotalElements})
            </button>
          )}
        </div>

        {activeTab === 'rules' && canCreateRule && (
          <CustomButton variant="primary" onClick={openCreateModal}>
            + Create Allocation Rule
          </CustomButton>
        )}
        {activeTab === 'logs' && canExportLogs && (
          <CustomButton variant="outline" onClick={handleExportLogs} disabled={exportingCsv}>
            {exportingCsv ? 'Exporting...' : 'Export Logs (CSV)'}
          </CustomButton>
        )}
      </div>

      {/* TAB 1: RULES */}
      {activeTab === 'rules' && canViewRules && (
        <div>
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4 bg-gray-50 p-3 rounded-lg border border-gray-200">
            <CustomInput
              placeholder="Search rule name or description..."
              value={ruleFilters.search}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, search: e.target.value }));
              }}
            />
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={ruleFilters.enabled}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, enabled: e.target.value }));
              }}
            >
              <option value="">All Statuses</option>
              <option value="true">Enabled Only</option>
              <option value="false">Disabled Only</option>
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={ruleFilters.targetType}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, targetType: e.target.value }));
              }}
            >
              <option value="">All Target Types</option>
              <option value="USER">Specific User</option>
              <option value="DEPARTMENT">Department (Round Robin)</option>
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={ruleFilters.programId}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, programId: e.target.value }));
              }}
            >
              <option value="">All Programs</option>
              {masters.programs.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={ruleFilters.courseId}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, courseId: e.target.value }));
              }}
            >
              <option value="">All Courses</option>
              {masters.courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={ruleFilters.boardId}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, boardId: e.target.value }));
              }}
            >
              <option value="">All Specializations</option>
              {masters.boards.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={ruleFilters.leadSourceId}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, leadSourceId: e.target.value }));
              }}
            >
              <option value="">All Lead Sources</option>
              {masters.leadSources.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={ruleFilters.gradeId}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, gradeId: e.target.value }));
              }}
            >
              <option value="">All Grades</option>
              {masters.grades.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={ruleFilters.courseTypeId}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, courseTypeId: e.target.value }));
              }}
            >
              <option value="">All Course Types</option>
              {masters.courseTypes.map((ct) => (
                <option key={ct.id} value={ct.id}>{ct.name}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={ruleFilters.streamId}
              onChange={(e) => {
                setRulesPage(0);
                setRuleFilters((prev) => ({ ...prev, streamId: e.target.value }));
              }}
            >
              <option value="">All Streams</option>
              {masters.streams.map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </select>
          </div>

          {/* Rules Table */}
          <div className="overflow-x-auto border border-gray-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-gray-50 text-gray-700 border-b border-gray-200">
                <tr>
                  <th
                    className="px-3 py-2.5 font-semibold cursor-pointer"
                    onClick={() => {
                      setRulesSortBy('priority');
                      setRulesSortDir((d) => (d === 'ASC' ? 'DESC' : 'ASC'));
                    }}
                  >
                    Priority {rulesSortBy === 'priority' ? (rulesSortDir === 'ASC' ? '↑' : '↓') : ''}
                  </th>
                  <th
                    className="px-3 py-2.5 font-semibold cursor-pointer"
                    onClick={() => {
                      setRulesSortBy('ruleName');
                      setRulesSortDir((d) => (d === 'ASC' ? 'DESC' : 'ASC'));
                    }}
                  >
                    Rule Name
                  </th>
                  <th className="px-3 py-2.5 font-semibold">Matching Conditions</th>
                  <th className="px-3 py-2.5 font-semibold">Target Type</th>
                  <th className="px-3 py-2.5 font-semibold">Target</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Updated</th>
                  <th className="px-3 py-2.5 font-semibold" style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rulesLoading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                      Loading allocation rules...
                    </td>
                  </tr>
                ) : rules.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                      No allocation rules found matching your filters.
                    </td>
                  </tr>
                ) : (
                  rules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-gray-50/60">
                      <td className="px-3 py-2.5 font-bold text-indigo-700">#{rule.priority}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-gray-900">{rule.ruleName}</div>
                        {rule.description && (
                          <div className="text-[11px] text-gray-500">{rule.description}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">{renderConditionBadges(rule)}</td>
                      <td className="px-3 py-2.5">
                        <span className="px-2 py-0.5 rounded border text-[11px] font-medium bg-purple-50 text-purple-700 border-purple-200">
                          {rule.targetType}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-gray-800">
                        {rule.targetType === 'USER' ? (
                          Array.isArray(rule.targetUsers) && rule.targetUsers.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {rule.targetUsers.map((u) => (
                                <span
                                  key={u.id}
                                  className="px-2 py-0.5 text-[11px] rounded bg-indigo-50 text-indigo-700 border border-indigo-200"
                                  title={u.departmentNames ? `Dept: ${u.departmentNames}` : u.username}
                                >
                                  {u.name}
                                  {u.departmentNames ? ` (${u.departmentNames})` : ''}
                                </span>
                              ))}
                            </div>
                          ) : (
                            `${rule.targetUserName || '-'} ${rule.targetUserUsername ? `(${rule.targetUserUsername})` : ''}`
                          )
                        ) : Array.isArray(rule.targetDepartments) && rule.targetDepartments.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {rule.targetDepartments.map((d) => (
                              <span
                                key={d.id}
                                className="px-2 py-0.5 text-[11px] rounded bg-teal-50 text-teal-700 border border-teal-200"
                              >
                                {d.name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          rule.targetDepartmentName || '-'
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-medium ${rule.enabled
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-gray-100 text-gray-600 border-gray-300'
                            }`}
                        >
                          {rule.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-gray-500">
                        <div>{formatDateTime(rule.updatedAt || rule.createdAt)}</div>
                        <div>by {rule.updatedBy || rule.createdBy || 'SYSTEM'}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {canToggleRule && (
                            <button
                              type="button"
                              onClick={() => handleToggleRule(rule)}
                              title={rule.enabled ? 'Disable Rule' : 'Enable Rule'}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                                rule.enabled
                                  ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              <FiPower size={12} />
                              <span>{rule.enabled ? 'Disable' : 'Enable'}</span>
                            </button>
                          )}
                          {canUpdateRule && (
                            <button
                              type="button"
                              onClick={() => openEditModal(rule)}
                              title="Edit Rule"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              <FiEdit2 size={12} />
                              <span>Edit</span>
                            </button>
                          )}
                          {canDeleteRule && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rule)}
                              title="Delete Rule"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              <FiTrash2 size={12} />
                              <span>Delete</span>
                            </button>
                          )}
                          {!canToggleRule && !canUpdateRule && !canDeleteRule && (
                            <span className="text-gray-400 text-xs">-</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Rules Pagination */}
          {rulesTotalPages > 1 && (
            <div className="flex items-center justify-between mt-3 text-xs text-gray-600">
              <span>
                Page {rulesPage + 1} of {rulesTotalPages} ({rulesTotalElements} rules)
              </span>
              <div className="flex gap-2">
                <CustomButton
                  variant="outline"
                  disabled={rulesPage === 0}
                  onClick={() => setRulesPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </CustomButton>
                <CustomButton
                  variant="outline"
                  disabled={rulesPage + 1 >= rulesTotalPages}
                  onClick={() => setRulesPage((p) => p + 1)}
                >
                  Next
                </CustomButton>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUDIT LOGS */}
      {activeTab === 'logs' && canViewLogs && (
        <div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4 bg-gray-50 p-3 rounded-lg border border-gray-200">
            <CustomInput
              type="date"
              label="From Date"
              value={logFilters.fromDate}
              onChange={(e) => {
                setLogsPage(0);
                setLogFilters((prev) => ({ ...prev, fromDate: e.target.value }));
              }}
            />
            <CustomInput
              type="date"
              label="To Date"
              value={logFilters.toDate}
              onChange={(e) => {
                setLogsPage(0);
                setLogFilters((prev) => ({ ...prev, toDate: e.target.value }));
              }}
            />
            <CustomInput
              label="Search Lead / Rule / User"
              placeholder="Lead code, rule, user..."
              value={logFilters.search}
              onChange={(e) => {
                setLogsPage(0);
                setLogFilters((prev) => ({ ...prev, search: e.target.value }));
              }}
            />
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-700">Result Status</label>
              <select
                className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                value={logFilters.resultStatus}
                onChange={(e) => {
                  setLogsPage(0);
                  setLogFilters((prev) => ({ ...prev, resultStatus: e.target.value }));
                }}
              >
                <option value="">All Statuses</option>
                <option value="ALLOCATED">ALLOCATED</option>
                <option value="UNALLOCATED">UNALLOCATED</option>
                <option value="SKIPPED">SKIPPED</option>
                <option value="NO_MATCHING_RULE">NO_MATCHING_RULE</option>
                <option value="RULE_CONFLICT">RULE_CONFLICT</option>
                <option value="CONFIGURATION_ERROR">CONFIGURATION_ERROR</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-700">Failure / Skip Reason</label>
              <select
                className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                value={logFilters.failureReason}
                onChange={(e) => {
                  setLogsPage(0);
                  setLogFilters((prev) => ({ ...prev, failureReason: e.target.value }));
                }}
              >
                <option value="">All Reasons</option>
                {FAILURE_REASON_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={logFilters.leadSourceId}
              onChange={(e) => {
                setLogsPage(0);
                setLogFilters((prev) => ({ ...prev, leadSourceId: e.target.value }));
              }}
            >
              <option value="">All Sources</option>
              {masters.leadSources.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={logFilters.courseId}
              onChange={(e) => {
                setLogsPage(0);
                setLogFilters((prev) => ({ ...prev, courseId: e.target.value }));
              }}
            >
              <option value="">All Courses</option>
              {masters.courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={logFilters.departmentId}
              onChange={(e) => {
                setLogsPage(0);
                setLogFilters((prev) => ({ ...prev, departmentId: e.target.value }));
              }}
            >
              <option value="">All Departments</option>
              {masters.departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={logFilters.userId}
              onChange={(e) => {
                setLogsPage(0);
                setLogFilters((prev) => ({ ...prev, userId: e.target.value }));
              }}
            >
              <option value="">All Users</option>
              {masters.users.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.username})</option>
              ))}
            </select>
            <select
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              value={logFilters.ruleId}
              onChange={(e) => {
                setLogsPage(0);
                setLogFilters((prev) => ({ ...prev, ruleId: e.target.value }));
              }}
            >
              <option value="">All Matching Rules</option>
              {rules.map((r) => (
                <option key={r.id} value={r.id}>{r.ruleName}</option>
              ))}
            </select>
          </div>

          {/* Logs Table */}
          <div className="overflow-x-auto border border-gray-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-gray-50 text-gray-700 border-b border-gray-200">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Attempt Time</th>
                  <th className="px-3 py-2.5 font-semibold">Lead &amp; Source</th>
                  <th className="px-3 py-2.5 font-semibold">Lead Attributes</th>
                  <th className="px-3 py-2.5 font-semibold">Matched Rule</th>
                  <th className="px-3 py-2.5 font-semibold">Result</th>
                  <th className="px-3 py-2.5 font-semibold">Outcome / Failure Reason</th>
                  <th className="px-3 py-2.5 font-semibold" style={{ textAlign: 'center' }}>Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {logsLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                      Loading allocation attempt logs...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                      No allocation attempt logs found matching your filters.
                    </td>
                  </tr>
                ) : (
                  logs.map((entry) => (
                    <tr key={entry.id} className="hover:bg-gray-50/60">
                      <td className="px-3 py-2.5 whitespace-nowrap text-gray-600">
                        {formatDateTime(entry.attemptTime)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-gray-900">{entry.leadCode || '-'}</div>
                        <div className="text-[11px] text-gray-500">
                          {entry.initiatingSource || 'SYSTEM'} • by {entry.initiatingActor || 'SYSTEM'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-gray-700">
                        <div>Program: {entry.programName || '-'} | Course: {entry.courseName || '-'}</div>
                        <div>Source: {entry.leadSourceName || '-'} | Specialization: {entry.boardName || '-'}</div>
                        <div>
                          Grade: {entry.gradeName || '-'} | Type: {entry.courseTypeName || '-'} | Stream: {entry.streamName || '-'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        {entry.matchingRuleName ? (
                          <div>
                            <div className="font-medium text-gray-800">
                              {entry.matchingRuleName} (#{entry.matchingRulePriority})
                            </div>
                            <div className="text-[11px] text-gray-500">
                              {entry.targetType}: {entry.targetUserName || entry.targetDepartmentName || '-'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-400">No Rule Matched</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-medium ${RESULT_STATUS_BADGES[entry.resultStatus] || 'bg-gray-50 text-gray-700 border-gray-200'
                            }`}
                        >
                          {entry.resultStatus}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {entry.assignedUserName ? (
                          <span className="font-medium text-emerald-700">
                            Assigned: {entry.assignedUserName}
                          </span>
                        ) : (
                          <div>
                            <div className="font-medium text-rose-700">{entry.failureReason || '-'}</div>
                            {entry.skippedUsersCount > 0 && (
                              <div className="text-[11px] text-gray-500">
                                Skipped users: {entry.skippedUsersCount}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => setSelectedLogDetail(entry)}
                            title="Inspect Allocation Attempt Details"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <FiEye size={12} />
                            <span>Inspect</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {logsTotalPages > 1 && (
            <div className="flex items-center justify-between mt-3 text-xs text-gray-600">
              <span>
                Page {logsPage + 1} of {logsTotalPages} ({logsTotalElements} logs)
              </span>
              <div className="flex gap-2">
                <CustomButton
                  variant="outline"
                  disabled={logsPage === 0}
                  onClick={() => setLogsPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </CustomButton>
                <CustomButton
                  variant="outline"
                  disabled={logsPage + 1 >= logsTotalPages}
                  onClick={() => setLogsPage((p) => p + 1)}
                >
                  Next
                </CustomButton>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CREATE / EDIT RULE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-100 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-4">
              <h3 className="text-sm font-bold text-gray-900">
                {editingRule ? 'Edit Lead Allocation Rule' : 'Create Lead Allocation Rule'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-lg leading-none"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomInput
                  label="Rule Name *"
                  value={ruleForm.ruleName}
                  onChange={(e) => setRuleForm((p) => ({ ...p, ruleName: e.target.value }))}
                  placeholder="e.g. MBA Meta Ads -> User X"
                  required
                />
                <CustomInput
                  label="Priority * (1 = Highest)"
                  type="number"
                  min={1}
                  max={10000}
                  value={ruleForm.priority}
                  onChange={(e) => setRuleForm((p) => ({ ...p, priority: e.target.value }))}
                  required
                />
              </div>

              <CustomInput
                label="Description"
                value={ruleForm.description}
                onChange={(e) => setRuleForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Optional description of business purpose..."
              />

              {/* Conditions */}
              <div className="border border-gray-200 rounded-lg p-3.5 bg-gray-50/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold text-gray-700">
                      Lead Matching Conditions (Leave empty for wildcard)
                    </h4>
                    <p className="text-[11px] text-gray-500">
                      Multiple values inside a condition match with OR; different condition categories combine with AND. Program, Course &amp; Course Type synchronize automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      autoPruneOnChangeRef.current = true;
                      setRuleForm((p) => ({
                        ...p,
                        programIds: [],
                        courseIds: [],
                        courseTypeIds: [],
                        boardIds: [],
                        streamIds: [],
                        gradeIds: [],
                        leadSourceIds: [],
                      }));
                    }}
                    className="text-[11px] text-gray-600 hover:text-gray-900 hover:underline cursor-pointer shrink-0"
                  >
                    Clear All Conditions
                  </button>
                </div>

                {syncWarnings.length > 0 && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800 space-y-0.5">
                    {syncWarnings.map((w) => (
                      <div key={w}>{w}</div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <MultiSelectDropdown
                    label="Program"
                    placeholder="Any Program"
                    searchPlaceholder="Search programs..."
                    options={syncedOptions?.programs ?? masters.programs}
                    selectedIds={ruleForm.programIds}
                    onChange={(next) => updateSyncedConditionField('programIds', next)}
                    fallbackLabels={conditionFallbackLabels}
                    invalidIds={invalidSelections.programIds}
                    loading={syncLoading}
                    emptyMessage="No programs match current Course / Course Type selection"
                  />

                  <MultiSelectDropdown
                    label="Course"
                    placeholder="Any Course"
                    searchPlaceholder="Search courses..."
                    options={syncedOptions?.courses ?? masters.courses}
                    selectedIds={ruleForm.courseIds}
                    onChange={(next) => updateSyncedConditionField('courseIds', next)}
                    fallbackLabels={conditionFallbackLabels}
                    invalidIds={invalidSelections.courseIds}
                    loading={syncLoading}
                    emptyMessage="No courses match current Program / Course Type selection"
                  />

                  <MultiSelectDropdown
                    label="Course Type"
                    placeholder="Any Course Type"
                    searchPlaceholder="Search course types..."
                    options={syncedOptions?.courseTypes ?? masters.courseTypes}
                    selectedIds={ruleForm.courseTypeIds}
                    onChange={(next) => updateSyncedConditionField('courseTypeIds', next)}
                    fallbackLabels={conditionFallbackLabels}
                    invalidIds={invalidSelections.courseTypeIds}
                    loading={syncLoading}
                    emptyMessage="No course types match current Program / Course selection"
                  />

                  <MultiSelectDropdown
                    label="Specialization"
                    placeholder="Any Specialization"
                    searchPlaceholder="Search specializations..."
                    options={syncedOptions?.boards ?? masters.boards}
                    selectedIds={ruleForm.boardIds}
                    onChange={(next) => updateSyncedConditionField('boardIds', next)}
                    fallbackLabels={conditionFallbackLabels}
                    loading={syncLoading}
                    emptyMessage="No specializations available"
                  />

                  <MultiSelectDropdown
                    label="Stream"
                    placeholder="Any Stream"
                    searchPlaceholder="Search streams..."
                    options={syncedOptions?.streams ?? masters.streams}
                    selectedIds={ruleForm.streamIds}
                    onChange={(next) => updateSyncedConditionField('streamIds', next)}
                    fallbackLabels={conditionFallbackLabels}
                    loading={syncLoading}
                    emptyMessage="No streams available"
                  />

                  <MultiSelectDropdown
                    label="Grade"
                    placeholder="Any Grade"
                    searchPlaceholder="Search grades..."
                    options={syncedOptions?.grades ?? masters.grades}
                    selectedIds={ruleForm.gradeIds}
                    onChange={(next) => updateSyncedConditionField('gradeIds', next)}
                    fallbackLabels={conditionFallbackLabels}
                    emptyMessage="No grades available"
                  />

                  <div className="sm:col-span-2">
                    <MultiSelectDropdown
                      label="Lead Source"
                      placeholder="Any Lead Source"
                      searchPlaceholder="Search lead sources..."
                      options={syncedOptions?.leadSources ?? masters.leadSources}
                      selectedIds={ruleForm.leadSourceIds}
                      onChange={(next) => updateSyncedConditionField('leadSourceIds', next)}
                      fallbackLabels={conditionFallbackLabels}
                      emptyMessage="No lead sources available"
                    />
                  </div>
                </div>
              </div>

              {/* Target */}
              <div className="border border-gray-200 rounded-lg p-3 bg-gray-50/50 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-gray-700">Allocation Target</h4>
                  <span className="text-[11px] text-gray-500">
                    {ruleForm.targetType === 'USER'
                      ? `${ruleForm.targetUserIds.length} user(s) selected`
                      : `${ruleForm.targetDepartmentIds.length} department(s) selected`}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-700">Target Type *</label>
                  <select
                    className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                    value={ruleForm.targetType}
                    onChange={(e) =>
                      setRuleForm((p) => ({
                        ...p,
                        targetType: e.target.value,
                        targetUserIds: [],
                        targetDepartmentIds: [],
                      }))
                    }
                  >
                    <option value="USER">Specific User(s) (Multi-select / Cross-Department)</option>
                    <option value="DEPARTMENT">Department(s) (Round Robin across selected)</option>
                  </select>
                </div>

                {ruleForm.targetType === 'USER' ? (() => {
                  const q = userPickerSearch.trim().toLowerCase();
                  const filteredUsers = masters.users.filter((u) => {
                    const matchesDept = !userPickerDeptFilter
                      || (Array.isArray(u.departments) && u.departments.some((d) => d.id === userPickerDeptFilter));
                    if (!matchesDept) return false;
                    if (!q) return true;
                    const deptText = (u.departmentNames || '').toLowerCase();
                    return (u.name || '').toLowerCase().includes(q)
                      || (u.username || '').toLowerCase().includes(q)
                      || deptText.includes(q);
                  });

                  return (
                    <div className="flex flex-col gap-2">
                      {ruleForm.targetUserIds.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-white border border-gray-200">
                          {ruleForm.targetUserIds.map((uid) => {
                            const userObj = masters.users.find((u) => u.id === uid);
                            return (
                              <span
                                key={uid}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
                              >
                                {userObj ? `${userObj.name}${userObj.departmentNames ? ` · ${userObj.departmentNames}` : ''}` : uid}
                                <button
                                  type="button"
                                  onClick={() => toggleTargetUserId(uid)}
                                  className="hover:text-indigo-950 font-bold leading-none"
                                >
                                  ×
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          className="px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                          value={userPickerDeptFilter}
                          onChange={(e) => setUserPickerDeptFilter(e.target.value)}
                        >
                          <option value="">Filter Users by Department (All)</option>
                          {masters.departments.map((d) => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          className="px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                          placeholder="Search user name, username, or dept..."
                          value={userPickerSearch}
                          onChange={(e) => setUserPickerSearch(e.target.value)}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-gray-500">
                        <span>Showing {filteredUsers.length} user(s)</span>
                        <div className="flex gap-3">
                          <button
                            type="button"
                            className="text-blue-600 hover:underline font-medium"
                            onClick={() => {
                              const merged = new Set([
                                ...ruleForm.targetUserIds,
                                ...filteredUsers.map((u) => u.id),
                              ]);
                              setRuleForm((p) => ({ ...p, targetUserIds: Array.from(merged) }));
                            }}
                          >
                            Select Filtered
                          </button>
                          <button
                            type="button"
                            className="text-gray-600 hover:underline"
                            onClick={() => setRuleForm((p) => ({ ...p, targetUserIds: [] }))}
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg bg-white divide-y divide-gray-100">
                        {filteredUsers.length === 0 ? (
                          <div className="p-3 text-xs text-gray-400 text-center">No matching users found.</div>
                        ) : (
                          filteredUsers.map((u) => {
                            const checked = ruleForm.targetUserIds.includes(u.id);
                            return (
                              <label
                                key={u.id}
                                className={`flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-gray-50 ${
                                  checked ? 'bg-indigo-50/40' : ''
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleTargetUserId(u.id)}
                                  />
                                  <span className="font-medium text-gray-800 truncate">
                                    {u.name} <span className="text-gray-400">({u.username})</span>
                                  </span>
                                </span>
                                {u.departmentNames && (
                                  <span className="px-2 py-0.5 text-[10px] rounded bg-gray-100 text-gray-700 border border-gray-200 shrink-0">
                                    {u.departmentNames}
                                  </span>
                                )}
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })() : (() => {
                  const q = deptPickerSearch.trim().toLowerCase();
                  const filteredDepts = masters.departments.filter((d) =>
                    !q || (d.name || '').toLowerCase().includes(q) || (d.code || '').toLowerCase().includes(q)
                  );

                  return (
                    <div className="flex flex-col gap-2">
                      {ruleForm.targetDepartmentIds.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-white border border-gray-200">
                          {ruleForm.targetDepartmentIds.map((did) => {
                            const deptObj = masters.departments.find((d) => d.id === did);
                            return (
                              <span
                                key={did}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-teal-50 text-teal-700 border border-teal-200"
                              >
                                {deptObj ? deptObj.name : did}
                                <button
                                  type="button"
                                  onClick={() => toggleTargetDepartmentId(did)}
                                  className="hover:text-teal-950 font-bold leading-none"
                                >
                                  ×
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <input
                        type="text"
                        className="px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                        placeholder="Search department name or code..."
                        value={deptPickerSearch}
                        onChange={(e) => setDeptPickerSearch(e.target.value)}
                      />

                      <div className="flex items-center justify-between text-[11px] text-gray-500">
                        <span>Showing {filteredDepts.length} department(s)</span>
                        <div className="flex gap-3">
                          <button
                            type="button"
                            className="text-blue-600 hover:underline font-medium"
                            onClick={() => {
                              const merged = new Set([
                                ...ruleForm.targetDepartmentIds,
                                ...filteredDepts.map((d) => d.id),
                              ]);
                              setRuleForm((p) => ({ ...p, targetDepartmentIds: Array.from(merged) }));
                            }}
                          >
                            Select Filtered
                          </button>
                          <button
                            type="button"
                            className="text-gray-600 hover:underline"
                            onClick={() => setRuleForm((p) => ({ ...p, targetDepartmentIds: [] }))}
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg bg-white divide-y divide-gray-100">
                        {filteredDepts.length === 0 ? (
                          <div className="p-3 text-xs text-gray-400 text-center">No matching departments found.</div>
                        ) : (
                          filteredDepts.map((d) => {
                            const checked = ruleForm.targetDepartmentIds.includes(d.id);
                            return (
                              <label
                                key={d.id}
                                className={`flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-gray-50 ${
                                  checked ? 'bg-teal-50/40' : ''
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleTargetDepartmentId(d.id)}
                                  />
                                  <span className="font-medium text-gray-800">{d.name}</span>
                                </span>
                                {d.code && (
                                  <span className="px-2 py-0.5 text-[10px] rounded bg-gray-100 text-gray-600 border border-gray-200">
                                    {d.code}
                                  </span>
                                )}
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={ruleForm.enabled}
                  onChange={(e) => setRuleForm((p) => ({ ...p, enabled: e.target.checked }))}
                />
                Rule Enabled
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
                <CustomButton variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </CustomButton>
                <CustomButton variant="primary" type="submit" disabled={savingRule}>
                  {savingRule ? 'Saving...' : editingRule ? 'Update Rule' : 'Create Rule'}
                </CustomButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LOG DETAILS MODAL */}
      {selectedLogDetail && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-5">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-3">
              <h3 className="text-sm font-bold text-gray-900">
                Allocation Decision Details — {selectedLogDetail.leadCode || selectedLogDetail.leadId}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedLogDetail(null)}
                className="text-gray-400 hover:text-gray-600 text-lg leading-none"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs mb-4">
              <div><span className="text-gray-500">Status:</span> <strong>{selectedLogDetail.resultStatus}</strong></div>
              <div><span className="text-gray-500">Matched Rule:</span> <strong>{selectedLogDetail.matchingRuleName || 'None'}</strong></div>
              <div><span className="text-gray-500">Failure Reason:</span> <strong>{selectedLogDetail.failureReason || '-'}</strong></div>
              <div><span className="text-gray-500">Assigned User:</span> <strong>{selectedLogDetail.assignedUserName || '-'}</strong></div>
            </div>

            {selectedLogDetail.failureDetails && (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-xs text-gray-700 mb-4">
                {selectedLogDetail.failureDetails}
              </div>
            )}

            {selectedLogDetail.consideredUsers && selectedLogDetail.consideredUsers.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-gray-700 mb-2">
                  Considered Users &amp; Daily Limit Checks
                </h4>
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-3 py-2">User</th>
                        <th className="px-3 py-2">RAW Count</th>
                        <th className="px-3 py-2">Follow-ups Today</th>
                        <th className="px-3 py-2">Outcome</th>
                        <th className="px-3 py-2">Skip Reason / Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {selectedLogDetail.consideredUsers.map((u, idx) => (
                        <tr key={`${u.userId || idx}`}>
                          <td className="px-3 py-2 font-medium">
                            {u.fullName} ({u.username})
                          </td>
                          <td className="px-3 py-2">{u.currentRawLeadsCount}/{u.rawLimit}</td>
                          <td className="px-3 py-2">{u.todayFollowUpsCount}/{u.followUpLimit}</td>
                          <td className="px-3 py-2">
                            <span className={u.outcome === 'ALLOCATED' ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                              {u.outcome}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-600">{u.skipReason || u.details || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end mt-4">
              <CustomButton variant="outline" onClick={() => setSelectedLogDetail(null)}>
                Close
              </CustomButton>
            </div>
          </div>
        </div>
      )}

      {/* DELETE RULE CONFIRMATION */}
      <DeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Allocation Rule"
        message={`Are you sure you want to delete rule "${deleteTarget?.ruleName || ''}"? Existing leads remain unaffected.`}
        loading={deletingRule}
      />
    </div>
  );
};

export default AllocationRules;
