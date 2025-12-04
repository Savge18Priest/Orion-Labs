import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Package, Plus, TrendingUp, ShoppingCart, Trash2, X, Clock } from 'lucide-react';
import { stockAPI, productsAPI } from '../services/api';
import Header from '../components/Header';
import RestockModal from '../components/RestockModal';

const RestockPage = () => {
  const queryClient = useQueryClient();
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showRestockModal, setShowRestockModal] = useState(false);
  const [restockCart, setRestockCart] = useState([]);
  const [reason, setReason] = useState('');
  const [showCartModal, setShowCartModal] = useState(false);

  // Fetch low stock items
  const { data: lowStockData, isLoading } = useQuery({
    queryKey: ['stock', 'low'],
    queryFn: () => stockAPI.lowStock(),
    refetchOnMount: 'always',
    staleTime: 0,
  });

  // Fetch stock summary
  const { data: summaryData } = useQuery({
    queryKey: ['stock', 'summary'],
    queryFn: () => stockAPI.list(),
    refetchOnMount: 'always',
    staleTime: 0,
  });

  const lowStockItems = lowStockData?.data?.results || [];
  const totalProducts = summaryData?.data?.results?.length || 0;

  // Cart management functions
  const addToCart = (item, quantity) => {
    const existingItemIndex = restockCart.findIndex(
      cartItem => cartItem.product_id === item.product
    );

    if (existingItemIndex >= 0) {
      // Update quantity if item exists
      const updatedCart = [...restockCart];
      updatedCart[existingItemIndex].quantity_to_add += quantity;
      setRestockCart(updatedCart);
    } else {
      // Add new item to cart
      setRestockCart([...restockCart, {
        product_id: item.product,
        product_name: item.product_name,
        current_stock: item.quantity,
        quantity_to_add: quantity,
      }]);
    }
  };

  const updateCartItemQuantity = (productId, newQuantity) => {
    if (newQuantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setRestockCart(restockCart.map(item =>
      item.product_id === productId
        ? { ...item, quantity_to_add: newQuantity }
        : item
    ));
  };

  const removeFromCart = (productId) => {
    setRestockCart(restockCart.filter(item => item.product_id !== productId));
  };

  const clearCart = () => {
    setRestockCart([]);
    setReason('');
  };

  // Batch restock mutation
  const batchRestockMutation = useMutation({
    mutationFn: (data) => stockAPI.batchRestock(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stock'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      clearCart();
      setShowCartModal(false);
    },
  });

  const handleBatchRestock = () => {
    if (restockCart.length === 0) return;

    batchRestockMutation.mutate({
      items: restockCart,
      reason: reason || 'Batch restock',
    });
  };

  const handleRestockClick = (item) => {
    setSelectedProduct(item);
    setShowRestockModal(true);
  };

  const handleRestockComplete = (item, quantity) => {
    // Add to cart instead of immediate submit
    if (item && quantity) {
      addToCart(item, quantity);
    }
    // Always refresh stock data
    queryClient.invalidateQueries({ queryKey: ['stock'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    setShowRestockModal(false);
    setSelectedProduct(null);
  };

  const getTimeSince = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const days = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    
    if (days === 0) return 'today';
    if (days === 1) return 'yesterday';
    return `${days}d ago`;
  };

  return (
    <div>
      <Header title="Restock Inventory" subtitle="Manage product stock levels" />
      
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-4xl mx-auto">
        {/* Restock Cart Button */}
        {restockCart.length > 0 && (
          <button
            onClick={() => setShowCartModal(true)}
            className="fixed bottom-6 right-6 bg-primary-600 hover:bg-primary-700 text-white font-bold py-4 px-6 rounded-full shadow-2xl flex items-center space-x-2 transition-all hover:scale-105 z-40"
          >
            <ShoppingCart className="h-6 w-6" />
            <span className="text-lg">{restockCart.length}</span>
          </button>
        )}

        {/* Low Stock Alert */}
        {lowStockItems.length > 0 && (
          <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6">
            <div className="flex items-center mb-4">
              <AlertTriangle className="h-6 w-6 text-red-600 mr-2" />
              <div>
                <h2 className="text-lg font-bold text-red-900">
                  Low Stock Alert ({lowStockItems.length})
                </h2>
                <p className="text-sm text-red-700">Items need restocking</p>
              </div>
            </div>

            <div className="space-y-3">
              {lowStockItems.map((item) => (
                <div key={item.id} className="bg-white rounded-lg p-4 border border-red-200">
                  <div className="mb-3">
                    <h3 className="font-bold text-gray-900 text-lg">{item.product_name}</h3>
                    <p className="text-sm text-red-600 font-medium">
                      Only {item.quantity} left
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <label className="text-xs text-gray-600">Alert threshold:</label>
                      <input
                        type="number"
                        defaultValue={item.low_stock_threshold}
                        onBlur={(e) => {
                          const newThreshold = parseInt(e.target.value);
                          if (newThreshold > 0 && newThreshold !== item.low_stock_threshold) {
                            // Update threshold via API
                            fetch(`http://127.0.0.1:8000/api/stock/${item.id}/`, {
                              method: 'PATCH',
                              headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
                              },
                              body: JSON.stringify({ low_stock_threshold: newThreshold })
                            }).then(() => {
                              queryClient.invalidateQueries({ queryKey: ['stock'] });
                            });
                          }
                        }}
                        min="1"
                        className="w-20 px-2 py-1 text-sm border border-gray-300 rounded focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                      />
                      <span className="text-xs text-gray-500">units</span>
                    </div>
                    <p className="text-xs text-gray-500 flex items-center mt-1">
                      <Clock className="h-3 w-3 mr-1" /> Last updated {getTimeSince(item.updated_at)}
                    </p>
                  </div>
                  
                  <button
                    onClick={() => handleRestockClick(item)}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-medium py-3 px-4 rounded-lg flex items-center justify-center transition-colors"
                  >
                    <Package className="h-5 w-5 mr-2" />
                    Restock Now
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Add Stock Manual Button */}
        <button
          onClick={() => {
            setSelectedProduct(null);
            setShowRestockModal(true);
          }}
          className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-4 px-6 rounded-xl flex items-center justify-center transition-colors mb-6"
        >
          <Package className="h-5 w-5 mr-2" />
          Add Stock (Manual)
        </button>

        {/* Stock Summary */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center mb-4">
            <TrendingUp className="h-5 w-5 text-primary-600 mr-2" />
            <h3 className="font-bold text-gray-900">Stock Summary</h3>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-50 rounded-lg p-4 text-center">
              <p className="text-4xl font-bold text-gray-900">{totalProducts}</p>
              <p className="text-sm text-gray-600 mt-1">Total Products</p>
            </div>
            <div className="bg-red-50 rounded-lg p-4 text-center">
              <p className="text-4xl font-bold text-red-600">{lowStockItems.length}</p>
              <p className="text-sm text-gray-600 mt-1">Low Stock</p>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && lowStockItems.length === 0 && (
          <div className="bg-green-50 border-2 border-green-200 rounded-xl p-8 text-center">
            <Package className="h-16 w-16 text-green-600 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-green-900 mb-2">All Stock Levels Good!</h3>
            <p className="text-green-700">No items currently below threshold</p>
          </div>
        )}
      </div>

      {/* Restock Modal */}
      <RestockModal
        isOpen={showRestockModal}
        onClose={() => {
          setShowRestockModal(false);
          setSelectedProduct(null);
        }}
        stockItem={selectedProduct}
        onRestockComplete={handleRestockComplete}
      />

      {/* Cart Modal */}
      {showCartModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center">
                <ShoppingCart className="h-6 w-6 text-primary-600 mr-2" />
                <h2 className="text-xl font-bold text-gray-900">
                  Restock Cart ({restockCart.length} items)
                </h2>
              </div>
              <button
                onClick={() => setShowCartModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Cart Items */}
            <div className="p-6">
              <div className="space-y-3 mb-6">
                {restockCart.map((item) => (
                  <div key={item.product_id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-bold text-gray-900">{item.product_name}</h3>
                        <p className="text-sm text-gray-600">
                          Current: {item.current_stock} → New: {item.current_stock + item.quantity_to_add}
                        </p>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.product_id)}
                        className="text-red-600 hover:text-red-700 ml-2"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="flex items-center space-x-3">
                      <button
                        onClick={() => updateCartItemQuantity(item.product_id, item.quantity_to_add - 1)}
                        className="w-10 h-10 bg-white border-2 border-gray-300 rounded-lg flex items-center justify-center text-xl font-bold text-gray-700 hover:bg-gray-100"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        value={item.quantity_to_add}
                        onChange={(e) => updateCartItemQuantity(item.product_id, parseInt(e.target.value) || 0)}
                        className="w-20 text-center text-lg font-bold border-2 border-gray-300 rounded-lg py-2"
                        min="1"
                      />
                      <button
                        onClick={() => updateCartItemQuantity(item.product_id, item.quantity_to_add + 1)}
                        className="w-10 h-10 bg-white border-2 border-gray-300 rounded-lg flex items-center justify-center text-xl font-bold text-gray-700 hover:bg-gray-100"
                      >
                        +
                      </button>
                      <span className="text-sm text-gray-600">units to add</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Reason */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason (Optional)
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all resize-none"
                  rows="2"
                  placeholder="e.g., Monthly restock from supplier"
                  maxLength={200}
                />
              </div>

              {/* Action Buttons */}
              <div className="flex space-x-3">
                <button
                  onClick={clearCart}
                  className="flex-1 px-4 py-3 bg-white border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                >
                  Clear Cart
                </button>
                <button
                  onClick={handleBatchRestock}
                  disabled={batchRestockMutation.isPending || restockCart.length === 0}
                  className="flex-1 bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-4 rounded-lg flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {batchRestockMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                      Restocking...
                    </>
                  ) : (
                    <>
                      <Package className="h-5 w-5 mr-2" />
                      Complete Restock
                    </>
                  )}
                </button>
              </div>

              {/* Error Display */}
              {batchRestockMutation.isError && (
                <div className="mt-4 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg">
                  {batchRestockMutation.error?.response?.data?.detail || 'Failed to restock items'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RestockPage;
