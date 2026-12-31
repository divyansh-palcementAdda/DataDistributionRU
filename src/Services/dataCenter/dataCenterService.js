import axiosInstance from '../../axiosInstance/axios';
import ApiRoutes from '../../apiRoutes/allApiRoutes';

const unwrap = (res) => res?.data?.data ?? res?.data ?? res;

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );

const triggerBlobDownload = (blobData, fallbackName, headers = {}, mimeType = 'application/octet-stream') => {
  const disposition = headers['content-disposition'] || headers['Content-Disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackName;
  const blob = new Blob([blobData], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

// Access & Dashboard
export const getMyDataCenterAccess = async () => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.myAccess);
  return unwrap(res);
};

export const getDataCenterSources = async () => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.sources);
  return unwrap(res);
};

export const getDataCenterDashboard = async (params = {}) => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.dashboard, { params: cleanParams(params) });
  return unwrap(res);
};

// Collected Stage
export const getCollectedRecords = async (params = {}) => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.collected, { params: cleanParams(params) });
  return unwrap(res);
};

export const createCollectedRecord = async (payload) => {
  const res = await axiosInstance.post(ApiRoutes.DataCenter.collected, payload);
  return unwrap(res);
};

export const updateCollectedRecord = async (id, payload) => {
  const url = ApiRoutes.DataCenter.collectedById.replace('{id}', id);
  const res = await axiosInstance.put(url, payload);
  return unwrap(res);
};

// Bulk Upload & Batches
export const downloadDataCenterBulkTemplate = async () => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.bulkTemplate, { responseType: 'blob' });
  triggerBlobDownload(
    res.data,
    'data-center-collection-template.xlsx',
    res.headers,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
};

export const previewDataCenterBulkUpload = async (file, mappingJson = '') => {
  const formData = new FormData();
  formData.append('file', file);
  if (mappingJson) {
    formData.append('mappingJson', mappingJson);
  }
  const res = await axiosInstance.post(ApiRoutes.DataCenter.bulkPreview, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(res);
};

export const executeDataCenterBulkUpload = async (file, { collectionSource, collectionCampaign, mappingJson } = {}) => {
  const formData = new FormData();
  formData.append('file', file);
  if (collectionSource) formData.append('collectionSource', collectionSource);
  if (collectionCampaign) formData.append('collectionCampaign', collectionCampaign);
  if (mappingJson) formData.append('mappingJson', mappingJson);
  const res = await axiosInstance.post(ApiRoutes.DataCenter.bulkUpload, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(res);
};

export const getDataCenterImportBatches = async (params = {}) => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.importBatches, { params: cleanParams(params) });
  return unwrap(res);
};

export const downloadDataCenterBatchErrors = async (batchId) => {
  const url = ApiRoutes.DataCenter.importBatchErrors.replace('{batchId}', batchId);
  const res = await axiosInstance.get(url, { responseType: 'blob' });
  triggerBlobDownload(res.data, `data-center-import-errors-${batchId}.csv`, res.headers, 'text/csv;charset=utf-8;');
};

// Validation Stage
export const getValidationQueue = async (params = {}) => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.validation, { params: cleanParams(params) });
  return unwrap(res);
};

export const updateValidationRecord = async (id, payload) => {
  const url = ApiRoutes.DataCenter.validationById.replace('{id}', id);
  const res = await axiosInstance.put(url, payload);
  return unwrap(res);
};

export const applyValidationDecision = async (id, decisionPayload) => {
  const url = ApiRoutes.DataCenter.validationDecision.replace('{id}', id);
  const res = await axiosInstance.post(url, decisionPayload);
  return unwrap(res);
};

// Community Stage
export const getCommunityQueue = async (params = {}) => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.community, { params: cleanParams(params) });
  return unwrap(res);
};

export const updateCommunityRecord = async (id, payload) => {
  const url = ApiRoutes.DataCenter.communityById.replace('{id}', id);
  const res = await axiosInstance.put(url, payload);
  return unwrap(res);
};

export const markCommunityComplete = async (id, payload = {}) => {
  const url = ApiRoutes.DataCenter.communityComplete.replace('{id}', id);
  const res = await axiosInstance.post(url, payload);
  return unwrap(res);
};

