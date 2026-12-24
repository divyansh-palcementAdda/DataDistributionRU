import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '../../AppContext';
import CustomButton from './CustomButton';
import DeleteModal from './deleteModel';
import Toggle from './custumToggle';
import {
  deleteCoursePoster,
  fetchCoursePosterBlob,
  getCoursePosters,
  replaceCoursePosterFile,
  toggleCoursePosterActive,
  updateCoursePosterMetadata,
  uploadCoursePosters,
} from '../../Services/whatsapp/courseWhatsAppService';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_POSTER_SIZE_BYTES = 5 * 1024 * 1024;
const CATEGORY_SUGGESTIONS = ['Admission', 'Specialization', 'Scholarship', 'Career', 'Campus', 'Fee Structure'];

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const CoursePosterManager = ({
  courseId,
  courseName = '',
  courses = [],
  onCourseChange,
  onPostersChanged,
  canUpload = false,
  canUpdate = false,
  canDelete = false,
}) => {
  const { showToast } = useAppContext();

  const [posters, setPosters] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [thumbUrls, setThumbUrls] = useState({});
  const urlsRef = useRef([]);

  // Multi-upload state
  const [pendingFiles, setPendingFiles] = useState([]);
  const [posterTitle, setPosterTitle] = useState('');
  const [posterCategory, setPosterCategory] = useState('');
  const [posterDescription, setPosterDescription] = useState('');

  // Edit metadata / preview / delete states
  const [editingPoster, setEditingPoster] = useState(null);
  const [previewPoster, setPreviewPoster] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const revokeThumbUrls = useCallback(() => {
    urlsRef.current.forEach((u) => {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // ignore
      }
    });
    urlsRef.current = [];
  }, []);

  useEffect(() => () => revokeThumbUrls(), [revokeThumbUrls]);

  const loadPosters = useCallback(async () => {
    if (!courseId) {
      setPosters([]);
      revokeThumbUrls();
      setThumbUrls({});
      return;
    }
    setLoading(true);
    try {
      const list = await getCoursePosters(courseId, false);
      const items = Array.isArray(list) ? list : [];
      setPosters(items);

      const nextUrls = {};
      const created = [];
      await Promise.all(
        items.map(async (p) => {
          if (!p?.id || !p?.hasPoster) return;
          try {
            const blob = await fetchCoursePosterBlob(courseId, p.id);
            if (blob) {
              const u = URL.createObjectURL(blob);
              created.push(u);
              nextUrls[p.id] = u;
            }
          } catch {
            // ignore missing thumbnail preview
          }
        })
      );
      revokeThumbUrls();
      urlsRef.current = created;
      setThumbUrls(nextUrls);
    } catch (err) {
      showToast(err?.message || 'Failed to load course posters.', 'error');
    } finally {
      setLoading(false);
    }
  }, [courseId, revokeThumbUrls, showToast]);

  useEffect(() => {
    loadPosters();
  }, [loadPosters]);

  const validateFiles = (files) => {
    const valid = [];
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes((file.type || '').toLowerCase())) {
        showToast(`Unsupported file format for "${file.name}". Allowed: PNG, JPG, JPEG, WEBP.`, 'error');
        return null;
      }
      if (file.size > MAX_POSTER_SIZE_BYTES) {
        showToast(`"${file.name}" exceeds the 5 MB size limit.`, 'error');
        return null;
      }
      valid.push(file);
    }
    return valid;
  };

  const handleUploadSubmit = async (e) => {
    e?.preventDefault?.();
    if (!courseId || pendingFiles.length === 0) {
      showToast('Select a course and at least one poster image.', 'error');
      return;
    }
    setBusy(true);
    try {
      const displayNames = pendingFiles.map((f, idx) => {
        if (pendingFiles.length === 1 && posterTitle.trim()) return posterTitle.trim();
        if (pendingFiles.length > 1 && posterTitle.trim()) return `${posterTitle.trim()} (${idx + 1})`;
        return f.name.replace(/\.[^.]+$/, '');
      });
      await uploadCoursePosters(courseId, pendingFiles, {
        displayNames,
        description: posterDescription.trim(),
        category: posterCategory.trim(),
      });
      showToast(`Uploaded ${pendingFiles.length} poster(s) successfully.`, 'success');
      setPendingFiles([]);
      setPosterTitle('');
      setPosterCategory('');
      setPosterDescription('');
      await loadPosters();
      onPostersChanged?.();
    } catch (err) {
      showToast(err?.message || 'Failed to upload course poster(s).', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReplaceFile = async (poster, file) => {
    if (!file || !courseId || !poster?.id) return;
    if (!validateFiles([file])) return;
    setBusy(true);
    try {
      await replaceCoursePosterFile(courseId, poster.id, file);
      showToast(`Replaced image for "${poster.displayName || 'Poster'}".`, 'success');
      await loadPosters();
      onPostersChanged?.();
    } catch (err) {
      showToast(err?.message || 'Failed to replace poster image.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (poster) => {
    if (!canUpdate || !courseId || !poster?.id) return;
    setBusy(true);
    try {
      await toggleCoursePosterActive(courseId, poster.id, !poster.active);
      showToast(`Poster "${poster.displayName}" ${!poster.active ? 'enabled' : 'disabled'}.`, 'success');
      await loadPosters();
      onPostersChanged?.();
    } catch (err) {
      showToast(err?.message || 'Failed to update poster status.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMetadata = async (e) => {
    e?.preventDefault?.();
    if (!editingPoster?.id || !editingPoster.displayName?.trim()) {
      showToast('Poster name is required.', 'error');
      return;
    }
    setBusy(true);
    try {
      await updateCoursePosterMetadata(courseId, editingPoster.id, {
        displayName: editingPoster.displayName.trim(),
        description: editingPoster.description ?? '',
        category: editingPoster.category ?? '',
        displayOrder: Number.isFinite(Number(editingPoster.displayOrder)) ? Number(editingPoster.displayOrder) : 0,
        active: Boolean(editingPoster.active),
        isDefault: Boolean(editingPoster.isDefault),
      });
      showToast('Poster details updated.', 'success');
      setEditingPoster(null);
      await loadPosters();
      onPostersChanged?.();
    } catch (err) {
      showToast(err?.message || 'Failed to update poster metadata.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget?.id || !courseId) return;
    setDeleting(true);
    try {
      await deleteCoursePoster(courseId, deleteTarget.id);
      showToast('Poster deleted successfully.', 'success');
      setDeleteTarget(null);
      await loadPosters();
      onPostersChanged?.();
    } catch (err) {
      showToast(err?.message || 'Failed to delete poster.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {typeof onCourseChange === 'function' && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[240px]">
            <label className="block text-xs font-semibold text-gray-700 mb-1">Select Course to Manage Posters</label>
            <select
              value={courseId || ''}
              onChange={(e) => onCourseChange(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
            >
              <option value="">Choose a Course...</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.courseName || c.name || c.label}
                  {c.courseCode ? ` (${c.courseCode})` : ''}
                </option>
              ))}
            </select>
          </div>
          {courseId && (
            <div className="text-xs text-gray-500">
              <span className="font-semibold text-gray-800">{posters.length}</span> poster(s) configured ({posters.filter((p) => p.active).length} active)
            </div>
          )}
        </div>
      )}

      {!courseId ? (
        <div className="border-2 border-dashed border-gray-200 rounded-xl p-10 text-center text-xs text-gray-500 bg-white">
          Select a course above to upload, organize, and preview its multiple WhatsApp posters.
        </div>
      ) : (
        <>
          {canUpload && (
            <form onSubmit={handleUploadSubmit} className="bg-gray-50/70 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                    Upload Posters for {courseName || 'Selected Course'}
                  </h4>
                  <p className="text-[11px] text-gray-500">
                    Upload one or multiple posters (PNG, JPG, JPEG, WEBP, max 5 MB each). Posters are decoupled from message templates.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">Poster Title (Optional)</label>
                  <input
                    type="text"
                    value={posterTitle}
                    onChange={(e) => setPosterTitle(e.target.value)}
                    placeholder="e.g. MBA Admission Poster"
                    className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">Category (Optional)</label>
                  <input
                    type="text"
                    list="poster-category-options"
                    value={posterCategory}
                    onChange={(e) => setPosterCategory(e.target.value)}
                    placeholder="e.g. Scholarship, Campus..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white"
                  />
                  <datalist id="poster-category-options">
                    {CATEGORY_SUGGESTIONS.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">Description (Optional)</label>
                  <input
                    type="text"
                    value={posterDescription}
                    onChange={(e) => setPosterDescription(e.target.value)}
                    placeholder="Short note for counselors..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="px-3.5 py-2 rounded-lg bg-white border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer">
                  Choose Image(s) {pendingFiles.length > 0 ? `(${pendingFiles.length} selected)` : ''}
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    disabled={busy}
                    onChange={(e) => {
                      const chosen = Array.from(e.target.files || []);
                      e.target.value = '';
                      const ok = validateFiles(chosen);
                      if (ok) setPendingFiles(ok);
                    }}
                    className="hidden"
                  />
                </label>

                {pendingFiles.length > 0 && (
                  <span className="text-[11px] text-blue-700 font-medium truncate max-w-md">
                    {pendingFiles.map((f) => f.name).join(', ')}
                  </span>
                )}

                <CustomButton type="submit" variant="primary" disabled={busy || pendingFiles.length === 0} className="text-xs">
                  {busy ? 'Uploading...' : `Upload ${pendingFiles.length || ''} Poster(s)`}
                </CustomButton>
              </div>
            </form>
          )}

          {/* Posters Grid */}
          {loading ? (
            <div className="py-10 text-center text-xs text-gray-500 bg-white border border-gray-200 rounded-xl">
              Loading course posters...
            </div>
          ) : posters.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-500 bg-white border border-gray-200 rounded-xl">
              No posters uploaded yet for this course. Counselors can still send text-only WhatsApp messages or global templates.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {posters.map((poster) => {
                const imgSrc = thumbUrls[poster.id];
                return (
                  <div key={poster.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
                    <div
                      onClick={() => imgSrc && setPreviewPoster({ ...poster, previewUrl: imgSrc })}
                      className="h-40 bg-gray-100 flex items-center justify-center relative cursor-pointer overflow-hidden"
                    >
                      {imgSrc ? (
                        <img src={imgSrc} alt={poster.displayName} className="w-full h-full object-cover hover:scale-105 transition-transform" />
                      ) : (
                        <span className="text-xs text-gray-400">Preview Unavailable</span>
                      )}
                      <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            poster.active ? 'bg-emerald-600 text-white' : 'bg-gray-600 text-white'
                          }`}
                        >
                          {poster.active ? 'Active' : 'Disabled'}
                        </span>
                        {poster.isDefault && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white">
                            Default
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="font-bold text-gray-900 truncate" title={poster.displayName}>
                            {poster.displayName || poster.fileName}
                          </h5>
                          {poster.category && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-semibold shrink-0">
                              {poster.category}
                            </span>
                          )}
                        </div>
                        {poster.description && <p className="text-[11px] text-gray-600 line-clamp-2">{poster.description}</p>}
                        <div className="text-[10px] text-gray-400">
                          {formatBytes(poster.fileSize)}
                          {poster.createdBy ? ` • By ${poster.createdBy}` : ''}
                          {poster.createdAt ? ` • ${new Date(poster.createdAt).toLocaleDateString()}` : ''}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                        {canUpdate && <Toggle checked={Boolean(poster.active)} onChange={() => handleToggleActive(poster)} />}
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          {imgSrc && (
                            <button
                              type="button"
                              onClick={() => setPreviewPoster({ ...poster, previewUrl: imgSrc })}
                              className="text-gray-700 hover:underline font-semibold bg-transparent border-none cursor-pointer"
                            >
                              Preview
                            </button>
                          )}
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => setEditingPoster({ ...poster })}
                              className="text-blue-600 hover:underline font-semibold bg-transparent border-none cursor-pointer"
                            >
                              Edit
                            </button>
                          )}
                          {canUpload && (
                            <label className="text-indigo-600 hover:underline font-semibold cursor-pointer">
                              Replace
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/jpg,image/webp"
                                disabled={busy}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (f) handleReplaceFile(poster, f);
                                }}
                                className="hidden"
                              />
                            </label>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(poster)}
                              className="text-rose-600 hover:underline font-semibold bg-transparent border-none cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Edit Metadata Modal */}
      {editingPoster && (
        <div className="fixed inset-0 z-[110] bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveMetadata} className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <h4 className="text-sm font-bold text-gray-900">Edit Poster Details</h4>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Poster Title *</label>
              <input
                type="text"
                value={editingPoster.displayName || ''}
                onChange={(e) => setEditingPoster((p) => ({ ...p, displayName: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Category</label>
                <input
                  type="text"
                  list="poster-category-options"
                  value={editingPoster.category || ''}
                  onChange={(e) => setEditingPoster((p) => ({ ...p, category: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Display Order</label>
                <input
                  type="number"
                  value={editingPoster.displayOrder ?? 0}
                  onChange={(e) => setEditingPoster((p) => ({ ...p, displayOrder: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={editingPoster.description || ''}
                onChange={(e) => setEditingPoster((p) => ({ ...p, description: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editingPoster.isDefault)}
                onChange={(e) => setEditingPoster((p) => ({ ...p, isDefault: e.target.checked }))}
              />
              Pre-select as Default Poster for this course
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
              <CustomButton type="button" variant="secondary" onClick={() => setEditingPoster(null)} className="text-xs">
                Cancel
              </CustomButton>
              <CustomButton type="submit" variant="primary" disabled={busy} className="text-xs">
                {busy ? 'Saving...' : 'Save Changes'}
              </CustomButton>
            </div>
          </form>
        </div>
      )}

      {/* Full-size Preview Modal */}
      {previewPoster && (
        <div
          onClick={() => setPreviewPoster(null)}
          className="fixed inset-0 z-[120] bg-black/75 flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl max-w-2xl w-full p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-gray-900">{previewPoster.displayName || previewPoster.fileName}</h4>
                {previewPoster.category && <span className="text-xs text-purple-700">{previewPoster.category}</span>}
              </div>
              <button
                type="button"
                onClick={() => setPreviewPoster(null)}
                className="text-gray-500 hover:text-gray-900 text-lg font-bold bg-transparent border-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <img src={previewPoster.previewUrl} alt={previewPoster.displayName} className="w-full max-h-[70vh] object-contain rounded-xl bg-gray-50" />
            {previewPoster.description && <p className="text-xs text-gray-600">{previewPoster.description}</p>}
          </div>
        </div>
      )}

      <DeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Course Poster"
        message={`Are you sure you want to delete poster "${deleteTarget?.displayName || ''}"?`}
      />
    </div>
  );
};

export default CoursePosterManager;
