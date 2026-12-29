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
} from 'react-icons/fi';
import {
  getStageFieldConfigs,
  updateStageFieldConfigs,
  getDataCenterUserPermissionSummary,
  getDataCenterUserOverrides,
  updateDataCenterUserOverrides,
  updateBulkDataCenterUserOverrides,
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

const DataCenterAdminConfigTab = ({ accessSummary, onRefreshAccess, showToast }) => {
  const { refreshPermissions } = usePermissions();

  const effectivePerms = new Set(accessSummary?.effectivePermissions || []);
  const canManageStageConfig =
    accessSummary?.adminAccess ||
    effectivePerms.has('DATA_CENTER_MANAGE_STAGE_CONFIG') ||
    effectivePerms.has('DATA_CENTER_MANAGE_CONFIGURATION') ||
    effectivePerms.has('DATA_CENTER_MANAGE_FIELD_PERMISSIONS');
  const canManageUserOverrides =
    accessSummary?.adminAccess || effectivePerms.has('DATA_CENTER_MANAGE_FIELD_PERMISSIONS');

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
