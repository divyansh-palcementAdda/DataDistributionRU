import { useCallback, useEffect, useState } from 'react';
import { useAppContext } from '../../AppContext';
import { usePermissions } from '../../PermissionContext';
import axiosInstance from '../../axiosInstance/axios';
import ApiRoutes from '../../apiRoutes/allApiRoutes';
import CustomButton from '../../component/reusable/CustomButton';
import Toggle from '../../component/reusable/custumToggle';
import DeleteModal from '../../component/reusable/deleteModel';
import CoursePosterManager from '../../component/reusable/CoursePosterManager';
import {
  bulkImportCourseWhatsAppMessages,
  createCourseWhatsAppMessage,
  deleteCourseWhatsAppMessage,
  downloadCourseWhatsAppErrorReport,
  downloadCourseWhatsAppTemplate,
  getCourseWhatsAppMessages,
  getWhatsAppMessageTypes,
  getWhatsAppRuntimeConfig,
  previewCourseWhatsAppMessage,
  toggleCourseWhatsAppMessageEnabled,
  updateCourseWhatsAppMessage,
} from '../../Services/whatsapp/courseWhatsAppService';

const PLACEHOLDER_CHIPS = [
  { token: '{{studentName}}', label: 'Student Name' },
  { token: '{{courseName}}', label: 'Course Name' },
  { token: '{{programName}}', label: 'Program Name' },
  { token: '{{courseFees}}', label: 'Course Fees' },
  { token: '{{courseDuration}}', label: 'Course Duration' },
  { token: '{{academicCounselorName}}', label: 'Academic Counselor' },
  { token: '{{registrationFormLink}}', label: 'Registration Form Link' },
];

const EMPTY_FORM = {
  id: null,
  scope: 'COURSE',
  courseId: '',
  previewCourseId: '',
  programId: '',
  messageType: 'COURSE_INTRODUCTION',
  title: '',
  messageBody: '',
  enabled: true,
  notes: '',
};

const extractList = (res) => {
  const payload = res?.data?.data ?? res?.data ?? res;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.content)) return payload.content;
  return [];
};

