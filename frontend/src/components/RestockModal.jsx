import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { X, Package, Plus, AlertTriangle } from 'lucide-react';
import { stockAPI, productsAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const RestockModal = ({ isOpen, onClose, stockItem, onRestockComplete }) => {
  const { user } = useAuth();
  const [selectedProductId, setSelectedProductId] = useState(stockItem?.product || '');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [success, setSuccess] = useState(false);

  // Fetch products for manual selection
  const { data: productsData } = useQuery({
    queryKey: ['products', 'list', searchTerm],
    queryFn: () => productsAPI.list({ search: searchTerm }),
    enabled: !stockItem && searchTerm.length >= 2,
  });

  useEffect(() => {
    if (stockItem) {
      setSelectedProductId(stockItem.product);
      setSearchTerm(stockItem.product_name);
    }
  }, [stockItem]);

  // Update stock mutation
  const updateStockMutation = useMutation({
    mutationFn: (data) => stockAPI.updateQuantity(stockItem.id, data),
    onSuccess: () => {
      onRestockComplete?.();
      handleClose();
    },
    onError: (error) => {
      setError(error.response?.data?.detail || 'Failed to update stock');
    },
  });

  // Create stock mutation (for manual add)
  const createStockMutation = useMutation({
    mutationFn: (data) => stockAPI.create(data),
    onSuccess: (response) => {
      // For manual additions, we refresh and close directly
      // Don't add to cart since this is a new stock entry
      onRestockComplete?.();
      setSuccess(true);
      setTimeout(() => {
        handleClose();
      }, 1000);
    },
    onError: (error) => {
      setError(error.response?.data?.detail || 'Failed to add stock');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const qty = parseInt(quantity);
    if (!qty || qty <= 0) {
      setError('Please enter a valid quantity');
      return;
    }

    if (stockItem) {
      // Add to cart instead of updating immediately
      onRestockComplete?.(stockItem, qty);
      setSuccess(true);
      setTimeout(() => {
        handleClose();
      }, 800);
    } else {
      // Create new stock entry
      if (!selectedProductId) {
        setError('Please select a product');
        return;
      }
      
      // Debug: Log user object
      console.log('User object:', user);
      console.log('Branch ID:', user?.branch);
      
      // Get branch ID from user
      const branchId = user?.branch;
      if (!branchId) {
        setError(`No branch assigned to your account. Please logout and login again, or contact an administrator. (Debug: user=${JSON.stringify(user)})`);
        return;
      }
      
      createStockMutation.mutate({
        branch: branchId,
        product: selectedProductId,
        quantity: qty,
      });
    }
  };

  const handleClose = () => {
    setSelectedProductId('');
    setQuantity('');
    setReason('');
    setError('');
    setSearchTerm('');
    setSuccess(false);
    onClose();
  };

  const handleProductSelect = (product) => {
    setSelectedProductId(product.id);
    setSearchTerm(product.name);
  };

  if (!isOpen) return null;

  const isPending = updateStockMutation.isPending || createStockMutation.isPending;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center">
            <Package className="h-6 w-6 text-primary-600 mr-2" />
            <h2 className="text-xl font-bold text-gray-900">
              {stockItem ? 'Restock Product' : 'Add Stock (Manual)'}
            </h2>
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
          {/* Current Stock Info */}
          {stockItem && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
              <h3 className="font-bold text-gray-900 mb-2">{stockItem.product_name}</h3>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Current Stock</p>
                  <p className="text-2xl font-bold text-red-600">{stockItem.quantity}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-600">Threshold</p>
                  <p className="text-lg font-bold text-gray-900">{stockItem.low_stock_threshold}</p>
                </div>
              </div>
            </div>
          )}

          {/* Manual Product Search */}
          {!stockItem && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Search Product <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-field"
                placeholder="Type product name..."
                disabled={!!selectedProductId}
              />

              {/* Search Results */}
              {searchTerm.length >= 2 && !selectedProductId && (
                <div className="mt-2 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {productsData?.data?.results?.length > 0 ? (
                    productsData.data.results.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handleProductSelect(product)}
                        className="w-full p-3 hover:bg-gray-50 border-b border-gray-100 last:border-0 text-left transition-colors"
                      >
                        <p className="font-medium text-gray-900">{product.name}</p>
                        <p className="text-sm text-gray-500">{product.category}</p>
                      </button>
                    ))
                  ) : (
                    <p className="p-4 text-center text-gray-500 text-sm">No products found</p>
                  )}
                </div>
              )}

              {selectedProductId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProductId('');
                    setSearchTerm('');
                  }}
                  className="mt-2 text-sm text-primary-600 hover:text-primary-700"
                >
                  Change product
                </button>
              )}
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg flex items-center">
              <AlertTriangle className="h-5 w-5 mr-2 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="mb-4 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg flex items-center">
              <Package className="h-5 w-5 mr-2 flex-shrink-0" />
              {stockItem ? 'Added to restock cart!' : 'Stock added successfully!'}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Quantity */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Quantity to Add <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Plus className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="input-field pl-10"
                  placeholder="Enter quantity"
                  min="1"
                  required
                  disabled={success}
                />
              </div>
              {stockItem && quantity && (
                <p className="text-sm text-gray-600 mt-2">
                  Will add to cart: <span className="font-bold text-primary-600">
                    +{parseInt(quantity || 0)} units
                  </span>
                </p>
              )}
            </div>

            {/* Note about batch restocking */}
            {stockItem && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  💡 Items will be added to your restock cart. You can add multiple items and complete them all at once.
                </p>
              </div>
            )}

            {/* Buttons */}
            <div className="flex space-x-3 pt-4 border-t border-gray-200">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 px-4 py-3 bg-white border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                disabled={success}
              >
                {success ? 'Close' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isPending || (!stockItem && !selectedProductId) || success}
                className="flex-1 btn-primary py-3"
              >
                {isPending ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2 inline-block"></div>
                    Adding...
                  </>
                ) : success ? (
                  <>
                    ✓ Added to Cart
                  </>
                ) : (
                  <>
                    <Plus className="h-5 w-5 mr-2 inline-block" />
                    {stockItem ? 'Add to Cart' : 'Add Stock'}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default RestockModal;
