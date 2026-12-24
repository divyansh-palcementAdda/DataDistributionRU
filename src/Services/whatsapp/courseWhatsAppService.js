import axiosInstance from '../../axiosInstance/axios';
import ApiRoutes from '../../apiRoutes/allApiRoutes';

const unwrap = (res) => res?.data?.data ?? res?.data ?? res;

export const getWhatsAppMessageTypes = async () => {
  const res = await axiosInstance.get(ApiRoutes.CourseWhatsApp.messageTypes);
  return unwrap(res);
};

export const getWhatsAppRuntimeConfig = async () => {
  const res = await axiosInstance.get(ApiRoutes.CourseWhatsApp.runtimeConfig);
  return unwrap(res);
};

export const getCourseWhatsAppMessages = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const res = await axiosInstance.get(ApiRoutes.CourseWhatsApp.list, { params: cleanParams });
  return unwrap(res);
};

export const createCourseWhatsAppMessage = async (payload) => {
  const res = await axiosInstance.post(ApiRoutes.CourseWhatsApp.create, payload);
  return unwrap(res);
};

export const updateCourseWhatsAppMessage = async (id, payload) => {
  const url = ApiRoutes.CourseWhatsApp.update.replace('{id}', id);
  const res = await axiosInstance.put(url, payload);
  return unwrap(res);
};

export const toggleCourseWhatsAppMessageEnabled = async (id, enabled) => {
  const url = ApiRoutes.CourseWhatsApp.toggleEnabled.replace('{id}', id);
  const res = await axiosInstance.patch(url, null, { params: { enabled } });
  return unwrap(res);
};

export const deleteCourseWhatsAppMessage = async (id) => {
  const url = ApiRoutes.CourseWhatsApp.delete.replace('{id}', id);
  const res = await axiosInstance.delete(url);
  return unwrap(res);
};

export const previewCourseWhatsAppMessage = async (payload) => {
  const res = await axiosInstance.post(ApiRoutes.CourseWhatsApp.preview, payload);
  return unwrap(res);
};

export const bulkImportCourseWhatsAppMessages = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await axiosInstance.post(ApiRoutes.CourseWhatsApp.bulkImport, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(res);
};

export const downloadCourseWhatsAppTemplate = async () => {
  const res = await axiosInstance.get(ApiRoutes.CourseWhatsApp.bulkImportTemplate, {
    responseType: 'blob',
  });
  downloadBlobAsFile(new Blob([res.data]), 'course_whatsapp_messages_template.xlsx');
};

export const downloadCourseWhatsAppErrorReport = async (importId) => {
  const url = ApiRoutes.CourseWhatsApp.bulkImportErrorFile.replace('{importId}', importId);
  const res = await axiosInstance.get(url, { responseType: 'blob' });
  downloadBlobAsFile(new Blob([res.data]), `course_whatsapp_import_errors_${importId}.xlsx`);
};

export const prepareStudentWhatsAppMessages = async (leadId, payload) => {
  const url = ApiRoutes.CourseWhatsApp.prepareStudentMessages.replace('{leadId}', leadId);
  const res = await axiosInstance.post(url, payload);
  return unwrap(res);
};

export const recordStudentWhatsAppAttempt = async (leadId, payload) => {
  const url = ApiRoutes.CourseWhatsApp.recordAttempt.replace('{leadId}', leadId);
  const res = await axiosInstance.post(url, payload);
  return unwrap(res);
};

export const getStudentWhatsAppHistory = async (leadId, params = { page: 0, size: 20 }) => {
  const url = ApiRoutes.CourseWhatsApp.leadHistory.replace('{leadId}', leadId);
  const res = await axiosInstance.get(url, { params });
  return unwrap(res);
};

export const getCoursePoster = async (courseId) => {
  const url = ApiRoutes.CourseWhatsApp.coursePoster.replace('{courseId}', courseId);
  const res = await axiosInstance.get(url);
  return unwrap(res);
};

export const resolveCourseWhatsAppTemplate = async (courseId, messageType) => {
  const res = await axiosInstance.get(ApiRoutes.CourseWhatsApp.resolveTemplate, {
    params: { courseId, messageType },
  });
  return unwrap(res);
};

export const getCoursePosters = async (courseId, activeOnly = false) => {
  const url = ApiRoutes.CourseWhatsApp.coursePosters.replace('{courseId}', courseId);
  const res = await axiosInstance.get(url, { params: { activeOnly } });
  return unwrap(res);
};

