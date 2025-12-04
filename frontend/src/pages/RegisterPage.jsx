import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Mail, 
  AlertCircle, 
  User, 
  Phone, 
  Building2, 
  MapPin,
  CheckCircle,
  Store,
  ArrowRight,
  ArrowLeft,
  Shield,
  Key,
  Copy,
  Info
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';

const RegisterPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);
  const [copiedPassword, setCopiedPassword] = useState(false);

  // Generate default password: PharmacyName@Year
  const generateDefaultPassword = (pharmacyName) => {
    const cleanName = (pharmacyName || 'Pharmacy').replace(/[^a-zA-Z0-9]/g, '');
    const currentYear = new Date().getFullYear();
    return `${cleanName}@${currentYear}`;
  };

  const [formData, setFormData] = useState({
    // Personal Information
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    // Pharmacy Information
    pharmacy_name: '',
    branch_name: '',
    location: '',
  });

  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear field error when user types
    if (fieldErrors[name]) {
      setFieldErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateStep1 = () => {
    const errors = {};
    if (!formData.first_name.trim()) errors.first_name = 'First name is required';
    if (!formData.last_name.trim()) errors.last_name = 'Last name is required';
    if (!formData.email.trim()) errors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Please enter a valid email address';
    }
    if (!formData.phone.trim()) errors.phone = 'Phone number is required';
    
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateStep2 = () => {
    const errors = {};
    if (!formData.pharmacy_name.trim()) errors.pharmacy_name = 'Pharmacy name is required';
    if (!formData.branch_name.trim()) errors.branch_name = 'Branch name is required';
    if (!formData.location.trim()) errors.location = 'Location is required';
    
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleCopyPassword = () => {
    if (createdUser?.defaultPassword) {
      navigator.clipboard.writeText(createdUser.defaultPassword);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateStep2()) return;

    setLoading(true);
    setError('');

    // Generate default password based on pharmacy name
    const defaultPassword = generateDefaultPassword(formData.pharmacy_name);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/auth/users/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: JSON.stringify({
          ...formData,
          password: defaultPassword,
          password_confirm: defaultPassword,
          role: 'owner',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // Parse errors from backend
        if (typeof data === 'object') {
          const errorMessages = Object.entries(data)
            .map(([key, value]) => {
              const message = Array.isArray(value) ? value[0] : value;
              return `${key}: ${message}`;
            })
            .join(', ');
          throw new Error(errorMessages || 'Registration failed');
        }
        throw new Error(data.detail || 'Registration failed');
      }

      setCreatedUser({
        ...data,
        defaultPassword: defaultPassword
      });
      setSuccess(true);

    } catch (err) {
      setError(err.message || 'An error occurred during registration');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAnother = () => {
    setFormData({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      pharmacy_name: '',
      branch_name: '',
      location: '',
    });
    setCurrentStep(1);
    setSuccess(false);
    setCreatedUser(null);
    setError('');
    setFieldErrors({});
  };

  const steps = [
    { number: 1, title: 'Owner Info', icon: User },
    { number: 2, title: 'Pharmacy', icon: Store },
  ];

  // Success screen
  if (success && createdUser) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Register Pharmacy Owner" subtitle="Create new pharmacy owner accounts" />
        
        <div className="max-w-lg mx-auto px-4 py-8">
          <div className="bg-white rounded-2xl shadow-xl p-8">
            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Owner Account Created!</h2>
              <p className="text-gray-600">
                The pharmacy owner account has been created successfully.
              </p>
            </div>

            {/* Account Details Card */}
            <div className="bg-gray-50 rounded-xl p-5 mb-6">
              <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <Info className="w-4 h-4" />
                Account Details
              </h3>
              
              <div className="space-y-3 text-sm">
                <div className="flex justify-between items-center py-2 border-b border-gray-200">
                  <span className="text-gray-600">Owner Name</span>
                  <span className="font-medium text-gray-900">{createdUser.first_name} {createdUser.last_name}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-200">
                  <span className="text-gray-600">Email</span>
                  <span className="font-medium text-gray-900">{createdUser.email}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-200">
                  <span className="text-gray-600">Phone</span>
                  <span className="font-medium text-gray-900">{createdUser.phone}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-200">
                  <span className="text-gray-600">Pharmacy</span>
                  <span className="font-medium text-gray-900">{createdUser.pharmacy_name}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-200">
                  <span className="text-gray-600">Branch</span>
                  <span className="font-medium text-gray-900">{createdUser.branch_name}</span>
                </div>
              </div>
            </div>

            {/* Default Password Card */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 mb-6">
              <div className="flex items-start gap-3">
                <Key className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-amber-900 mb-2">Default Password</h3>
                  <p className="text-xs text-amber-700 mb-3">
                    Share this password with the owner. They will be required to change it on first login.
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-white px-4 py-2.5 rounded-lg font-mono text-sm text-amber-900 border border-amber-200">
                      {createdUser.defaultPassword}
                    </code>
                    <button
                      onClick={handleCopyPassword}
                      className={`p-2.5 rounded-lg transition-colors ${
                        copiedPassword 
                          ? 'bg-green-100 text-green-600' 
                          : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                      }`}
                      title="Copy password"
                    >
                      {copiedPassword ? <CheckCircle className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Security Notice */}
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mb-6">
              <div className="flex items-start gap-3">
                <Shield className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-indigo-900">Security Notice</p>
                  <p className="text-indigo-700 mt-1">
                    The owner will be prompted to change their password after their first login. 
                    The password expires in 7 days if not changed.
                  </p>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={handleCreateAnother}
                className="flex-1 px-5 py-3 border-2 border-indigo-200 text-indigo-700 font-semibold rounded-xl hover:bg-indigo-50 transition-colors"
              >
                Create Another
              </button>
              <button
                onClick={() => navigate('/')}
                className="flex-1 px-5 py-3 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
              >
                Done
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="Register Pharmacy Owner" subtitle="Create new pharmacy owner accounts" />
      
      <div className="max-w-lg mx-auto px-4 py-8">
        {/* Step Indicator */}
        <div className="flex items-center justify-center mb-8">
          {steps.map((step, index) => {
            const StepIcon = step.icon;
            const isActive = currentStep === step.number;
            const isCompleted = currentStep > step.number;
            
            return (
              <React.Fragment key={step.number}>
                <div className="flex flex-col items-center">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                    isCompleted 
                      ? 'bg-green-500 text-white' 
                      : isActive 
                        ? 'bg-indigo-600 text-white' 
                        : 'bg-gray-200 text-gray-500'
                  }`}>
                    {isCompleted ? (
                      <CheckCircle className="w-6 h-6" />
                    ) : (
                      <StepIcon className="w-5 h-5" />
                    )}
                  </div>
                  <span className={`text-xs mt-2 font-medium ${
                    isActive ? 'text-indigo-600' : isCompleted ? 'text-green-600' : 'text-gray-500'
                  }`}>
                    {step.title}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div className={`w-20 h-1 mx-3 rounded ${
                    currentStep > step.number ? 'bg-green-500' : 'bg-gray-200'
                  }`} />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Registration Form */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start">
              <AlertCircle className="w-5 h-5 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Step 1: Owner Information */}
            {currentStep === 1 && (
              <div className="space-y-5">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                    <User className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Owner Information</h2>
                    <p className="text-sm text-gray-500">Enter the pharmacy owner's details</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      First Name <span className="text-red-500">*</span>
                    </label>
                    <div className={`flex items-center border-2 rounded-xl transition-colors ${
                      fieldErrors.first_name 
                        ? 'border-red-300 bg-red-50' 
                        : 'border-gray-200 focus-within:border-indigo-500'
                    }`}>
                      <span className="pl-4 text-gray-400">
                        <User className="w-5 h-5" />
                      </span>
                      <input
                        type="text"
                        name="first_name"
                        value={formData.first_name}
                        onChange={handleChange}
                        className="flex-1 py-3 px-3 bg-transparent focus:outline-none"
                        placeholder="John"
                      />
                    </div>
                    {fieldErrors.first_name && (
                      <p className="text-red-500 text-sm mt-1">{fieldErrors.first_name}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Last Name <span className="text-red-500">*</span>
                    </label>
                    <div className={`flex items-center border-2 rounded-xl transition-colors ${
                      fieldErrors.last_name 
                        ? 'border-red-300 bg-red-50' 
                        : 'border-gray-200 focus-within:border-indigo-500'
                    }`}>
                      <span className="pl-4 text-gray-400">
                        <User className="w-5 h-5" />
                      </span>
                      <input
                        type="text"
                        name="last_name"
                        value={formData.last_name}
                        onChange={handleChange}
                        className="flex-1 py-3 px-3 bg-transparent focus:outline-none"
                        placeholder="Doe"
                      />
                    </div>
                    {fieldErrors.last_name && (
                      <p className="text-red-500 text-sm mt-1">{fieldErrors.last_name}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <div className={`flex items-center border-2 rounded-xl transition-colors ${
                    fieldErrors.email 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-200 focus-within:border-indigo-500'
                  }`}>
                    <span className="pl-4 text-gray-400">
                      <Mail className="w-5 h-5" />
                    </span>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className="flex-1 py-3 px-3 bg-transparent focus:outline-none"
                      placeholder="owner@pharmacy.com"
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-red-500 text-sm mt-1">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  <div className={`flex items-center border-2 rounded-xl transition-colors ${
                    fieldErrors.phone 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-200 focus-within:border-indigo-500'
                  }`}>
                    <span className="pl-4 text-gray-400">
                      <Phone className="w-5 h-5" />
                    </span>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className="flex-1 py-3 px-3 bg-transparent focus:outline-none"
                      placeholder="+233 XX XXX XXXX"
                    />
                  </div>
                  {fieldErrors.phone && (
                    <p className="text-red-500 text-sm mt-1">{fieldErrors.phone}</p>
                  )}
                </div>

                {/* Password Info */}
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <Key className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium text-blue-900">Default Password</p>
                      <p className="text-blue-700 mt-1">
                        A default password will be generated based on the pharmacy name. 
                        The owner will be required to change it on first login.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Pharmacy Information */}
            {currentStep === 2 && (
              <div className="space-y-5">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                    <Store className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Pharmacy Details</h2>
                    <p className="text-sm text-gray-500">Set up the pharmacy information</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Pharmacy Name <span className="text-red-500">*</span>
                  </label>
                  <div className={`flex items-center border-2 rounded-xl transition-colors ${
                    fieldErrors.pharmacy_name 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-200 focus-within:border-indigo-500'
                  }`}>
                    <span className="pl-4 text-gray-400">
                      <Building2 className="w-5 h-5" />
                    </span>
                    <input
                      type="text"
                      name="pharmacy_name"
                      value={formData.pharmacy_name}
                      onChange={handleChange}
                      className="flex-1 py-3 px-3 bg-transparent focus:outline-none"
                      placeholder="Happy Pharmacy"
                    />
                  </div>
                  {fieldErrors.pharmacy_name && (
                    <p className="text-red-500 text-sm mt-1">{fieldErrors.pharmacy_name}</p>
                  )}
                  <p className="text-gray-500 text-xs mt-1">This is the business/company name</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Branch Name <span className="text-red-500">*</span>
                  </label>
                  <div className={`flex items-center border-2 rounded-xl transition-colors ${
                    fieldErrors.branch_name 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-200 focus-within:border-indigo-500'
                  }`}>
                    <span className="pl-4 text-gray-400">
                      <Store className="w-5 h-5" />
                    </span>
                    <input
                      type="text"
                      name="branch_name"
                      value={formData.branch_name}
                      onChange={handleChange}
                      className="flex-1 py-3 px-3 bg-transparent focus:outline-none"
                      placeholder="Main Branch"
                    />
                  </div>
                  {fieldErrors.branch_name && (
                    <p className="text-red-500 text-sm mt-1">{fieldErrors.branch_name}</p>
                  )}
                  <p className="text-gray-500 text-xs mt-1">Name for this specific location/branch</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Location/Address <span className="text-red-500">*</span>
                  </label>
                  <div className={`flex items-center border-2 rounded-xl transition-colors ${
                    fieldErrors.location 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-200 focus-within:border-indigo-500'
                  }`}>
                    <span className="pl-4 text-gray-400">
                      <MapPin className="w-5 h-5" />
                    </span>
                    <input
                      type="text"
                      name="location"
                      value={formData.location}
                      onChange={handleChange}
                      className="flex-1 py-3 px-3 bg-transparent focus:outline-none"
                      placeholder="123 Main Street, Accra"
                    />
                  </div>
                  {fieldErrors.location && (
                    <p className="text-red-500 text-sm mt-1">{fieldErrors.location}</p>
                  )}
                </div>

                {/* Password Preview */}
                {formData.pharmacy_name && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                      <Key className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div className="text-sm flex-1">
                        <p className="font-medium text-amber-900">Generated Password Preview</p>
                        <code className="block mt-2 bg-white px-3 py-2 rounded-lg font-mono text-amber-800 border border-amber-200">
                          {generateDefaultPassword(formData.pharmacy_name)}
                        </code>
                        <p className="text-amber-700 mt-2 text-xs">
                          This password will be assigned to the owner account.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Summary Card */}
                <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100">
                  <h3 className="text-sm font-semibold text-indigo-900 mb-3">Account Summary</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-indigo-700">Owner:</span>
                      <span className="font-medium text-indigo-900">{formData.first_name} {formData.last_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-indigo-700">Email:</span>
                      <span className="font-medium text-indigo-900">{formData.email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-indigo-700">Phone:</span>
                      <span className="font-medium text-indigo-900">{formData.phone}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-100">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  className="flex items-center gap-2 px-5 py-2.5 text-gray-600 hover:text-gray-900 font-medium transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="flex items-center gap-2 px-5 py-2.5 text-gray-600 hover:text-gray-900 font-medium transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Cancel
                </button>
              )}

              {currentStep < 2 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      Create Owner Account
                      <CheckCircle className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
