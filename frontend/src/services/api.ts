import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('session_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const authApi = {
  getSessionData: async (sessionId: string) => {
    const response = await api.get('/auth/session', {
      headers: { 'X-Session-ID': sessionId },
    });
    return response.data;
  },
  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
  logout: async () => {
    const response = await api.post('/auth/logout');
    return response.data;
  },
};

// Profile
export const profileApi = {
  update: async (data: any) => {
    const response = await api.put('/profile', data);
    return response.data;
  },
  completeOnboarding: async (data: any) => {
    const response = await api.post('/profile/complete-onboarding', data);
    return response.data;
  },
};

// Body Scan
export const bodyScanApi = {
  aiScan: async (imageBase64: string, weightKg: number) => {
    const response = await api.post('/body-scan/ai', {
      image_base64: imageBase64,
      weight_kg: weightKg,
    });
    return response.data;
  },
  navyScan: async (data: any) => {
    const response = await api.post('/body-scan/navy', data);
    return response.data;
  },
  getAll: async () => {
    const response = await api.get('/body-scans');
    return response.data;
  },
  getLatest: async () => {
    const response = await api.get('/body-scans/latest');
    return response.data;
  },
};

// Workouts
export const workoutApi = {
  create: async (data: any) => {
    const response = await api.post('/workouts', data);
    return response.data;
  },
  getAll: async () => {
    const response = await api.get('/workouts');
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/workouts/${id}`);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.put(`/workouts/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/workouts/${id}`);
    return response.data;
  },
};

// Nutrition
export const nutritionApi = {
  createMeal: async (data: any) => {
    const response = await api.post('/meals', data);
    return response.data;
  },
  getMeals: async (date?: string) => {
    const response = await api.get('/meals', { params: { date } });
    return response.data;
  },
  getSummary: async (date: string) => {
    const response = await api.get('/nutrition/summary', { params: { date } });
    return response.data;
  },
  deleteMeal: async (id: string) => {
    const response = await api.delete(`/meals/${id}`);
    return response.data;
  },
};

// Coach
export const coachApi = {
  chat: async (message: string) => {
    const response = await api.post('/coach/chat', { message });
    return response.data;
  },
  getHistory: async () => {
    const response = await api.get('/coach/history');
    return response.data;
  },
  clearHistory: async () => {
    const response = await api.delete('/coach/history');
    return response.data;
  },
};

// Saved Plans
export const plansApi = {
  save: async (data: { title: string; plan_type: string; content: string; source_message_id?: string }) => {
    const response = await api.post('/plans', data);
    return response.data;
  },
  getAll: async () => {
    const response = await api.get('/plans');
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/plans/${id}`);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/plans/${id}`);
    return response.data;
  },
};

// Stats
export const statsApi = {
  getOverview: async () => {
    const response = await api.get('/stats/overview');
    return response.data;
  },
  getWeeklyVolume: async () => {
    const response = await api.get('/stats/weekly-volume');
    return response.data;
  },
};

// Dev
export const devApi = {
  seedDemoData: async () => {
    const response = await api.post('/seed-demo-data');
    return response.data;
  },
  resetData: async () => {
    const response = await api.delete('/reset-data');
    return response.data;
  },
};

export default api;
