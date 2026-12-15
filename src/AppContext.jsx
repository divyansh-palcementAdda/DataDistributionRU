import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { usePermissions } from './PermissionContext';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAddLeadModalOpen, setIsAddLeadModalOpen] = useState(false);
  const [editLeadData, setEditLeadData] = useState(null);
  const [leadRefreshTrigger, setLeadRefreshTrigger] = useState(0);
  const location = useLocation();
  const [currentPage, setCurrentPage] = useState(() => {
    // Initialize currentPage based on current URL path
    const path = location.pathname;
    if (path === '/callers-dashboard') return 'callers-dashboard';
    if (path === '/head-dashboard') return 'head-dashboard';
    if (path.startsWith('/settings/')) return path.substring(1);
    return path.replace('/', '') || 'dashboard';
  });
  const [isAccessDeniedModalOpen, setIsAccessDeniedModalOpen] = useState(false);
  const [isSettingsExpanded, setIsSettingsExpanded] = useState(false);

  const navigate = useNavigate();
  const { clearPermissions } = usePermissions();

  // Navigation guard: any page can register a callback that returns true to block navigation.
  // The callback receives no args and should call toast itself if needed.
  const navGuardRef = useRef(null);

  const setNavGuard = useCallback((guardFn) => {
    navGuardRef.current = guardFn;
  }, []);

  const clearNavGuard = useCallback(() => {
    navGuardRef.current = null;
  }, []);

  const toggleSidebar = () => setIsSidebarOpen((prev) => !prev);
  const toggleDarkMode = () => setIsDarkMode((prev) => !prev);
  const toggleSettingsExpanded = () => setIsSettingsExpanded((prev) => !prev);

useEffect(() => {
  const handleResize = () => {
    if (window.innerWidth >= 768) {
      setIsSidebarOpen(false);
    }
  };

  window.addEventListener("resize", handleResize);

  return () => {
    window.removeEventListener("resize", handleResize);
  };
}, []);

// Update currentPage when location changes
useEffect(() => {
  const path = location.pathname;
  const search = location.search;
  let newPage = 'dashboard';
  
  if (path === '/callers-dashboard') {
    newPage = 'callers-dashboard';
  } else if (path === '/head-dashboard') {
    newPage = 'head-dashboard';
  } else if (path.startsWith('/settings/')) {
    newPage = path.substring(1);
  } else if (path.startsWith('/lead-detail')) {
    newPage = 'leads';
  } else if (path.startsWith('/course-details')) {
    newPage = 'courses';
  } else if (path.startsWith('/course-types/')) {
    newPage = 'course-types';
  } else if (path === '/course-types') {
    newPage = 'course-types';
  } else if (path.startsWith('/lead-status-details')) {
    newPage = 'lead-status';
  } else if (path.startsWith('/grade-details')) {
    newPage = 'grades';
  } else if (path.startsWith('/board-details')) {
    newPage = 'boards';
  } else if (path.startsWith('/counselor-details') || path.startsWith('/user-details')) {
    newPage = 'counselors';
  } else if (path.startsWith('/department-details')) {
    newPage = 'department';
  } else if (path.startsWith('/program-details')) {
    newPage = 'programs';
  } else if (path.startsWith('/lead-source-details')) {
    newPage = 'lead-source';
  } else if (path === '/followups' && search.includes('assignedUserId=')) {
    newPage = 'my-followups';
  } else if (path === '/leads' && search.includes('assignedUserId=')) {
    newPage = 'my-leads';
  } else if (path.startsWith('/')) {
    newPage = path.replace('/', '') || 'dashboard';
  }
  
  setCurrentPage(newPage);
}, [location.pathname, location.search]);

// Auto-expand settings when on a settings page
useEffect(() => {
  if (currentPage.startsWith('settings/')) {
    setIsSettingsExpanded(true);
  }
}, [currentPage]);

  
  const openAddLeadModal = (leadData = null) => {
    setEditLeadData(leadData);
    setIsAddLeadModalOpen(true);
  };
  
  const closeAddLeadModal = () => {
    setIsAddLeadModalOpen(false);
    setEditLeadData(null);
  };

  const triggerLeadRefresh = () => {
    setLeadRefreshTrigger((prev) => prev + 1);
  };

  const openAccessDeniedModal = () => {
    setIsAccessDeniedModalOpen(true);
  };

  const closeAccessDeniedModal = () => {
    setIsAccessDeniedModalOpen(false);
  };

  const handleAccessDeniedBackToDashboard = () => {
    setIsAccessDeniedModalOpen(false);
    const userRole = localStorage.getItem('userRole');
    if (userRole === 'COUNSELOR' || userRole === 'COUNSELOR') {
      navTo('callers-dashboard');
    } else if (userRole === 'HEAD' || userRole === 'HOD') {
      navTo('head-dashboard');
    } else {
      navTo('dashboard');
    }
  };

  const navTo = (page, params = {}) => {
    // Check navigation guard (e.g. LeadDetail requires action before leaving)
    if (navGuardRef.current && navGuardRef.current(page, params)) {
      return false; // guard blocked navigation and showed its own toast/modal
    }
    setCurrentPage(page);
    setIsSidebarOpen(false);
    // Navigate to the route path. Assumes page names match routes.
    if (page.startsWith('settings/')) {
      navigate(`/settings/${page.replace('settings/', '')}`, { state: params });
    } else if (page === 'callers-dashboard') {
      navigate('/callers-dashboard', { state: params });
    } else if (page === 'head-dashboard') {
      navigate('/head-dashboard', { state: params });
    } else if (page === 'lead-detail' && params.id) {
      navigate(`/lead-detail/${params.id}`, { state: params });
    } else {
      navigate(`/${page}`, { state: params });
    }
    return true;
  };

  const logout = () => {
    localStorage.clear();
    clearPermissions();
    navigate('/');
  };

  const showToast = (msg, type = 'success') => {
    if (type === 'success') {
      toast.success(msg);
    } else if (type === 'error') {
      toast.error(msg);
    } else if (type === 'info') {
      toast.info(msg);
    } else if (type === 'warning') {
      toast.warning(msg);
    } else {
      toast(msg);
    }
  };

  return (
    <AppContext.Provider
      value={{
        isDarkMode,
        toggleDarkMode,
        isSidebarOpen,
        toggleSidebar,
        isAddLeadModalOpen,
        openAddLeadModal,
        closeAddLeadModal,
        editLeadData,
        currentPage,
        navTo,
        showToast,
        logout,
        isAccessDeniedModalOpen,
        openAccessDeniedModal,
        closeAccessDeniedModal,
        handleAccessDeniedBackToDashboard,
        isSettingsExpanded,
        toggleSettingsExpanded,
        leadRefreshTrigger,
        triggerLeadRefresh,
        setNavGuard,
        clearNavGuard,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within AppProvider');
  }
  return context;
};
