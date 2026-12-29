import { createContext, useContext, useState, useEffect } from 'react';
import { getRolePermissions } from './Services/role/roleService';
import axiosInstance from './axiosInstance/axios';
import ApiRoutes from './apiRoutes/allApiRoutes';

const PermissionContext = createContext(null);

const mergeDataCenterEffectivePermissions = (basePermissions, dcEffectivePermissions) => {
  if (!Array.isArray(dcEffectivePermissions)) {
    return basePermissions;
  }
  const nonDc = (basePermissions || []).filter(
    (perm) => !perm.startsWith('DATA_CENTER_') && !perm.startsWith('DC_FIELD_')
  );
  return Array.from(new Set([...nonDc, ...dcEffectivePermissions]));
};

export const PermissionProvider = ({ children }) => {
  const [permissions, setPermissions] = useState([]);
  const [permissionsLoading, setPermissionsLoading] = useState(true);

  const fetchEffectiveWithDataCenter = async (roleId) => {
    const permissionsResponse = await getRolePermissions(roleId);
    let permissionNames = [];
    if (permissionsResponse && permissionsResponse.status === 200) {
      const permissionsData = permissionsResponse.data.data || permissionsResponse.data;
      if (Array.isArray(permissionsData)) {
        permissionNames = permissionsData.map(perm => perm.name);
      }
    }
    try {
      const dcRes = await axiosInstance.get(ApiRoutes.DataCenter.myAccess);
      const dcEffective = dcRes?.data?.data?.effectivePermissions;
      if (Array.isArray(dcEffective)) {
        permissionNames = mergeDataCenterEffectivePermissions(permissionNames, dcEffective);
      }
    } catch {
      // Non-fatal if Data Center access endpoint is unavailable or user is logging out
    }
    return permissionNames;
  };

  // Fetch permissions on page load
  useEffect(() => {
    const fetchPermissionsOnLoad = async () => {
      try {
        // Check if user is logged in by checking for user role
        const userRole = localStorage.getItem('userRole');
        if (userRole) {
          // Try to get role ID from multiple sources
          let roleId = localStorage.getItem('roleId');
          
          if (!roleId) {
            // Fallback to userInfo
            const userInfo = localStorage.getItem('userInfo');
            if (userInfo) {
              const parsedUserInfo = JSON.parse(userInfo);
              roleId = parsedUserInfo.role?.id;
            }
          }
          
          if (roleId) {
            const mergedPermissions = await fetchEffectiveWithDataCenter(roleId);
            setPermissions(mergedPermissions);
          }
        }
      } catch (err) {
        console.error("Failed to fetch permissions on page load:", err);
      } finally {
        setPermissionsLoading(false);
      }
    };

    fetchPermissionsOnLoad();
  }, []);

  // Set permissions (called after login)
  const setPermissionsData = (permissionsData) => {
    const permissionNames = permissionsData.map(perm => perm.name);
    setPermissions(permissionNames);
    axiosInstance.get(ApiRoutes.DataCenter.myAccess)
      .then((dcRes) => {
        const dcEffective = dcRes?.data?.data?.effectivePermissions;
        if (Array.isArray(dcEffective)) {
          setPermissions((prev) => mergeDataCenterEffectivePermissions(prev, dcEffective));
        }
      })
      .catch(() => {});
  };

  // Clear permissions (called after logout)
  const clearPermissions = () => {
    setPermissions([]);
  };

  // Check if user has a specific permission
  const hasPermission = (permissionName) => {
    return permissions.includes(permissionName);
  };

  // Check read access for a resource
  const canRead = (resource) => {
    const readPermission = `${resource}_READ`;
    return hasPermission(readPermission);
  };

  // Check create access for a resource
  const canCreate = (resource) => {
    const createPermission = `${resource}_CREATE`;
    return hasPermission(createPermission);
  };

  // Check update access for a resource
  const canUpdate = (resource) => {
    const updatePermission = `${resource}_UPDATE`;
    return hasPermission(updatePermission);
  };

  // Check delete access for a resource
  const canDelete = (resource) => {
    const deletePermission = `${resource}_DELETE`;
    return hasPermission(deletePermission);
  };

  // Refresh permissions on demand
  const refreshPermissions = async () => {
    try {
      const userRole = localStorage.getItem('userRole');
      if (userRole) {
        let roleId = localStorage.getItem('roleId');
        if (!roleId) {
          const userInfo = localStorage.getItem('userInfo');
          if (userInfo) {
            const parsedUserInfo = JSON.parse(userInfo);
            roleId = parsedUserInfo.role?.id;
          }
        }
        if (roleId) {
          const mergedPermissions = await fetchEffectiveWithDataCenter(roleId);
          setPermissions(mergedPermissions);
          return mergedPermissions;
        }
      }
    } catch (err) {
      console.error("Failed to refresh permissions:", err);
    }
  };

  const value = {
    permissions,
    permissionsLoading,
    setPermissionsData,
    clearPermissions,
    refreshPermissions,
    hasPermission,
    canRead,
    canCreate,
    canUpdate,
    canDelete,
  };

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  );
};

export const usePermissions = () => {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error('usePermissions must be used within PermissionProvider');
  }
  return context;
};

export default PermissionContext;