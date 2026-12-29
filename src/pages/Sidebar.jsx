import React, { useState, useEffect } from 'react';
import { useAppContext } from '../AppContext';
import { usePermissions } from '../PermissionContext';

const BRAND_LOGO = 'https://ru-website-bucket.s3.ap-south-1.amazonaws.com/images/svg/logoblack.svg';
const BRAND_NAME = 'Data Distribute System';
const BRAND_SUBTITLE = 'Education Lead Management';

const Sidebar = () => {
  const { currentPage, navTo, isSidebarOpen, toggleSidebar, isSettingsExpanded, toggleSettingsExpanded } = useAppContext();
  const { hasPermission } = usePermissions();

  // Get user role to determine which dashboard to show in sidebar
  const userRole = localStorage.getItem('userRole');

  // Get current user ID for "My Leads" and "My Follow-up" filtering
  const userInfo = JSON.parse(localStorage.getItem('userInfo') || '{}');
  const currentUserId = userInfo?.id || userInfo?.userId;

  // Track actual sidebar item that was clicked for active state
  const [activeSidebarItem, setActiveSidebarItem] = useState(currentPage);

  // Update active sidebar item when currentPage changes
  useEffect(() => {
    setActiveSidebarItem(currentPage);
  }, [currentPage]);

  // Update dashboard navigation based on user role
  const getDashboardId = () => {
    if (userRole === 'COUNSELOR') {
      return 'callers-dashboard';
    } else if (userRole === 'HOD') {
      return 'head-dashboard';
    }
    return 'dashboard'; // Default for ADMIN
  };

  const dashboardId = getDashboardId();

  const navItems = [

    { id: dashboardId, label: 'Dashboard', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>' },
    { id: 'leads', label: 'Leads', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="1.8"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>' },
    { id: 'followups', label: 'Follow-up', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="1.8"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01"/></svg>' },
    ...(userRole === 'HOD' ? [
      { id: 'my-leads', label: 'My Leads', navigateTo: 'my-leads', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="1.8"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>' },
      { id: 'my-followups', label: 'My Follow-up', navigateTo: 'my-followups', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="1.8"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01"/></svg>' }
    ] : []),
    { id: 'course-types', label: 'Category', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" stroke-width="1.8"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>' },
    { id: 'lead-source', label: 'Data Source', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="1.8"><path d="M12 2v20M2 12h20"/></svg>' },
    { id: 'boards', label: 'Specialization', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#06B6D4" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>' },
    { id: 'streams', label: 'Streams', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="1.8"><path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>' },
    { id: 'grades', label: 'Grads Data', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#F97316" stroke-width="1.8"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>' },
    { id: 'counselors', label: 'Counselor', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#EC4899" stroke-width="1.8"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/><path d="M16 3h.01M8 3h.01"/></svg>' },
    { id: 'department', label: 'Department', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="1.8"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M8 10h.01M16 10h.01M8 14h.01M16 14h.01"/></svg>' },
    { id: 'data-center', label: 'Data Center', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#0EA5E9" stroke-width="1.8"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>' },
    { id: 'data-segregation', label: 'Data Segregation', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#14B8A6" stroke-width="1.8"><path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>' },
    { id: 'programs', label: 'Programs', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#A855F7" stroke-width="1.8"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>' },
    { id: 'courses', label: 'Course', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#84CC16" stroke-width="1.8"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>' },
    { id: 'lead-status', label: 'Lead Status', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#F43F5E" stroke-width="1.8"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>' },
    { id: 'reports', label: 'Reports', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="1.8"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>' },
  ];

  const configNavItems = [
    // { id: 'reports', label: 'Reports', icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>' },
  ];

  const settingsItem = {
    id: 'settings',
    label: 'Settings',
    icon: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/></svg>',
    hasSubmenu: true
  };

  const settingsSubmenuItems = [
    { id: 'settings/user-management', label: 'User Management' },
    { id: 'settings/notifications', label: 'Notifications' },
    { id: 'settings/crm-config', label: 'CRM Config' },
    { id: 'settings/allocation-rules', label: 'Allocation Rules & Logs' },
    { id: 'settings/course-whatsapp', label: 'Course WhatsApp Messages' },
    { id: 'settings/roles-permissions', label: 'Roles & Permissions' },
    { id: 'settings/email-settings', label: 'Email Settings & Logs' }
  ];

  // Define permission mappings for sidebar items
  const itemPermissions = {
    'leads': 'LEAD_READ',
    'followups': 'FOLLOWUP_VIEW',
    'my-leads': 'LEAD_READ',
    'my-followups': 'FOLLOWUP_VIEW',
    'course-types': 'COURSE_TYPE_VIEW',
    'lead-source': 'LEADSOURCE_READ',
    'boards': 'BOARD_VIEW',
    'streams': 'STREAM_VIEW',
    'grades': 'GRADE_VIEW',
    'counselors': 'DEPARTMENT_COUNSELLOR_VIEW',
    'department': 'DEPARTMENT_VIEW',
    'data-segregation': 'DATA_SEGREGATION_VIEW',
    'programs': 'PROGRAM_VIEW',
    'courses': 'COURSE_VIEW',
    'lead-status': 'LEAD_STATUS_VIEW',
    'reports': 'DASHBOARD_VIEW_ALL',
    'settings/user-management': 'SETTINGS_USER_MANAGEMENT',
    'settings/notifications': 'SETTINGS_NOTIFICATIONS',
    'settings/crm-config': 'SETTINGS_PROJECT_CONFIGURATION',
    'settings/roles-permissions': 'SETTINGS_ROLES_AND_PERMISSIONS',
    'settings/course-whatsapp': 'COURSE_WHATSAPP_MESSAGE_VIEW',
    'settings/email-settings': 'EMAIL_LOG_VIEW'
  };

  // Check if user has permission to view a specific item
  const canViewItem = (itemId) => {
    if (itemId === 'settings/allocation-rules') {
      return hasPermission('LEAD_ALLOCATION_RULE_VIEW')
        || hasPermission('LEAD_ALLOCATION_LOG_VIEW')
        || hasPermission('LEAD_ALLOCATION_CONFIGURATION_VIEW');
    }
    if (itemId === 'data-segregation') {
      return hasPermission('DATA_SEGREGATION_VIEW') || hasPermission('DATA_SEGREGATION_FULL_FLOW_VIEW');
    }
    if (itemId === 'data-center') {
      return [
        'DATA_CENTER_DASHBOARD_VIEW',
        'DATA_CENTER_VIEW_COLLECTION_STATS',
        'DATA_CENTER_VIEW_VALIDATION_STATS',
        'DATA_CENTER_VIEW_COMMUNITY_STATS',
        'DATA_CENTER_VIEW_ALL',
        'DATA_CENTER_VIEW_COLLECTED',
        'DATA_CENTER_CREATE_COLLECTED',
        'DATA_CENTER_BULK_UPLOAD',
        'DATA_CENTER_VIEW_VALIDATION_QUEUE',
        'DATA_CENTER_VIEW_COMMUNITY',
        'DATA_CENTER_TRANSFER_TO_LEADS',
        'DATA_CENTER_MANAGE_STAGE_CONFIG',
        'DATA_CENTER_MANAGE_FIELD_PERMISSIONS',
        'DATA_CENTER_MANAGE_CONFIGURATION',
        'DATA_CENTER_VIEW_AUDIT',
      ].some((perm) => hasPermission(perm));
    }
    if (itemId === 'reports') {
      return hasPermission('REPORT_VIEW') || hasPermission('REPORT_SELF_VIEW') || hasPermission('REPORT_DEPARTMENT_VIEW') || hasPermission('DASHBOARD_VIEW');
    }
    const requiredPermission = itemPermissions[itemId];
    if (!requiredPermission) return true; // If no permission defined, show by default
    return hasPermission(requiredPermission);
  };

  // Filter nav items based on permissions
  const filteredNavItems = navItems.filter(item => canViewItem(item.id));

  // Filter config nav items based on permissions
  const filteredConfigNavItems = configNavItems.filter(item => canViewItem(item.id));

  // Filter settings submenu items based on permissions
  const filteredSettingsSubmenuItems = settingsSubmenuItems.filter(item => canViewItem(item.id));

  // Check if settings should be shown (if any submenu item is visible)
  const shouldShowSettings = filteredSettingsSubmenuItems.length > 0;

  return (
    <>

      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={toggleSidebar}
        />
      )}
      <nav className={`sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <img
            src={BRAND_LOGO}
            alt={`${BRAND_NAME} logo`}
            className="sidebar-logo-img"
          />
          {/* <div>
          <div className="logo-text">{BRAND_NAME}</div>
          <div className="logo-sub">{BRAND_SUBTITLE}</div>
        </div> */}
        </div>
        <div className="sidebar-section">
          <div className="sidebar-label">Main</div>
          {filteredNavItems.map(item => (
            <div
              key={item.id}
              className={`nav-item ${activeSidebarItem === item.id ? 'active' : ''}`}
              onClick={() => {
                let targetPage = item.navigateTo || item.id;
                if (item.id === 'my-leads') {
                  // My Leads → /leads?assignedUserId=<currentUserId>
                  targetPage = `leads?assignedUserId=${currentUserId}`;
                } else if (item.id === 'my-followups') {
                  // My Follow-ups → /followups?assignedUserId=<currentUserId>
                  targetPage = `followups?assignedUserId=${currentUserId}`;
                } else if (item.id === 'leads') {
                  // All Leads → /leads (no query param)
                  targetPage = 'leads';
                } else if (item.id === 'followups') {
                  // All Follow-ups → /followups (no query param)
                  targetPage = 'followups';
                }
                if (navTo(targetPage) !== false) {
                  setActiveSidebarItem(item.id);
                }
              }}
              dangerouslySetInnerHTML={{ __html: item.icon + item.label + (item.badge ? `<span class="nav-badge">${item.badge}</span>` : '') }}
            >
            </div>
          ))}
        </div>
        {(filteredConfigNavItems.length > 0 || shouldShowSettings) && (
          <div className="sidebar-section">
            <div className="sidebar-label">Config</div>
            {filteredConfigNavItems.map(item => (
              <div
                key={item.id}
                className={`nav-item ${currentPage === item.id ? 'active' : ''}`}
                onClick={() => navTo(item.id)}
                dangerouslySetInnerHTML={{ __html: item.icon + item.label }}
              >
              </div>
            ))}

            {/* Settings with submenu - only show if user has access to any settings submenu item */}
            {shouldShowSettings && (
              <>
                <div
                  className={`nav-item ${currentPage === 'settings' || currentPage.startsWith('settings/') ? 'active' : ''}`}
                  aria-expanded={isSettingsExpanded}
                  onClick={() => {
                    toggleSettingsExpanded();
                  }}
                >
                  <span dangerouslySetInnerHTML={{ __html: settingsItem.icon }} />
                  <span>{settingsItem.label}</span>
                  <svg className="submenu-arrow" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2">
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </div>

                {/* Settings Submenu */}
                {isSettingsExpanded && (
                  <div className="submenu">
                    {filteredSettingsSubmenuItems.map(subItem => (
                      <div
                        key={subItem.id}
                        className={`submenu-item ${currentPage === subItem.id ? 'active' : ''}`}
                        onClick={() => navTo(subItem.id)}
                      >
                        {subItem.label}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </nav>
    </>
  );
};

export default Sidebar;
