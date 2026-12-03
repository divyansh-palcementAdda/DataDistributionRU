import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ELIGIBLE_RESET_STATUS_CODES,
  getNormalizedLeadStatusCode,
  getLeadStatusDisplayName,
  isLeadEligibleForRawReset,
  computeBulkResetSelectionSummary,
} from './leadResetHelpers.js';

test('ELIGIBLE_RESET_STATUS_CODES contains only the 3 allowed source statuses', () => {
  assert.deepEqual(ELIGIBLE_RESET_STATUS_CODES, ['NOT_INTERESTED', 'BAD', 'FINALLY_NOT_CONNECTED']);
});

test('isLeadEligibleForRawReset identifies eligible statuses accurately', () => {
  assert.equal(isLeadEligibleForRawReset({ currentStatus: { code: 'NOT_INTERESTED', name: 'Not Interested' } }), true);
  assert.equal(isLeadEligibleForRawReset({ currentStatus: { code: 'BAD', name: 'Bad' } }), true);
  assert.equal(isLeadEligibleForRawReset({ currentStatus: { code: 'FINALLY_NOT_CONNECTED', name: 'Finally Not Connected' } }), true);
  assert.equal(isLeadEligibleForRawReset({ currentStatus: { name: 'Finally Not Connected' } }), true);
});

test('isLeadEligibleForRawReset rejects ineligible statuses', () => {
  assert.equal(isLeadEligibleForRawReset({ currentStatus: { code: 'RAW', name: 'Raw' } }), false);
  assert.equal(isLeadEligibleForRawReset({ currentStatus: { code: 'INTERESTED', name: 'Interested' } }), false);
  assert.equal(isLeadEligibleForRawReset({ currentStatus: { code: 'REGISTERED', name: 'Registered' } }), false);
  assert.equal(isLeadEligibleForRawReset({ currentStatus: { code: 'FORM_NOT_INTERESTED', name: 'Form Not Interested' } }), false);
  assert.equal(isLeadEligibleForRawReset(null), false);
});

test('getLeadStatusDisplayName and getNormalizedLeadStatusCode extract display & code', () => {
  const lead = { currentStatus: { code: 'NOT_INTERESTED', name: 'Not Interested' } };
  assert.equal(getLeadStatusDisplayName(lead), 'Not Interested');
  assert.equal(getNormalizedLeadStatusCode(lead), 'NOT_INTERESTED');
});

test('computeBulkResetSelectionSummary deduplicates IDs and counts eligible vs ineligible', () => {
  const leads = [
    { id: '1', currentStatus: { code: 'BAD', name: 'Bad' } },
    { id: '2', currentStatus: { code: 'INTERESTED', name: 'Interested' } },
    { id: '3', currentStatus: { code: 'NOT_INTERESTED', name: 'Not Interested' } },
  ];
  const summary = computeBulkResetSelectionSummary(leads, ['1', '1', '2', '3']);
  assert.equal(summary.total, 3);
  assert.equal(summary.eligibleCount, 2);
  assert.equal(summary.ineligibleCount, 1);
  assert.deepEqual(summary.uniqueIds, ['1', '2', '3']);
});
