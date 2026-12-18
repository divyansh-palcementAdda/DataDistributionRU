import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useNotifications } from "../../context/NotificationContext";

const ToastItem = ({ toastItem, onDismiss, onNavigateAndMarkRead }) => {
  const { id, notification, duration } = toastItem;
  const [progress, setProgress] = useState(100);
  const [isPaused, setIsPaused] = useState(false);
  const [isEntered, setIsEntered] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const remainingTimeRef = useRef(duration);
  const startTimeRef = useRef(Date.now());
  const animationFrameRef = useRef(null);
  const closingRef = useRef(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setIsEntered(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const triggerDismiss = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsExiting(true);
    setTimeout(() => {
      onDismiss(id);
    }, 280);
  }, [id, onDismiss]);

  useEffect(() => {
    startTimeRef.current = Date.now();

    const updateProgress = () => {
      if (!isPaused && !closingRef.current) {
        const elapsed = Date.now() - startTimeRef.current;
        const currentRemaining = Math.max(0, remainingTimeRef.current - elapsed);
        const percent = (currentRemaining / duration) * 100;
        setProgress(percent);

        if (currentRemaining <= 0) {
          triggerDismiss();
          return;
        }
      }
      animationFrameRef.current = requestAnimationFrame(updateProgress);
    };

    animationFrameRef.current = requestAnimationFrame(updateProgress);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [duration, isPaused, triggerDismiss]);

  const handleMouseEnter = () => {
    setIsPaused(true);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    const elapsed = Date.now() - startTimeRef.current;
    remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed);
  };

  const handleMouseLeave = () => {
    startTimeRef.current = Date.now();
    setIsPaused(false);
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case "FOLLOW_UP_REMINDER":
        return (
          <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </span>
        );
      case "NEW_LEAD_ASSIGNED":
        return (
          <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
              <line x1="20" y1="8" x2="20" y2="14" />
              <line x1="23" y1="11" x2="17" y2="11" />
            </svg>
          </span>
        );
      case "LEAD_REASSIGNED":
        return (
          <span className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17 1l4 4-4 4" />
              <path d="M3 11V9a4 4 0 014-4h14" />
              <path d="M7 23l-4-4 4-4" />
              <path d="M21 13v2a4 4 0 01-4 4H3" />
            </svg>
          </span>
        );
      case "ADMIN_ANNOUNCEMENT":
        return (
          <span className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 01-3.46 0" />
            </svg>
          </span>
        );
      case "TEST":
        return (
          <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </span>
        );
      default:
        return (
          <span className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" />
            </svg>
          </span>
        );
    }
  };

  const getTypeLabel = (type) => {
    switch (type) {
      case "ADMIN_ANNOUNCEMENT":
        return "Admin Announcement";
      case "SYSTEM":
        return "System Alert";
      case "FOLLOW_UP_REMINDER":
        return "Follow-up Reminder";
      case "NEW_LEAD_ASSIGNED":
        return "New Lead Assigned";
      case "LEAD_REASSIGNED":
        return "Lead Reassigned";
      case "TEST":
        return "Test Notification";
      default:
        return "Notification";
    }
  };

  const getPriorityTheme = (priority) => {
    switch (priority) {
      case "URGENT":
        return {
          headerGradient: "from-red-500 via-rose-500 to-orange-500",
          orbA: "from-red-400/35 to-rose-300/20",
          orbB: "from-orange-300/25 to-pink-400/20",
          ring: "ring-1 ring-red-400/30",
          badge: "bg-red-500/10 text-red-700 border border-red-300/50 backdrop-blur-sm",
          dot: "bg-red-500",
          progress: "bg-gradient-to-r from-red-500 via-rose-500 to-orange-400",
          button:
            "bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white shadow-lg shadow-red-500/25",
        };
      case "HIGH":
        return {
          headerGradient: "from-amber-400 via-orange-500 to-amber-500",
          orbA: "from-amber-400/35 to-orange-300/20",
          orbB: "from-yellow-300/25 to-orange-400/20",
          ring: "ring-1 ring-amber-400/30",
          badge: "bg-amber-500/10 text-amber-800 border border-amber-300/50 backdrop-blur-sm",
          dot: "bg-amber-500",
          progress: "bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-400",
          button:
            "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-lg shadow-amber-500/25",
        };
      default:
        return {
          headerGradient: "from-blue-500 via-indigo-500 to-violet-500",
          orbA: "from-blue-400/30 to-indigo-300/20",
          orbB: "from-violet-400/25 to-cyan-300/20",
          ring: "ring-1 ring-blue-400/25",
          badge: "bg-blue-500/10 text-blue-700 border border-blue-300/50 backdrop-blur-sm",
          dot: "bg-blue-500",
          progress: "bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500",
          button:
            "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg shadow-blue-500/25",
        };
    }
  };

  const theme = getPriorityTheme(notification.priority);
  const showState = isEntered && !isExiting;

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={(e) => e.stopPropagation()}
      className={`pointer-events-auto relative w-full rounded-3xl overflow-hidden bg-white/75 backdrop-blur-2xl border border-white/70 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] transform-gpu ${
        theme.ring
      } ${
        showState
          ? "opacity-100 scale-100 translate-y-0"
          : "opacity-0 scale-95 translate-y-4"
      }`}
      style={{
        boxShadow:
          "0 28px 65px -15px rgba(15, 23, 42, 0.35), 0 0 0 1px rgba(255, 255, 255, 0.55) inset",
      }}
    >
      {/* Decorative Ambient Glass Orbs */}
      <div
        className={`pointer-events-none absolute -top-16 -left-16 w-48 h-48 rounded-full bg-gradient-to-br ${theme.orbA} blur-3xl transition-transform duration-700`}
      />
      <div
        className={`pointer-events-none absolute -bottom-16 -right-12 w-52 h-52 rounded-full bg-gradient-to-tl ${theme.orbB} blur-3xl transition-transform duration-700`}
      />

      {/* Top Accent Gradient Bar */}
      <div className={`relative z-10 h-1.5 w-full bg-gradient-to-r ${theme.headerGradient}`} />

      {/* Header Strip */}
      <div className="relative z-10 px-6 pt-5 pb-3.5 flex items-start justify-between gap-4 border-b border-white/50">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="scale-110 shrink-0 rounded-xl ring-4 ring-white/70 shadow-sm transition-transform duration-300 hover:scale-115">
            {getTypeIcon(notification.type)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {getTypeLabel(notification.type)}
              </span>
              {notification.priority && (
                <span
                  className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wide ${theme.badge}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${theme.dot} ${
                      notification.priority === "URGENT" ? "animate-ping" : "animate-pulse"
                    }`}
                  />
                  {notification.priority}
                </span>
              )}
              <span className="text-[11px] text-slate-400 font-medium">• Just now</span>
            </div>

            <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1 leading-snug break-words">
              {notification.title}
            </h3>
          </div>
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerDismiss();
          }}
          className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white/70 active:scale-90 transition-all duration-200 shrink-0 cursor-pointer"
          aria-label="Dismiss notification"
          title="Dismiss"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Message Body */}
      <div className="relative z-10 px-6 py-4">
        <div className="p-4 rounded-2xl bg-white/60 backdrop-blur-md border border-white/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]">
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">
            {notification.message}
          </p>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="relative z-10 px-6 pb-4 pt-1 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium">
          <span
            className={`inline-block w-2 h-2 rounded-full transition-colors duration-300 ${
              isPaused ? "bg-amber-400" : "bg-emerald-400 animate-pulse"
            }`}
          />
          <span>{isPaused ? "Timer paused while reading" : "Auto-dismissing"}</span>
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerDismiss();
            }}
            className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white/70 hover:bg-white border border-slate-200/70 rounded-xl shadow-sm active:scale-[0.97] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
          >
            Dismiss
          </button>

          <button
            type="button"
            onClick={() => onNavigateAndMarkRead(notification)}
            className={`px-4.5 py-2 text-xs font-semibold rounded-xl active:scale-[0.97] hover:-translate-y-0.5 transition-all duration-200 inline-flex items-center gap-1.5 cursor-pointer ${theme.button}`}
          >
            {notification.navigationUrl ? (
              <>
                <span>Open Details</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </>
            ) : (
              <span>Mark as Read</span>
            )}
          </button>
        </div>
      </div>

      {/* Progress countdown bar */}
      <div className="relative z-10 w-full bg-slate-200/50 h-1.5 overflow-hidden">
        <div
          className={`h-full transition-[width] duration-100 ease-linear ${theme.progress}`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};

const NotificationToastContainer = () => {
  const { toasts, dismissToast, markAsRead } = useNotifications();
  const navigate = useNavigate();

  const handleNavigateAndMarkRead = (notification) => {
    if (!notification) return;
    if (!notification.read) {
      markAsRead(notification.id);
    }
    dismissToast(notification.id);
    if (notification.navigationUrl) {
      navigate(notification.navigationUrl);
    }
  };

  if (!toasts || toasts.length === 0) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-md transition-opacity duration-300 animate-fadeIn"
      onClick={() => {
        if (toasts[0]) dismissToast(toasts[0].id);
      }}
    >
      <div className="w-full max-w-xl flex flex-col gap-3 max-h-[90vh] overflow-y-auto">
        {toasts.map((toastItem) => (
          <ToastItem
            key={toastItem.id}
            toastItem={toastItem}
            onDismiss={dismissToast}
            onNavigateAndMarkRead={handleNavigateAndMarkRead}
          />
        ))}
      </div>
    </div>
  );
};

export default NotificationToastContainer;

