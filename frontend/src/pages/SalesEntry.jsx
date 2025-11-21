import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { Search, Plus, Minus, ShoppingCart, DollarSign, Smartphone, AlertTriangle, CheckCircle, PackagePlus, Trash2, X, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { productsAPI, salesAPI } from '../services/api';
import { addPendingSale } from '../services/db';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';
import SyncStatus from '../components/SyncStatus';
import AddProductModal from '../components/AddProductModal';

const SalesEntry = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [cart, setCart] = useState([]);
  const [paymentType, setPaymentType] = useState('cash');
  const [message, setMessage] = useState(null);
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [recentSalesPage, setRecentSalesPage] = useState(1);
  const recentSalesPerPage = 5;

  // Fetch products with stock
  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ['products', 'with-stock', searchTerm],
    queryFn: () => productsAPI.withStock({ search: searchTerm }),
    enabled: searchTerm.length >= 2,
  });

  // Fetch today's total
  const { data: todayTotal } = useQuery({
    queryKey: ['sales', 'today-total'],
    queryFn: () => salesAPI.todayTotal(),
  });

  // Fetch recent sales
  const { data: recentSales } = useQuery({
    queryKey: ['sales', 'recent'],
    queryFn: () => salesAPI.recent(),
  });

  // Create sale mutation
  const createSaleMutation = useMutation({
    mutationFn: async (salesData) => {
      // Create multiple sales, one for each cart item
      const results = await Promise.all(
        salesData.map(saleData => salesAPI.create(saleData))
      );
      return results;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      showMessage(`Sale completed! ${cart.length} item(s) recorded successfully.`, 'success');
      resetForm();
    },
    onError: async (error) => {
      // If offline or network error, save to IndexedDB
      if (!navigator.onLine || error.message === 'Network Error') {
        // Save each cart item as offline sale
        for (const item of cart) {
          const offlineSale = {
            id: uuidv4(),
            branch: user.branch,
            product: item.product.id,
            attendant: user.id,
            quantity: item.quantity,
            unit_price: item.product.price,
            total_price: (item.quantity * parseFloat(item.product.price)).toFixed(2),
            payment_type: paymentType,
          };
          await addPendingSale(offlineSale);
        }
        showMessage('Sale saved offline. Will sync when connection returns.', 'warning');
        resetForm();
      } else {
        const errorMsg = error.response?.data?.detail || 'Failed to record sale';
        showMessage(errorMsg, 'error');
      }
    },
  });

  const addToCart = (product, quantity = 1) => {
    // Check if product already in cart
    const existingItemIndex = cart.findIndex(item => item.product.id === product.id);
    
    if (existingItemIndex >= 0) {
      // Update quantity if already in cart
      const newCart = [...cart];
      const newQuantity = newCart[existingItemIndex].quantity + quantity;
      
      if (newQuantity > product.current_stock) {
        showMessage('Insufficient stock', 'error');
        return;
      }
      
      newCart[existingItemIndex].quantity = newQuantity;
      setCart(newCart);
      showMessage(`Added to cart: ${product.name}`, 'success');
    } else {
      // Add new item to cart
      if (quantity > product.current_stock) {
        showMessage('Insufficient stock', 'error');
        return;
      }
      
      setCart([...cart, {
        id: uuidv4(),
        product,
        quantity
      }]);
      showMessage(`Added to cart: ${product.name}`, 'success');
    }
    
    // Don't clear search term - allow adding multiple products
    // setSearchTerm('');
  };

  const updateCartItemQuantity = (itemId, newQuantity) => {
    const item = cart.find(i => i.id === itemId);
    if (!item) return;
    
    if (newQuantity < 1) {
      removeFromCart(itemId);
      return;
    }
    
    if (newQuantity > item.product.current_stock) {
      showMessage('Insufficient stock', 'error');
      return;
    }
    
    setCart(cart.map(i => 
      i.id === itemId ? { ...i, quantity: newQuantity } : i
    ));
  };

  const removeFromCart = (itemId) => {
    setCart(cart.filter(item => item.id !== itemId));
  };

  const clearCart = () => {
    setCart([]);
  };

  const handleProductSelect = (product) => {
    addToCart(product, 1);
  };

  const handleProductAdded = async (product) => {
    // Refetch products to get updated stock info
    await queryClient.invalidateQueries({ queryKey: ['products'] });
    
    // Fetch the newly created product with stock info
    try {
      const response = await productsAPI.withStock({ search: product.name });
      const productWithStock = response.data.results?.find(p => p.id === product.id);
      
      if (productWithStock) {
        addToCart(productWithStock, 1);
      } else {
        // Fallback: use product data but add default stock
        addToCart({ ...product, current_stock: product.opening_stock || 0 }, 1);
      }
    } catch (error) {
      // Fallback: use product as-is
      addToCart({ ...product, current_stock: product.opening_stock || 0 }, 1);
    }
    
    showMessage('Product added successfully!', 'success');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (cart.length === 0) {
      showMessage('Please add items to cart', 'error');
      return;
    }

    if (!user?.branch) {
      showMessage('No branch assigned to your account', 'error');
      return;
    }

    // Validate stock for all items
    for (const item of cart) {
      if (item.quantity > item.product.current_stock) {
        showMessage(`Insufficient stock for ${item.product.name}`, 'error');
        return;
      }
    }

    // Create sale data for each cart item
    const salesData = cart.map(item => ({
      branch: user.branch,
      product: item.product.id,
      quantity: item.quantity,
      unit_price: item.product.price,
      total_price: (item.quantity * parseFloat(item.product.price)).toFixed(2),
      payment_type: paymentType,
    }));

    createSaleMutation.mutate(salesData);
  };

  const resetForm = () => {
    setCart([]);
    setPaymentType('cash');
    setSearchTerm('');
  };

  const showMessage = (text, type) => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 5000);
  };

  const cartTotal = cart.reduce((sum, item) => 
    sum + (item.quantity * parseFloat(item.product.price)), 0
  ).toFixed(2);

  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div>
      <Header title="Sales Entry" subtitle="Record pharmacy sales and manage inventory" />
      
      <div className="px-4 sm:px-6 lg:px-8 py-6">
        <SyncStatus />

        {/* Today's Total */}
        <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-xl shadow-lg p-6 mb-6 text-white">
          <h3 className="text-sm font-medium opacity-90">Today's Sales</h3>
          <p className="text-4xl font-bold mt-2">
            ₵{todayTotal?.data?.total?.toFixed(2) || '0.00'}
          </p>
          <p className="text-sm opacity-75 mt-1">
            {todayTotal?.data?.count || 0} transactions
          </p>
        </div>

        {/* Message */}
        {message && (
          <div className={`mb-4 p-4 rounded-lg flex items-center ${
            message.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' :
            message.type === 'warning' ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' :
            'bg-red-50 text-red-800 border border-red-200'
          }`}>
            {message.type === 'success' ? <CheckCircle className="h-5 w-5 mr-2" /> :
             message.type === 'warning' ? <AlertTriangle className="h-5 w-5 mr-2" /> :
             <AlertTriangle className="h-5 w-5 mr-2" />}
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Product Search */}
            <div className="card">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Add Products</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Search Product
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="input-field pl-10 pr-10"
                    placeholder="Type product name to add to cart..."
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  )}
                </div>

                {/* Search Results */}
                {searchTerm.length >= 2 && (
                  <div className="mt-2 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                    {productsLoading ? (
                      <div className="p-4 text-center text-gray-500">Searching...</div>
                    ) : productsData?.data?.results?.length > 0 ? (
                      productsData.data.results.map((product) => {
                        const inCart = cart.find(item => item.product.id === product.id);
                        return (
                          <button
                            key={product.id}
                            type="button"
                            onClick={() => handleProductSelect(product)}
                            className={`w-full p-3 hover:bg-gray-50 border-b border-gray-100 last:border-0 text-left transition-colors ${
                              inCart ? 'bg-primary-50' : ''
                            }`}
                          >
                            <div className="flex justify-between items-start">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="font-medium text-gray-900">{product.name}</p>
                                  {inCart && (
                                    <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-primary-100 text-primary-800 rounded-full">
                                      <CheckCircle className="h-3 w-3 mr-1" />
                                      {inCart.quantity} in cart
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm text-gray-500">{product.category}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-primary-600">₵{product.price}</p>
                                <p className={`text-xs ${product.is_low_stock ? 'text-red-600' : 'text-gray-500'}`}>
                                  {product.current_stock} in stock
                                </p>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="p-4">
                        <p className="text-center text-gray-500 mb-3">
                          No products found for "{searchTerm}"
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowAddProductModal(true)}
                          className="w-full flex items-center justify-center px-4 py-3 bg-primary-50 text-primary-700 border-2 border-primary-200 rounded-lg hover:bg-primary-100 transition-colors font-medium"
                        >
                          <PackagePlus className="h-5 w-5 mr-2" />
                          Add "{searchTerm}" as New Product
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Shopping Cart */}
            <div className="card">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900 flex items-center">
                  <ShoppingCart className="h-5 w-5 mr-2" />
                  Cart ({cart.length} {cart.length === 1 ? 'item' : 'items'})
                </h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-sm text-red-600 hover:text-red-800 font-medium"
                  >
                    Clear Cart
                  </button>
                )}
              </div>

              {cart.length > 0 ? (
                <div>
                  {/* Cart Summary - Fixed at Top */}
                  <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-lg p-4 mb-4 text-white shadow-lg sticky top-0 z-10">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm opacity-90">Subtotal</p>
                        <p className="text-xs opacity-75">{cartItemCount} items</p>
                      </div>
                      <p className="text-3xl font-bold">₵{cartTotal}</p>
                    </div>
                  </div>

                  {/* Cart Items - Grid of Cards */}
                  <div className="max-h-[500px] overflow-y-auto mb-4 pr-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {cart.map((item) => (
                        <div 
                          key={item.id} 
                          className="bg-white border-2 border-gray-200 rounded-xl p-4 hover:border-primary-400 hover:shadow-lg transition-all relative group"
                        >
                          {/* Remove Button */}
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            className="absolute top-2 right-2 text-gray-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-full transition-all opacity-0 group-hover:opacity-100"
                          >
                            <X className="h-4 w-4" />
                          </button>

                          {/* Product Name */}
                          <div className="mb-3 pr-6">
                            <h3 className="font-bold text-gray-900 text-base leading-tight line-clamp-2">
                              {item.product.name}
                            </h3>
                            <div className="flex items-center gap-2 mt-1">
                              <p className="text-xs text-gray-500">{item.product.category}</p>
                              <span className="text-xs text-gray-400">• {item.product.current_stock} in stock</span>
                            </div>
                            {item.product.is_low_stock && (
                              <span className="inline-flex items-center text-xs text-amber-600 mt-1">
                                <AlertTriangle className="h-3 w-3 mr-0.5" />
                                Low stock
                              </span>
                            )}
                          </div>

                          {/* Quantity Controls in Card */}
                          <div className="flex items-center justify-center gap-3 mb-3 bg-gray-50 rounded-lg p-2">
                            <button
                              type="button"
                              onClick={() => updateCartItemQuantity(item.id, item.quantity - 1)}
                              className="p-1.5 bg-white hover:bg-primary-50 border border-gray-300 hover:border-primary-400 rounded-md transition-colors"
                            >
                              <Minus className="h-4 w-4 text-gray-700" />
                            </button>
                            <span className="text-lg font-bold text-gray-900 min-w-[2.5rem] text-center">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartItemQuantity(item.id, item.quantity + 1)}
                              className="p-1.5 bg-white hover:bg-primary-50 border border-gray-300 hover:border-primary-400 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
                              disabled={item.quantity >= item.product.current_stock}
                            >
                              <Plus className="h-4 w-4 text-gray-700" />
                            </button>
                          </div>

                          {/* Price */}
                          <div className="text-center pt-3 border-t border-gray-200">
                            <p className="text-xs text-gray-500">₵{item.product.price} × {item.quantity}</p>
                            <p className="text-xl font-bold text-primary-600 mt-1">
                              ₵{(item.quantity * parseFloat(item.product.price)).toFixed(2)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Payment Type */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Payment Method
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPaymentType('cash')}
                        className={`p-3 rounded-lg border-2 transition-all ${
                          paymentType === 'cash'
                            ? 'border-primary-600 bg-primary-50'
                            : 'border-gray-300 bg-white hover:bg-gray-50'
                        }`}
                      >
                        <DollarSign className={`h-6 w-6 mx-auto mb-1 ${
                          paymentType === 'cash' ? 'text-primary-600' : 'text-gray-400'
                        }`} />
                        <span className="text-sm font-medium">Cash</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentType('momo')}
                        className={`p-3 rounded-lg border-2 transition-all ${
                          paymentType === 'momo'
                            ? 'border-primary-600 bg-primary-50'
                            : 'border-gray-300 bg-white hover:bg-gray-50'
                        }`}
                      >
                        <Smartphone className={`h-6 w-6 mx-auto mb-1 ${
                          paymentType === 'momo' ? 'text-primary-600' : 'text-gray-400'
                        }`} />
                        <span className="text-sm font-medium">Mobile Money</span>
                      </button>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    onClick={handleSubmit}
                    disabled={cart.length === 0 || createSaleMutation.isPending}
                    className="w-full btn-primary flex items-center justify-center text-lg py-4"
                  >
                    {createSaleMutation.isPending ? (
                      <>
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                        Processing...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="h-5 w-5 mr-2" />
                        Complete Sale - ₵{cartTotal}
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="text-center py-12">
                  <ShoppingCart className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">Your cart is empty</p>
                  <p className="text-sm text-gray-400 mt-1">Search and add products to get started</p>
                </div>
              )}
            </div>
          </div>

          {/* Recent Sales */}
          <div className="lg:col-span-1">
            <div className="card">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Sales</h3>
              <div className="space-y-3">
                {recentSales?.data?.length > 0 ? (
                  <>
                    {recentSales.data
                      .slice((recentSalesPage - 1) * recentSalesPerPage, recentSalesPage * recentSalesPerPage)
                      .map((sale) => (
                        <div key={sale.id} className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 text-sm">{sale.product_name}</p>
                              <p className="text-xs text-gray-500 mt-1">
                                {sale.quantity} × ₵{sale.unit_price}
                              </p>
                              <p className="text-xs text-gray-400 mt-1">
                                {new Date(sale.sale_date).toLocaleTimeString('en-US', {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-primary-600">₵{sale.total_price}</p>
                              <span className={`inline-block px-2 py-0.5 text-xs rounded-full mt-1 ${
                                sale.payment_type === 'cash' 
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}>
                                {sale.payment_type === 'cash' ? 'Cash' : 'MoMo'}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    
                    {/* Pagination */}
                    {recentSales.data.length > recentSalesPerPage && (
                      <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                        <button
                          onClick={() => setRecentSalesPage(prev => Math.max(1, prev - 1))}
                          disabled={recentSalesPage === 1}
                          className="flex items-center text-sm text-gray-600 hover:text-gray-900 disabled:text-gray-400 disabled:cursor-not-allowed"
                        >
                          <ChevronLeft className="h-4 w-4 mr-1" />
                          Previous
                        </button>
                        <span className="text-xs text-gray-500">
                          Page {recentSalesPage} of {Math.ceil(recentSales.data.length / recentSalesPerPage)}
                        </span>
                        <button
                          onClick={() => setRecentSalesPage(prev => Math.min(Math.ceil(recentSales.data.length / recentSalesPerPage), prev + 1))}
                          disabled={recentSalesPage >= Math.ceil(recentSales.data.length / recentSalesPerPage)}
                          className="flex items-center text-sm text-gray-600 hover:text-gray-900 disabled:text-gray-400 disabled:cursor-not-allowed"
                        >
                          Next
                          <ChevronRight className="h-4 w-4 ml-1" />
                        </button>
                      </div>
                    )}
                    
                    {/* View All Sales Link */}
                    <Link 
                      to="/my-sales" 
                      className="mt-3 block w-full text-center py-2.5 px-4 bg-primary-50 hover:bg-primary-100 text-primary-700 font-medium rounded-lg transition-colors border border-primary-200 hover:border-primary-300"
                    >
                      <span className="flex items-center justify-center">
                        View All Sales
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </span>
                    </Link>
                  </>
                ) : (
                  <p className="text-sm text-gray-500 text-center py-8">No recent sales</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Product Modal */}
      <AddProductModal
        isOpen={showAddProductModal}
        onClose={() => setShowAddProductModal(false)}
        searchTerm={searchTerm}
        onProductAdded={handleProductAdded}
      />
    </div>
  );
};

export default SalesEntry;
