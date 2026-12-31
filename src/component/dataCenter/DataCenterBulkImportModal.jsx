import { useState } from 'react';
import {
  FiX as X,
  FiUpload as Upload,
  FiDownload as Download,
  FiFileText as FileSpreadsheet,
  FiCheckCircle as CheckCircle2,
  FiAlertTriangle as AlertTriangle,
  FiXCircle as XCircle,
  FiRefreshCw as RefreshCw,
} from 'react-icons/fi';
import {
  downloadDataCenterBulkTemplate,
  previewDataCenterBulkUpload,
  executeDataCenterBulkUpload,
  downloadDataCenterBatchErrors,
} from '../../Services/dataCenter/dataCenterService';

const AVAILABLE_TARGET_FIELDS = [
  { key: '', label: '-- Ignore Column --' },
  { key: 'studentPhone', label: 'Student Phone Number *' },
  { key: 'collectionSource', label: 'Source *' },
  { key: 'fullName', label: 'Student Name' },
  { key: 'stream', label: 'Stream' },
  { key: 'alternatePhoneNumber', label: 'Alternate Phone' },
  { key: 'parentGuardianPhone', label: 'Parent/Guardian Phone' },
  { key: 'email', label: 'Email' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'country', label: 'Country' },
  { key: 'address', label: 'Address' },
  { key: 'grade', label: 'Grade' },
  { key: 'board', label: 'Board / Specialization' },
  { key: 'program', label: 'Program' },
  { key: 'courseType', label: 'Course Type' },
  { key: 'course', label: 'Course' },
  { key: 'specialization', label: 'Specialization Text' },
  { key: 'collectionCampaign', label: 'Collection Campaign / Batch' },
  { key: 'sourceRemarks', label: 'Remarks' },
];