const CourseWhatsAppMessages = () => {
  const { showToast, navTo } = useAppContext();
  const { hasPermission } = usePermissions();

  const canView = hasPermission('COURSE_WHATSAPP_MESSAGE_VIEW');
  const canCreate = hasPermission('COURSE_WHATSAPP_MESSAGE_CREATE');
  const canUpdate = hasPermission('COURSE_WHATSAPP_MESSAGE_UPDATE');
  const canDelete = hasPermission('COURSE_WHATSAPP_MESSAGE_DELETE');
  const canBulkImport = hasPermission('COURSE_WHATSAPP_MESSAGE_BULK_IMPORT');
  const canManageGlobal = hasPermission('WHATSAPP_TEMPLATE_GLOBAL_MANAGE');
  const canViewPosters =
    canView ||
    hasPermission('COURSE_POSTER_VIEW') ||
    hasPermission('COURSE_IMAGE_VIEW');
  const canUploadPosters =
    canCreate ||
    canUpdate ||
    hasPermission('COURSE_POSTER_UPLOAD') ||
    hasPermission('COURSE_IMAGE_UPLOAD') ||
    hasPermission('COURSE_UPDATE');
  const canUpdatePosters =
    canUpdate ||
    hasPermission('COURSE_POSTER_UPDATE') ||
    hasPermission('COURSE_IMAGE_UPDATE') ||
    hasPermission('COURSE_UPDATE');
  const canDeletePosters =
    canDelete ||
    hasPermission('COURSE_POSTER_DELETE') ||
    hasPermission('COURSE_IMAGE_DELETE') ||
    hasPermission('COURSE_UPDATE');

  const [activeSection, setActiveSection] = useState('templates'); // 'templates' | 'posters'
  const [posterGalleryCourseId, setPosterGalleryCourseId] = useState('');

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [size] = useState(15);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [courses, setCourses] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [messageTypes, setMessageTypes] = useState([]);
  const [runtimeConfig, setRuntimeConfig] = useState({ registrationFormUrl: '', registrationFormConfigured: false });

  const [filters, setFilters] = useState({
    search: '',
    scope: '',
    programId: '',
    courseId: '',
    messageType: '',
    enabled: '',
  });

  // Create/Edit modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [previewResult, setPreviewResult] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Bulk import modal state
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  // Dedicated Course Poster Modal state
  const [posterModalCourse, setPosterModalCourse] = useState(null);

  const loadMetadata = useCallback(async () => {
    try {
      const [coursesRes, programsRes, typesRes, configRes] = await Promise.allSettled([
        axiosInstance.get(ApiRoutes.Dropdowns.courses),
        axiosInstance.get(ApiRoutes.Dropdowns.programs),
        getWhatsAppMessageTypes(),
        getWhatsAppRuntimeConfig(),
      ]);

      if (coursesRes.status === 'fulfilled') {
        setCourses(extractList(coursesRes.value));
      }
      if (programsRes.status === 'fulfilled') {
        setPrograms(extractList(programsRes.value));
      }
      if (typesRes.status === 'fulfilled' && Array.isArray(typesRes.value)) {
        setMessageTypes(typesRes.value);
      }
      if (configRes.status === 'fulfilled' && configRes.value) {
        setRuntimeConfig(configRes.value);
      }
    } catch (err) {
      console.error('Failed to load WhatsApp configuration metadata', err);
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getCourseWhatsAppMessages({
        page,
        size,
        search: filters.search,
        scope: filters.scope,
        programId: filters.programId,
        courseId: filters.courseId,
        messageType: filters.messageType,
        enabled: filters.enabled === '' ? null : filters.enabled === 'true',
      });
      setMessages(Array.isArray(data?.content) ? data.content : []);
      setTotalPages(data?.totalPages ?? 0);
      setTotalElements(data?.totalElements ?? 0);
    } catch (err) {
      showToast(err?.message || 'Failed to load Course WhatsApp messages.', 'error');
    } finally {
      setLoading(false);
    }
  }, [canView, page, size, filters, showToast]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  const openCreateModal = (defaultScope = 'COURSE') => {
    const resolvedScope = defaultScope === 'GLOBAL' && canManageGlobal ? 'GLOBAL' : 'COURSE';
    setFormData({ ...EMPTY_FORM, scope: resolvedScope });
    setPreviewResult(null);
    setIsFormOpen(true);
  };

  const openEditModal = (row) => {
    const rowScope = row.scope || (row.courseId ? 'COURSE' : 'GLOBAL');
    setFormData({
      id: row.id,
      scope: rowScope,
      courseId: row.courseId || '',
      previewCourseId: '',
      programId: row.programId || '',
      messageType: row.messageType || 'COURSE_INTRODUCTION',
      title: row.title || '',
      messageBody: row.messageBody || '',
      enabled: Boolean(row.enabled),
      notes: row.notes || '',
    });
    setPreviewResult(null);
    setIsFormOpen(true);
  };

  const handleInsertToken = (token) => {
    setFormData((prev) => ({
      ...prev,
      messageBody: prev.messageBody ? `${prev.messageBody}${prev.messageBody.endsWith(' ') || prev.messageBody.endsWith('\n') ? '' : ' '}${token}` : token,
    }));
  };

  const handlePreview = async () => {
    if (!formData.messageBody?.trim()) {
      showToast('Enter a message body before previewing.', 'error');
      return;
    }
    setPreviewLoading(true);
    try {
      const targetCourseId = formData.scope === 'GLOBAL' ? (formData.previewCourseId || null) : (formData.courseId || null);
      const res = await previewCourseWhatsAppMessage({
        courseId: targetCourseId,
        programId: formData.scope === 'GLOBAL' ? null : (formData.programId || null),
        messageType: formData.messageType || null,
        messageBody: formData.messageBody,
      });
      setPreviewResult(res);
    } catch (err) {
      showToast(err?.message || 'Failed to preview template.', 'error');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSaveForm = async (e) => {
    e?.preventDefault?.();
    const isGlobal = formData.scope === 'GLOBAL';
    if (!isGlobal && !formData.courseId) {
      showToast('Please select a course for a course-specific template.', 'error');
      return;
    }
    if (isGlobal && !canManageGlobal) {
      showToast('You do not have permission to manage global WhatsApp templates.', 'error');
      return;
    }
    if (!formData.messageType) {
      showToast('Please select a message type.', 'error');
      return;
    }
    if (!formData.messageBody?.trim()) {
      showToast('Message body is required.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        scope: isGlobal ? 'GLOBAL' : 'COURSE',
        courseId: isGlobal ? null : formData.courseId,
        programId: isGlobal ? null : (formData.programId || null),
        messageType: formData.messageType,
        title: formData.title?.trim() || null,
        messageBody: formData.messageBody,
        enabled: formData.enabled,
        notes: formData.notes?.trim() || null,
      };
      if (formData.id) {
        await updateCourseWhatsAppMessage(formData.id, payload);
        showToast('Course WhatsApp message updated successfully.', 'success');
      } else {
        await createCourseWhatsAppMessage(payload);
        showToast('Course WhatsApp message created successfully.', 'success');
      }
      setIsFormOpen(false);
      fetchMessages();
    } catch (err) {
      showToast(err?.message || 'Failed to save Course WhatsApp message.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (row) => {
    if (!canUpdate) return;
    try {
      await toggleCourseWhatsAppMessageEnabled(row.id, !row.enabled);
      showToast(`Message ${!row.enabled ? 'enabled' : 'disabled'} successfully.`, 'success');
      fetchMessages();
    } catch (err) {
      showToast(err?.message || 'Failed to update message status.', 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCourseWhatsAppMessage(deleteTarget.id);
      showToast('Course WhatsApp message deleted successfully.', 'success');
      setDeleteTarget(null);
      fetchMessages();
    } catch (err) {
      showToast(err?.message || 'Failed to delete message.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkImportSubmit = async (e) => {
    e?.preventDefault?.();
    if (!selectedFile) {
      showToast('Please select an Excel (.xlsx or .xls) file to upload.', 'error');
      return;
    }
    setImporting(true);
    try {
      const result = await bulkImportCourseWhatsAppMessages(selectedFile);
      setImportResult(result);
      showToast(
        `Import finished: ${result.importedCount} created, ${result.updatedCount} updated, ${result.failedCount} failed.`,
        result.failedCount > 0 ? 'warning' : 'success'
      );
      fetchMessages();
    } catch (err) {
      showToast(err?.message || 'Failed to import Excel file.', 'error');
    } finally {
      setImporting(false);
    }
  };

  if (!canView) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs">
        <h2 className="text-sm font-semibold text-gray-800">Course WhatsApp Messages</h2>
        <p className="text-xs text-gray-500 mt-1">
          You do not have permission to view Course WhatsApp message configurations.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-gray-900">Course WhatsApp Messages &amp; Posters</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Manage reusable Global templates for all courses, Course-specific overrides, and multiple Course Posters independently.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canBulkImport && (
              <CustomButton
                variant="secondary"
                onClick={() => {
                  setSelectedFile(null);
                  setImportResult(null);
                  setIsImportOpen(true);
                }}
                className="text-xs"
              >
                Bulk Excel Import
              </CustomButton>
            )}
            {canCreate && canManageGlobal && (
              <CustomButton variant="secondary" onClick={() => openCreateModal('GLOBAL')} className="text-xs">
                + Add Global Template
              </CustomButton>
            )}
            {canCreate && (
              <CustomButton variant="primary" onClick={() => openCreateModal('COURSE')} className="text-xs">
                + Add Course Template
              </CustomButton>
            )}
          </div>
        </div>

        <div className="flex gap-2 border-t border-gray-100 pt-3">
          <button
            type="button"
            onClick={() => setActiveSection('templates')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${activeSection === 'templates'
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
              }`}
          >
            Message Templates (Global &amp; Course)
          </button>
          {canViewPosters && (
            <button
              type="button"
              onClick={() => setActiveSection('posters')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${activeSection === 'posters'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
            >
              Course Posters Gallery
            </button>
          )}
        </div>
      </div>

      {/* Registration Link Runtime Config Notice */}
      <div
        className={`rounded-xl border px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-3 ${runtimeConfig.registrationFormConfigured
          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
          : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
      >
        <div>
          <span className="font-semibold">Dynamic Registration Form Link: </span>
          {runtimeConfig.registrationFormConfigured ? (
            <span className="font-mono break-all">{runtimeConfig.registrationFormUrl}</span>
          ) : (
            <span>
              Not configured yet. Templates containing {'{{registrationFormLink}}'} will be blocked with a configuration warning until set.
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => navTo('settings/crm-config')}
          className="text-xs font-semibold underline hover:opacity-80 bg-transparent border-none cursor-pointer text-current"
        >
          Configure in CRM Config
        </button>
      </div>

      {activeSection === 'posters' ? (
        <CoursePosterManager
          courseId={posterGalleryCourseId}
          courseName={courses.find((c) => String(c.id) === String(posterGalleryCourseId))?.courseName || ''}
          courses={courses}
          onCourseChange={(cid) => setPosterGalleryCourseId(cid)}
          onPostersChanged={fetchMessages}
          canUpload={canUploadPosters}
          canUpdate={canUpdatePosters}
          canDelete={canDeletePosters}
        />
      ) : (
        <>
      {/* Filter Bar */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <input
          type="text"
          value={filters.search}
          onChange={(e) => {
            setPage(0);
            setFilters((prev) => ({ ...prev, search: e.target.value }));
          }}
          placeholder="Search title, course, message..."
          className="border border-gray-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <select
          value={filters.scope}
          onChange={(e) => {
            setPage(0);
            setFilters((prev) => ({ ...prev, scope: e.target.value }));
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Scopes</option>
          <option value="GLOBAL">Global (All Courses)</option>
          <option value="COURSE">Course Specific</option>
        </select>

        <select
          value={filters.programId}
          onChange={(e) => {
            setPage(0);
            setFilters((prev) => ({ ...prev, programId: e.target.value }));
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Programs</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name || p.label}
            </option>
          ))}
        </select>

        <select
          value={filters.courseId}
          onChange={(e) => {
            setPage(0);
            setFilters((prev) => ({ ...prev, courseId: e.target.value }));
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.courseName || c.name || c.label}
            </option>
          ))}
        </select>

        <select
          value={filters.messageType}
          onChange={(e) => {
            setPage(0);
            setFilters((prev) => ({ ...prev, messageType: e.target.value }));
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Message Types</option>
          {messageTypes.map((t) => (
            <option key={t.code} value={t.code}>
              {t.displayName}
            </option>
          ))}
        </select>

        <select
          value={filters.enabled}
          onChange={(e) => {
            setPage(0);
            setFilters((prev) => ({ ...prev, enabled: e.target.value }));
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          <option value="true">Enabled Only</option>
          <option value="false">Disabled Only</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase text-[11px] tracking-wider">
                <th className="py-3 px-4">Scope &amp; Course</th>
                <th className="py-3 px-4">Program</th>
                <th className="py-3 px-4">Message Type</th>
                <th className="py-3 px-4">Posters</th>
                <th className="py-3 px-4">Fee / Duration</th>
                <th className="py-3 px-4">Message Body</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-gray-500">
                    Loading Course WhatsApp messages...
                  </td>
                </tr>
              ) : messages.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-gray-500">
                    No WhatsApp message templates configured for the current filters.
                  </td>
                </tr>
              ) : (
                messages.map((row) => {
                  const isGlobalRow = row.scope === 'GLOBAL' || !row.courseId;
                  const canEditRow = canUpdate && (!isGlobalRow || canManageGlobal);
                  const canDeleteRow = canDelete && (!isGlobalRow || canManageGlobal);
                  const posterCount = Number(row.activePosterCount || (row.hasPoster ? 1 : 0));
                  return (
                  <tr key={row.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${isGlobalRow
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-sky-50 text-sky-700 border-sky-200'
                            }`}
                        >
                          {isGlobalRow ? 'GLOBAL (All Courses)' : 'COURSE SPECIFIC'}
                        </span>
                      </div>
                      <div className="font-semibold text-gray-900">
                        {isGlobalRow ? (row.title || 'All Existing & Future Courses') : row.courseName}
                      </div>
                      {!isGlobalRow && row.courseCode && <div className="text-[11px] text-gray-400">{row.courseCode}</div>}
                    </td>
                    <td className="py-3 px-4 text-gray-700">
                      {isGlobalRow
                        ? <span className="text-[11px] text-gray-500">Dynamic per course</span>
                        : (row.programName || (Array.isArray(row.programs) && row.programs.length > 0 ? row.programs.join(', ') : '-'))}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {row.messageTypeDisplay || row.messageType}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {isGlobalRow ? (
                        <button
                          type="button"
                          onClick={() => setActiveSection('posters')}
                          className="px-2 py-0.5 rounded-full text-[11px] font-semibold border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 cursor-pointer"
                        >
                          Manage Course Posters
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPosterModalCourse({ courseId: row.courseId, courseName: row.courseName })}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer ${posterCount > 0
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                            }`}
                        >
                          {posterCount > 0 ? `${posterCount} Poster${posterCount === 1 ? '' : 's'}` : 'Upload Posters'}
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                      {isGlobalRow ? (
                        <span className="text-[11px] text-gray-400">Resolved dynamically</span>
                      ) : (
                        <>
                          <div>{row.courseFees || 'Fee N/A'}</div>
                          <div className="text-[11px] text-gray-400">{row.courseDuration || 'Duration N/A'}</div>
                        </>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-md">
                      {row.title && !isGlobalRow && <div className="text-[11px] font-semibold text-gray-800 mb-0.5">{row.title}</div>}
                      <p className="text-gray-700 line-clamp-2 whitespace-pre-wrap">{row.messageBody}</p>
                    </td>
                    <td className="py-3 px-4">
                      {canEditRow ? (
                        <Toggle checked={Boolean(row.enabled)} onChange={() => handleToggleEnabled(row)} />
                      ) : (
                        <span className={row.enabled ? 'text-emerald-600 font-semibold' : 'text-gray-400'}>
                          {row.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      {canEditRow && (
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="text-blue-600 hover:text-blue-800 font-semibold bg-transparent border-none cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      {canDeleteRow && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          className="text-rose-600 hover:text-rose-800 font-semibold bg-transparent border-none cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <span>
            Total {totalElements} configured message(s)
          </span>
          <div className="flex items-center gap-2">
            <CustomButton
              variant="secondary"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="text-xs px-3 py-1"
            >
              Previous
            </CustomButton>
            <span>
              Page {totalPages === 0 ? 0 : page + 1} of {totalPages}
            </span>
            <CustomButton
              variant="secondary"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="text-xs px-3 py-1"
            >
              Next
            </CustomButton>
          </div>
        </div>
      </div>
        </>
      )}

      {/* Create / Edit Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {formData.id ? 'Edit WhatsApp Template' : 'Create WhatsApp Template'}
                </h3>
                <p className="text-xs text-gray-500">
                  Configure a Global template (all courses) or Course-specific override. Course posters are managed independently.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="text-gray-400 hover:text-gray-700 text-lg bg-transparent border-none cursor-pointer"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4">
              {/* Template Scope Switcher */}
              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3 space-y-2">
                <label className="block text-xs font-semibold text-gray-700">Template Scope *</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!canManageGlobal}
                    onClick={() => setFormData((prev) => ({ ...prev, scope: 'GLOBAL', courseId: '', programId: '' }))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${formData.scope === 'GLOBAL'
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-white text-gray-700 border-gray-300'
                      }`}
                  >
                    Global — All Existing &amp; Future Courses
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, scope: 'COURSE' }))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${formData.scope === 'COURSE'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-700 border-gray-300'
                      }`}
                  >
                    Course Specific (Override)
                  </button>
                </div>
                <p className="text-[11px] text-gray-500">
                  {formData.scope === 'GLOBAL'
                    ? 'Applies to every existing and future course unless a course has an active course-specific template for the same stage.'
                    : 'Applies only to the selected course and takes precedence over any Global template for the same stage.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formData.scope === 'COURSE' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Course *</label>
                      <select
                        value={formData.courseId}
                        onChange={(e) => setFormData((prev) => ({ ...prev, courseId: e.target.value }))}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
                        required
                      >
                        <option value="">Select Course...</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.courseName || c.name || c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Program (Optional)</label>
                      <select
                        value={formData.programId}
                        onChange={(e) => setFormData((prev) => ({ ...prev, programId: e.target.value }))}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
                      >
                        <option value="">Auto-detect from Course Master</option>
                        {programs.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name || p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Sample Course for Live Variable Preview (Optional)
                    </label>
                    <select
                      value={formData.previewCourseId}
                      onChange={(e) => setFormData((prev) => ({ ...prev, previewCourseId: e.target.value }))}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
                    >
                      <option value="">Use generic sample placeholders</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.courseName || c.name || c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Message Type *</label>
                  <select
                    value={formData.messageType}
                    onChange={(e) => setFormData((prev) => ({ ...prev, messageType: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
                    required
                  >
                    {messageTypes.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Title (Optional)</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. BBA Core Introduction"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-gray-700">Dynamic Placeholders (click to insert)</label>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {PLACEHOLDER_CHIPS.map((chip) => (
                    <button
                      key={chip.token}
                      type="button"
                      onClick={() => handleInsertToken(chip.token)}
                      className="px-2 py-1 rounded-md text-[11px] font-mono bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 cursor-pointer"
                      title={chip.label}
                    >
                      {chip.token}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={6}
                  value={formData.messageBody}
                  onChange={(e) => setFormData((prev) => ({ ...prev, messageBody: e.target.value }))}
                  placeholder="Hello {{studentName}}, thank you for showing interest in {{courseName}} ({{programName}})..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs font-sans focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.enabled}
                    onChange={(e) => setFormData((prev) => ({ ...prev, enabled: e.target.checked }))}
                  />
                  Message Enabled
                </label>

                <CustomButton
                  type="button"
                  variant="secondary"
                  onClick={handlePreview}
                  disabled={previewLoading}
                  className="text-xs"
                >
                  {previewLoading ? 'Generating Preview...' : 'Preview Rendered Message'}
                </CustomButton>
              </div>

              {previewResult && (
                <div
                  className={`rounded-xl border p-4 text-xs space-y-2 ${previewResult.valid
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-rose-50 border-rose-200'
                    }`}
                >
                  <div className="font-semibold text-gray-800">
                    Live Rendered Preview {previewResult.valid ? '(Valid)' : '(Validation Issues Found)'}
                  </div>
                  {!previewResult.valid && Array.isArray(previewResult.validationErrors) && (
                    <ul className="list-disc pl-5 text-rose-700 space-y-0.5">
                      {previewResult.validationErrors.map((errMsg, idx) => (
                        <li key={idx}>{errMsg}</li>
                      ))}
                    </ul>
                  )}
                  <div className="bg-white border border-gray-200 rounded-lg p-3 whitespace-pre-wrap text-gray-800">
                    {previewResult.renderedMessage}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <CustomButton type="button" variant="secondary" onClick={() => setIsFormOpen(false)} className="text-xs">
                  Cancel
                </CustomButton>
                <CustomButton type="submit" variant="primary" disabled={saving} className="text-xs">
                  {saving ? 'Saving...' : formData.id ? 'Update Template' : 'Create Template'}
                </CustomButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Excel Import Modal */}
      {isImportOpen && (
        <div className="fixed inset-0 z-100 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">Bulk Excel Import — Course WhatsApp Messages</h3>
                <p className="text-xs text-gray-500">
                  Upload .xlsx or .xls with required columns: Programs, Course Name, Message (and optional Message Type).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className="text-gray-400 hover:text-gray-700 text-lg bg-transparent border-none cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs">
              <span className="text-gray-700">
                Existing courses &amp; programs are matched dynamically from Master records. Missing courses are reported cleanly.
              </span>
              <CustomButton
                type="button"
                variant="secondary"
                onClick={() => downloadCourseWhatsAppTemplate().catch((e) => showToast(e?.message || 'Failed to download template', 'error'))}
                className="text-xs"
              >
                Download Sample Template (.xlsx)
              </CustomButton>
            </div>

            <form onSubmit={handleBulkImportSubmit} className="space-y-4">
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-5 text-center">
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="text-xs"
                />
                {selectedFile && (
                  <div className="mt-2 text-xs font-medium text-blue-700">
                    Selected: {selectedFile.name} ({Math.round(selectedFile.size / 1024)} KB)
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <CustomButton type="button" variant="secondary" onClick={() => setIsImportOpen(false)} className="text-xs">
                  Close
                </CustomButton>
                <CustomButton type="submit" variant="primary" disabled={importing || !selectedFile} className="text-xs">
                  {importing ? 'Importing...' : 'Upload & Import Messages'}
                </CustomButton>
              </div>
            </form>

            {importResult && (
              <div className="space-y-3 border-t border-gray-200 pt-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-center text-xs">
                  <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-200">
                    <div className="text-gray-500">Total Rows</div>
                    <div className="text-base font-bold text-gray-900">{importResult.totalRows}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                    <div className="text-emerald-700">Imported</div>
                    <div className="text-base font-bold text-emerald-800">{importResult.importedCount}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                    <div className="text-blue-700">Updated</div>
                    <div className="text-base font-bold text-blue-800">{importResult.updatedCount}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200">
                    <div className="text-rose-700">Failed Rows</div>
                    <div className="text-base font-bold text-rose-800">{importResult.failedCount}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                    <div className="text-amber-700">Duplicates</div>
                    <div className="text-base font-bold text-amber-800">{importResult.duplicateCount}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-orange-50 border border-orange-200">
                    <div className="text-orange-700">Mapping Errors</div>
                    <div className="text-base font-bold text-orange-800">{importResult.mappingErrorCount}</div>
                  </div>
                </div>

                {importResult.errorReportAvailable && (
                  <div className="flex items-center justify-between bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 text-xs">
                    <span className="text-rose-800 font-medium">
                      {importResult.errors?.length || importResult.failedCount} row issue(s) recorded.
                    </span>
                    <CustomButton
                      type="button"
                      variant="secondary"
                      onClick={() => downloadCourseWhatsAppErrorReport(importResult.importId)}
                      className="text-xs"
                    >
                      Download Error Report (.xlsx)
                    </CustomButton>
                  </div>
                )}

                {Array.isArray(importResult.errors) && importResult.errors.length > 0 && (
                  <div className="max-h-56 overflow-y-auto border border-gray-200 rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 sticky top-0">
                        <tr>
                          <th className="py-2 px-3">Row</th>
                          <th className="py-2 px-3">Programs</th>
                          <th className="py-2 px-3">Course Name</th>
                          <th className="py-2 px-3">Type</th>
                          <th className="py-2 px-3">Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {importResult.errors.map((err, i) => (
                          <tr key={i}>
                            <td className="py-1.5 px-3 font-semibold">{err.rowNumber}</td>
                            <td className="py-1.5 px-3">{err.programName || '-'}</td>
                            <td className="py-1.5 px-3">{err.courseName || '-'}</td>
                            <td className="py-1.5 px-3">{err.errorType}</td>
                            <td className="py-1.5 px-3 text-rose-700">{err.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <DeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Course WhatsApp Message"
        message={`Are you sure you want to delete the "${deleteTarget?.messageTypeDisplay || ''}" WhatsApp message for "${deleteTarget?.courseName || ''}"?`}
      />

      {/* Dedicated Multi-Poster Course Modal */}
      {posterModalCourse && (
        <div className="fixed inset-0 z-100 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">Manage Course Posters — {posterModalCourse.courseName}</h3>
                <p className="text-xs text-gray-500">
                  Upload, organize, toggle active status, replace, or delete posters for this course. Any active poster can be chosen with any template.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPosterModalCourse(null)}
                className="text-gray-400 hover:text-gray-700 text-lg bg-transparent border-none cursor-pointer"
              >
                ×
              </button>
            </div>

            <CoursePosterManager
              courseId={posterModalCourse.courseId}
              courseName={posterModalCourse.courseName}
              onPostersChanged={fetchMessages}
              canUpload={canUploadPosters}
              canUpdate={canUpdatePosters}
              canDelete={canDeletePosters}
            />

            <div className="flex justify-end pt-2 border-t border-gray-100">
              <CustomButton type="button" variant="secondary" onClick={() => setPosterModalCourse(null)} className="text-xs">
                Close
              </CustomButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CourseWhatsAppMessages;