// Records, Details, Ownership, Histories & CSV Export
export const getAllDataCenterRecords = async (params = {}) => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.records, { params: cleanParams(params) });
  return unwrap(res);
};

export const getDataCenterRecordById = async (id) => {
  const url = ApiRoutes.DataCenter.recordById.replace('{id}', id);
  const res = await axiosInstance.get(url);
  return unwrap(res);
};

export const assignDataCenterStageOwner = async (id, payload) => {
  const url = ApiRoutes.DataCenter.assignRecord.replace('{id}', id);
  const res = await axiosInstance.post(url, payload);
  return unwrap(res);
};

export const getDataCenterStageHistory = async (id) => {
  const url = ApiRoutes.DataCenter.stageHistory.replace('{id}', id);
  const res = await axiosInstance.get(url);
  return unwrap(res);
};

export const getDataCenterAuditHistory = async (id) => {
  const url = ApiRoutes.DataCenter.auditHistory.replace('{id}', id);
  const res = await axiosInstance.get(url);
  return unwrap(res);
};

export const exportDataCenterRecordsCsv = async (params = {}) => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.exportCsv, {
    params: cleanParams(params),
    responseType: 'blob',
  });
  triggerBlobDownload(res.data, 'data-center-records.csv', res.headers, 'text/csv;charset=utf-8;');
};

// Transfer to Leads
export const transferDataCenterRecordToLeads = async (id, payload) => {
  const url = ApiRoutes.DataCenter.transferToLeads.replace('{id}', id);
  const res = await axiosInstance.post(url, payload);
  return unwrap(res);
};

export const getDataCenterRecordTransferHistory = async (id) => {
  const url = ApiRoutes.DataCenter.recordTransferHistory.replace('{id}', id);
  const res = await axiosInstance.get(url);
  return unwrap(res);
};

export const getAllDataCenterTransferHistory = async (params = {}) => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.transferHistory, { params: cleanParams(params) });
  return unwrap(res);
};

// Admin Configuration & User Permission Overrides
export const getStageFieldConfigs = async (stage = '') => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.stageFieldConfigs, {
    params: stage ? { stage } : {},
  });
  return unwrap(res);
};

export const updateStageFieldConfigs = async (configs) => {
  const res = await axiosInstance.put(ApiRoutes.DataCenter.stageFieldConfigs, configs);
  return unwrap(res);
};

export const getDataCenterUserPermissionSummary = async () => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.userPermissionSummary);
  return unwrap(res);
};

export const getDataCenterUserOverrides = async (userId) => {
  const url = ApiRoutes.DataCenter.userPermissionOverrides.replace('{userId}', userId);
  const res = await axiosInstance.get(url);
  return unwrap(res);
};

export const updateDataCenterUserOverrides = async (payload) => {
  const res = await axiosInstance.put(ApiRoutes.DataCenter.saveUserPermissionOverrides, payload);
  return unwrap(res);
};

export const updateBulkDataCenterUserOverrides = async (payload) => {
  const res = await axiosInstance.put(ApiRoutes.DataCenter.bulkUserPermissionOverrides, payload);
  return unwrap(res);
};

// Round-Robin Distribution, Stage Users & Distribution Logs
export const getDataCenterDistributionConfig = async (stage) => {
  const url = ApiRoutes.DataCenter.distributionConfig.replace('{stage}', stage);
  const res = await axiosInstance.get(url);
  return unwrap(res);
};

export const updateDataCenterDistributionConfig = async (stage, payload) => {
  const url = ApiRoutes.DataCenter.distributionConfig.replace('{stage}', stage);
  const res = await axiosInstance.put(url, payload);
  return unwrap(res);
};

export const getDataCenterStageUsers = async (stage) => {
  const url = ApiRoutes.DataCenter.stageUsers.replace('{stage}', stage);
  const res = await axiosInstance.get(url);
  return unwrap(res);
};

export const updateDataCenterStageUsers = async (stage, userIds) => {
  const url = ApiRoutes.DataCenter.stageUsers.replace('{stage}', stage);
  const res = await axiosInstance.put(url, { userIds });
  return unwrap(res);
};

export const getDataCenterDistributionLogs = async (params = {}) => {
  const res = await axiosInstance.get(ApiRoutes.DataCenter.distributionLogs, { params: cleanParams(params) });
  return unwrap(res);
};
