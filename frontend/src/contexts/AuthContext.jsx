import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';
import syncService from '../services/syncService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mustChangePassword, setMustChangePassword] = useState(false);

  useEffect(() => {
    // Check if user is logged in
    const storedUser = localStorage.getItem('user');
    const accessToken = localStorage.getItem('access_token');
    
    if (storedUser && accessToken) {
      const userData = JSON.parse(storedUser);
      setUser(userData);
      setMustChangePassword(userData.must_change_password || false);
      // Start sync service
      syncService.start();
    }
    
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const response = await authAPI.login(email, password);
      const { access, refresh, user: userData } = response.data;
      
      // Store tokens and user data
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      localStorage.setItem('user', JSON.stringify(userData));
      
      setUser(userData);
      setMustChangePassword(userData.must_change_password || false);
      
      // Start sync service after login
      syncService.start();
      
      return { success: true, mustChangePassword: userData.must_change_password || false };
    } catch (error) {
      const message = error.response?.data?.detail || 'Login failed';
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        await authAPI.logout(refreshToken);
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Clear storage
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');
      
      // Stop sync service
      syncService.stop();
      
      setUser(null);
    }
  };

  const updateUser = (updates) => {
    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    const updatedUser = { ...storedUser, ...updates };
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
    // Update mustChangePassword state if it's included in updates
    if ('must_change_password' in updates) {
      setMustChangePassword(updates.must_change_password);
    }
  };

  const clearMustChangePassword = () => {
    setMustChangePassword(false);
    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    storedUser.must_change_password = false;
    localStorage.setItem('user', JSON.stringify(storedUser));
    setUser(storedUser);
  };

  const refreshUser = async () => {
    try {
      const response = await authAPI.getCurrentUser();
      const userData = response.data;
      localStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
      setMustChangePassword(userData.must_change_password || false);
      return userData;
    } catch (error) {
      console.error('Failed to refresh user data:', error);
      return null;
    }
  };

  const value = {
    user,
    login,
    logout,
    updateUser,
    refreshUser,
    clearMustChangePassword,
    loading,
    mustChangePassword,
    isAuthenticated: !!user,
    isOwner: user?.role === 'owner',
    isAttendant: user?.role === 'attendant',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
