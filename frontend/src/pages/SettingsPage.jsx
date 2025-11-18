import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Store, MapPin, Phone, Save, CheckCircle, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';

const SettingsPage = () => {
  const { user, updateUser } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState(null);
  const [formData, setFormData] = useState({
    pharmacy_name: '',
    name: '',
    location: '',
    phone: '',
  });

  // Fetch branch details
  const { data: branch, isLoading } = useQuery({
    queryKey: ['branch', user?.branch],
    queryFn: async () => {
      // If user has a branch ID, fetch that specific branch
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
      
      // If user doesn't have a branch ID, check if they own any branches
      const response = await fetch('http://127.0.0.1:8000/api/auth/branches/', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      if (!response.ok) throw new Error('Failed to fetch branches');
      const branches = await response.json();
      
      // If user owns a branch, use the first one and update user context
      if (branches.length > 0) {
        const ownedBranch = branches[0];
        setFormData({
          pharmacy_name: ownedBranch.pharmacy_name || '',
          name: ownedBranch.name || '',
          location: ownedBranch.location || '',
          phone: ownedBranch.phone || '',
        });
        // Update user context with the branch ID
        updateUser({ branch: ownedBranch.id });
        return ownedBranch;
      }
      
      // No branch exists, initialize form for creating a new one
      setFormData({
        pharmacy_name: `${user?.first_name || 'My'} Pharmacy`,
        name: 'Main Branch',
        location: '',
        phone: user?.phone || '',
      });
      return null;
    },
  });

  // Update or create branch mutation
  const updateBranchMutation = useMutation({
    mutationFn: async (data) => {
      const url = user.branch 
        ? `http://127.0.0.1:8000/api/auth/branches/${user.branch}/`
        : 'http://127.0.0.1:8000/api/auth/branches/';
      
      const method = user.branch ? 'PATCH' : 'POST';
      
      // If creating a new branch, include owner field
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
        // If we just created a branch, set the branch ID and names
        updateUser({ 
          branch: data.id, 
          pharmacy_name: data.pharmacy_name,
          branch_name: data.name 
        });
        
        // Force a page reload to update the context
        window.location.reload();
      } else if (data.name) {
        // If updating an existing branch, update both names immediately
        updateUser({ 
          pharmacy_name: data.pharmacy_name,
          branch_name: data.name 
        });
        
        setMessage({ type: 'success', text: 'Pharmacy details updated successfully' });
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({ type: 'success', text: 'Pharmacy details updated successfully' });
        setTimeout(() => setMessage(null), 3000);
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
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  if (user?.role !== 'owner') {
    return (
      <>
        <Header title="Settings" />
        <div className="p-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-600">Only owners can access pharmacy settings.</p>
          </div>
        </div>
      </>
    );
  }

  return (
    <div>
      <Header title="Pharmacy Settings" subtitle="Configure your pharmacy information" />
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-2xl mx-auto">
        {/* Message Display */}
        {message && (
          <div className={`mb-4 p-4 rounded-lg flex items-center ${
            message.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' : 
            'bg-red-50 text-red-800 border border-red-200'
          }`}>
            {message.type === 'success' ? (
              <CheckCircle className="h-5 w-5 mr-2" />
            ) : (
              <AlertCircle className="h-5 w-5 mr-2" />
            )}
            {message.text}
          </div>
        )}
        {/* Settings Card */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center mb-6">
            <Store className="h-8 w-8 text-blue-600 mr-3" />
            <div>
              <h2 className="text-xl font-bold text-gray-800">Pharmacy Information</h2>
              <p className="text-sm text-gray-600">
                {branch ? 'Update your pharmacy details' : 'Set up your pharmacy details'}
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Pharmacy Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Store className="h-4 w-4 inline mr-1" />
                  Pharmacy Name
                </label>
                <input
                  type="text"
                  name="pharmacy_name"
                  value={formData.pharmacy_name}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Happy Pharmacy, MedCare Pharmacy"
                  required
                />
                <p className="mt-1 text-xs text-gray-500">Your pharmacy business name</p>
              </div>

              {/* Branch Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Store className="h-4 w-4 inline mr-1" />
                  Branch Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Accra Central Branch, Kumasi Branch"
                  required
                />
                <p className="mt-1 text-xs text-gray-500">Specific branch location identifier</p>
              </div>

              {/* Location */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <MapPin className="h-4 w-4 inline mr-1" />
                  Physical Address/Location
                </label>
                <input
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Plot 123, Osu Street, Accra"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Full street address or area (different from branch name above)
                </p>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Phone className="h-4 w-4 inline mr-1" />
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="0241234567"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Format: 0XXXXXXXXX or +233XXXXXXXXX
                </p>
              </div>

              {/* Submit Button */}
              <div className="pt-4">
                <button
                  type="submit"
                  disabled={updateBranchMutation.isPending}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:bg-blue-400 disabled:cursor-not-allowed"
                >
                  <Save className="h-5 w-5" />
                  {updateBranchMutation.isPending 
                    ? 'Saving...' 
                    : (branch ? 'Save Changes' : 'Create Pharmacy Branch')}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Info Box */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-sm text-blue-800">
            <strong>Note:</strong> {branch 
              ? 'When you create employees without specifying a branch, they will automatically be assigned to your pharmacy branch.'
              : 'After setting up your pharmacy, all employees you create will be automatically assigned to this branch.'}
          </p>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
