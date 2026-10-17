import axios from "axios";
import { getToken, removeToken } from "./authSession";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.merchem.com/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  timeout: 10000,
});

// Request Interceptor: Attach bearer token and enforce daily fresh login
api.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const isAuthEndpoint = config.url?.includes("/auth/login");
      const token = getToken();

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      } else if (!isAuthEndpoint && !window.location.pathname.startsWith("/login")) {
        // Daily session expired or not authenticated
        removeToken();
        window.location.href = "/login?expired=daily";
        return Promise.reject(new Error("Session expired. Daily fresh login required."));
      }
    }

    // Let Axios & browser generate proper multipart/form-data boundary for FormData
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
      delete config.headers["content-type"];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Global Error Handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== "undefined") {
        removeToken();
        if (!window.location.pathname.startsWith("/login")) {
          window.location.href = "/login?expired=daily";
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;