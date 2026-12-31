import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiSave as Save,
  FiShield as Shield,
  FiSliders as Sliders,
  FiRefreshCw as RefreshCw,
  FiCheckCircle as CheckCircle,
  FiXCircle as XCircle,
  FiUsers as Users,
  FiSearch as Search,
  FiRepeat as Repeat,
  FiArrowUp as ArrowUp,
  FiArrowDown as ArrowDown,
  FiList as List,
  FiUserPlus as UserPlus,
  FiTrash2 as Trash2,
} from 'react-icons/fi';
import {
  getStageFieldConfigs,
  updateStageFieldConfigs,
  getDataCenterUserPermissionSummary,
  getDataCenterUserOverrides,
  updateDataCenterUserOverrides,
  updateBulkDataCenterUserOverrides,
  getDataCenterDistributionConfig,
  updateDataCenterDistributionConfig,
  getDataCenterStageUsers,
  updateDataCenterStageUsers,
  getDataCenterDistributionLogs,
} from '../../Services/dataCenter/dataCenterService';
import { getAllPermissions } from '../../Services/permissions/permissions';
import { usePermissions } from '../../PermissionContext';

const STAGES = ['COLLECTED', 'VALIDATION', 'COMMUNITY'];

const STATUS_BADGE = {
  ALL_GRANTED: {
    label: 'All Granted',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PARTIALLY_GRANTED: {
    label: 'Partially Granted',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  NO_GRANTS: {
    label: 'No Grants',
    classes: 'bg-gray-100 text-gray-600 border-gray-200',
  },
};

const DataCenterAdminConfigTab = ({ users = [], accessSummary, onRefreshAccess, showToast }) => {
  const { refreshPermissions } = usePermissions();

  const effectivePerms = new Set(accessSummary?.effectivePermissions || []);
  const canManageStageConfig =
    accessSummary?.adminAccess ||
    effectivePerms.has('DATA_CENTER_MANAGE_STAGE_CONFIG') ||
    effectivePerms.has('DATA_CENTER_MANAGE_CONFIGURATION') ||
    effectivePerms.has('DATA_CENTER_MANAGE_FIELD_PERMISSIONS');
  const canManageUserOverrides =
    accessSummary?.adminAccess || effectivePerms.has('DATA_CENTER_MANAGE_FIELD_PERMISSIONS');
  const canManageDistribution =
    accessSummary?.adminAccess ||
    effectivePerms.has('DATA_CENTER_MANAGE_DISTRIBUTION') ||
    effectivePerms.has('DATA_CENTER_MANAGE_CONFIGURATION');
  const canViewDistributionLogs =
    canManageDistribution || effectivePerms.has('DATA_CENTER_VIEW_DISTRIBUTION_LOGS');

  // Stage Field Config state
  const [selectedStage, setSelectedStage] = useState('VALIDATION');
  const [configs, setConfigs] = useState([]);
  const [loadingConfigs, setLoadingConfigs] = useState(false);
  const [savingConfigs, setSavingConfigs] = useState(false);

  // User summary table & selection state
  const [userSummaryRows, setUserSummaryRows] = useState([]);
  const [loadingUserSummary, setLoadingUserSummary] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [activeEditorUserIds, setActiveEditorUserIds] = useState([]);

  // Permission override matrix state
  const [dcPermissions, setDcPermissions] = useState([]);
  const [overrideMap, setOverrideMap] = useState({});
  const [loadingOverrides, setLoadingOverrides] = useState(false);
  const [savingOverrides, setSavingOverrides] = useState(false);
  const [permSearch, setPermSearch] = useState('');
  const [permModeFilter, setPermModeFilter] = useState('ALL');

  // Stage Users & Round-Robin Distribution state
  const [distStage, setDistStage] = useState('VALIDATION');
  const [stageUsersSummary, setStageUsersSummary] = useState(null);
  const [distConfig, setDistConfig] = useState({
    stage: 'VALIDATION',
    enabled: false,
    maxActiveAssignments: 50,
    roundRobinCursor: 0,
    configVersion: 1,
    participants: [],
  });
  const [addParticipantUserId, setAddParticipantUserId] = useState('');
  const [loadingDist, setLoadingDist] = useState(false);
  const [savingDist, setSavingDist] = useState(false);
  const [lastSyncEvents, setLastSyncEvents] = useState([]);

  // Distribution Logs state
  const [logsStageFilter, setLogsStageFilter] = useState('');
  const [distLogs, setDistLogs] = useState({ content: [], totalElements: 0 });
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadStageConfigs = useCallback(async (stage) => {
    try {
      setLoadingConfigs(true);
      const data = await getStageFieldConfigs(stage);
      setConfigs(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to load stage field configs', 'error');
    } finally {
      setLoadingConfigs(false);
    }
  }, [showToast]);

  const loadUserSummary = useCallback(async () => {
    if (!canManageUserOverrides) return;
    try {
      setLoadingUserSummary(true);
      const rows = await getDataCenterUserPermissionSummary();
      setUserSummaryRows(Array.isArray(rows) ? rows : []);
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to load user grant summary', 'error');
    } finally {
      setLoadingUserSummary(false);
    }
  }, [canManageUserOverrides, showToast]);

  useEffect(() => {
    if (canManageStageConfig) {
      loadStageConfigs(selectedStage);
    }
  }, [selectedStage, canManageStageConfig, loadStageConfigs]);

  useEffect(() => {
    if (!canManageUserOverrides) return;
    loadUserSummary();
    getAllPermissions()
      .then((res) => {
        const list = res?.data?.data || res?.data || [];
        if (Array.isArray(list)) {
          setDcPermissions(
            list.filter((p) => p.name?.startsWith('DATA_CENTER_') || p.name?.startsWith('DC_FIELD_'))
          );
        }
      })
      .catch(() => {});
  }, [canManageUserOverrides, loadUserSummary]);

  const loadDistributionAndStageUsers = useCallback(async (stage) => {
    if (!canManageDistribution && !canManageUserOverrides) return;
    try {
      setLoadingDist(true);
      const stageUsersRes = await getDataCenterStageUsers(stage);
      setStageUsersSummary(stageUsersRes);
      if (stage === 'VALIDATION' || stage === 'COMMUNITY') {
        const cfg = await getDataCenterDistributionConfig(stage);
        setDistConfig({
          ...cfg,
          participants: Array.isArray(cfg?.participants) ? cfg.participants : [],
        });
      } else {
        setDistConfig({
          stage,
          enabled: false,
          maxActiveAssignments: 50,
          roundRobinCursor: 0,
          configVersion: 1,
          participants: Array.isArray(stageUsersRes?.assignedUsers) ? stageUsersRes.assignedUsers : [],
        });
      }
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to load stage team & distribution config', 'error');
    } finally {
      setLoadingDist(false);
    }
  }, [canManageDistribution, canManageUserOverrides, showToast]);

  const loadDistLogs = useCallback(async (stageFilter = logsStageFilter) => {
    if (!canViewDistributionLogs) return;
    try {
      setLoadingLogs(true);
      const data = await getDataCenterDistributionLogs({
        stage: stageFilter || undefined,
        page: 0,
        size: 25,
      });
      setDistLogs(data || { content: [], totalElements: 0 });
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to load distribution logs', 'error');
    } finally {
      setLoadingLogs(false);
    }
  }, [canViewDistributionLogs, logsStageFilter, showToast]);

  useEffect(() => {
    loadDistributionAndStageUsers(distStage);
  }, [distStage, loadDistributionAndStageUsers]);

  useEffect(() => {
    loadDistLogs(logsStageFilter);
  }, [logsStageFilter, loadDistLogs]);

  const availableUsersForStage = useMemo(() => {
    const existingIds = new Set((distConfig.participants || []).map((p) => p.userId));
    const sourceList = (userSummaryRows.length > 0 ? userSummaryRows : users).map((u) => ({
      id: u.userId || u.id,
      label: u.fullName || u.name || u.username,
      username: u.username,
    }));
    return sourceList.filter((u) => u.id && !existingIds.has(u.id));
  }, [distConfig.participants, userSummaryRows, users]);

  const handleAddStageParticipant = () => {
    if (!addParticipantUserId) return;
    const found = (userSummaryRows.length > 0 ? userSummaryRows : users).find(
      (u) => (u.userId || u.id) === addParticipantUserId
    );
    if (!found) return;
    const nextItem = {
      userId: found.userId || found.id,
      username: found.username,
      fullName: found.fullName || found.name || found.username,
      email: found.email || '',
      userAccountActive: true,
      participantActive: true,
      sortOrder: (distConfig.participants || []).length,
      activeWorkloadCount: 0,
      hasStagePermission: true,
      autoPermissionsApplied: [],
    };
    setDistConfig((prev) => ({
      ...prev,
      participants: [...(prev.participants || []), nextItem],
    }));
    setAddParticipantUserId('');
  };

  const handleMoveParticipant = (index, direction) => {
    const target = index + direction;
    setDistConfig((prev) => {
      const list = [...(prev.participants || [])];
      if (target < 0 || target >= list.length) return prev;
      const tmp = list[index];
      list[index] = list[target];
      list[target] = tmp;
      return {
        ...prev,
        participants: list.map((p, idx) => ({ ...p, sortOrder: idx })),
      };
    });
  };

  const handleToggleParticipantActive = (userId) => {
    setDistConfig((prev) => ({
      ...prev,
      participants: (prev.participants || []).map((p) =>
        p.userId === userId ? { ...p, participantActive: !p.participantActive } : p
      ),
    }));
  };

  const handleRemoveParticipant = (userId) => {
    setDistConfig((prev) => ({
      ...prev,
      participants: (prev.participants || [])
        .filter((p) => p.userId !== userId)
        .map((p, idx) => ({ ...p, sortOrder: idx })),
    }));
  };

  const handleSaveStageDistribution = async () => {
    try {
      setSavingDist(true);
      setLastSyncEvents([]);
      const participantsList = distConfig.participants || [];
      if (distStage === 'COLLECTED') {
        const res = await updateDataCenterStageUsers(
          'COLLECTED',
          participantsList.map((p) => p.userId)
        );
        setLastSyncEvents(res?.permissionSyncEvents || []);
        showToast?.('Collection team & auto-permissions updated', 'success');
      } else {
        await updateDataCenterDistributionConfig(distStage, {
          enabled: !!distConfig.enabled,
          maxActiveAssignments: Number(distConfig.maxActiveAssignments) || 50,
          participants: participantsList.map((p, idx) => ({
            userId: p.userId,
            sortOrder: idx,
            active: p.participantActive !== false,
          })),
        });
        showToast?.(`${distStage} round-robin distribution & stage permissions saved`, 'success');
      }
      await loadDistributionAndStageUsers(distStage);
      await loadUserSummary();
      await onRefreshAccess?.();
      await refreshPermissions?.();
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to save stage team/distribution settings', 'error');
    } finally {
      setSavingDist(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return userSummaryRows.filter((u) => {
      if (statusFilter !== 'ALL' && u.grantStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        u.fullName?.toLowerCase().includes(q) ||
        u.username?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.roleName?.toLowerCase().includes(q)
      );
    });
  }, [userSummaryRows, userSearch, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts = { ALL: userSummaryRows.length, ALL_GRANTED: 0, PARTIALLY_GRANTED: 0, NO_GRANTS: 0 };
    userSummaryRows.forEach((r) => {
      if (counts[r.grantStatus] !== undefined) counts[r.grantStatus] += 1;
    });
    return counts;
  }, [userSummaryRows]);

  const toggleConfigFlag = (index, key) => {
    setConfigs((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [key]: !row[key] } : row))
    );
  };

  const handleSaveStageConfigs = async () => {
    try {
      setSavingConfigs(true);
      const updated = await updateStageFieldConfigs(configs);
      setConfigs(Array.isArray(updated) ? updated : configs);
      await onRefreshAccess?.();
      await refreshPermissions?.();
      showToast?.(`Stage field rules saved for ${selectedStage}`, 'success');
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to save stage field rules', 'error');
    } finally {
      setSavingConfigs(false);
    }
  };

  const openEditorForUsers = async (userIds) => {
    if (!userIds || userIds.length === 0) return;
    setActiveEditorUserIds(userIds);
    if (userIds.length === 1) {
      try {
        setLoadingOverrides(true);
        const list = await getDataCenterUserOverrides(userIds[0]);
        const next = {};
        (Array.isArray(list) ? list : []).forEach((item) => {
          next[item.permissionName] = item.grantType;
        });
        setOverrideMap(next);
      } catch (err) {
        showToast?.(err?.response?.data?.message || 'Failed to load user overrides', 'error');
      } finally {
        setLoadingOverrides(false);
      }
    } else {
      setOverrideMap({});
    }
  };

  const handleQuickBulkAction = async (userIds, bulkAction) => {
    if (!userIds || userIds.length === 0) return;
    try {
      setSavingOverrides(true);
      const updatedRows = await updateBulkDataCenterUserOverrides({
        userIds,
        bulkAction,
      });
      if (Array.isArray(updatedRows)) {
        setUserSummaryRows(updatedRows);
      } else {
        await loadUserSummary();
      }
      if (activeEditorUserIds.length === 1 && userIds.includes(activeEditorUserIds[0])) {
        await openEditorForUsers([activeEditorUserIds[0]]);
      } else if (activeEditorUserIds.some((id) => userIds.includes(id))) {
        const mappedType = bulkAction === 'GRANT_ALL' ? 'GRANT' : bulkAction === 'REVOKE_ALL' ? 'REVOKE' : 'INHERIT';
        const next = {};
        if (mappedType !== 'INHERIT') {
          dcPermissions.forEach((p) => {
            next[p.name] = mappedType;
          });
        }
        setOverrideMap(next);
      }
      await onRefreshAccess?.();
      await refreshPermissions?.();
      const label =
        bulkAction === 'GRANT_ALL'
          ? 'Granted all Data Center permissions'
          : bulkAction === 'REVOKE_ALL'
          ? 'Revoked all Data Center permissions'
          : 'Reset overrides to role defaults';
      showToast?.(`${label} for ${userIds.length} user(s)`, 'success');
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Bulk action failed', 'error');
    } finally {
      setSavingOverrides(false);
    }
  };

  const handleMatrixFill = (mode) => {
    setOverrideMap((prev) => {
      const next = { ...prev };
      const targetPerms = permSearch.trim() ? filteredPerms : dcPermissions;
      targetPerms.forEach((p) => {
        next[p.name] = mode === 'INHERIT' ? 'INHERIT' : mode;
      });
      return next;
    });
  };

  const handleSaveOverrides = async () => {
    if (activeEditorUserIds.length === 0) return;
    try {
      setSavingOverrides(true);
      const overrides = dcPermissions.map((p) => ({
        permissionName: p.name,
        grantType: overrideMap[p.name] || 'INHERIT',
      }));

      if (activeEditorUserIds.length === 1) {
        await updateDataCenterUserOverrides({ userId: activeEditorUserIds[0], overrides });
        await loadUserSummary();
      } else {
        const updatedRows = await updateBulkDataCenterUserOverrides({
          userIds: activeEditorUserIds,
          overrides,
        });
        if (Array.isArray(updatedRows)) {
          setUserSummaryRows(updatedRows);
        } else {
          await loadUserSummary();
        }
      }
      await onRefreshAccess?.();
      await refreshPermissions?.();
      showToast?.(
        `Saved Data Center permission overrides for ${activeEditorUserIds.length} user(s)`,
        'success'
      );
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to save user overrides', 'error');
    } finally {
      setSavingOverrides(false);
    }
  };

  const toggleUserSelection = (userId) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const allFilteredSelected =
    filteredUsers.length > 0 && filteredUsers.every((u) => selectedUserIds.includes(u.userId));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredUsers.map((u) => u.userId));
      setSelectedUserIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedUserIds, ...filteredUsers.map((u) => u.userId)]);
      setSelectedUserIds(Array.from(merged));
    }
  };

  const filteredPerms = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    return dcPermissions.filter((p) => {
      const mode = overrideMap[p.name] || 'INHERIT';
      if (permModeFilter !== 'ALL' && mode !== permModeFilter) return false;
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q)
      );
    });
  }, [dcPermissions, permSearch, permModeFilter, overrideMap]);

  const activeUserLabels = useMemo(() => {
    const map = new Map(userSummaryRows.map((u) => [u.userId, u]));
    return activeEditorUserIds.map((id) => map.get(id)?.fullName || map.get(id)?.username || id);
  }, [userSummaryRows, activeEditorUserIds]);

  return (
    <div className="space-y-5">
      {/* Stage Team Assignment, Auto-Permissions & Round-Robin Distribution */}
      {(canManageDistribution || canManageUserOverrides) && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 shrink-0">
                <Repeat className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Stage Users, Automatic Permissions &amp; Round-Robin Distribution
                </h3>
                <p className="text-xs text-gray-500">
                  Assign users to Collection, Validation, or Community stages (auto-syncing strictly stage-scoped permissions) and configure Validation/Community round-robin distribution with max workload limits.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {STAGES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDistStage(st)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    distStage === st
                      ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {st}
                </button>
              ))}
              <button
                type="button"
                disabled={savingDist || loadingDist}
                onClick={handleSaveStageDistribution}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingDist ? 'Saving...' : `Save ${distStage} Config`}
              </button>
            </div>
          </div>

          {loadingDist ? (
            <div className="py-6 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-purple-600" /> Loading {distStage} team config...
            </div>
          ) : (
            <div className="space-y-4">
              {distStage !== 'COLLECTED' && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 items-center">
                  <label className="flex items-center gap-2.5 text-xs font-semibold text-gray-800 cursor-pointer">
                    <input
                      type="checkbox"
                      className="w-4 h-4 accent-purple-600 cursor-pointer"
                      checked={!!distConfig.enabled}
                      onChange={(e) => setDistConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
                    />
                    <span>Enable {distStage} Round-Robin</span>
                  </label>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                      Max Active Assignments / User
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={distConfig.maxActiveAssignments ?? 50}
                      onChange={(e) =>
                        setDistConfig((prev) => ({ ...prev, maxActiveAssignments: e.target.value }))
                      }
                      className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="text-xs text-gray-600">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 block">
                      Cursor / Version
                    </span>
                    Cursor <strong>#{distConfig.roundRobinCursor ?? 0}</strong> • v{distConfig.configVersion ?? 1}
                  </div>
                  <div className="text-xs text-gray-600">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 block">
                      Last Auto-Assigned
                    </span>
                    {distConfig.lastAssignedUsername ? (
                      <span>
                        <strong>@{distConfig.lastAssignedUsername}</strong>
                      </span>
                    ) : (
                      <span className="text-gray-400">None yet</span>
                    )}
                  </div>
                </div>
              )}

              {/* Add Participant Row */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={addParticipantUserId}
                  onChange={(e) => setAddParticipantUserId(e.target.value)}
                  className="w-full sm:w-80 px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  <option value="">-- Select User to Add to {distStage} Stage --</option>
                  {availableUsersForStage.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label} (@{u.username})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!addParticipantUserId}
                  onClick={handleAddStageParticipant}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Add User &amp; Queue Stage Permissions
                </button>
                <span className="text-[11px] text-gray-500">
                  Auto-grants {(stageUsersSummary?.stagePermissionBundle || []).length} strictly {distStage}-scoped permissions on save (never Lead or View-All).
                </span>
              </div>

              {lastSyncEvents.length > 0 && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-0.5">
                  {lastSyncEvents.map((ev, idx) => (
                    <div key={idx}>• {ev}</div>
                  ))}
                </div>
              )}

              {/* Participants Table */}
              <div className="overflow-x-auto border border-gray-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white">
                    <tr>
                      <th className="px-3.5 py-2.5 font-bold">Order</th>
                      <th className="px-3.5 py-2.5 font-bold">User</th>
                      <th className="px-3.5 py-2.5 font-bold">Stage Perm Status</th>
                      {distStage !== 'COLLECTED' && (
                        <>
                          <th className="px-3.5 py-2.5 font-bold">Active Workload</th>
                          <th className="px-3.5 py-2.5 font-bold text-center">RR Participating</th>
                        </>
                      )}
                      <th className="px-3.5 py-2.5 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {(distConfig.participants || []).length === 0 ? (
                      <tr>
                        <td colSpan={distStage !== 'COLLECTED' ? 6 : 4} className="px-4 py-6 text-center text-gray-500">
                          No users assigned to {distStage} stage yet.
                        </td>
                      </tr>
                    ) : (
                      (distConfig.participants || []).map((p, idx) => (
                        <tr key={p.userId} className="hover:bg-indigo-50/30">
                          <td className="px-3.5 py-2.5 font-mono">
                            #{idx + 1}
                            {distStage !== 'COLLECTED' &&
                              distConfig.enabled &&
                              (distConfig.participants || []).length > 0 &&
                              (distConfig.roundRobinCursor ?? 0) % (distConfig.participants || []).length === idx && (
                                <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-sans font-bold rounded bg-purple-100 text-purple-700">
                                  Next
                                </span>
                              )}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-semibold text-gray-900">{p.fullName}</div>
                            <div className="text-[11px] text-gray-500">@{p.username}</div>
                          </td>
                          <td className="px-3.5 py-2.5">
                            {p.hasStagePermission ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Ready ({(p.autoPermissionsApplied || []).length} auto-grants)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                Will Auto-Grant on Save
                              </span>
                            )}
                          </td>
                          {distStage !== 'COLLECTED' && (
                            <>
                              <td className="px-3.5 py-2.5 font-mono">
                                <span className="font-bold text-gray-900">{p.activeWorkloadCount ?? 0}</span> /{' '}
                                {distConfig.maxActiveAssignments ?? 50}
                              </td>
                              <td className="px-3.5 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  className="w-4 h-4 accent-purple-600 cursor-pointer"
                                  checked={p.participantActive !== false}
                                  onChange={() => handleToggleParticipantActive(p.userId)}
                                />
                              </td>
                            </>
                          )}
                          <td className="px-3.5 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              {distStage !== 'COLLECTED' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveParticipant(idx, -1)}
                                    className="p-1 rounded border border-gray-200 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                                    title="Move up"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === (distConfig.participants || []).length - 1}
                                    onClick={() => handleMoveParticipant(idx, 1)}
                                    className="p-1 rounded border border-gray-200 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                                    title="Move down"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveParticipant(p.userId)}
                                className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Remove from stage & cleanup unused auto-permissions"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Round-Robin Distribution Attempt Audit Logs */}
      {canViewDistributionLogs && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                <List className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Data Center Auto-Distribution Logs
                </h3>
                <p className="text-xs text-gray-500">
                  Audit trail of Validation &amp; Community round-robin assignments, workload checks, cursor shifts, skipped users, and unassigned reasons.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={logsStageFilter}
                onChange={(e) => setLogsStageFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="">All Stages</option>
                <option value="VALIDATION">VALIDATION</option>
                <option value="COMMUNITY">COMMUNITY</option>
              </select>
              <button
                type="button"
                onClick={() => loadDistLogs(logsStageFilter)}
                disabled={loadingLogs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-gray-200 rounded-xl max-h-80">
            <table className="w-full text-xs text-left">
              <thead className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white sticky top-0 z-10">
                <tr>
                  <th className="px-3.5 py-2.5 font-bold">Time</th>
                  <th className="px-3.5 py-2.5 font-bold">Record</th>
                  <th className="px-3.5 py-2.5 font-bold">Stage / Trigger</th>
                  <th className="px-3.5 py-2.5 font-bold">Result</th>
                  <th className="px-3.5 py-2.5 font-bold">Assigned To / Workload</th>
                  <th className="px-3.5 py-2.5 font-bold">Cursor / Skips / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(distLogs?.content || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                      No distribution log events recorded yet.
                    </td>
                  </tr>
                ) : (
                  (distLogs?.content || []).map((log) => (
                    <tr key={log.id} className="hover:bg-indigo-50/30">
                      <td className="px-3.5 py-2 text-gray-600 whitespace-nowrap">
                        {log.attemptTimestamp ? new Date(log.attemptTimestamp).toLocaleString() : '-'}
                      </td>
                      <td className="px-3.5 py-2 font-mono font-semibold text-gray-800">{log.recordCode || '-'}</td>
                      <td className="px-3.5 py-2">
                        <span className="font-semibold text-gray-800">{log.stage}</span>
                        <div className="text-[11px] text-gray-400">{log.triggerEvent || '-'}</div>
                      </td>
                      <td className="px-3.5 py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            log.result === 'ASSIGNED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : log.result === 'UNASSIGNED'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-gray-100 text-gray-600 border-gray-200'
                          }`}
                        >
                          {log.result}
                        </span>
                      </td>
                      <td className="px-3.5 py-2">
                        {log.selectedUsername ? (
                          <div>
                            <span className="font-semibold text-gray-900">@{log.selectedUsername}</span>
                            <div className="text-[11px] text-gray-500 font-mono">
                              Workload: {log.userWorkloadAtAttempt ?? 0} / {log.maxConfiguredWorkload ?? '-'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2 text-gray-600 max-w-xs">
                        <div className="font-mono text-[11px]">
                          Cursor: {log.cursorBefore ?? '-'} → {log.cursorAfter ?? '-'} (v{log.configVersion ?? 1})
                        </div>
                        {log.failureReason && (
                          <div className="text-[11px] text-rose-700">{log.failureReason}</div>
                        )}
                        {log.skippedUsersJson && log.skippedUsersJson !== '[]' && (
                          <div className="text-[11px] text-amber-700 truncate" title={log.skippedUsersJson}>
                            Skipped: {log.skippedUsersJson}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stage Field Visibility / Editability / Mandatory Rules */}
      {canManageStageConfig && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Stage Field Visibility, Editability &amp; Mandatory Rules
                </h3>
                <p className="text-xs text-gray-500">
                  Configure which fields are visible, editable, or mandatory when viewing, editing, or completing records in each Data Stage.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {STAGES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedStage(st)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    selectedStage === st
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {st}
                </button>
              ))}
              <button
                type="button"
                disabled={savingConfigs || loadingConfigs}
                onClick={handleSaveStageConfigs}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingConfigs ? 'Saving...' : 'Save Stage Config'}
              </button>
            </div>
          </div>

          {loadingConfigs ? (
            <div className="py-8 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-blue-600" /> Loading stage field config...
            </div>
          ) : (
            <div className="overflow-x-auto border border-gray-200 rounded-xl max-h-96">
              <table className="w-full text-xs text-left">
                <thead className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 font-bold">Field</th>
                    <th className="px-4 py-3 font-bold">Group</th>
                    <th className="px-4 py-3 font-bold text-center">Visible</th>
                    <th className="px-4 py-3 font-bold text-center">Editable</th>
                    <th className="px-4 py-3 font-bold text-center">Mandatory</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {configs.map((cfg, idx) => (
                    <tr key={`${cfg.stage}-${cfg.fieldKey}`} className="hover:bg-indigo-50/30">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-gray-900">{cfg.fieldLabel}</div>
                        <div className="text-[11px] font-mono text-gray-400">{cfg.fieldKey}</div>
                      </td>
                      <td className="px-4 py-2.5 text-gray-600">{cfg.fieldGroup || 'GENERAL'}</td>
                      <td className="px-4 py-2.5 text-center">
                        <input
                          type="checkbox"
                          className="w-4 h-4 accent-indigo-600 cursor-pointer"
                          checked={!!cfg.visibleByDefault}
                          onChange={() => toggleConfigFlag(idx, 'visibleByDefault')}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <input
                          type="checkbox"
                          className="w-4 h-4 accent-indigo-600 cursor-pointer"
                          checked={!!cfg.editableByDefault}
                          onChange={() => toggleConfigFlag(idx, 'editableByDefault')}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <input
                          type="checkbox"
                          className="w-4 h-4 accent-indigo-600 cursor-pointer"
                          checked={!!cfg.mandatoryForCompletion}
                          onChange={() => toggleConfigFlag(idx, 'mandatoryForCompletion')}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* User-Specific Data Center Permission Overrides & Users Summary Table */}
      {canManageUserOverrides && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  User-Specific Data Center Permission Overrides
                </h3>
                <p className="text-xs text-gray-500">
                  Review each user&apos;s grant status, Grant All / Revoke All in bulk, or configure custom overrides for one or multiple users simultaneously.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadUserSummary}
              disabled={loadingUserSummary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingUserSummary ? 'animate-spin' : ''}`} />
              Refresh Users
            </button>
          </div>

          {/* Summary Status Filter Chips & Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                { key: 'ALL', label: `All Users (${statusCounts.ALL})` },
                { key: 'ALL_GRANTED', label: `All Granted (${statusCounts.ALL_GRANTED})` },
                { key: 'PARTIALLY_GRANTED', label: `Partially Granted (${statusCounts.PARTIALLY_GRANTED})` },
                { key: 'NO_GRANTS', label: `No Grants (${statusCounts.NO_GRANTS})` },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setStatusFilter(item.key)}
                  className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors cursor-pointer ${
                    statusFilter === item.key
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-indigo-600 shadow-2xs'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user name, username, role..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Multi-User Bulk Action Bar */}
          {selectedUserIds.length > 0 && (
            <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-indigo-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                {selectedUserIds.length} user(s) selected for bulk Data Center permission control
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingOverrides}
                  onClick={() => handleQuickBulkAction(selectedUserIds, 'GRANT_ALL')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle className="w-3.5 h-3.5" /> Grant All to Selected
                </button>
                <button
                  type="button"
                  disabled={savingOverrides}
                  onClick={() => handleQuickBulkAction(selectedUserIds, 'REVOKE_ALL')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" /> Revoke All for Selected
                </button>
                <button
                  type="button"
                  disabled={savingOverrides}
                  onClick={() => handleQuickBulkAction(selectedUserIds, 'INHERIT_ALL')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Reset Selected (Inherit)
                </button>
                <button
                  type="button"
                  onClick={() => openEditorForUsers(selectedUserIds)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 cursor-pointer"
                >
                  Configure Selected ({selectedUserIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedUserIds([])}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:text-gray-900 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Users & Grant Status Table */}
          <div className="overflow-x-auto border border-gray-200 rounded-xl max-h-80">
            <table className="w-full text-xs text-left">
              <thead className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white sticky top-0 z-10">
                <tr>
                  <th className="px-3.5 py-3 w-10">
                    <input
                      type="checkbox"
                      className="w-4 h-4 accent-indigo-300 cursor-pointer"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAllFiltered}
                      title="Select all visible users"
                    />
                  </th>
                  <th className="px-3.5 py-3 font-bold">User</th>
                  <th className="px-3.5 py-3 font-bold">Role</th>
                  <th className="px-3.5 py-3 font-bold">Grant Status</th>
                  <th className="px-3.5 py-3 font-bold">Effective / Overrides</th>
                  <th className="px-3.5 py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loadingUserSummary ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                      Loading users grant table...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                      No users match the selected status/search filters.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const checked = selectedUserIds.includes(u.userId);
                    const isActiveTarget = activeEditorUserIds.includes(u.userId);
                    const badge = STATUS_BADGE[u.grantStatus] || STATUS_BADGE.NO_GRANTS;
                    return (
                      <tr
                        key={u.userId}
                        className={`hover:bg-indigo-50/30 ${isActiveTarget ? 'bg-indigo-50/60' : ''}`}
                      >
                        <td className="px-3.5 py-2.5">
                          <input
                            type="checkbox"
                            className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            checked={checked}
                            onChange={() => toggleUserSelection(u.userId)}
                          />
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-semibold text-gray-900">{u.fullName}</div>
                          <div className="text-[11px] text-gray-500">
                            @{u.username} {u.email ? `• ${u.email}` : ''}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 border border-gray-200 font-semibold">
                            {u.roleName || '-'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-gray-600">
                          <span className="font-bold text-gray-900">
                            {u.effectiveGrantedCount}
                          </span>{' '}
                          / {u.totalPermissions}
                          {(u.explicitGrantCount > 0 || u.explicitRevokeCount > 0) && (
                            <span className="ml-2 text-[11px]">
                              (<span className="text-emerald-700 font-semibold">+{u.explicitGrantCount} Grant</span>
                              {' / '}
                              <span className="text-rose-700 font-semibold">-{u.explicitRevokeCount} Revoke</span>)
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditorForUsers([u.userId])}
                              className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 font-semibold cursor-pointer"
                            >
                              Configure
                            </button>
                            <button
                              type="button"
                              disabled={savingOverrides}
                              onClick={() => handleQuickBulkAction([u.userId], 'GRANT_ALL')}
                              className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 font-semibold cursor-pointer"
                            >
                              Grant All
                            </button>
                            <button
                              type="button"
                              disabled={savingOverrides}
                              onClick={() => handleQuickBulkAction([u.userId], 'REVOKE_ALL')}
                              className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 font-semibold cursor-pointer"
                            >
                              Revoke All
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Detailed Permission Override Matrix for Selected User(s) */}
          {activeEditorUserIds.length > 0 && (
            <div className="border-t border-gray-200 pt-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-gray-900">
                    {activeEditorUserIds.length === 1
                      ? `Permission Overrides — ${activeUserLabels[0]}`
                      : `Bulk Permission Overrides — ${activeEditorUserIds.length} Selected Users`}
                  </h4>
                  {activeEditorUserIds.length > 1 && (
                    <p className="text-[11px] text-gray-500">
                      Targets: {activeUserLabels.slice(0, 6).join(', ')}
                      {activeUserLabels.length > 6 ? ` +${activeUserLabels.length - 6} more` : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleMatrixFill('GRANT')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                  >
                    Grant All {permSearch.trim() ? 'Filtered' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMatrixFill('REVOKE')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                  >
                    Revoke All {permSearch.trim() ? 'Filtered' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMatrixFill('INHERIT')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200 cursor-pointer"
                  >
                    Inherit All
                  </button>
                  <button
                    type="button"
                    disabled={savingOverrides || loadingOverrides}
                    onClick={handleSaveOverrides}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-2xs disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingOverrides
                      ? 'Saving...'
                      : activeEditorUserIds.length > 1
                      ? `Save for ${activeEditorUserIds.length} Users`
                      : 'Save User Overrides'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  placeholder="Filter Data Center permissions (e.g. PHONE, VALIDATION, TRANSFER)..."
                  className="w-full sm:w-96 px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <select
                  value={permModeFilter}
                  onChange={(e) => setPermModeFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  <option value="ALL">All Modes ({dcPermissions.length})</option>
                  <option value="GRANT">GRANT only</option>
                  <option value="REVOKE">REVOKE only</option>
                  <option value="INHERIT">INHERIT only</option>
                </select>
              </div>

              {loadingOverrides ? (
                <div className="py-8 text-center text-sm text-gray-500">Loading overrides...</div>
              ) : (
                <div className="overflow-x-auto border border-gray-200 rounded-xl max-h-96">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white sticky top-0 z-10">
                      <tr>
                        <th className="px-4 py-3 font-bold">Permission</th>
                        <th className="px-4 py-3 font-bold">Description</th>
                        <th className="px-4 py-3 font-bold text-right">Override Mode</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredPerms.map((p) => {
                        const mode = overrideMap[p.name] || 'INHERIT';
                        return (
                          <tr key={p.id || p.name} className="hover:bg-indigo-50/30">
                            <td className="px-4 py-2.5 font-mono font-semibold text-gray-800">{p.name}</td>
                            <td className="px-4 py-2.5 text-gray-600">{p.description || p.action}</td>
                            <td className="px-4 py-2.5 text-right">
                              <select
                                value={mode}
                                onChange={(e) =>
                                  setOverrideMap((prev) => ({ ...prev, [p.name]: e.target.value }))
                                }
                                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                                  mode === 'GRANT'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                    : mode === 'REVOKE'
                                    ? 'bg-rose-50 text-rose-700 border-rose-300'
                                    : 'bg-white text-gray-700 border-gray-300'
                                }`}
                              >
                                <option value="INHERIT">INHERIT (Role Default)</option>
                                <option value="GRANT">GRANT</option>
                                <option value="REVOKE">REVOKE</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DataCenterAdminConfigTab;
