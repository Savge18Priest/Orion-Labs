import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Search, Edit2, Package, DollarSign, Tag, CheckCircle, X, AlertCircle, Plus } from 'lucide-react';
import { productsAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';
import api from '../services/api';

const ProductsPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({ price: '', category: '' });
  const [message, setMessage] = useState(null);

  // Fetch products with stock
  const { data: productsData, isLoading } = useQuery({
    queryKey: ['products', 'with-stock'],
    queryFn: () => productsAPI.withStock({}),
  });

  // Update product mutation
  const updateProductMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const response = await api.patch(`/products/${id}/`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      showMessage('Product updated successfully!', 'success');
      setShowEditModal(false);
      setSelectedProduct(null);
    },
    onError: (error) => {
      const errorMsg = error.response?.data?.detail || 'Failed to update product';
      showMessage(errorMsg, 'error');
    },
  });

  const showMessage = (text, type) => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  const products = productsData?.data?.results || [];

  const filteredProducts = products.filter(product => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      product.name.toLowerCase().includes(search) ||
      product.category.toLowerCase().includes(search)
    );
  });

  const handleEditClick = (product) => {
    setSelectedProduct(product);
    setEditForm({
      price: product.price,
      category: product.category,
    });
    setShowEditModal(true);
  };

  const handleSubmitEdit = (e) => {
    e.preventDefault();
    
    if (!editForm.price || parseFloat(editForm.price) <= 0) {
      showMessage('Please enter a valid price', 'error');
      return;
    }

    updateProductMutation.mutate({
      id: selectedProduct.id,
      data: {
        price: parseFloat(editForm.price),
        category: editForm.category,
      },
    });
  };

  const handleCloseModal = () => {
    setShowEditModal(false);
    setSelectedProduct(null);
    setEditForm({ price: '', category: '' });
  };

  return (
    <div>
      <Header title="Products" subtitle="Manage product prices and information" />
      
      <div className="px-4 sm:px-6 lg:px-8 py-6">
        {/* Message */}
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

        {/* Search Bar and Add Button */}
        <div className="mb-6 flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative max-w-2xl">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Search products by name or category..."
            />
          </div>
          <button
            onClick={() => navigate('/products/add')}
            className="bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-6 rounded-lg flex items-center justify-center transition-colors whitespace-nowrap"
          >
            <Plus className="h-5 w-5 mr-2" />
            Add New Product
          </button>
        </div>

        {/* Products Grid */}
        {isLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading products...</p>
          </div>
        ) : filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map((product) => (
              <div key={product.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-5 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-bold text-gray-900 text-lg mb-1">{product.name}</h3>
                    <div className="flex items-center text-sm text-gray-600 mb-2">
                      <Tag className="h-4 w-4 mr-1" />
                      {product.category}
                    </div>
                  </div>
                  <button
                    onClick={() => handleEditClick(product)}
                    className="p-2 text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                    title="Edit product"
                  >
                    <Edit2 className="h-5 w-5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 bg-primary-50 rounded-lg">
                    <span className="text-sm text-gray-700 flex items-center">
                      <DollarSign className="h-4 w-4 mr-1" />
                      Price
                    </span>
                    <span className="font-bold text-primary-600 text-lg">₵{product.price}</span>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <span className="text-sm text-gray-700 flex items-center">
                      <Package className="h-4 w-4 mr-1" />
                      Stock
                    </span>
                    <span className={`font-semibold ${
                      product.is_low_stock ? 'text-red-600' : 'text-gray-900'
                    }`}>
                      {product.current_stock} units
                    </span>
                  </div>
                </div>

                {product.is_low_stock && (
                  <div className="mt-3 flex items-center text-xs text-amber-600 bg-amber-50 px-3 py-2 rounded-lg">
                    <AlertCircle className="h-4 w-4 mr-1" />
                    Low stock warning
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">
              {searchTerm ? 'No products found matching your search' : 'No products available'}
            </p>
          </div>
        )}
      </div>

      {/* Edit Product Modal */}
      {showEditModal && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-primary-600 to-primary-700 p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Edit2 className="h-6 w-6 mr-3" />
                  <h2 className="text-xl font-bold">Edit Product</h2>
                </div>
                <button
                  onClick={handleCloseModal}
                  className="p-1 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>
              <p className="text-primary-100 mt-2 text-sm">{selectedProduct.name}</p>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmitEdit} className="p-6 space-y-5">
              {/* Current Information */}
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <p className="text-sm text-gray-600">Product Name</p>
                <p className="font-semibold text-gray-900">{selectedProduct.name}</p>
              </div>

              {/* Price Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Price (₵) *
                </label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={editForm.price}
                    onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="0.00"
                    required
                  />
                </div>
                {selectedProduct.price !== editForm.price && (
                  <p className="text-sm text-gray-500 mt-1">
                    Current: ₵{selectedProduct.price}
                  </p>
                )}
              </div>

              {/* Category Select */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Category *
                </label>
                <div className="relative">
                  <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <select
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 appearance-none bg-white"
                    required
                  >
                    <option value="">Select category</option>
                    <option value="Pain Relief">Pain Relief</option>
                    <option value="Antibiotics">Antibiotics</option>
                    <option value="Antimalarial">Antimalarial</option>
                    <option value="Hydration">Hydration</option>
                    <option value="Supplements">Supplements</option>
                    <option value="Cold & Flu">Cold & Flu</option>
                    <option value="Allergy">Allergy</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Stock Info (Read-only) */}
              <div className="bg-blue-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Current Stock</p>
                <p className="font-bold text-gray-900 text-lg">{selectedProduct.current_stock} units</p>
                <p className="text-xs text-gray-500 mt-2">
                  To update stock levels, use the Restock page
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateProductMutation.isPending}
                  className="flex-1 px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium disabled:bg-primary-400 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {updateProductMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                      Updating...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-5 w-5 mr-2" />
                      Update Product
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductsPage;
