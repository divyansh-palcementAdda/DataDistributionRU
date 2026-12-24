import axiosInstance from "../../axiosInstance/axios";
import ApiRoutes from "../../apiRoutes/allApiRoutes";

export const getCrmConfig = async () => {
  try {
    const response = await axiosInstance.get(ApiRoutes.Settings.crmConfig);
    return response.data?.data ?? response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const updateCrmConfig = async (data) => {
  try {
    const response = await axiosInstance.put(ApiRoutes.Settings.crmConfig, data);
    return response.data?.data ?? response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};
