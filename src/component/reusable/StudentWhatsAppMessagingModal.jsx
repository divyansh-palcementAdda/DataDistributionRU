import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppContext } from '../../AppContext';
import { usePermissions } from '../../PermissionContext';
import axiosInstance from '../../axiosInstance/axios';
import ApiRoutes from '../../apiRoutes/allApiRoutes';
import CustomButton from './CustomButton';
import {
  copyImageBlobToClipboard,
  downloadBlobAsFile,
  fetchCoursePosterBlob,
  getStudentWhatsAppHistory,
  getWhatsAppMessageTypes,
  openWhatsAppDesktopApp,
  openWhatsAppWebInReusedTab,
  prepareStudentWhatsAppMessages,
  recordStudentWhatsAppAttempt,
  selectDirectWhatsAppUrl,
} from '../../Services/whatsapp/courseWhatsAppService';

const EMPTY_COURSES = [];

const extractList = (res) => {
  const payload = res?.data?.data ?? res?.data ?? res;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.content)) return payload.content;
  return [];
};

const StudentWhatsAppMessagingModal = ({
  isOpen,
  onClose,
  leadId,
  leadData,
  availableCourses = EMPTY_COURSES,
  defaultCourseId = '',
  onAfterAction,
}) => {
  const { showToast } = useAppContext();
  const { hasPermission } = usePermissions();

  const canPrepare = hasPermission('STUDENT_WHATSAPP_MESSAGE_PREPARE');
  const canOpenWhatsApp = hasPermission('STUDENT_WHATSAPP_MESSAGE_SEND_ACTION');
  const canViewHistory = hasPermission('STUDENT_WHATSAPP_MESSAGE_HISTORY_VIEW');

  const [activeTab, setActiveTab] = useState('compose'); // 'compose' | 'history'
  const [launchMode, setLaunchMode] = useState(
    () => localStorage.getItem('dds_whatsapp_launch_mode') || 'WEB'
  ); // 'WEB' | 'APP'
  const [courses, setCourses] = useState([]);
  const [messageTypes, setMessageTypes] = useState([]);
  const [messageType, setMessageType] = useState('COURSE_INTRODUCTION');
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);
  const [courseSearch, setCourseSearch] = useState('');
  const [showInterestedOnly, setShowInterestedOnly] = useState(false);

  const [preparing, setPreparing] = useState(false);
  const [preparedData, setPreparedData] = useState(null);

  // Per-course selected poster ID & text-only skip flag (independent of template/messageType)
  const [selectedPosterIds, setSelectedPosterIds] = useState({});
  const [skipPosterCourseIds, setSkipPosterCourseIds] = useState({});
  const [lightboxPoster, setLightboxPoster] = useState(null);

  // Poster blobs & preview URLs keyed strictly by posterId (prevents cross-course collisions)
  const [posterAssets, setPosterAssets] = useState({});
  const posterUrlsRef = useRef([]);
  const showToastRef = useRef(showToast);
  const selectedPosterIdsRef = useRef(selectedPosterIds);
  const skipPosterCourseIdsRef = useRef(skipPosterCourseIds);
  const prepareRequestSeqRef = useRef(0);
  const prevOpenKeyRef = useRef('');

  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  useEffect(() => {
    selectedPosterIdsRef.current = selectedPosterIds;
  }, [selectedPosterIds]);

  useEffect(() => {
    skipPosterCourseIdsRef.current = skipPosterCourseIds;
  }, [skipPosterCourseIds]);

  // Alternate Number Modal State
  const [alternateModalItem, setAlternateModalItem] = useState(null);
  const [alternateCountryCode, setAlternateCountryCode] = useState('91');
  const [alternatePhoneNumber, setAlternatePhoneNumber] = useState('');
  const [alternateError, setAlternateError] = useState('');
  const [alternateSubmitting, setAlternateSubmitting] = useState(false);

  // History State
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const effectiveLeadId = leadId || leadData?.id || leadData?.leadId;

  const revokeAllPosterUrls = useCallback(() => {
    posterUrlsRef.current.forEach((u) => {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // ignore cleanup failure
      }
    });
    posterUrlsRef.current = [];
  }, []);

  useEffect(() => {
    return () => revokeAllPosterUrls();
  }, [revokeAllPosterUrls]);

  const interestedCourseIdSet = useMemo(() => {
    const ids = new Set();
    if (Array.isArray(leadData?.interestedCourses)) {
      leadData.interestedCourses.forEach((c) => {
        const cid = typeof c === 'object' ? c?.id : c;
        if (cid) ids.add(String(cid));
      });
    }
    if (leadData?.course?.id || leadData?.courseId) {
      ids.add(String(leadData.course?.id || leadData.courseId));
    }
    if (defaultCourseId) {
      ids.add(String(defaultCourseId));
    }
    return ids;
  }, [leadData, defaultCourseId]);

  useEffect(() => {
    if (!isOpen) {
      prevOpenKeyRef.current = '';
      prepareRequestSeqRef.current += 1;
      revokeAllPosterUrls();
      setPosterAssets({});
      setLightboxPoster(null);
      return;
    }

    const openKey = `${effectiveLeadId || ''}:${defaultCourseId || ''}`;
    const isFreshOpen = prevOpenKeyRef.current !== openKey;
    prevOpenKeyRef.current = openKey;

    if (availableCourses.length > 0) {
      setCourses(availableCourses);
    }

    if (!isFreshOpen) {
      return;
    }

    setActiveTab('compose');
    setPreparedData(null);
    setSelectedPosterIds({});
    setSkipPosterCourseIds({});
    setAlternateModalItem(null);

    let active = true;
    const loadInitial = async () => {
      try {
        if (availableCourses.length === 0) {
          const cRes = await axiosInstance.get(ApiRoutes.Dropdowns.courses);
          if (active) {
            setCourses(extractList(cRes));
          }
        }
        const types = await getWhatsAppMessageTypes();
        if (active && Array.isArray(types) && types.length > 0) {
          setMessageTypes(types);
        }
      } catch (err) {
        if (active) {
          showToastRef.current?.(err?.message || 'Failed to load courses or WhatsApp message types.', 'error');
        }
      }
    };
    loadInitial();

    const initialSelection = [];
    if (defaultCourseId) {
      initialSelection.push(String(defaultCourseId));
    } else if (Array.isArray(leadData?.interestedCourses) && leadData.interestedCourses.length > 0) {
      leadData.interestedCourses.forEach((c) => {
        const cid = typeof c === 'object' ? c?.id : c;
        if (cid) initialSelection.push(String(cid));
      });
    }
    setSelectedCourseIds(Array.from(new Set(initialSelection)));

    const isRegistered =
      leadData?.registrationStatus === 'COMPLETED_MATCHED' ||
      leadData?.registrationStatus === 'MANUALLY_APPROVED' ||
      leadData?.currentStatus?.code === 'REGISTERED';
    setMessageType(isRegistered ? 'REGISTERED_MESSAGE' : 'COURSE_INTRODUCTION');

    return () => {
      active = false;
    };
  }, [isOpen, effectiveLeadId, availableCourses, defaultCourseId, leadData, revokeAllPosterUrls]);

  const filteredCourses = useMemo(() => {
    const query = courseSearch.trim().toLowerCase();
    return courses.filter((c) => {
      const idStr = String(c.id || '');
      if (showInterestedOnly && interestedCourseIdSet.size > 0 && !interestedCourseIdSet.has(idStr)) {
        return false;
      }
      if (!query) return true;
      const name = String(c.courseName || c.name || c.label || '').toLowerCase();
      const code = String(c.courseCode || c.code || '').toLowerCase();
      return name.includes(query) || code.includes(query);
    });
  }, [courses, courseSearch, showInterestedOnly, interestedCourseIdSet]);

  const toggleCourseSelection = (courseId) => {
    const idStr = String(courseId);
    setSelectedCourseIds((prev) =>
      prev.includes(idStr) ? prev.filter((id) => id !== idStr) : [...prev, idStr]
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredCourses.map((c) => String(c.id)).filter(Boolean);
    setSelectedCourseIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
  };

  const handleClearSelection = () => {
    setSelectedCourseIds([]);
    setPreparedData(null);
  };

  // Load authenticated poster image blobs for every available poster across selected courses
  useEffect(() => {
    if (!isOpen || !preparedData?.items?.length) return;
    let active = true;

    const loadPosters = async () => {
      const nextMap = {};
      const createdUrls = [];
      const tasks = [];

      preparedData.items.forEach((item) => {
        if (!item?.courseId) return;
        const gallery = Array.isArray(item.availablePosters) && item.availablePosters.length > 0
          ? item.availablePosters
          : (item.hasPoster && item.posterImageId
              ? [{
                  id: item.posterImageId,
                  posterImageId: item.posterImageId,
                  displayName: item.posterDisplayName,
                  fileName: item.posterFileName,
                }]
              : []);

        gallery.forEach((poster) => {
          const pid = poster?.id || poster?.posterImageId;
          if (!pid) return;
          tasks.push(
            (async () => {
              try {
                const blob = await fetchCoursePosterBlob(item.courseId, pid);
                if (!active || !blob) return;
                const objectUrl = URL.createObjectURL(blob);
                createdUrls.push(objectUrl);
                nextMap[pid] = {
                  blob,
                  objectUrl,
                  courseId: item.courseId,
                  displayName: poster.displayName || poster.fileName || `${item.courseName} Poster`,
                  description: poster.description || '',
                  category: poster.category || '',
                  fileName: poster.fileName || item.posterFileName || `${item.courseCode || 'course'}-poster.png`,
                };
              } catch {
                // Leave poster entry unloaded cleanly
              }
            })()
          );
        });
      });

      await Promise.all(tasks);
      if (active) {
        revokeAllPosterUrls();
        posterUrlsRef.current = createdUrls;
        setPosterAssets(nextMap);
      } else {
        createdUrls.forEach((u) => URL.revokeObjectURL(u));
      }
    };

    loadPosters();
    return () => {
      active = false;
    };
  }, [isOpen, preparedData, revokeAllPosterUrls]);

  const selectedCourseIdsKey = useMemo(() => selectedCourseIds.join(','), [selectedCourseIds]);

  const handlePrepareMessages = useCallback(async () => {
    if (!canPrepare || !effectiveLeadId || selectedCourseIds.length === 0 || !messageType) {
      return;
    }
    const requestSeq = ++prepareRequestSeqRef.current;
    setPreparing(true);
    try {
      const currentSkipMap = skipPosterCourseIdsRef.current || {};
      const currentSelectedPosterMap = selectedPosterIdsRef.current || {};
      const skipList = Object.entries(currentSkipMap)
        .filter(([, skipped]) => Boolean(skipped))
        .map(([cid]) => cid);
      const selectedPayload = {};
      selectedCourseIds.forEach((cid) => {
        if (!currentSkipMap[cid] && currentSelectedPosterMap[cid]) {
          selectedPayload[cid] = currentSelectedPosterMap[cid];
        }
      });

      const data = await prepareStudentWhatsAppMessages(effectiveLeadId, {
        courseIds: selectedCourseIds,
        messageType,
        selectedPosterIds: selectedPayload,
        skipPosterCourseIds: skipList,
        useAlternateNumber: false,
      });

      if (requestSeq !== prepareRequestSeqRef.current) {
        return;
      }

      setPreparedData(data);

      // Sync default selection from backend only when a course has no existing entry
      if (Array.isArray(data?.items)) {
        setSelectedPosterIds((prev) => {
          let changed = false;
          const next = { ...prev };
          data.items.forEach((it) => {
            if (!it?.courseId) return;
            if (!(it.courseId in next) && !currentSkipMap[it.courseId] && it.posterImageId) {
              next[it.courseId] = it.posterImageId;
              changed = true;
            }
          });
          return changed ? next : prev;
        });
      }
    } catch (err) {
      if (requestSeq === prepareRequestSeqRef.current) {
        showToastRef.current?.(err?.message || 'Failed to prepare personalized WhatsApp messages.', 'error');
      }
    } finally {
      if (requestSeq === prepareRequestSeqRef.current) {
        setPreparing(false);
      }
    }
    // Intentionally exclude selectedPosterIds/skipPosterCourseIds/showToast so poster changes never trigger re-prepare loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canPrepare, effectiveLeadId, selectedCourseIdsKey, messageType]);

  useEffect(() => {
    if (isOpen && activeTab === 'compose' && selectedCourseIdsKey && messageType && canPrepare) {
      handlePrepareMessages();
    } else if (!selectedCourseIdsKey) {
      prepareRequestSeqRef.current += 1;
      setPreparedData(null);
      setPreparing(false);
    }
  }, [isOpen, activeTab, selectedCourseIdsKey, messageType, canPrepare, handlePrepareMessages]);

  const loadHistory = useCallback(async () => {
    if (!canViewHistory || !effectiveLeadId) return;
    setHistoryLoading(true);
    try {
      const pageData = await getStudentWhatsAppHistory(effectiveLeadId, { page: 0, size: 30 });
      setHistoryItems(Array.isArray(pageData?.content) ? pageData.content : []);
    } catch (err) {
      showToastRef.current?.(err?.message || 'Failed to load WhatsApp messaging history.', 'error');
    } finally {
      setHistoryLoading(false);
    }
  }, [canViewHistory, effectiveLeadId]);

  useEffect(() => {
    if (isOpen && activeTab === 'history') {
      loadHistory();
    }
  }, [isOpen, activeTab, loadHistory]);

  const resolveSelectedPosterForItem = (item) => {
    if (!item?.courseId) return null;
    if (skipPosterCourseIds[item.courseId]) return null;
    const chosenId = selectedPosterIds[item.courseId] ?? item.posterImageId ?? null;
    if (!chosenId) return null;
    const gallery = Array.isArray(item.availablePosters) ? item.availablePosters : [];
    const matchedMeta = gallery.find((p) => (p.id || p.posterImageId) === chosenId);
    if (matchedMeta) return matchedMeta;
    if (item.posterImageId === chosenId) {
      return {
        id: item.posterImageId,
        posterImageId: item.posterImageId,
        displayName: item.posterDisplayName,
        fileName: item.posterFileName,
      };
    }
    return null;
  };

  const getPosterAsset = (item) => {
    const selectedMeta = resolveSelectedPosterForItem(item);
    const pid = selectedMeta?.id || selectedMeta?.posterImageId;
    if (!pid) return null;
    return posterAssets?.[pid] || null;
  };

  const handleSelectPoster = (courseId, posterId) => {
    setSkipPosterCourseIds((prev) => ({ ...prev, [courseId]: false }));
    setSelectedPosterIds((prev) => ({ ...prev, [courseId]: posterId }));
  };

  const handleClearPosterForCourse = (courseId) => {
    setSkipPosterCourseIds((prev) => ({ ...prev, [courseId]: true }));
    setSelectedPosterIds((prev) => {
      const next = { ...prev };
      delete next[courseId];
      return next;
    });
  };

  const handleCopyPoster = async (item) => {
    const asset = getPosterAsset(item);
    if (!asset?.blob) {
      showToast('Course poster image is not selected or loaded yet.', 'error');
      return false;
    }
    try {
      await copyImageBlobToClipboard(asset.blob);
      showToast(`Poster "${asset.displayName || item.courseName}" copied to clipboard! Paste (Ctrl+V) in WhatsApp chat.`, 'success');
      return true;
    } catch (err) {
      showToast(err?.message || 'Could not copy image to clipboard. Try Download Poster instead.', 'warning');
      return false;
    }
  };

  const handleDownloadPoster = (item) => {
    const asset = getPosterAsset(item);
    if (!asset?.blob) {
      showToast('Course poster image is not selected or loaded yet.', 'error');
      return;
    }
    downloadBlobAsFile(asset.blob, asset.fileName);
    showToast(`Downloaded ${asset.fileName}`, 'success');
  };

  const canNativeShareFile = (item) => {
    const asset = getPosterAsset(item);
    if (!asset?.blob || typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const file = new File([asset.blob], asset.fileName, { type: asset.blob.type || 'image/png' });
      return navigator.canShare({ files: [file] });
    } catch {
      return false;
    }
  };

  const handleNativeShare = async (item) => {
    const asset = getPosterAsset(item);
    if (!asset?.blob) return;
    try {
      const file = new File([asset.blob], asset.fileName, { type: asset.blob.type || 'image/png' });
      await navigator.share({
        title: item.courseName,
        text: item.renderedMessage,
        files: [file],
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        showToast(err?.message || 'Native share unavailable on this browser.', 'warning');
      }
    }
  };

  const handleLaunchModeChange = (mode) => {
    setLaunchMode(mode);
    try {
      localStorage.setItem('dds_whatsapp_launch_mode', mode);
    } catch {
      // Ignore storage failures
    }
  };

  const handleOpenWhatsApp = async (item, { copyPosterFirst = false, channelMode = launchMode } = {}) => {
    if (!canOpenWhatsApp) {
      showToast('You do not have permission to open WhatsApp messaging.', 'error');
      return;
    }
    const useApp = channelMode === 'APP';
    const targetUrl = useApp ? item?.whatsAppAppUrl : selectDirectWhatsAppUrl(item);
    if (!item?.valid || !targetUrl) {
      showToast(item?.validationError || 'Message cannot be opened due to missing configuration.', 'error');
      return;
    }

    const selectedPoster = resolveSelectedPosterForItem(item);
    const activePosterId = selectedPoster?.id || selectedPoster?.posterImageId || null;

    let copied = false;
    if (copyPosterFirst && activePosterId) {
      copied = await handleCopyPoster(item);
    }

    if (useApp) {
      openWhatsAppDesktopApp(targetUrl);
    } else {
      // Reuse the same named WhatsApp Web tab opened from DDS instead of creating duplicate tabs
      openWhatsAppWebInReusedTab(targetUrl);
    }

    try {
      await recordStudentWhatsAppAttempt(effectiveLeadId, {
        logId: item.logId,
        courseId: item.courseId,
        templateId: item.templateId,
        posterImageId: activePosterId,
        messageType: item.messageType,
        actionStatus: item.alternateNumberUsed ? 'ALTERNATE_NUMBER_USED' : 'WHATSAPP_OPENED',
        alternateNumberUsed: Boolean(item.alternateNumberUsed),
        details: copied
          ? `Opened ${useApp ? 'WhatsApp Desktop App' : 'WhatsApp Web (reused tab)'} for ${item.courseName} with poster "${selectedPoster?.displayName || activePosterId}" copied.`
          : `Opened ${useApp ? 'WhatsApp Desktop App' : 'WhatsApp Web (reused tab)'} for ${item.courseName}${activePosterId ? ` (Poster: ${selectedPoster?.displayName || activePosterId})` : ' (Text-only)'}.`,
      });
      showToast(
        copied
          ? `${useApp ? 'WhatsApp App' : 'WhatsApp Web tab'} opened for ${item.courseName}. Poster copied — press Ctrl+V in chat and click Send.`
          : `${useApp ? 'WhatsApp App' : 'WhatsApp Web tab'} opened for ${item.courseName}. Review and send manually.`,
        'info'
      );
      onAfterAction?.();
    } catch (err) {
      console.error('Failed to record WhatsApp open audit log', err);
    }
  };

  const openAlternateNumberPopup = (item) => {
    setAlternateModalItem(item);
    setAlternateCountryCode('91');
    setAlternatePhoneNumber('');
    setAlternateError('');
  };

  const handleAlternateCancel = async () => {
    const item = alternateModalItem;
    setAlternateModalItem(null);
    if (!item || !canOpenWhatsApp) return;
    try {
      await recordStudentWhatsAppAttempt(effectiveLeadId, {
        logId: item.logId,
        courseId: item.courseId,
        templateId: item.templateId,
        posterImageId: item.posterImageId || null,
        messageType: item.messageType,
        actionStatus: 'USER_CANCELLED',
        alternateNumberUsed: false,
        details: `User cancelled alternate WhatsApp number dialog for ${item.courseName}.`,
      });
    } catch {
      // Non-blocking audit log
    }
  };

  const handleOpenWithAlternateNumber = async ({ copyPosterFirst = false, channelMode = launchMode } = {}) => {
    if (!alternateModalItem) return;
    const digits = alternatePhoneNumber.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      setAlternateError('Please enter a valid alternate WhatsApp number (10 to 15 digits).');
      return;
    }

    setAlternateError('');
    setAlternateSubmitting(true);
    try {
      const selectedPoster = resolveSelectedPosterForItem(alternateModalItem);
      const selectedPosterId = selectedPoster?.id || selectedPoster?.posterImageId || null;
      const isSkipped = Boolean(skipPosterCourseIds[alternateModalItem.courseId]);

      const prepared = await prepareStudentWhatsAppMessages(effectiveLeadId, {
        courseIds: [alternateModalItem.courseId],
        messageType: alternateModalItem.messageType,
        selectedPosterIds: !isSkipped && selectedPosterId ? { [alternateModalItem.courseId]: selectedPosterId } : {},
        skipPosterCourseIds: isSkipped ? [alternateModalItem.courseId] : [],
        useAlternateNumber: true,
        alternateCountryCode: alternateCountryCode.replace(/\D/g, '') || '91',
        alternatePhoneNumber: digits,
      });

      const targetItem = prepared?.items?.[0];
      const useApp = channelMode === 'APP';
      const targetUrl = useApp ? targetItem?.whatsAppAppUrl : selectDirectWhatsAppUrl(targetItem);
      if (!targetItem?.valid || !targetUrl) {
        setAlternateError(targetItem?.validationError || 'Unable to generate WhatsApp chat link for this alternate number.');
        return;
      }

      const effectivePosterId = isSkipped ? null : (selectedPosterId || targetItem.posterImageId || null);
      if (copyPosterFirst && effectivePosterId) {
        await handleCopyPoster({ ...targetItem, posterImageId: effectivePosterId });
      }

      if (useApp) {
        openWhatsAppDesktopApp(targetUrl);
      } else {
        openWhatsAppWebInReusedTab(targetUrl);
      }

      await recordStudentWhatsAppAttempt(effectiveLeadId, {
        logId: targetItem.logId,
        courseId: targetItem.courseId,
        templateId: targetItem.templateId,
        posterImageId: effectivePosterId,
        messageType: targetItem.messageType,
        actionStatus: 'ALTERNATE_NUMBER_USED',
        alternateNumberUsed: true,
        alternateCountryCode: alternateCountryCode.replace(/\D/g, '') || '91',
        alternatePhoneNumber: digits,
        details: `Opened ${useApp ? 'WhatsApp App' : 'WhatsApp Web (reused tab)'} using temporary alternate number for ${targetItem.courseName} (student record untouched).`,
      });

      setAlternateModalItem(null);
      showToast(`Direct WhatsApp chat opened using alternate number for ${targetItem.courseName}. Student profile phone number remains unchanged.`, 'info');
      onAfterAction?.();
    } catch (err) {
      setAlternateError(err?.message || 'Failed to prepare alternate WhatsApp chat.');
    } finally {
      setAlternateSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-100 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-emerald-600 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Direct Student WhatsApp Communication</h3>
            <p className="text-xs text-emerald-100 mt-0.5">
              Prepare personalized course messages + Course Posters and open direct WhatsApp student chat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/90 hover:text-white text-xl font-bold bg-transparent border-none cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-gray-200 flex items-center justify-between gap-4 bg-gray-50">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('compose')}
              className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-b-2 cursor-pointer bg-transparent ${activeTab === 'compose'
                  ? 'border-emerald-600 text-emerald-700 bg-white'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
            >
              Compose &amp; Preview ({selectedCourseIds.length} course{selectedCourseIds.length === 1 ? '' : 's'})
            </button>
            {canViewHistory && (
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-b-2 cursor-pointer bg-transparent ${activeTab === 'history'
                    ? 'border-emerald-600 text-emerald-700 bg-white'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                  }`}
              >
                WhatsApp Messaging History
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pb-2">
            <div className="inline-flex items-center rounded-lg border border-gray-300 bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => handleLaunchModeChange('WEB')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer border-none ${launchMode === 'WEB'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-transparent text-gray-600 hover:text-gray-900'
                  }`}
              >
                WhatsApp Web (Reuse Tab)
              </button>
              <button
                type="button"
                onClick={() => handleLaunchModeChange('APP')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer border-none ${launchMode === 'APP'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-transparent text-gray-600 hover:text-gray-900'
                  }`}
              >
                WhatsApp App
              </button>
            </div>
            <div className="text-xs text-gray-600">
              <span className="font-semibold">{leadData?.fullName || preparedData?.studentName || 'Student'}</span>
              {leadData?.leadCode ? ` • ${leadData.leadCode}` : ''}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'compose' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Message Type + Multi-Course Selection */}
              <div className="lg:col-span-5 space-y-4">
                <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/60 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Student Journey Message Type *
                    </label>
                    <select
                      value={messageType}
                      onChange={(e) => setMessageType(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {messageTypes.map((t) => (
                        <option key={t.code} value={t.code}>
                          {t.displayName}
                        </option>
                      ))}
                    </select>
                    {messageTypes.find((t) => t.code === messageType)?.description && (
                      <p className="text-[11px] text-gray-500 mt-1">
                        {messageTypes.find((t) => t.code === messageType).description}
                      </p>
                    )}
                  </div>

                  {/* Assigned Academic Counselor Status */}
                  <div className="text-xs bg-white border border-gray-200 rounded-lg p-2.5">
                    <div className="text-[11px] text-gray-500">Assigned Academic Counselor</div>
                    <div className="font-semibold text-gray-900 mt-0.5">
                      {preparedData?.assignedCounselorName ||
                        leadData?.assignedTo?.fullName ||
                        [leadData?.assignedTo?.firstName, leadData?.assignedTo?.lastName].filter(Boolean).join(' ') ||
                        leadData?.assignedTo?.username || (
                          <span className="text-rose-600">Unassigned — required if template uses {'{{academicCounselorName}}'}</span>
                        )}
                    </div>
                  </div>
                </div>

                {/* Multi-Course Selector */}
                <div className="border border-gray-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                      Select Courses ({selectedCourseIds.length})
                    </h4>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={handleSelectAllFiltered}
                        className="text-emerald-700 font-semibold hover:underline bg-transparent border-none cursor-pointer"
                      >
                        Select All
                      </button>
                      <span className="text-gray-300">|</span>
                      <button
                        type="button"
                        onClick={handleClearSelection}
                        className="text-gray-600 font-semibold hover:underline bg-transparent border-none cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder="Search courses..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />

                  {interestedCourseIdSet.size > 0 && (
                    <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showInterestedOnly}
                        onChange={(e) => setShowInterestedOnly(e.target.checked)}
                      />
                      Show only lead&apos;s interested courses ({interestedCourseIdSet.size})
                    </label>
                  )}

                  <div className="max-h-64 overflow-y-auto divide-y divide-gray-100 border border-gray-100 rounded-lg">
                    {filteredCourses.length === 0 ? (
                      <div className="p-4 text-xs text-center text-gray-400">No courses match your search.</div>
                    ) : (
                      filteredCourses.map((c) => {
                        const cid = String(c.id);
                        const checked = selectedCourseIds.includes(cid);
                        const isLeadCourse = interestedCourseIdSet.has(cid);
                        return (
                          <label
                            key={cid}
                            className={`flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-emerald-50/50 ${checked ? 'bg-emerald-50/70' : ''
                              }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCourseSelection(cid)}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-gray-800 truncate">
                                {c.courseName || c.name || c.label}
                              </div>
                              {c.courseCode && <div className="text-[11px] text-gray-400">{c.courseCode}</div>}
                            </div>
                            {isLeadCourse && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold">
                                Interested
                              </span>
                            )}
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Personalized Previews, Poster Image & Direct Chat */}
              <div className="lg:col-span-7 space-y-3">
                {preparedData?.journeyWarning && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                    <span className="font-semibold">Journey Guidance: </span>
                    {preparedData.journeyWarning}
                  </div>
                )}

                {selectedCourseIds.length === 0 ? (
                  <div className="border-2 border-dashed border-gray-200 rounded-xl p-10 text-center text-xs text-gray-500">
                    Select one or more courses on the left to generate personalized WhatsApp messages and Course Posters.
                  </div>
                ) : preparing ? (
                  <div className="border border-gray-200 rounded-xl p-10 text-center text-xs text-gray-500">
                    Preparing personalized WhatsApp messages &amp; posters...
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(preparedData?.items || []).map((item) => {
                      const availablePosters = Array.isArray(item.availablePosters) && item.availablePosters.length > 0
                        ? item.availablePosters
                        : (item.hasPoster && item.posterImageId
                            ? [{
                                id: item.posterImageId,
                                posterImageId: item.posterImageId,
                                displayName: item.posterDisplayName,
                                fileName: item.posterFileName,
                              }]
                            : []);
                      const selectedPosterMeta = resolveSelectedPosterForItem(item);
                      const selectedPosterId = selectedPosterMeta?.id || selectedPosterMeta?.posterImageId || null;
                      const posterAsset = getPosterAsset(item);
                      const isTextOnly = Boolean(skipPosterCourseIds[item.courseId]) || !selectedPosterId;
                      return (
                        <div
                          key={item.courseId}
                          className={`border rounded-xl p-4 space-y-3 ${item.valid ? 'border-gray-200 bg-white' : 'border-rose-200 bg-rose-50/40'
                            }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h5 className="text-sm font-bold text-gray-900">{item.courseName || 'Selected Course'}</h5>
                                {item.templateScope && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${item.templateScope === 'GLOBAL'
                                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                                        : 'bg-sky-50 text-sky-700 border-sky-200'
                                      }`}
                                  >
                                    {item.templateScope === 'GLOBAL' ? 'Global Template' : 'Course-Specific Template'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-gray-500 mt-0.5">
                                Program: <span className="font-medium text-gray-700">{item.programName || 'N/A'}</span>
                                {' • '}Fees: <span className="font-medium text-gray-700">{item.courseFees || 'Not set'}</span>
                                {' • '}Duration: <span className="font-medium text-gray-700">{item.courseDuration || 'Not set'}</span>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${item.valid
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                            >
                              {item.valid ? 'Direct Chat Ready' : 'Action Blocked'}
                            </span>
                          </div>

                          {/* Independent Multi-Poster Selection Gallery for This Course */}
                          <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/70 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-semibold text-gray-800">
                                  Course Posters ({availablePosters.length} active)
                                </div>
                                <div className="text-[11px] text-gray-500">
                                  {selectedPosterMeta
                                    ? `Selected: ${selectedPosterMeta.displayName || selectedPosterMeta.fileName}`
                                    : availablePosters.length > 0
                                      ? 'No poster selected (text-only) — click any poster below to attach'
                                      : 'No active poster uploaded for this course — continuing with text-only messaging'}
                                </div>
                              </div>
                              {availablePosters.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleClearPosterForCourse(item.courseId)}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${isTextOnly
                                      ? 'bg-gray-800 text-white border-gray-800'
                                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                                    }`}
                                >
                                  Send Text-Only (No Poster)
                                </button>
                              )}
                            </div>

                            {availablePosters.length > 0 ? (
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                {availablePosters.map((poster) => {
                                  const pid = poster.id || poster.posterImageId;
                                  const thumb = posterAssets?.[pid];
                                  const isSelected = selectedPosterId === pid && !skipPosterCourseIds[item.courseId];
                                  return (
                                    <div
                                      key={pid}
                                      className={`rounded-lg border p-2 bg-white flex flex-col gap-1.5 transition-all ${isSelected
                                          ? 'border-emerald-600 ring-2 ring-emerald-500/30'
                                          : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                    >
                                      <div
                                        onClick={() => handleSelectPoster(item.courseId, pid)}
                                        className="h-20 rounded bg-gray-100 overflow-hidden flex items-center justify-center cursor-pointer"
                                      >
                                        {thumb?.objectUrl ? (
                                          <img
                                            src={thumb.objectUrl}
                                            alt={poster.displayName || item.courseName}
                                            className="w-full h-full object-cover"
                                          />
                                        ) : (
                                          <span className="text-[10px] text-gray-400">Loading...</span>
                                        )}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-[11px] font-semibold text-gray-800 truncate" title={poster.displayName}>
                                          {poster.displayName || poster.fileName || 'Poster'}
                                        </div>
                                        {poster.category && (
                                          <div className="text-[10px] text-purple-700 truncate">{poster.category}</div>
                                        )}
                                      </div>
                                      <div className="flex items-center justify-between gap-1 pt-0.5">
                                        <button
                                          type="button"
                                          onClick={() => handleSelectPoster(item.courseId, pid)}
                                          className={`flex-1 py-1 rounded text-[10px] font-semibold border cursor-pointer ${isSelected
                                              ? 'bg-emerald-600 text-white border-emerald-600'
                                              : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                                            }`}
                                        >
                                          {isSelected ? 'Selected' : 'Select'}
                                        </button>
                                        {thumb?.objectUrl && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setLightboxPoster({
                                                objectUrl: thumb.objectUrl,
                                                displayName: poster.displayName || poster.fileName,
                                                description: poster.description,
                                                category: poster.category,
                                                courseName: item.courseName,
                                              })
                                            }
                                            className="px-2 py-1 rounded text-[10px] font-semibold bg-white border border-gray-200 text-gray-600 hover:bg-gray-100 cursor-pointer"
                                          >
                                            Preview
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-800">
                                {item.posterWarning || `No Course Poster configured for ${item.courseName}. Continuing with text-only messaging.`}
                              </div>
                            )}

                            {selectedPosterId && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-gray-200">
                                <span className="text-[11px] text-gray-500">
                                  Copy selected poster &amp; paste (<kbd className="px-1 py-0.5 bg-white border rounded">Ctrl+V</kbd>) in WhatsApp chat, or download to attach.
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyPoster(item)}
                                    disabled={!posterAsset?.blob}
                                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white border border-gray-300 text-gray-700 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
                                  >
                                    Copy Poster Image
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadPoster(item)}
                                    disabled={!posterAsset?.blob}
                                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white border border-gray-300 text-gray-700 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
                                  >
                                    Download Poster
                                  </button>
                                  {canNativeShareFile(item) && (
                                    <button
                                      type="button"
                                      onClick={() => handleNativeShare(item)}
                                      className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                                    >
                                      Share Poster + Text
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {item.warning && (
                            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                              {item.warning}
                            </div>
                          )}

                          {!item.valid && (
                            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-medium">
                              {item.validationError}
                            </div>
                          )}

                          {item.renderedMessage && (
                            <div className="bg-emerald-50/50 border border-emerald-100 rounded-lg p-3 text-xs text-gray-800 whitespace-pre-wrap leading-relaxed">
                              {item.renderedMessage}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="text-[11px] text-gray-500">
                              Recipient: <span className="font-mono font-semibold">{item.recipientPhoneMasked || preparedData?.primaryPhoneMasked || 'Unavailable'}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {canOpenWhatsApp && (
                                <button
                                  type="button"
                                  onClick={() => openAlternateNumberPopup(item)}
                                  className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-medium cursor-pointer"
                                >
                                  Use Alternate Number
                                </button>
                              )}
                              {selectedPosterId && item.valid && canOpenWhatsApp && (
                                <CustomButton
                                  type="button"
                                  variant="secondary"
                                  disabled={!posterAsset?.blob}
                                  onClick={() => handleOpenWhatsApp(item, { copyPosterFirst: true })}
                                  className="text-xs px-3 py-1.5"
                                >
                                  Copy Poster &amp; Open
                                </CustomButton>
                              )}
                              {item.valid && canOpenWhatsApp && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOpenWhatsApp(item, {
                                      channelMode: launchMode === 'APP' ? 'WEB' : 'APP',
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold cursor-pointer"
                                >
                                  {launchMode === 'APP' ? 'Open in Web Tab' : 'Open WhatsApp App'}
                                </button>
                              )}
                              <CustomButton
                                type="button"
                                variant="primary"
                                disabled={!item.valid || !canOpenWhatsApp}
                                onClick={() => handleOpenWhatsApp(item)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-xs px-4 py-1.5"
                              >
                                {launchMode === 'APP' ? 'Open WhatsApp App' : 'Open WhatsApp Web'}
                              </CustomButton>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* History Tab */
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600">
                  <tr>
                    <th className="py-2.5 px-3">Date / Time</th>
                    <th className="py-2.5 px-3">Course</th>
                    <th className="py-2.5 px-3">Message Type</th>
                    <th className="py-2.5 px-3">Initiated By</th>
                    <th className="py-2.5 px-3">Counselor</th>
                    <th className="py-2.5 px-3">Recipient</th>
                    <th className="py-2.5 px-3">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {historyLoading ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-500">
                        Loading WhatsApp messaging history...
                      </td>
                    </tr>
                  ) : historyItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-500">
                        No WhatsApp messaging attempts logged yet for this student.
                      </td>
                    </tr>
                  ) : (
                    historyItems.map((h) => (
                      <tr key={h.id}>
                        <td className="py-2.5 px-3 whitespace-nowrap text-gray-600">
                          {h.createdAt ? new Date(h.createdAt).toLocaleString() : '-'}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-gray-900">{h.courseName || '-'}</td>
                        <td className="py-2.5 px-3">{h.messageTypeDisplay || h.messageType}</td>
                        <td className="py-2.5 px-3">{h.initiatingUserName || '-'}</td>
                        <td className="py-2.5 px-3">{h.assignedCounselorName || '-'}</td>
                        <td className="py-2.5 px-3 font-mono">
                          {h.recipientPhoneMasked || '-'}
                          {h.alternateNumberUsed && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-sans font-semibold">
                              Alternate
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700">
                            {h.resultStatus}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
          <span>
            WhatsApp Web reuses the DDS WhatsApp Web tab instead of opening extra tabs; WhatsApp App opens the installed Desktop App directly. Paste (Ctrl+V) or attach the poster and send manually.
          </span>
          <CustomButton type="button" variant="secondary" onClick={onClose} className="text-xs">
            Close
          </CustomButton>
        </div>
      </div>

      {/* Alternate Number Popup Modal */}
      {alternateModalItem && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="border-b border-gray-100 pb-3">
              <h4 className="text-base font-bold text-gray-900">Student WhatsApp Number Not Available</h4>
              <p className="text-xs text-gray-600 mt-1">
                The student&apos;s registered number may not be available on WhatsApp. You can enter an alternate number to continue.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-gray-50 border border-gray-200 rounded-xl p-3">
              <div>
                <div className="text-gray-500">Student Name (Read-only)</div>
                <div className="font-semibold text-gray-900 mt-0.5">{preparedData?.studentName || leadData?.fullName || '-'}</div>
              </div>
              <div>
                <div className="text-gray-500">Original Phone (Read-only)</div>
                <div className="font-mono font-semibold text-gray-900 mt-0.5">
                  {preparedData?.primaryPhoneMasked || alternateModalItem.recipientPhoneMasked || '-'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-700">Alternate WhatsApp Number *</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={alternateCountryCode}
                  onChange={(e) => setAlternateCountryCode(e.target.value)}
                  placeholder="91"
                  className="w-20 border border-gray-300 rounded-lg px-3 py-2 text-xs font-mono"
                />
                <input
                  type="tel"
                  value={alternatePhoneNumber}
                  onChange={(e) => {
                    setAlternatePhoneNumber(e.target.value);
                    if (alternateError) setAlternateError('');
                  }}
                  placeholder="Enter 10-digit WhatsApp number"
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>
              {alternateError && <p className="text-xs text-rose-600">{alternateError}</p>}
              <p className="text-[11px] text-gray-500">
                Opens direct WhatsApp chat for this alternate number and logs the attempt without overwriting the student&apos;s primary phone number.
              </p>
            </div>

            {getPosterAsset(alternateModalItem)?.objectUrl && (
              <div className="border border-gray-200 rounded-xl p-3 bg-gray-50 flex items-center gap-3">
                <img
                  src={getPosterAsset(alternateModalItem).objectUrl}
                  alt={getPosterAsset(alternateModalItem).displayName || alternateModalItem.courseName}
                  className="w-16 h-16 rounded-lg object-cover border border-gray-200"
                />
                <div className="flex-1 min-w-0 text-xs">
                  <div className="font-semibold text-gray-800 truncate">
                    {getPosterAsset(alternateModalItem).displayName || getPosterAsset(alternateModalItem).fileName}
                  </div>
                  <div className="flex gap-2 mt-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyPoster(alternateModalItem)}
                      className="px-2 py-1 rounded border border-gray-300 bg-white text-[11px] font-semibold cursor-pointer"
                    >
                      Copy Poster
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPoster(alternateModalItem)}
                      className="px-2 py-1 rounded border border-gray-300 bg-white text-[11px] font-semibold cursor-pointer"
                    >
                      Download
                    </button>
                  </div>
                </div>
              </div>
            )}

            {alternateModalItem.renderedMessage && (
              <div>
                <div className="text-xs font-semibold text-gray-700 mb-1">Message Preview ({alternateModalItem.courseName})</div>
                <div className="max-h-36 overflow-y-auto bg-emerald-50/50 border border-emerald-100 rounded-lg p-3 text-xs whitespace-pre-wrap text-gray-800">
                  {alternateModalItem.renderedMessage}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-gray-100">
              <CustomButton type="button" variant="secondary" onClick={handleAlternateCancel} className="text-xs">
                Cancel
              </CustomButton>
              {getPosterAsset(alternateModalItem)?.blob && (
                <CustomButton
                  type="button"
                  variant="secondary"
                  disabled={alternateSubmitting}
                  onClick={() => handleOpenWithAlternateNumber({ copyPosterFirst: true })}
                  className="text-xs"
                >
                  Copy Poster &amp; Open
                </CustomButton>
              )}
              <CustomButton
                type="button"
                variant="secondary"
                disabled={alternateSubmitting}
                onClick={() =>
                  handleOpenWithAlternateNumber({
                    channelMode: launchMode === 'APP' ? 'WEB' : 'APP',
                  })
                }
                className="text-xs"
              >
                {launchMode === 'APP' ? 'Open in Web Tab' : 'Open WhatsApp App'}
              </CustomButton>
              <CustomButton
                type="button"
                variant="primary"
                disabled={alternateSubmitting}
                onClick={() => handleOpenWithAlternateNumber()}
                className="bg-emerald-600 hover:bg-emerald-700 text-xs"
              >
                {alternateSubmitting
                  ? 'Opening...'
                  : launchMode === 'APP'
                    ? 'Open App with Alternate'
                    : 'Open Web Tab with Alternate'}
              </CustomButton>
            </div>
          </div>
        </div>
      )}
      {/* Poster Lightbox Preview */}
      {lightboxPoster && (
        <div
          onClick={() => setLightboxPoster(null)}
          className="fixed inset-0 z-[120] bg-black/75 flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl max-w-2xl w-full p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-gray-900">{lightboxPoster.displayName}</h4>
                <p className="text-[11px] text-gray-500">
                  {lightboxPoster.courseName}
                  {lightboxPoster.category ? ` • ${lightboxPoster.category}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPoster(null)}
                className="text-gray-500 hover:text-gray-900 text-lg font-bold bg-transparent border-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <img
              src={lightboxPoster.objectUrl}
              alt={lightboxPoster.displayName}
              className="w-full max-h-[70vh] object-contain rounded-xl bg-gray-50"
            />
            {lightboxPoster.description && <p className="text-xs text-gray-600">{lightboxPoster.description}</p>}
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentWhatsAppMessagingModal;
