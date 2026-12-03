import axios from 'axios';
import { useAuthStore } from '../store/useAuthStore';

const BASE_URL = (import.meta as any).env?.VITE_API_URL || 'https://api.sprinkl.biz/api';

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: false,
});

// Attach Bearer token to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auto refresh access token on 401, then retry once
let isRefreshing = false;

interface FailedQueueItem {
  resolve: (token: string | null) => void;
  reject: (error: any) => void;
}

let failedQueue: FailedQueueItem[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    const isLoginRoute = originalRequest?.url?.includes('/auth/login');
    const isRefreshRoute = originalRequest?.url?.includes('/auth/refresh');

    if (error.response?.status === 401 && !originalRequest?._retry && !isLoginRoute && !isRefreshRoute) {
      if (isRefreshing) {
        return new Promise<string | null>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = 'Bearer ' + token;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const redirectToLogin = () => {
        useAuthStore.getState().logout();
        if (typeof window !== 'undefined') {
          const path = window.location.pathname;
          const isPublic = path === '/login' || path === '/signup' || path === '/' || path.startsWith('/g/');
          if (!isPublic && !window.location.search.includes('expired=true')) {
            const intended = `${window.location.pathname}${window.location.search}${window.location.hash}`;
            const params = new URLSearchParams({ expired: 'true' });
            if (intended.startsWith('/') && !intended.startsWith('//')) {
              params.set('link', intended);
            }
            window.location.href = `/login?${params.toString()}`;
          }
        }
      };

      const refreshToken = useAuthStore.getState().refreshToken;
      if (!refreshToken) {
        redirectToLogin();
        isRefreshing = false;
        return Promise.reject(error);
      }

      try {
        const res = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
        const { accessToken, refreshToken: newRefreshToken } = res.data;

        useAuthStore.getState().setTokens(accessToken, newRefreshToken);
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;

        processQueue(null, accessToken);
        return api(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        redirectToLogin();
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    if (error.response?.status === 403 && (error.response?.data?.code === 'EMAIL_NOT_VERIFIED' || error.response?.data?.emailVerified === false)) {
      if (!isLoginRoute && !originalRequest?.url?.includes('/auth/resend-verification')) {
        useAuthStore.getState().logout();
        if (typeof window !== 'undefined') {
          const path = window.location.pathname;
          if (path !== '/login' && path !== '/signup' && path !== '/verify-email') {
            window.location.href = '/login';
          }
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;
