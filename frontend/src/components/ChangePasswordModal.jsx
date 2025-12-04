import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { 
  Lock, 
  Eye, 
  EyeOff, 
  AlertCircle, 
  Shield,
  CheckCircle,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const ChangePasswordModal = ({ isOpen, onSuccess }) => {
  const { user, clearMustChangePassword } = useAuth();
  const [formData, setFormData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [errors, setErrors] = useState({});
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const changePasswordMutation = useMutation({
    mutationFn: async (data) => {
      const response = await fetch('http://127.0.0.1:8000/api/auth/change-password/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw error;
      }
      return response.json();
    },
    onSuccess: () => {
      clearMustChangePassword();
      if (onSuccess) {
        onSuccess('Password changed successfully!');
      }
    },
    onError: (error) => {
      if (error.old_password) {
        setErrors({ current_password: 'Current password is incorrect' });
      } else if (error.new_password) {
        setErrors({ new_password: error.new_password.join(' ') });
      } else if (error.detail) {
        setErrors({ general: error.detail });
      } else {
        setErrors({ general: 'Failed to change password. Please try again.' });
      }
    },
  });

  const validatePassword = (password) => {
    const issues = [];
    if (password.length < 8) issues.push('At least 8 characters');
    if (!/[A-Z]/.test(password)) issues.push('One uppercase letter');
    if (!/[a-z]/.test(password)) issues.push('One lowercase letter');
    if (!/[0-9]/.test(password)) issues.push('One number');
    return issues;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const newErrors = {};
    
    if (!formData.current_password) {
      newErrors.current_password = 'Current password is required';
    }
    
    if (!formData.new_password) {
      newErrors.new_password = 'New password is required';
    } else {
      const passwordIssues = validatePassword(formData.new_password);
      if (passwordIssues.length > 0) {
        newErrors.new_password = `Password must have: ${passwordIssues.join(', ')}`;
      }
    }
    
    if (!formData.confirm_password) {
      newErrors.confirm_password = 'Please confirm your new password';
    } else if (formData.new_password !== formData.confirm_password) {
      newErrors.confirm_password = 'Passwords do not match';
    }
    
    if (formData.current_password === formData.new_password) {
      newErrors.new_password = 'New password must be different from current password';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    changePasswordMutation.mutate({
      old_password: formData.current_password,
      new_password: formData.new_password,
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Dark backdrop - not clickable to close since this is required */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      
      {/* Modal Content */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="px-8 py-6 bg-gradient-to-r from-amber-500 to-orange-500">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <Shield className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">
                Change Your Password
              </h2>
              <p className="text-amber-100 text-sm">
                For security, please set a new password
              </p>
            </div>
          </div>
        </div>

        {/* Info Banner */}
        <div className="mx-8 mt-6 p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-amber-800 font-medium">
                Welcome, {user?.first_name}!
              </p>
              <p className="text-sm text-amber-700 mt-1">
                You're using a default password. Please create a secure personal password to continue using the system.
              </p>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-8 pt-6">
          {/* General Error Display */}
          {errors.general && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-600" />
                <p className="text-sm text-red-800">{errors.general}</p>
              </div>
            </div>
          )}

          {/* Current Password */}
          <div className="mb-4">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Current Password <span className="text-red-500">*</span>
            </label>
            <div className={`flex items-center border-2 rounded-xl transition-colors ${
              errors.current_password 
                ? 'border-red-300 bg-red-50' 
                : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
            }`}>
              <span className="pl-4 pr-4 text-gray-400">
                <Lock className="h-5 w-5" />
              </span>
              <input
                type={showCurrentPassword ? 'text' : 'password'}
                name="current_password"
                value={formData.current_password}
                onChange={handleChange}
                className="flex-1 py-3 bg-transparent focus:outline-none"
                placeholder="Enter your current password"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                className="pr-4 text-gray-400 hover:text-gray-600"
              >
                {showCurrentPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.current_password && (
              <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                {errors.current_password}
              </p>
            )}
          </div>

          {/* New Password */}
          <div className="mb-4">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              New Password <span className="text-red-500">*</span>
            </label>
            <div className={`flex items-center border-2 rounded-xl transition-colors ${
              errors.new_password 
                ? 'border-red-300 bg-red-50' 
                : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
            }`}>
              <span className="pl-4 pr-4 text-gray-400">
                <Lock className="h-5 w-5" />
              </span>
              <input
                type={showNewPassword ? 'text' : 'password'}
                name="new_password"
                value={formData.new_password}
                onChange={handleChange}
                className="flex-1 py-3 bg-transparent focus:outline-none"
                placeholder="Create a strong password"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="pr-4 text-gray-400 hover:text-gray-600"
              >
                {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.new_password && (
              <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                {errors.new_password}
              </p>
            )}
            <p className="text-gray-500 text-xs mt-1.5">
              Must be at least 8 characters with uppercase, lowercase, and numbers.
            </p>
          </div>

          {/* Confirm Password */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Confirm New Password <span className="text-red-500">*</span>
            </label>
            <div className={`flex items-center border-2 rounded-xl transition-colors ${
              errors.confirm_password 
                ? 'border-red-300 bg-red-50' 
                : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
            }`}>
              <span className="pl-4 pr-4 text-gray-400">
                <Lock className="h-5 w-5" />
              </span>
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirm_password"
                value={formData.confirm_password}
                onChange={handleChange}
                className="flex-1 py-3 bg-transparent focus:outline-none"
                placeholder="Re-enter your new password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="pr-4 text-gray-400 hover:text-gray-600"
              >
                {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.confirm_password && (
              <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                {errors.confirm_password}
              </p>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={changePasswordMutation.isPending}
            className="w-full py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 transition-colors disabled:bg-primary-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {changePasswordMutation.isPending ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>Changing Password...</span>
              </>
            ) : (
              <>
                <CheckCircle className="w-5 h-5" />
                <span>Set New Password</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChangePasswordModal;
