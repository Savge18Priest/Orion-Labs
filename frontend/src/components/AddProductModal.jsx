import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, AlertTriangle, Package, DollarSign } from 'lucide-react';
import { productsAPI } from '../services/api';

const CATEGORIES = [
  'Pain Relief',
  'Antibiotics',
  'Antimalarial',
  'Hydration',
  'Supplements',
  'Cold & Flu',
  'Allergy',
  'Other'
];

const AddProductModal = ({ isOpen, onClose, searchTerm, onProductAdded }) => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    name: '',
    category: 'Other',
    price: '',
    opening_stock: '',
    low_stock_threshold: '10'
  });
  const [similarProducts, setSimilarProducts] = useState([]);
  const [showSimilarWarning, setShowSimilarWarning] = useState(false);
  const [error, setError] = useState('');

  // Populate product name when modal opens with search term
  useEffect(() => {
    if (isOpen && searchTerm) {
      setFormData(prev => ({
        ...prev,
        name: searchTerm
      }));
    }
  }, [isOpen, searchTerm]);

  // Create product mutation
  const createProductMutation = useMutation({
    mutationFn: (data) => productsAPI.create(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      onProductAdded?.(response.data);
      handleClose();
    },
    onError: (error) => {
      if (error.response?.status === 409) {
        // Similar products found
        setSimilarProducts(error.response.data.similar_products || []);
        setShowSimilarWarning(true);
      } else {
        setError(error.response?.data?.detail || 'Failed to create product');
      }
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    
    // Validate
    if (!formData.name.trim()) {
      setError('Product name is required');
      return;
    }
    if (!formData.price || parseFloat(formData.price) <= 0) {
      setError('Valid price is required');
      return;
    }

    // Submit
    createProductMutation.mutate({
      ...formData,
      opening_stock: formData.opening_stock ? parseInt(formData.opening_stock) : undefined,
      force: showSimilarWarning // If showing warning, this is a retry with force=true
    });
  };

  const handleClose = () => {
    setFormData({
      name: '',
      category: 'Other',
      price: '',
      opening_stock: '',
      low_stock_threshold: '10'
    });
    setSimilarProducts([]);
    setShowSimilarWarning(false);
    setError('');
    onClose();
  };

  const handleProceedAnyway = () => {
    // Clear similar products and submit with force flag
    setShowSimilarWarning(false);
    handleSubmit({ preventDefault: () => {} });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center">
            <Package className="h-6 w-6 text-primary-600 mr-2" />
            <h2 className="text-xl font-bold text-gray-900">Add New Product</h2>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Similar Products Warning */}
          {showSimilarWarning && similarProducts.length > 0 && (
            <div className="mb-6 bg-yellow-50 border-2 border-yellow-200 rounded-lg p-4">
              <div className="flex items-start">
                <AlertTriangle className="h-5 w-5 text-yellow-600 mr-2 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-bold text-yellow-900 mb-2">Similar Products Found</h3>
                  <p className="text-sm text-yellow-800 mb-3">
                    We found products with similar names. Please check if you meant one of these:
                  </p>
                  <div className="space-y-2 mb-4">
                    {similarProducts.map((product) => (
                      <div key={product.id} className="bg-white rounded p-3 border border-yellow-300">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium text-gray-900">{product.name}</p>
                            <p className="text-sm text-gray-600">{product.category}</p>
                          </div>
                          <p className="font-bold text-primary-600">₵{product.price}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex space-x-3">
                    <button
                      onClick={handleClose}
                      className="flex-1 px-4 py-2 bg-white border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleProceedAnyway}
                      className="flex-1 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 font-medium"
                      disabled={createProductMutation.isPending}
                    >
                      Add New Anyway
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          {/* Form */}
          {!showSimilarWarning && (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Product Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input-field"
                  placeholder="e.g., Paracetamol 500mg"
                  maxLength={255}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  {formData.name.length}/255 characters
                </p>
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="input-field"
                  required
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Price */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Price (₵) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="input-field pl-10"
                    placeholder="0.00"
                    step="0.01"
                    min="0.01"
                    required
                  />
                </div>
              </div>

              {/* Opening Stock */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Opening Stock (Optional)
                </label>
                <input
                  type="number"
                  value={formData.opening_stock}
                  onChange={(e) => setFormData({ ...formData, opening_stock: e.target.value })}
                  className="input-field"
                  placeholder="Initial quantity for your branch"
                  min="0"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Leave empty if you'll add stock later
                </p>
              </div>

              {/* Low Stock Threshold */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Low Stock Threshold <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  value={formData.low_stock_threshold}
                  onChange={(e) => setFormData({ ...formData, low_stock_threshold: e.target.value })}
                  className="input-field"
                  placeholder="Minimum quantity before alert"
                  min="1"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  You'll be alerted when stock falls below this number
                </p>
              </div>

              {/* Buttons */}
              <div className="flex space-x-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 px-4 py-3 bg-white border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createProductMutation.isPending}
                  className="flex-1 btn-primary py-3"
                >
                  {createProductMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2 inline-block"></div>
                      Adding...
                    </>
                  ) : (
                    'Add Product'
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default AddProductModal;