export const uploadCoursePosters = async (
  courseId,
  files,
  { displayNames = [], description = '', category = '' } = {}
) => {
  const url = ApiRoutes.CourseWhatsApp.coursePosters.replace('{courseId}', courseId);
  const formData = new FormData();
  const fileList = Array.isArray(files) ? files : [files];
  fileList.forEach((f) => {
    if (f) formData.append('files', f);
  });
  (Array.isArray(displayNames) ? displayNames : []).forEach((name) => {
    formData.append('displayNames', name ?? '');
  });
  if (description) formData.append('description', description);
  if (category) formData.append('category', category);
  const res = await axiosInstance.post(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(res);
};

export const updateCoursePosterMetadata = async (courseId, posterId, payload) => {
  const url = ApiRoutes.CourseWhatsApp.coursePosterById
    .replace('{courseId}', courseId)
    .replace('{posterId}', posterId);
  const res = await axiosInstance.put(url, payload);
  return unwrap(res);
};

export const replaceCoursePosterFile = async (
  courseId,
  posterId,
  file,
  { displayName = '', description = '', category = '' } = {}
) => {
  const url = ApiRoutes.CourseWhatsApp.coursePosterReplaceFile
    .replace('{courseId}', courseId)
    .replace('{posterId}', posterId);
  const formData = new FormData();
  formData.append('file', file);
  if (displayName) formData.append('displayName', displayName);
  if (description) formData.append('description', description);
  if (category) formData.append('category', category);
  const res = await axiosInstance.put(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(res);
};

export const toggleCoursePosterActive = async (courseId, posterId, active) => {
  const url = ApiRoutes.CourseWhatsApp.coursePosterToggleActive
    .replace('{courseId}', courseId)
    .replace('{posterId}', posterId);
  const res = await axiosInstance.patch(url, null, { params: { active } });
  return unwrap(res);
};

export const deleteCoursePoster = async (courseId, posterId) => {
  const url = ApiRoutes.CourseWhatsApp.coursePosterById
    .replace('{courseId}', courseId)
    .replace('{posterId}', posterId);
  const res = await axiosInstance.delete(url);
  return unwrap(res);
};

export const uploadCoursePoster = async (courseId, file, displayName = '') => {
  const url = ApiRoutes.CourseWhatsApp.coursePoster.replace('{courseId}', courseId);
  const formData = new FormData();
  formData.append('file', file);
  const res = await axiosInstance.post(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    params: displayName ? { displayName } : {},
  });
  return unwrap(res);
};

export const removeCoursePoster = async (courseId) => {
  const url = ApiRoutes.CourseWhatsApp.coursePoster.replace('{courseId}', courseId);
  const res = await axiosInstance.delete(url);
  return unwrap(res);
};

export const fetchCoursePosterBlob = async (courseId, posterId = null) => {
  const url = posterId
    ? ApiRoutes.CourseWhatsApp.coursePosterByIdFile
        .replace('{courseId}', courseId)
        .replace('{posterId}', posterId)
    : ApiRoutes.CourseWhatsApp.coursePosterFile.replace('{courseId}', courseId);
  const res = await axiosInstance.get(url, { responseType: 'blob' });
  return res.data;
};

export const downloadBlobAsFile = (blob, filename) => {
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
};

export const convertImageBlobToPng = (blob) => {
  return new Promise((resolve, reject) => {
    if (blob?.type === 'image/png') {
      resolve(blob);
      return;
    }
    const img = new Image();
    const objUrl = URL.createObjectURL(blob);
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(objUrl);
          if (pngBlob) resolve(pngBlob);
          else reject(new Error('Failed to encode image as PNG.'));
        }, 'image/png');
      } catch (e) {
        URL.revokeObjectURL(objUrl);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error('Failed to decode poster image.'));
    };
    img.src = objUrl;
  });
};

export const copyImageBlobToClipboard = async (blob) => {
  if (!navigator?.clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error('Clipboard image copy is not supported in this browser.');
  }
  const pngBlob = await convertImageBlobToPng(blob);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
};

export const selectDirectWhatsAppUrl = (item) => {
  if (!item) return null;
  const isMobile = /Android|iPhone|iPad|iPod|IEMobile|Opera Mini/i.test(navigator?.userAgent || '');
  if (isMobile && item.whatsAppMobileUrl) {
    return item.whatsAppMobileUrl;
  }
  return item.whatsAppUrl || item.whatsAppMobileUrl || null;
};

const WHATSAPP_WEB_TAB_NAME = 'dds_whatsapp_web_tab';

export const openWhatsAppWebInReusedTab = (url) => {
  if (!url) return null;
  // Reusing a consistent window name updates the existing WhatsApp Web tab opened from DDS instead of spawning duplicate tabs
  const win = window.open(url, WHATSAPP_WEB_TAB_NAME);
  if (win) {
    try {
      win.focus();
    } catch {
      // Ignore cross-origin focus restrictions
    }
  }
  return win;
};

export const openWhatsAppDesktopApp = (appUrl) => {
  if (!appUrl) return false;
  const link = document.createElement('a');
  link.href = appUrl;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
};
