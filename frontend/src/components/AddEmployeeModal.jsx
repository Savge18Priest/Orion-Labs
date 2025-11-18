import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, AlertCircle, RefreshCw, Download, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const AddEmployeeModal = ({ isOpen, onClose, employee, onSuccess }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    phone: '',
    role: 'attendant',
    branch: user?.branch || '',
    is_active: true,
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showCredentialModal, setShowCredentialModal] = useState(false);
  const [newEmployeeData, setNewEmployeeData] = useState(null);

  // Generate strong password function
  const generatePassword = () => {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const digits = '0123456789';
    const symbols = '!@#$%^&*()-_=+[]{}|;:,.<>?';
    const allChars = lowercase + uppercase + digits + symbols;
    
    // Ensure at least one character from each set
    let password = [
      lowercase[Math.floor(Math.random() * lowercase.length)],
      uppercase[Math.floor(Math.random() * uppercase.length)],
      digits[Math.floor(Math.random() * digits.length)],
      symbols[Math.floor(Math.random() * symbols.length)],
    ];
    
    // Fill remaining length with random characters
    for (let i = 4; i < 14; i++) {
      password.push(allChars[Math.floor(Math.random() * allChars.length)]);
    }
    
    // Shuffle the password array
    password = password.sort(() => Math.random() - 0.5);
    
    return password.join('');
  };

  // Fetch branches
  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const response = await fetch('http://127.0.0.1:8000/api/auth/branches/', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      if (!response.ok) throw new Error('Failed to fetch branches');
      const data = await response.json();
      // Handle both array and paginated response
      return Array.isArray(data) ? data : (data.results || []);
    },
    enabled: isOpen,
  });

  useEffect(() => {
    if (employee) {
      setFormData({
        email: employee.email || '',
        password: '', // Don't populate password for editing
        password_confirm: '',
        first_name: employee.first_name || '',
        last_name: employee.last_name || '',
        phone: employee.phone || '',
        role: employee.role || 'attendant',
        branch: employee.branch || user?.branch || '',
        is_active: employee.is_active ?? true,
      });
    } else {
      // Auto-generate password for new employees
      const autoPassword = generatePassword();
      setFormData({
        email: '',
        password: autoPassword,
        password_confirm: autoPassword,
        first_name: '',
        last_name: '',
        phone: '',
        role: 'attendant',
        branch: user?.branch || '',
        is_active: true,
      });
    }
    setErrors({});
    setShowCredentialModal(false);
    setNewEmployeeData(null);
  }, [employee, isOpen, user?.branch]);

  // Helper function to parse Django error responses
  const parseDjangoErrors = (errorData) => {
    const parsedErrors = {};
    
    if (!errorData || typeof errorData !== 'object') {
      return { general: 'An unexpected error occurred. Please try again.' };
    }

    // Handle Django validation errors
    Object.keys(errorData).forEach(field => {
      const errorValue = errorData[field];
      
      // If it's an array of errors
      if (Array.isArray(errorValue)) {
        // Extract error messages from Django ErrorDetail objects
        const messages = errorValue.map(err => {
          if (typeof err === 'object' && err.string) {
            return err.string; // Django ErrorDetail format
          }
          return String(err);
        });
        
        // Map to user-friendly messages
        const friendlyMessages = messages.map(msg => {
          const msgLower = msg.toLowerCase();
          if (msgLower.includes('already exists') || msgLower.includes('unique')) {
            if (field === 'email') return 'This email is already registered. Please use a different email address.';
            if (field === 'phone') return 'This phone number is already registered. Please use a different number.';
            return `This ${field} already exists. Please use a different value.`;
          }
          if (msgLower.includes('required') || msgLower.includes('blank')) {
            return `${field.charAt(0).toUpperCase() + field.slice(1)} is required.`;
          }
          if (msgLower.includes('invalid')) {
            return `Please enter a valid ${field}.`;
          }
          return msg; // Return original if no specific mapping
        });
        
        parsedErrors[field] = friendlyMessages.join(' ');
      } else if (typeof errorValue === 'string') {
        parsedErrors[field] = errorValue;
      } else if (typeof errorValue === 'object') {
        // Handle nested error objects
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
      
      // Don't send password if empty during edit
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
      
      // Show credential modal for new employees only
      if (!employee) {
        setNewEmployeeData({
          ...data,
          password: formData.password, // Store the password for download
          branch_name: branches.find(b => b.id === data.branch)?.name || 'N/A'
        });
        setShowCredentialModal(true);
      } else {
        onClose();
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
    
    // Validate required fields
    const newErrors = {};
    if (!formData.email) newErrors.email = 'Email is required';
    if (!employee && !formData.password) newErrors.password = 'Password is required';
    if (!employee && !formData.password_confirm) newErrors.password_confirm = 'Password confirmation is required';
    if (!employee && formData.password !== formData.password_confirm) {
      newErrors.password_confirm = 'Passwords do not match';
    }
    if (!formData.first_name) newErrors.first_name = 'First name is required';
    if (!formData.last_name) newErrors.last_name = 'Last name is required';
    if (!formData.phone) newErrors.phone = 'Phone is required';
    // Branch is optional - will default to owner's branch on backend

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // If no branch selected, don't send the field (backend will use owner's branch)
    const submitData = { ...formData };
    if (!submitData.branch) {
      delete submitData.branch;
    }

    createEmployeeMutation.mutate(submitData);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleRegeneratePassword = () => {
    const newPassword = generatePassword();
    setFormData(prev => ({
      ...prev,
      password: newPassword,
      password_confirm: newPassword
    }));
  };

  const handleDownloadCredentials = async () => {
    if (!newEmployeeData) return;

    const credentialText = `
=====================================
   EMPLOYEE LOGIN CREDENTIALS
=====================================

Hello ${newEmployeeData.first_name},

Welcome to HappyPharmacy! Below are your login credentials:

Username/Email: ${newEmployeeData.email}
Temporary Password: ${newEmployeeData.password}
Branch: ${newEmployeeData.branch_name}

Login URL: http://127.0.0.1:8000/login/

IMPORTANT SECURITY INSTRUCTIONS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚠️  This is a TEMPORARY password that expires in 7 days.
⚠️  You MUST change your password upon first login.
⚠️  Do NOT share your credentials with anyone.
⚠️  Keep this information secure and confidential.

FIRST LOGIN STEPS:
──────────────────
1. Go to the login URL above
2. Enter your email and temporary password
3. You will be prompted to create a new password
4. Choose a strong password (min. 8 characters)
5. Complete your profile setup if required

If you have any issues logging in, please contact your branch manager.

Generated on: ${new Date().toLocaleString()}

=====================================
    HappyPharmacy System
=====================================
    `.trim();

    // Create and download file
    const blob = new Blob([credentialText], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${newEmployeeData.first_name}_${newEmployeeData.last_name}_credentials.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    // Log credential download in audit log
    try {
      await fetch('http://127.0.0.1:8000/api/auth/audit-logs/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: JSON.stringify({
          action: 'download_credentials',
          table_name: 'users',
          record_id: newEmployeeData.id,
          details: {
            employee_name: `${newEmployeeData.first_name} ${newEmployeeData.last_name}`,
            employee_email: newEmployeeData.email,
            downloaded_at: new Date().toISOString(),
          }
        }),
      });
    } catch (error) {
      console.error('Failed to log credential download:', error);
      // Don't show error to user as download already succeeded
    }
  };

  const handleCloseCredentialModal = () => {
    setShowCredentialModal(false);
    setNewEmployeeData(null);
    onClose();
    if (onSuccess) {
      onSuccess('Employee created successfully');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200 sticky top-0 bg-white">
          <h2 className="text-xl font-bold text-gray-800">
            {employee ? 'Edit Employee' : 'Add New Employee'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6">
          {/* General Error Display */}
          {createEmployeeMutation.isError && Object.keys(errors).length > 0 && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start">
                <AlertCircle className="h-5 w-5 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium text-red-800 mb-2">
                    {errors.general 
                      ? errors.general 
                      : `Please correct the following error${Object.keys(errors).length > 1 ? 's' : ''}:`
                    }
                  </p>
                  {!errors.general && (
                    <ul className="space-y-1">
                      {Object.entries(errors).map(([key, value]) => (
                        <li key={key} className="text-sm text-red-700">
                          <span className="font-medium capitalize">
                            {key.replace(/_/g, ' ')}:
                          </span>{' '}
                          {value}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* First Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                First Name *
              </label>
              <input
                type="text"
                name="first_name"
                value={formData.first_name}
                onChange={handleChange}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.first_name ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="John"
              />
              {errors.first_name && (
                <p className="text-red-500 text-xs mt-1">{errors.first_name}</p>
              )}
            </div>

            {/* Last Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Last Name *
              </label>
              <input
                type="text"
                name="last_name"
                value={formData.last_name}
                onChange={handleChange}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.last_name ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Doe"
              />
              {errors.last_name && (
                <p className="text-red-500 text-xs mt-1">{errors.last_name}</p>
              )}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email *
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                disabled={!!employee}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.email ? 'border-red-500' : 'border-gray-300'
                } ${employee ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                placeholder="john@example.com"
              />
              {errors.email && (
                <p className="text-red-500 text-xs mt-1">
                  {Array.isArray(errors.email) ? errors.email.join(', ') : errors.email}
                </p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone *
              </label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.phone ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="0241234567"
              />
              {errors.phone && (
                <p className="text-red-500 text-xs mt-1">
                  {Array.isArray(errors.phone) ? errors.phone.join(', ') : errors.phone}
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password {!employee && '*'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  readOnly={!employee}
                  className={`w-full px-3 py-2 pr-20 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    errors.password ? 'border-red-500' : 'border-gray-300'
                  } ${!employee ? 'bg-gray-50' : ''}`}
                  placeholder={employee ? 'Leave blank to keep current password' : 'Auto-generated'}
                />
                {!employee && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1">
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="p-1 text-gray-500 hover:text-gray-700"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={handleRegeneratePassword}
                      className="p-1 text-blue-600 hover:text-blue-800"
                      title="Generate new password"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              {!employee && (
                <p className="text-xs text-gray-500 mt-1">
                  Auto-generated secure password. Click refresh to generate new one.
                </p>
              )}
              {errors.password && (
                <p className="text-red-500 text-xs mt-1">
                  {Array.isArray(errors.password) ? errors.password.join(', ') : errors.password}
                </p>
              )}
            </div>

            {/* Confirm Password - Hidden for new employees since auto-generated */}
            {!employee ? null : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  name="password_confirm"
                  value={formData.password_confirm}
                  onChange={handleChange}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    errors.password_confirm ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Confirm new password"
                />
                {errors.password_confirm && (
                  <p className="text-red-500 text-xs mt-1">
                    {Array.isArray(errors.password_confirm) ? errors.password_confirm.join(', ') : errors.password_confirm}
                  </p>
                )}
              </div>
            )}

            {/* Role */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Role *
              </label>
              <select
                name="role"
                value={formData.role}
                onChange={handleChange}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.role ? 'border-red-500' : 'border-gray-300'
                }`}
              >
                <option value="attendant">Attendant</option>
                <option value="cashier">Cashier</option>
                <option value="manager">Manager</option>
                <option value="owner">Owner</option>
              </select>
              {errors.role && (
                <p className="text-red-500 text-xs mt-1">{errors.role}</p>
              )}
            </div>

            {/* Branch */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Branch <span className="text-gray-500 text-xs">(Optional - defaults to your branch)</span>
              </label>
              <select
                name="branch"
                value={formData.branch}
                onChange={handleChange}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.branch ? 'border-red-500' : 'border-gray-300'
                }`}
              >
                <option value="">Use my branch (default)</option>
                {branches.map(branch => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
              {errors.branch && (
                <p className="text-red-500 text-xs mt-1">{errors.branch}</p>
              )}
            </div>

            {/* Active Status */}
            <div className="flex items-center">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  name="is_active"
                  checked={formData.is_active}
                  onChange={handleChange}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-gray-700">Active Employee</span>
              </label>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createEmployeeMutation.isPending}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:bg-blue-400 disabled:cursor-not-allowed"
            >
              {createEmployeeMutation.isPending
                ? (employee ? 'Updating...' : 'Creating...')
                : (employee ? 'Update Employee' : 'Create Employee')}
            </button>
          </div>
        </form>
      </div>

      {/* Credential Download Modal */}
      {showCredentialModal && newEmployeeData && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="bg-green-600 text-white p-4 rounded-t-lg sticky top-0 z-10">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Employee Created Successfully!
              </h2>
            </div>

            {/* Body */}
            <div className="p-4">
              <div className="bg-yellow-50 border-l-4 border-yellow-400 p-3 mb-3">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-yellow-700 font-semibold">
                      Save these credentials now!
                    </p>
                    <p className="text-xs text-yellow-600 mt-1">
                      You won't be able to see this password again.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200 space-y-2">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Employee Name</label>
                  <p className="text-base font-semibold text-gray-900">{newEmployeeData.first_name} {newEmployeeData.last_name}</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Email / Username</label>
                  <p className="text-sm font-mono text-gray-800 bg-white px-2 py-1 rounded border">{newEmployeeData.email}</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Temporary Password</label>
                  <p className="text-sm font-mono text-gray-800 bg-white px-2 py-1 rounded border font-bold">{newEmployeeData.password}</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Branch</label>
                  <p className="text-sm text-gray-800">{newEmployeeData.branch_name}</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Role</label>
                  <p className="text-sm text-gray-800 capitalize">{newEmployeeData.role}</p>
                </div>
              </div>

              <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-3">
                <h4 className="font-semibold text-blue-900 text-sm mb-1">📋 Next Steps:</h4>
                <ul className="text-xs text-blue-800 space-y-1 list-disc list-inside">
                  <li>Download credentials using button below</li>
                  <li>Securely share with the employee</li>
                  <li>Employee must change password on first login</li>
                  <li>Temporary password expires in 7 days</li>
                </ul>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-gray-50 px-4 py-3 rounded-b-lg flex justify-between items-center border-t sticky bottom-0 z-10">
              <button
                onClick={handleDownloadCredentials}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold text-sm"
              >
                <Download className="w-4 h-4" />
                Download Credentials
              </button>
              <button
                onClick={handleCloseCredentialModal}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition text-sm"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddEmployeeModal;
