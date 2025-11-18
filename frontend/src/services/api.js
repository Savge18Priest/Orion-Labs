import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Create axios instance
const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If error is 401 and we haven't retried yet
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
          const response = await axios.post(`${API_URL}/api/auth/refresh/`, {
            refresh: refreshToken,
          });

          const { access } = response.data;
          localStorage.setItem('access_token', access);

          // Retry original request with new token
          originalRequest.headers.Authorization = `Bearer ${access}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, logout user
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (email, password) =>
    api.post('/auth/login/', { email, password }),
  
  logout: (refreshToken) =>
    api.post('/auth/logout/', { refresh: refreshToken }),
  
  refresh: (refreshToken) =>
    api.post('/auth/refresh/', { refresh: refreshToken }),
  
  getCurrentUser: () =>
    api.get('/auth/users/me/'),
  
  changePassword: (oldPassword, newPassword) =>
    api.post('/auth/change-password/', { old_password: oldPassword, new_password: newPassword }),
};

// Products API
export const productsAPI = {
  list: (params) => api.get('/products/', { params }),
  
  withStock: (params) => api.get('/products/with_stock/', { params }),
  
  get: (id) => api.get(`/products/${id}/`),
  
  create: (data) => api.post('/products/', data),
  
  batchCreate: (data) => api.post('/products/batch_create/', data),
  
  lowStock: () => api.get('/products/stock-levels/low/'),
};

// Sales API
export const salesAPI = {
  create: (data) => api.post('/sales/', data),
  
  list: (params) => api.get('/sales/', { params }),
  
  todayTotal: () => api.get('/sales/today_total/'),
  
  recent: () => api.get('/sales/recent/'),
  
  void: (id) => api.delete(`/sales/${id}/`),
  
  getMySales: (params) => api.get('/sales/my_sales/', { params }),
  
  exportMySales: (params) => api.get('/sales/export_my_sales/', { 
    params,
    responseType: 'blob'
  }),
};

// Stock API
export const stockAPI = {
  list: (params) => api.get('/products/stock-levels/', { params }),
  
  lowStock: () => api.get('/products/stock-levels/low/'),
  
  create: (data) => api.post('/products/stock-levels/', data),
  
  updateQuantity: (id, data) =>
    api.post(`/products/stock-levels/${id}/update_quantity/`, data),
  
  batchRestock: (data) => api.post('/products/stock-levels/batch_restock/', data),
};

// Dashboard API
export const dashboardAPI = {
  today: () => api.get('/dashboard/today/'),
  
  week: () => api.get('/dashboard/week/'),
  
  branch: (branchId) => api.get(`/dashboard/branch/${branchId}/`),
  
  summary: ({ period }) => {
    if (period === 'today') {
      return api.get('/dashboard/today/');
    }
    return api.get('/dashboard/week/');
  },
};

// Sync API
export const syncAPI = {
  syncSales: (sales) => api.post('/sync/', { sales }),
};

// Attendance API
export const attendanceAPI = {
  list: (params) => api.get('/auth/attendance/', { params }),
  
  today: () => api.get('/auth/attendance/today/'),
  
  get: (id) => api.get(`/auth/attendance/${id}/`),
};

export default api;