const DataCenterBulkImportModal = ({ open, masters = {}, onClose, onImportSuccess, showToast }) => {
  const [file, setFile] = useState(null);
  const [collectionSource, setCollectionSource] = useState('');
  const [collectionCampaign, setCollectionCampaign] = useState('');
  const [columnMapping, setColumnMapping] = useState({});
  const [previewData, setPreviewData] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingImport, setLoadingImport] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  if (!open) return null;

  const resetModal = () => {
    setFile(null);
    setCollectionSource('');
    setCollectionCampaign('');
    setColumnMapping({});
    setPreviewData(null);
    setImportResult(null);
  };

  const handleClose = () => {
    resetModal();
    onClose?.();
  };

  const handleDownloadTemplate = async () => {
    try {
      setDownloadingTemplate(true);
      await downloadDataCenterBulkTemplate();
      showToast?.('Excel template downloaded', 'success');
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to download template', 'error');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const buildMappingJson = (mappingObj) => {
    const clean = Object.fromEntries(
      Object.entries(mappingObj || {}).filter(([, v]) => v && v.trim() !== '')
    );
    return Object.keys(clean).length > 0 ? JSON.stringify(clean) : '';
  };

  const runPreview = async (selectedFile, customMapping = null) => {
    if (!selectedFile) return;
    try {
      setLoadingPreview(true);
      setImportResult(null);
      const mappingStr = buildMappingJson(customMapping || {});
      const data = await previewDataCenterBulkUpload(selectedFile, mappingStr);
      setPreviewData(data);
      const initialMap = {};
      (data?.detectedColumns || []).forEach((col) => {
        if (col.excelHeader) {
          initialMap[col.excelHeader] = col.mappedField || '';
        }
      });
      if (!customMapping) {
        setColumnMapping(initialMap);
      }
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to preview Excel file', 'error');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleFileChange = (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setFile(picked);
    runPreview(picked, null);
  };

  const handleExecuteImport = async () => {
    if (!file) {
      showToast?.('Please upload an Excel (.xlsx/.xls) file first', 'error');
      return;
    }
    try {
      setLoadingImport(true);
      const mappingStr = buildMappingJson(columnMapping);
      const result = await executeDataCenterBulkUpload(file, {
        collectionSource: collectionSource.trim() || undefined,
        collectionCampaign: collectionCampaign.trim() || undefined,
        mappingJson: mappingStr || undefined,
      });
      setImportResult(result);
      showToast?.(
        `Bulk import finished: ${result?.acceptedRows ?? 0} accepted, ${result?.duplicateRows ?? 0} duplicates, ${result?.failedRows ?? 0} errors`,
        'success'
      );
      onImportSuccess?.();
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Bulk upload failed', 'error');
    } finally {
      setLoadingImport(false);
    }
  };

  const handleDownloadErrors = async (batchId) => {
    try {
      await downloadDataCenterBatchErrors(batchId);
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Failed to download error report', 'error');
    }
  };

  const activeSummary = importResult || previewData;

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden border border-gray-200">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-white/15 text-white">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">
                Data Center — Collected Data Bulk Excel Import
              </h2>
              <p className="text-xs text-indigo-100">
                Imports enter Collected Data (Stage 1) with phone normalization &amp; duplicate checks. Phone-only rows supported.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Step 1: Template & File Selection */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Excel File (.xlsx / .xls) *
              </label>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                className="block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100 border rounded-lg bg-white p-1"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Active Source (fallback if omitted in row)
              </label>
              <select
                value={collectionSource}
                onChange={(e) => setCollectionSource(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">-- Use Source column from Excel --</option>
                {(masters?.leadSources || []).map((ls) => (
                  <option key={ls.id} value={ls.name}>
                    {ls.name} {ls.code ? `(${ls.code})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Campaign / Batch Name (optional)
              </label>
              <input
                type="text"
                value={collectionCampaign}
                onChange={(e) => setCollectionCampaign(e.target.value)}
                placeholder="e.g. Oct Fair 2026"
                className="w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                disabled={downloadingTemplate}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-sky-600" />
                {downloadingTemplate ? 'Downloading...' : 'Download Collection Template'}
              </button>

              {file && (
                <button
                  type="button"
                  onClick={() => runPreview(file, columnMapping)}
                  disabled={loadingPreview}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingPreview ? 'animate-spin' : ''}`} />
                  {loadingPreview ? 'Validating...' : 'Re-Preview with Updated Mapping'}
                </button>
              )}
            </div>
          </div>

          {/* Column Mapping Editor */}
          {previewData?.detectedColumns?.length > 0 && !importResult && (
            <div className="border rounded-xl p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-2">
                Detected Excel Columns & Field Mapping
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-48 overflow-y-auto pr-1">
                {previewData.detectedColumns.map((col) => (
                  <div key={`${col.columnIndex}-${col.excelHeader}`} className="flex flex-col gap-1 p-2 rounded-lg bg-slate-50 border">
                    <span className="text-xs font-medium text-slate-700 truncate" title={col.excelHeader}>
                      Col {col.columnIndex + 1}: {col.excelHeader}
                    </span>
                    <select
                      value={columnMapping[col.excelHeader] ?? col.mappedField ?? ''}
                      onChange={(e) =>
                        setColumnMapping((prev) => ({ ...prev, [col.excelHeader]: e.target.value }))
                      }
                      className="text-xs border rounded px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                    >
                      {AVAILABLE_TARGET_FIELDS.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metrics Summary */}
          {activeSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border">
                <p className="text-xs text-slate-500">Total Rows</p>
                <p className="text-xl font-bold text-slate-900">{activeSummary.totalRows}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Accepted / Valid
                </p>
                <p className="text-xl font-bold text-emerald-800">{activeSummary.acceptedRows}</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-xs text-amber-700 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Duplicate Phones
                </p>
                <p className="text-xl font-bold text-amber-800">{activeSummary.duplicateRows}</p>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                <p className="text-xs text-rose-700 flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5" /> Failed / Invalid
                </p>
                <p className="text-xl font-bold text-rose-800">{activeSummary.failedRows}</p>
              </div>
            </div>
          )}

          {/* Preview Rows Table */}
          {previewData?.previewRows?.length > 0 && !importResult && (
            <div className="border rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-4 py-2 border-b text-xs font-semibold text-slate-700">
                Row Preview ({previewData.previewRows.length} rows)
              </div>
              <div className="max-h-56 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-600 sticky top-0">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Phone</th>
                      <th className="px-3 py-2">Normalized</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">City / State</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {previewData.previewRows.slice(0, 100).map((row) => (
                      <tr key={row.rowNumber} className="hover:bg-slate-50">
                        <td className="px-3 py-1.5 font-mono">{row.rowNumber}</td>
                        <td className="px-3 py-1.5">{row.studentPhone || '-'}</td>
                        <td className="px-3 py-1.5 font-mono">{row.normalizedPhone || '-'}</td>
                        <td className="px-3 py-1.5">{row.fullName || <span className="text-slate-400 italic">Phone-only</span>}</td>
                        <td className="px-3 py-1.5">{[row.city, row.state].filter(Boolean).join(', ') || '-'}</td>
                        <td className="px-3 py-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${row.status === 'VALID'
                                ? 'bg-emerald-100 text-emerald-700'
                                : row.status === 'DUPLICATE'
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 text-slate-600">{row.message || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Post-Import Results & Downloadable Report */}
          {importResult && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Import Completed — Batch {importResult.batchCode}
                  </h4>
                  <p className="text-xs text-slate-600">
                    All accepted records are now in Collected Data and queued for Validation.
                  </p>
                </div>
                {(importResult.duplicateRows > 0 || importResult.failedRows > 0) && importResult.batchId && (
                  <button
                    type="button"
                    onClick={() => handleDownloadErrors(importResult.batchId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5 text-rose-600" />
                    Download Duplicate & Error CSV
                  </button>
                )}
              </div>

              {importResult.duplicates?.length > 0 && (
                <div className="text-xs bg-white border rounded-lg p-3 max-h-36 overflow-y-auto">
                  <p className="font-semibold text-amber-800 mb-1">Duplicates Detected:</p>
                  {importResult.duplicates.slice(0, 20).map((d) => (
                    <div key={`${d.rowNumber}-${d.normalizedPhone}`} className="py-0.5 text-slate-700">
                      Row {d.rowNumber} ({d.normalizedPhone}): already in Data Center as{' '}
                      <span className="font-mono font-medium">{d.existingRecordCode}</span> ({d.existingStage})
                    </div>
                  ))}
                </div>
              )}

              {importResult.errors?.length > 0 && (
                <div className="text-xs bg-white border rounded-lg p-3 max-h-36 overflow-y-auto">
                  <p className="font-semibold text-rose-800 mb-1">Validation Errors:</p>
                  {importResult.errors.slice(0, 20).map((er) => (
                    <div key={`${er.rowNumber}-${er.reason}`} className="py-0.5 text-slate-700">
                      Row {er.rowNumber}: {er.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-sm font-semibold rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 cursor-pointer"
          >
            {importResult ? 'Close' : 'Cancel'}
          </button>
          {!importResult && (
            <button
              type="button"
              onClick={handleExecuteImport}
              disabled={!file || loadingImport || loadingPreview}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {loadingImport ? 'Importing...' : 'Confirm & Import to Collected Stage'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default DataCenterBulkImportModal;
