import axiosInstance from "../../axiosInstance/axios";
import ApiRoutes from "../../apiRoutes/allApiRoutes";

const unwrap = (response) => response?.data?.data ?? response?.data;

export const getAllocationRules = async (params = {}) => {
  try {
    const response = await axiosInstance.get(ApiRoutes.AllocationRules.list, { params });
    return unwrap(response);
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const createAllocationRule = async (payload) => {
  try {
    const response = await axiosInstance.post(ApiRoutes.AllocationRules.create, payload);
    return unwrap(response);
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const updateAllocationRule = async (id, payload) => {
  try {
    const url = ApiRoutes.AllocationRules.update.replace("{id}", id);
    const response = await axiosInstance.put(url, payload);
    return unwrap(response);
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const toggleAllocationRule = async (id, enabled) => {
  try {
    const url = ApiRoutes.AllocationRules.toggle.replace("{id}", id);
    const response = await axiosInstance.patch(url, null, { params: { enabled } });
    return unwrap(response);
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const deleteAllocationRule = async (id) => {
  try {
    const url = ApiRoutes.AllocationRules.delete.replace("{id}", id);
    const response = await axiosInstance.delete(url);
    return unwrap(response);
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getAllocationAttemptLogs = async (params = {}) => {
  try {
    const response = await axiosInstance.get(ApiRoutes.AllocationRules.logs, { params });
    return unwrap(response);
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const exportAllocationAttemptLogsCsv = async (params = {}) => {
  try {
    const response = await axiosInstance.get(ApiRoutes.AllocationRules.exportLogs, {
      params,
      responseType: "blob",
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getAllocationEngineConfig = async () => {
  try {
    const response = await axiosInstance.get(ApiRoutes.AllocationRules.configuration);
    return unwrap(response);
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const updateAllocationEngineConfig = async (payload) => {
  try {
    const response = await axiosInstance.put(ApiRoutes.AllocationRules.configuration, payload);
    return unwrap(response);
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getSynchronizedRuleFilterOptions = async ({
  programIds = [],
  courseIds = [],
  courseTypeIds = [],
  boardIds = [],
  streamIds = [],
} = {}) => {
  try {
    const params = {};
    if (Array.isArray(programIds) && programIds.length > 0) params.programIds = programIds.join(",");
    if (Array.isArray(courseIds) && courseIds.length > 0) params.courseIds = courseIds.join(",");
    if (Array.isArray(courseTypeIds) && courseTypeIds.length > 0) params.courseTypeIds = courseTypeIds.join(",");
    if (Array.isArray(boardIds) && boardIds.length > 0) params.boardIds = boardIds.join(",");
    if (Array.isArray(streamIds) && streamIds.length > 0) params.streamIds = streamIds.join(",");

    const response = await axiosInstance.get(ApiRoutes.AllocationRules.filterOptions, { params });
    return unwrap(response);
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const fetchAllocationMasterDropdowns = async () => {
  const [programsRes, coursesRes, sourcesRes, gradesRes, courseTypesRes, boardsRes, streamsRes, departmentsRes, usersRes] =
    await Promise.allSettled([
      axiosInstance.get(ApiRoutes.Dropdowns.programs),
      axiosInstance.get(ApiRoutes.Dropdowns.courses),
      axiosInstance.get(ApiRoutes.Dropdowns.leadSources),
      axiosInstance.get(ApiRoutes.Dropdowns.grades),
      axiosInstance.get(ApiRoutes.Dropdowns.courseTypes),
      axiosInstance.get(ApiRoutes.Dropdowns.boards),
      axiosInstance.get(ApiRoutes.Dropdowns.streams),
      axiosInstance.get(ApiRoutes.Dropdowns.departments),
      axiosInstance.get(ApiRoutes.Dropdowns.users),
    ]);

  const safeList = (settled) =>
    settled.status === "fulfilled" && Array.isArray(unwrap(settled.value))
      ? unwrap(settled.value)
      : [];

  return {
    programs: safeList(programsRes),
    courses: safeList(coursesRes),
    leadSources: safeList(sourcesRes),
    grades: safeList(gradesRes),
    courseTypes: safeList(courseTypesRes),
    boards: safeList(boardsRes),
    streams: safeList(streamsRes),
    departments: safeList(departmentsRes),
    users: safeList(usersRes),
  };
};
