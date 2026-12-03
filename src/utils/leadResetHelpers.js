export const ELIGIBLE_RESET_STATUS_CODES = ['NOT_INTERESTED', 'BAD', 'FINALLY_NOT_CONNECTED'];

export const getNormalizedLeadStatusCode = (lead) => {
  if (!lead) return '';
  const statusObj = lead.currentStatus || lead.leadStatus;
  if (statusObj && typeof statusObj === 'object') {
    if (statusObj.code) return String(statusObj.code).trim().toUpperCase();
    if (statusObj.name) return String(statusObj.name).trim().toUpperCase().replace(/\s+/g, '_');
  }
  const raw = lead.currentStatus || lead.status || '';
  return String(raw).trim().toUpperCase().replace(/\s+/g, '_');
};

export const getLeadStatusDisplayName = (lead) => {
  if (!lead) return 'Unknown';
  const statusObj = lead.currentStatus || lead.leadStatus;
  if (statusObj && typeof statusObj === 'object') {
    return statusObj.name || statusObj.code || 'Unknown';
  }
  return String(lead.currentStatus || lead.status || 'Unknown');
};

export const isLeadEligibleForRawReset = (lead) => {
  const code = getNormalizedLeadStatusCode(lead);
  return ELIGIBLE_RESET_STATUS_CODES.includes(code);
};

export const computeBulkResetSelectionSummary = (selectedLeads = [], selectedLeadIds = []) => {
  const uniqueIds = Array.from(new Set((selectedLeadIds || []).filter(Boolean)));
  const leadMap = new Map();
  (selectedLeads || []).forEach((item) => {
    const id = typeof item?.id === 'object' ? item.id?.id : (item?.id || item?.leadId);
    if (id) leadMap.set(String(id), item);
  });

  let eligibleCount = 0;
  let ineligibleCount = 0;
  uniqueIds.forEach((id) => {
    const item = leadMap.get(String(id));
    if (item && isLeadEligibleForRawReset(item)) {
      eligibleCount += 1;
    } else {
      ineligibleCount += 1;
    }
  });

  return {
    total: uniqueIds.length,
    eligibleCount,
    ineligibleCount,
    uniqueIds,
  };
};
