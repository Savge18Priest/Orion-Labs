import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Store, 
  MapPin, 
  Phone, 
  Save, 
  CheckCircle, 
  AlertCircle, 
  Lock, 
  Eye, 
  EyeOff, 
  Key,
  Shield,
  Building2,
  User,
  Settings,
  Sparkles,
  ChevronRight,
  Info
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';

// Password Strength Indicator Component
const PasswordStrengthIndicator = ({ password }) => {
  const strength = useMemo(() => {
    if (!password) return { score: 0, label: '', color: 'bg-gray-200' };
    
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;
    
    const levels = [
      { score: 0, label: '', color: 'bg-gray-200' },
      { score: 1, label: 'Very Weak', color: 'bg-red-500' },
      { score: 2, label: 'Weak', color: 'bg-orange-500' },
      { score: 3, label: 'Fair', color: 'bg-yellow-500' },
      { score: 4, label: 'Strong', color: 'bg-green-500' },
      { score: 5, label: 'Very Strong', color: 'bg-emerald-500' },
    ];
    
    return levels[score] || levels[0];
  }, [password]);

  if (!password) return null;

  return (
    <div className="mt-2">
      <div className="flex gap-1 mb-1">
        {[1, 2, 3, 4, 5].map((level) => (
          <div
            key={level}
            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
              level <= strength.score ? strength.color : 'bg-gray-200'
            }`}
          />
        ))}
      </div>
      <p className={`text-xs font-medium ${
        strength.score <= 2 ? 'text-red-600' : 
        strength.score <= 3 ? 'text-yellow-600' : 'text-green-600'
      }`}>
        {strength.label}
      </p>
    </div>
  );
};

// Section Card Component
const SectionCard = ({ icon: Icon, title, subtitle, children, gradient = 'from-primary-500 to-primary-600', iconBg = 'bg-primary-100', iconColor = 'text-primary-600' }) => (
  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow duration-300">
    <div className={`bg-gradient-to-r ${gradient} px-6 py-4`}>
      <div className="flex items-center gap-4">
        <div className={`p-3 ${iconBg} rounded-xl`}>
          <Icon className={`h-6 w-6 ${iconColor}`} />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <p className="text-sm text-white/80">{subtitle}</p>
        </div>
      </div>
    </div>
    <div className="p-6">
      {children}
    </div>
  </div>
);

// Input Field Component
const InputField = ({ icon: Icon, label, hint, error, ...props }) => (
  <div className="space-y-2">
    <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
      {Icon && <Icon className="h-4 w-4 text-gray-400" />}
      {label}
    </label>
    <div className="relative group">
      <input
        {...props}
        className={`w-full px-4 py-3 bg-gray-50 border-2 rounded-xl transition-all duration-200
          ${error 
            ? 'border-red-300 focus:border-red-500 focus:ring-4 focus:ring-red-100' 
            : 'border-gray-200 focus:border-primary-500 focus:ring-4 focus:ring-primary-100'
          }
          focus:bg-white focus:outline-none
          placeholder:text-gray-400`}
      />
    </div>
    {hint && !error && <p className="text-xs text-gray-500 flex items-center gap-1"><Info className="h-3 w-3" />{hint}</p>}
    {error && <p className="text-xs text-red-600 flex items-center gap-1"><AlertCircle className="h-3 w-3" />{error}</p>}
  </div>
);

// Password Input Field Component
const PasswordField = ({ icon: Icon, label, hint, showPassword, onToggleShow, strengthIndicator, ...props }) => (
  <div className="space-y-2">
    <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
      {Icon && <Icon className="h-4 w-4 text-gray-400" />}
      {label}
    </label>
    <div className="relative">
      <input
        type={showPassword ? 'text' : 'password'}
        {...props}
        className="w-full px-4 py-3 pr-12 bg-gray-50 border-2 border-gray-200 rounded-xl transition-all duration-200
          focus:border-primary-500 focus:ring-4 focus:ring-primary-100 focus:bg-white focus:outline-none
          placeholder:text-gray-400"
      />
      <button
        type="button"
        onClick={onToggleShow}
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
      >
        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
    {strengthIndicator}
    {hint && <p className="text-xs text-gray-500 flex items-center gap-1"><Info className="h-3 w-3" />{hint}</p>}
  </div>
);

// Alert Component
const Alert = ({ type, message, onClose }) => {
  if (!message) return null;
  
  const styles = {
    success: {
      bg: 'bg-gradient-to-r from-green-50 to-emerald-50',
      border: 'border-green-200',
      text: 'text-green-800',
      icon: CheckCircle,
      iconColor: 'text-green-500'
    },
    error: {
      bg: 'bg-gradient-to-r from-red-50 to-rose-50',
      border: 'border-red-200',
      text: 'text-red-800',
      icon: AlertCircle,
      iconColor: 'text-red-500'
    }
  };
  
  const style = styles[type] || styles.error;
  const IconComponent = style.icon;
  
  return (
    <div className={`${style.bg} ${style.border} border rounded-xl p-4 flex items-center gap-3 animate-fade-in`}>
      <div className={`p-1 rounded-full ${style.bg}`}>
        <IconComponent className={`h-5 w-5 ${style.iconColor}`} />
      </div>
      <p className={`flex-1 text-sm font-medium ${style.text}`}>{message}</p>
    </div>
  );
};

const SettingsPage = () => {
  const { user, updateUser, clearMustChangePassword, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('pharmacy');
  const [message, setMessage] = useState(null);
  const [formData, setFormData] = useState({
    pharmacy_name: '',
    name: '',
    location: '',
    phone: '',
  });
  
  // Password change state
  const [passwordMessage, setPasswordMessage] = useState(null);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    old_password: '',
    new_password: '',
    confirm_password: '',
  });

  // Refresh user data on mount to ensure we have latest data (including correct branch UUID)
  useEffect(() => {
    refreshUser().then(() => {
      // Invalidate branch query to refetch with updated user data
      queryClient.invalidateQueries({ queryKey: ['branch'] });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run only once on mount

  // Fetch branch details
  const { data: branch, isLoading } = useQuery({
    queryKey: ['branch', user?.branch, user?.id],
    queryFn: async () => {
      if (user?.branch) {
        const response = await fetch(`http://127.0.0.1:8000/api/auth/branches/${user.branch}/`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          },
        });
        if (!response.ok) throw new Error('Failed to fetch branch');
        const data = await response.json();
        setFormData({
          pharmacy_name: data.pharmacy_name || '',
          name: data.name || '',
          location: data.location || '',
          phone: data.phone || '',
        });
        return data;
      }
      
      // If user is owner but doesn't have branch set, fetch their branches
      if (user?.role === 'owner') {
        const response = await fetch('http://127.0.0.1:8000/api/auth/branches/', {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          },
        });
        if (!response.ok) throw new Error('Failed to fetch branches');
        const branchesData = await response.json();
        // Handle paginated response
        const branches = Array.isArray(branchesData) ? branchesData : (branchesData.results || []);
        
        if (branches.length > 0) {
          const ownedBranch = branches[0];
          setFormData({
            pharmacy_name: ownedBranch.pharmacy_name || '',
            name: ownedBranch.name || '',
            location: ownedBranch.location || '',
            phone: ownedBranch.phone || '',
          });
          updateUser({ branch: ownedBranch.id });
          return ownedBranch;
        }
      }
      
      // Default values for new pharmacy setup
      setFormData({
        pharmacy_name: `${user?.first_name || 'My'} Pharmacy`,
        name: 'Main Branch',
        location: '',
        phone: user?.phone || '',
      });
      return null;
    },
    enabled: !!user,
  });

  // Update or create branch mutation
  const updateBranchMutation = useMutation({
    mutationFn: async (data) => {
      const url = user.branch 
        ? `http://127.0.0.1:8000/api/auth/branches/${user.branch}/`
        : 'http://127.0.0.1:8000/api/auth/branches/';
      
      const method = user.branch ? 'PATCH' : 'POST';
      const payload = user.branch ? data : { ...data, owner: user.id };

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
      queryClient.invalidateQueries(['branch']);
      
      if (!user.branch && data.id) {
        updateUser({ 
          branch: data.id, 
          pharmacy_name: data.pharmacy_name,
          branch_name: data.name 
        });
        window.location.reload();
      } else if (data.name) {
        updateUser({ 
          pharmacy_name: data.pharmacy_name,
          branch_name: data.name 
        });
        setMessage({ type: 'success', text: 'Pharmacy details updated successfully!' });
        setTimeout(() => setMessage(null), 4000);
      }
    },
    onError: (error) => {
      setMessage({ 
        type: 'error', 
        text: `Failed to save: ${JSON.stringify(error)}` 
      });
      setTimeout(() => setMessage(null), 5000);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!formData.pharmacy_name || !formData.name || !formData.location || !formData.phone) {
      setMessage({ type: 'error', text: 'All fields are required' });
      setTimeout(() => setMessage(null), 3000);
      return;
    }

    updateBranchMutation.mutate(formData);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Password change mutation
  const changePasswordMutation = useMutation({
    mutationFn: async (data) => {
      const response = await fetch('http://127.0.0.1:8000/api/auth/change-password/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: JSON.stringify({
          old_password: data.old_password,
          new_password: data.new_password,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw error;
      }
      return response.json();
    },
    onSuccess: () => {
      setPasswordMessage({ type: 'success', text: 'Password changed successfully!' });
      setPasswordData({ old_password: '', new_password: '', confirm_password: '' });
      clearMustChangePassword();
      sessionStorage.removeItem('password_warning_dismissed');
      setTimeout(() => setPasswordMessage(null), 5000);
    },
    onError: (error) => {
      const errorMsg = error.old_password?.[0] || error.new_password?.[0] || error.detail || 'Failed to change password';
      setPasswordMessage({ type: 'error', text: errorMsg });
      setTimeout(() => setPasswordMessage(null), 5000);
    },
  });

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({ ...prev, [name]: value }));
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    setPasswordMessage(null);

    if (!passwordData.old_password || !passwordData.new_password || !passwordData.confirm_password) {
      setPasswordMessage({ type: 'error', text: 'All fields are required' });
      return;
    }

    if (passwordData.new_password.length < 8) {
      setPasswordMessage({ type: 'error', text: 'Password must be at least 8 characters long' });
      return;
    }

    if (passwordData.new_password !== passwordData.confirm_password) {
      setPasswordMessage({ type: 'error', text: 'New passwords do not match' });
      return;
    }

    changePasswordMutation.mutate(passwordData);
  };

  // Employee Settings View (Non-owners)
  if (user?.role !== 'owner') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100">
        <Header title="Settings" subtitle="Manage your account settings" />
        
        <div className="px-4 sm:px-6 lg:px-8 py-8 max-w-2xl mx-auto">
          {/* Profile Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-6">
            <div className="bg-gradient-to-r from-primary-500 via-primary-600 to-purple-600 px-6 py-8">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center">
                  <span className="text-2xl font-bold text-white">
                    {user?.first_name?.charAt(0)}{user?.last_name?.charAt(0)}
                  </span>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">{user?.full_name}</h2>
                  <p className="text-white/80 capitalize">{user?.role} • {user?.pharmacy_name}</p>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Building2 className="h-4 w-4" />
                <span>{user?.branch_name || 'Main Branch'}</span>
              </div>
            </div>
          </div>

          {/* Password Section */}
          <SectionCard
            icon={Shield}
            title="Security Settings"
            subtitle="Update your password to keep your account secure"
            gradient="from-amber-500 to-orange-500"
            iconBg="bg-amber-100"
            iconColor="text-amber-600"
          >
            <Alert type={passwordMessage?.type} message={passwordMessage?.text} />
            
            <form onSubmit={handlePasswordSubmit} className="space-y-5 mt-4">
              <PasswordField
                icon={Key}
                label="Current Password"
                name="old_password"
                value={passwordData.old_password}
                onChange={handlePasswordChange}
                showPassword={showOldPassword}
                onToggleShow={() => setShowOldPassword(!showOldPassword)}
                placeholder="Enter your current password"
                required
              />

              <PasswordField
                icon={Lock}
                label="New Password"
                name="new_password"
                value={passwordData.new_password}
                onChange={handlePasswordChange}
                showPassword={showNewPassword}
                onToggleShow={() => setShowNewPassword(!showNewPassword)}
                placeholder="Create a strong password"
                required
                minLength={8}
                strengthIndicator={<PasswordStrengthIndicator password={passwordData.new_password} />}
              />

              <PasswordField
                icon={Lock}
                label="Confirm New Password"
                name="confirm_password"
                value={passwordData.confirm_password}
                onChange={handlePasswordChange}
                showPassword={showConfirmPassword}
                onToggleShow={() => setShowConfirmPassword(!showConfirmPassword)}
                placeholder="Re-enter your new password"
                required
              />

              <button
                type="submit"
                disabled={changePasswordMutation.isPending}
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-primary-600 to-primary-700 text-white font-semibold rounded-xl
                  hover:from-primary-700 hover:to-primary-800 transform hover:scale-[1.02] transition-all duration-200 
                  shadow-lg shadow-primary-500/25 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              >
                {changePasswordMutation.isPending ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Shield className="h-5 w-5" />
                    Update Password
                  </>
                )}
              </button>
            </form>
          </SectionCard>

          {/* Security Tips */}
          <div className="mt-6 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-5">
            <div className="flex gap-3">
              <div className="p-2 bg-blue-100 rounded-lg h-fit">
                <Sparkles className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <h4 className="font-semibold text-blue-900 mb-1">Password Tips</h4>
                <ul className="text-sm text-blue-700 space-y-1">
                  <li className="flex items-center gap-2">
                    <ChevronRight className="h-3 w-3" />
                    Use at least 8 characters with mixed case
                  </li>
                  <li className="flex items-center gap-2">
                    <ChevronRight className="h-3 w-3" />
                    Include numbers and special characters
                  </li>
                  <li className="flex items-center gap-2">
                    <ChevronRight className="h-3 w-3" />
                    Avoid using personal information
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Owner Settings View - Tab Navigation
  const tabs = [
    { id: 'pharmacy', label: 'Pharmacy', icon: Store },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100">
      <Header title="Settings" subtitle="Configure your pharmacy and account" />
      
      <div className="px-4 sm:px-6 lg:px-8 py-8 max-w-3xl mx-auto">
        {/* Owner Profile Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
          <div className="bg-gradient-to-r from-primary-600 via-purple-600 to-indigo-600 px-6 py-8 relative overflow-hidden">
            <div className="absolute inset-0 bg-grid-white/10" />
            <div className="relative flex items-center gap-5">
              <div className="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center border-2 border-white/30">
                <span className="text-3xl font-bold text-white">
                  {user?.first_name?.charAt(0)}{user?.last_name?.charAt(0)}
                </span>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">{user?.full_name}</h2>
                <p className="text-white/80 flex items-center gap-2 mt-1">
                  <span className="px-2 py-0.5 bg-white/20 rounded-full text-xs font-medium">Owner</span>
                  <span>•</span>
                  <span>{user?.pharmacy_name || 'Your Pharmacy'}</span>
                </p>
              </div>
            </div>
          </div>
          
          {/* Tab Navigation */}
          <div className="flex border-b border-gray-100">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-4 text-sm font-medium transition-all duration-200
                    ${activeTab === tab.id 
                      ? 'text-primary-600 border-b-2 border-primary-600 bg-primary-50/50' 
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pharmacy Settings Tab */}
        {activeTab === 'pharmacy' && (
          <div className="space-y-6 animate-fade-in">
            <Alert type={message?.type} message={message?.text} />
            
            <SectionCard
              icon={Building2}
              title="Pharmacy Information"
              subtitle={branch ? 'Update your pharmacy details' : 'Set up your pharmacy'}
              gradient="from-blue-500 to-cyan-500"
              iconBg="bg-blue-100"
              iconColor="text-blue-600"
            >
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 border-3 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <InputField
                      icon={Store}
                      label="Pharmacy Name"
                      name="pharmacy_name"
                      value={formData.pharmacy_name}
                      onChange={handleChange}
                      placeholder="e.g., Happy Pharmacy"
                      hint="Your pharmacy business name"
                      required
                    />
                    
                    <InputField
                      icon={Building2}
                      label="Branch Name"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="e.g., Main Branch"
                      hint="Branch location identifier"
                      required
                    />
                  </div>

                  <InputField
                    icon={MapPin}
                    label="Physical Address"
                    name="location"
                    value={formData.location}
                    onChange={handleChange}
                    placeholder="e.g., Plot 123, Osu Street, Accra"
                    hint="Full street address for this branch"
                    required
                  />

                  <InputField
                    icon={Phone}
                    label="Phone Number"
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="e.g., 0241234567"
                    hint="Format: 0XXXXXXXXX or +233XXXXXXXXX"
                    required
                  />

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={updateBranchMutation.isPending}
                      className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white font-semibold rounded-xl
                        hover:from-blue-700 hover:to-cyan-700 transform hover:scale-[1.02] transition-all duration-200 
                        shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                    >
                      {updateBranchMutation.isPending ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-5 w-5" />
                          {branch ? 'Save Changes' : 'Create Pharmacy'}
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </SectionCard>

            {/* Info Box */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-5">
              <div className="flex gap-3">
                <div className="p-2 bg-blue-100 rounded-lg h-fit">
                  <Info className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-semibold text-blue-900 mb-1">Branch Assignment</h4>
                  <p className="text-sm text-blue-700">
                    {branch 
                      ? 'Employees created without specifying a branch will automatically be assigned to your main branch.'
                      : 'After creating your pharmacy, all employees will be assigned to this branch by default.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Security Settings Tab */}
        {activeTab === 'security' && (
          <div className="space-y-6 animate-fade-in">
            <Alert type={passwordMessage?.type} message={passwordMessage?.text} />
            
            <SectionCard
              icon={Shield}
              title="Password Security"
              subtitle="Keep your account secure with a strong password"
              gradient="from-amber-500 to-orange-500"
              iconBg="bg-amber-100"
              iconColor="text-amber-600"
            >
              <form onSubmit={handlePasswordSubmit} className="space-y-5">
                <PasswordField
                  icon={Key}
                  label="Current Password"
                  name="old_password"
                  value={passwordData.old_password}
                  onChange={handlePasswordChange}
                  showPassword={showOldPassword}
                  onToggleShow={() => setShowOldPassword(!showOldPassword)}
                  placeholder="Enter your current password"
                  required
                />

                <PasswordField
                  icon={Lock}
                  label="New Password"
                  name="new_password"
                  value={passwordData.new_password}
                  onChange={handlePasswordChange}
                  showPassword={showNewPassword}
                  onToggleShow={() => setShowNewPassword(!showNewPassword)}
                  placeholder="Create a strong password"
                  required
                  minLength={8}
                  strengthIndicator={<PasswordStrengthIndicator password={passwordData.new_password} />}
                />

                <PasswordField
                  icon={Lock}
                  label="Confirm New Password"
                  name="confirm_password"
                  value={passwordData.confirm_password}
                  onChange={handlePasswordChange}
                  showPassword={showConfirmPassword}
                  onToggleShow={() => setShowConfirmPassword(!showConfirmPassword)}
                  placeholder="Re-enter your new password"
                  required
                />

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={changePasswordMutation.isPending}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold rounded-xl
                      hover:from-amber-600 hover:to-orange-600 transform hover:scale-[1.02] transition-all duration-200 
                      shadow-lg shadow-amber-500/25 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    {changePasswordMutation.isPending ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Updating...
                      </>
                    ) : (
                      <>
                        <Shield className="h-5 w-5" />
                        Update Password
                      </>
                    )}
                  </button>
                </div>
              </form>
            </SectionCard>

            {/* Security Tips */}
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-100 rounded-xl p-5">
              <div className="flex gap-3">
                <div className="p-2 bg-amber-100 rounded-lg h-fit">
                  <Sparkles className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <h4 className="font-semibold text-amber-900 mb-1">Security Best Practices</h4>
                  <ul className="text-sm text-amber-700 space-y-1">
                    <li className="flex items-center gap-2">
                      <ChevronRight className="h-3 w-3" />
                      Use at least 12 characters for maximum security
                    </li>
                    <li className="flex items-center gap-2">
                      <ChevronRight className="h-3 w-3" />
                      Mix uppercase, lowercase, numbers, and symbols
                    </li>
                    <li className="flex items-center gap-2">
                      <ChevronRight className="h-3 w-3" />
                      Never share your password with anyone
                    </li>
                    <li className="flex items-center gap-2">
                      <ChevronRight className="h-3 w-3" />
                      Change your password every 3-6 months
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SettingsPage;
