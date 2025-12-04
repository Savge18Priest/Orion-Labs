import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  X, 
  AlertCircle, 
  RefreshCw, 
  Eye, 
  EyeOff,
  User,
  Mail,
  Phone,
  Lock,
  Briefcase,
  Building2,
  UserCheck,
  Users
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const AddEmployeeModal = ({ isOpen, onClose, employee, onSuccess }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    password_confirm: '',
    first_name: '',
    last_name: '',
    phone: '',
    role: 'attendant',
    branch: '',
    is_active: true,
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);

  // Generate default password: pharmacy_name@year (e.g., HappyPharmacy@2025)
  const generateDefaultPassword = () => {
    const pharmacyName = user?.pharmacy_name || user?.branch_name || 'Pharmacy';
    // Remove spaces and special characters, keep alphanumeric
    const cleanName = pharmacyName.replace(/[^a-zA-Z0-9]/g, '');
    const currentYear = new Date().getFullYear();
    return `${cleanName}@${currentYear}`;
  };

  useEffect(() => {
    if (employee) {
      setFormData({
        email: employee.email || '',
        password: '',
        password_confirm: '',
        first_name: employee.first_name || '',
        last_name: employee.last_name || '',
        phone: employee.phone || '',
        role: employee.role || 'attendant',
        branch: employee.branch_name || '',
        is_active: employee.is_active ?? true,
      });
    } else {
      const defaultPassword = generateDefaultPassword();
      setFormData({
        email: '',
        password: defaultPassword,
        password_confirm: defaultPassword,
        first_name: '',
        last_name: '',
        phone: '',
        role: 'attendant',
        branch: '',
        is_active: true,
      });
    }
    setErrors({});
  }, [employee, isOpen]);

  // Helper function to parse Django error responses
  const parseDjangoErrors = (errorData) => {
    const parsedErrors = {};
    
    if (!errorData || typeof errorData !== 'object') {
      return { general: 'An unexpected error occurred. Please try again.' };
    }

    Object.keys(errorData).forEach(field => {
      const errorValue = errorData[field];
      
      if (Array.isArray(errorValue)) {
        const messages = errorValue.map(err => {
          if (typeof err === 'object' && err.string) {
            return err.string;
          }
          return String(err);
        });
        
        const friendlyMessages = messages.map(msg => {
          const msgLower = msg.toLowerCase();
          if (msgLower.includes('already exists') || msgLower.includes('unique')) {
            if (field === 'email') return 'This email is already registered.';
            if (field === 'phone') return 'This phone number is already registered.';
            return `This ${field} already exists.`;
          }
          if (msgLower.includes('required') || msgLower.includes('blank')) {
            return `${field.charAt(0).toUpperCase() + field.slice(1)} is required.`;
          }
          if (msgLower.includes('invalid')) {
            return `Please enter a valid ${field}.`;
          }
          return msg;
        });
        
        parsedErrors[field] = friendlyMessages.join(' ');
      } else if (typeof errorValue === 'string') {
        parsedErrors[field] = errorValue;
      } else if (typeof errorValue === 'object') {
        parsedErrors[field] = JSON.stringify(errorValue);
      }
    });

    return Object.keys(parsedErrors).length > 0 
      ? parsedErrors 
      : { general: 'An error occurred. Please check your input and try again.' };
  };

  const createEmployeeMutation = useMutation({
    mutationFn: async (data) => {
      const url = employee
        ? `http://127.0.0.1:8000/api/auth/users/${employee.id}/`
        : 'http://127.0.0.1:8000/api/auth/users/';
      
      const method = employee ? 'PATCH' : 'POST';
      
      const payload = { ...data };
      if (employee && !payload.password) {
        delete payload.password;
        delete payload.password_confirm;
      }

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        throw error;
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(['employees']);
      onClose();
      
      if (!employee) {
        if (onSuccess) {
          onSuccess(`Employee created successfully! Login credentials have been sent to ${data.email}`);
        }
      } else {
        if (onSuccess) {
          onSuccess('Employee updated successfully');
        }
      }
    },
    onError: (error) => {
      const parsedErrors = parseDjangoErrors(error);
      setErrors(parsedErrors);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const newErrors = {};
    if (!formData.email) newErrors.email = 'Email is required';
    if (!employee && !formData.password) newErrors.password = 'Password is required';
    if (!employee && formData.password !== formData.password_confirm) {
      newErrors.password_confirm = 'Passwords do not match';
    }
    if (!formData.first_name) newErrors.first_name = 'First name is required';
    if (!formData.last_name) newErrors.last_name = 'Last name is required';
    if (!formData.phone) newErrors.phone = 'Phone is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    createEmployeeMutation.mutate(formData);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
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
      {/* Dark semi-transparent backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal Content */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 border-b border-gray-100 bg-gradient-to-r from-primary-600 to-primary-700 flex-shrink-0">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">
                {employee ? 'Edit Employee' : 'Add New Employee'}
              </h2>
              <p className="text-blue-100 text-sm">
                {employee ? 'Update employee information' : 'Enter details for the new staff member'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-8 overflow-y-auto flex-1">
          {/* General Error Display */}
          {createEmployeeMutation.isError && Object.keys(errors).length > 0 && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium text-red-800 mb-1">
                    {errors.general || 'Please correct the errors below'}
                  </p>
                  {!errors.general && (
                    <ul className="space-y-1">
                      {Object.entries(errors).map(([key, value]) => (
                        <li key={key} className="text-sm text-red-700">
                          <span className="font-medium capitalize">{key.replace(/_/g, ' ')}:</span> {value}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Two Column Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* First Name */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                First Name <span className="text-red-500">*</span>
              </label>
              <div className={`flex items-center border-2 rounded-xl transition-colors ${
                errors.first_name 
                  ? 'border-red-300 bg-red-50' 
                  : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
              }`}>
                <span className="pl-4 pr-4 text-gray-400">
                  <User className="h-5 w-5" />
                </span>
                <input
                  type="text"
                  name="first_name"
                  value={formData.first_name}
                  onChange={handleChange}
                  className="flex-1 py-3 pr-4 bg-transparent focus:outline-none"
                  placeholder="Enter first name"
                />
              </div>
              {errors.first_name && (
                <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.first_name}
                </p>
              )}
            </div>

            {/* Last Name */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Last Name <span className="text-red-500">*</span>
              </label>
              <div className={`flex items-center border-2 rounded-xl transition-colors ${
                errors.last_name 
                  ? 'border-red-300 bg-red-50' 
                  : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
              }`}>
                <span className="pl-4 pr-4 text-gray-400">
                  <User className="h-5 w-5" />
                </span>
                <input
                  type="text"
                  name="last_name"
                  value={formData.last_name}
                  onChange={handleChange}
                  className="flex-1 py-3 pr-4 bg-transparent focus:outline-none"
                  placeholder="Enter last name"
                />
              </div>
              {errors.last_name && (
                <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.last_name}
                </p>
              )}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Email Address <span className="text-red-500">*</span>
              </label>
              <div className={`flex items-center border-2 rounded-xl transition-colors ${
                errors.email 
                  ? 'border-red-300 bg-red-50' 
                  : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
              } ${employee ? 'opacity-60' : ''}`}>
                <span className="pl-4 pr-4 text-gray-400">
                  <Mail className="h-5 w-5" />
                </span>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  disabled={!!employee}
                  className={`flex-1 py-3 pr-4 bg-transparent focus:outline-none ${employee ? 'cursor-not-allowed' : ''}`}
                  placeholder="employee@pharmacy.com"
                />
              </div>
              {errors.email && (
                <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.email}
                </p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Phone Number <span className="text-red-500">*</span>
              </label>
              <div className={`flex items-center border-2 rounded-xl transition-colors ${
                errors.phone 
                  ? 'border-red-300 bg-red-50' 
                  : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
              }`}>
                <span className="pl-4 pr-4 text-gray-400">
                  <Phone className="h-5 w-5" />
                </span>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="flex-1 py-3 pr-4 bg-transparent focus:outline-none"
                  placeholder="0241234567"
                />
              </div>
              {errors.phone && (
                <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.phone}
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Default Password {!employee && <span className="text-red-500">*</span>}
              </label>
              <div className={`flex items-center border-2 rounded-xl transition-colors ${
                errors.password 
                  ? 'border-red-300 bg-red-50' 
                  : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
              }`}>
                <span className="pl-4 pr-4 text-gray-400">
                  <Lock className="h-5 w-5" />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  readOnly={!employee}
                  className="flex-1 py-3 bg-transparent focus:outline-none"
                  placeholder={employee ? 'Leave blank to keep current' : 'Default password'}
                />
                <div className="flex items-center gap-1 pr-3">
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              {!employee && (
                <p className="text-gray-500 text-xs mt-1.5">
                  Default password for new employees. They will be prompted to change it on first login.
                </p>
              )}
              {errors.password && (
                <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.password}
                </p>
              )}
            </div>

            {/* Role */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Role <span className="text-red-500">*</span>
              </label>
              <div className={`flex items-center border-2 rounded-xl transition-colors ${
                errors.role 
                  ? 'border-red-300 bg-red-50' 
                  : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
              }`}>
                <span className="pl-4 pr-4 text-gray-400">
                  <Briefcase className="h-5 w-5" />
                </span>
                <select
                  name="role"
                  value={formData.role}
                  onChange={handleChange}
                  className="flex-1 py-3 pr-10 bg-transparent focus:outline-none appearance-none cursor-pointer"
                >
                  <option value="attendant">Attendant</option>
                  <option value="cashier">Cashier</option>
                  <option value="manager">Manager</option>
                </select>
                <span className="pr-4 text-gray-400">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </span>
              </div>
              {errors.role && (
                <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.role}
                </p>
              )}
            </div>

            {/* Branch Name */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Branch Name <span className="text-gray-400 font-normal">(Optional)</span>
              </label>
              <div className={`flex items-center border-2 rounded-xl transition-colors ${
                errors.branch 
                  ? 'border-red-300 bg-red-50' 
                  : 'border-gray-200 bg-gray-50 focus-within:border-primary-500 focus-within:bg-white'
              }`}>
                <span className="pl-4 pr-4 text-gray-400">
                  <Building2 className="h-5 w-5" />
                </span>
                <input
                  type="text"
                  name="branch"
                  value={formData.branch}
                  onChange={handleChange}
                  className="flex-1 py-3 pr-4 bg-transparent focus:outline-none"
                  placeholder={user?.branch_name || 'Main Branch'}
                />
              </div>
              <p className="text-gray-500 text-xs mt-1.5">
                Leave empty to use your current branch. New branches are auto-created.
              </p>
              {errors.branch && (
                <p className="text-red-500 text-sm mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.branch}
                </p>
              )}
            </div>

            {/* Active Employee Checkbox */}
            <div className="flex items-center">
              <label className="relative flex items-center cursor-pointer group">
                <input
                  type="checkbox"
                  name="is_active"
                  checked={formData.is_active}
                  onChange={handleChange}
                  className="sr-only peer"
                />
                <div className="w-6 h-6 border-2 border-gray-300 rounded-lg peer-checked:border-primary-500 peer-checked:bg-primary-500 transition-all flex items-center justify-center">
                  {formData.is_active && (
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <div className="ml-3 flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-gray-400" />
                  <span className="text-sm font-medium text-gray-700">Active Employee</span>
                </div>
              </label>
            </div>
          </div>
          </div>

          {/* Form Actions - Fixed Footer */}
          <div className="flex items-center justify-end gap-4 px-8 py-6 border-t border-gray-100 bg-gray-50 flex-shrink-0 rounded-b-2xl">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 border-2 border-gray-200 bg-white rounded-xl text-gray-700 font-medium hover:bg-gray-100 hover:border-gray-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createEmployeeMutation.isPending}
              className="px-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 transition-colors disabled:bg-primary-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-primary-500/30 whitespace-nowrap min-w-[160px]"
            >
              {createEmployeeMutation.isPending ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin flex-shrink-0" />
                  <span>{employee ? 'Updating...' : 'Creating...'}</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-4 h-4 flex-shrink-0" />
                  <span>{employee ? 'Update Employee' : 'Create Employee'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddEmployeeModal;
