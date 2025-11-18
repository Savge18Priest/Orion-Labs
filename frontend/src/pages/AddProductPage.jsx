import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Package, DollarSign, AlertTriangle, CheckCircle, ArrowLeft, Tag, Hash, Upload, Plus, Trash2, List, File } from 'lucide-react';
import { productsAPI } from '../services/api';
import Header from '../components/Header';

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

const AddProductPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const [mode, setMode] = useState('single'); // 'single', 'multiple', 'csv'
  const [formData, setFormData] = useState({
    name: '',
    category: 'Other',
    price: '',
    opening_stock: ''
  });
  
  // Multiple products state
  const [productRows, setProductRows] = useState([
    { id: 1, name: '', category: 'Other', price: '', opening_stock: '' }
  ]);
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [batchResult, setBatchResult] = useState(null);

  // Single product mutation
  const createProductMutation = useMutation({
    mutationFn: (data) => productsAPI.create(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setSuccess(true);
      setError('');
      
      // Reset form after success
      setTimeout(() => {
        setFormData({
          name: '',
          category: 'Other',
          price: '',
          opening_stock: ''
        });
        setSuccess(false);
      }, 2000);
    },
    onError: (error) => {
      setError(error.response?.data?.detail || 'Failed to create product');
    }
  });

  // Batch create mutation
  const batchCreateMutation = useMutation({
    mutationFn: (data) => productsAPI.batchCreate(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setBatchResult(response.data);
      setSuccess(true);
      setError('');
      
      // Reset after delay
      setTimeout(() => {
        if (mode === 'multiple') {
          setProductRows([{ id: 1, name: '', category: 'Other', price: '', opening_stock: '' }]);
        }
        setSuccess(false);
        setBatchResult(null);
      }, 3000);
    },
    onError: (error) => {
      setError(error.response?.data?.detail || 'Failed to create products');
    }
  });

  const handleSubmitSingle = (e) => {
    e.preventDefault();
    setError('');
    
    if (!formData.name.trim()) {
      setError('Product name is required');
      return;
    }
    if (!formData.price || parseFloat(formData.price) <= 0) {
      setError('Valid price is required');
      return;
    }

    createProductMutation.mutate({
      ...formData,
      opening_stock: formData.opening_stock ? parseInt(formData.opening_stock) : 0,
    });
  };

  const handleSubmitMultiple = (e) => {
    e.preventDefault();
    setError('');
    
    // Validate rows
    const validRows = productRows.filter(row => row.name.trim() && row.price);
    
    if (validRows.length === 0) {
      setError('Please add at least one product with name and price');
      return;
    }

    const products = validRows.map(row => ({
      name: row.name.trim(),
      category: row.category,
      price: parseFloat(row.price),
      opening_stock: row.opening_stock ? parseInt(row.opening_stock) : 0
    }));

    batchCreateMutation.mutate({ products });
  };

  const handleCSVUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target.result;
        const lines = text.split('\n').filter(line => line.trim());
        
        // Skip header
        const dataLines = lines.slice(1);
        
        const products = dataLines.map(line => {
          const [name, category, price, opening_stock] = line.split(',').map(s => s.trim());
          return {
            name,
            category: category || 'Other',
            price: parseFloat(price),
            opening_stock: opening_stock ? parseInt(opening_stock) : 0
          };
        }).filter(p => p.name && p.price > 0);

        if (products.length === 0) {
          setError('No valid products found in CSV');
          return;
        }

        batchCreateMutation.mutate({ products });
      } catch (err) {
        setError('Failed to parse CSV file. Please check the format.');
      }
    };
    reader.readAsText(file);
  };

  // Multiple rows management
  const addRow = () => {
    setProductRows([...productRows, {
      id: Date.now(),
      name: '',
      category: 'Other',
      price: '',
      opening_stock: ''
    }]);
  };

  const removeRow = (id) => {
    if (productRows.length > 1) {
      setProductRows(productRows.filter(row => row.id !== id));
    }
  };

  const updateRow = (id, field, value) => {
    setProductRows(productRows.map(row =>
      row.id === id ? { ...row, [field]: value } : row
    ));
  };

  const downloadTemplate = () => {
    const template = 'name,category,price,opening_stock\nParacetamol 500mg,Pain Relief,5.50,100\nIbuprofen 400mg,Pain Relief,8.00,50';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'products_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <Header 
        title="Add Products" 
        subtitle="Add single or multiple products to your catalog"
      />
      
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl mx-auto">
        {/* Back Button */}
        <button
          onClick={() => navigate('/products')}
          className="mb-6 flex items-center text-gray-600 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="h-5 w-5 mr-2" />
          Back to Products
        </button>

        {/* Mode Selector */}
        <div className="mb-6 bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              onClick={() => setMode('single')}
              className={`p-4 rounded-lg border-2 transition-all ${
                mode === 'single' 
                  ? 'border-primary-500 bg-primary-50' 
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <Package className={`h-6 w-6 mx-auto mb-2 ${mode === 'single' ? 'text-primary-600' : 'text-gray-600'}`} />
              <p className="font-semibold">Single Product</p>
              <p className="text-sm text-gray-600">Add one product at a time</p>
            </button>

            <button
              onClick={() => setMode('multiple')}
              className={`p-4 rounded-lg border-2 transition-all ${
                mode === 'multiple' 
                  ? 'border-primary-500 bg-primary-50' 
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <List className={`h-6 w-6 mx-auto mb-2 ${mode === 'multiple' ? 'text-primary-600' : 'text-gray-600'}`} />
              <p className="font-semibold">Multiple Products</p>
              <p className="text-sm text-gray-600">Add several products in rows</p>
            </button>

            <button
              onClick={() => setMode('csv')}
              className={`p-4 rounded-lg border-2 transition-all ${
                mode === 'csv' 
                  ? 'border-primary-500 bg-primary-50' 
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <Upload className={`h-6 w-6 mx-auto mb-2 ${mode === 'csv' ? 'text-primary-600' : 'text-gray-600'}`} />
              <p className="font-semibold">CSV Upload</p>
              <p className="text-sm text-gray-600">Import from CSV file</p>
            </button>
          </div>
        </div>

        {/* Success Message */}
        {success && batchResult && (
          <div className="mb-6 bg-green-50 border-2 border-green-200 rounded-xl p-4">
            <div className="flex items-start">
              <CheckCircle className="h-6 w-6 text-green-600 mr-3 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold text-green-900 text-lg mb-2">
                  {batchResult.success} product(s) added successfully!
                </p>
                {batchResult.errors && batchResult.errors.length > 0 && (
                  <div className="mt-2">
                    <p className="text-sm font-semibold text-orange-800 mb-1">Errors:</p>
                    <ul className="text-sm text-orange-700 space-y-1">
                      {batchResult.errors.map((err, idx) => (
                        <li key={idx}>• {err}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {success && !batchResult && (
          <div className="mb-6 bg-green-50 border-2 border-green-200 rounded-xl p-4 flex items-center">
            <CheckCircle className="h-6 w-6 text-green-600 mr-3" />
            <p className="font-bold text-green-900">Product added successfully!</p>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-50 border-2 border-red-200 rounded-xl p-4 flex items-center">
            <AlertTriangle className="h-6 w-6 text-red-600 mr-3" />
            <p className="text-red-800 font-medium">{error}</p>
          </div>
        )}

        {/* Single Product Form */}
        {mode === 'single' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <form onSubmit={handleSubmitSingle} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none"
                  placeholder="e.g., Paracetamol 500mg"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Price (₵) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none"
                    placeholder="0.00"
                    step="0.01"
                    min="0.01"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Opening Stock
                  </label>
                  <input
                    type="number"
                    value={formData.opening_stock}
                    onChange={(e) => setFormData({ ...formData, opening_stock: e.target.value })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none"
                    placeholder="0"
                    min="0"
                  />
                </div>
              </div>

              <div className="flex space-x-4 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => navigate('/products')}
                  className="flex-1 px-6 py-3 bg-white border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createProductMutation.isPending}
                  className="flex-1 bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 rounded-lg disabled:opacity-50"
                >
                  {createProductMutation.isPending ? 'Adding...' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Multiple Products Form */}
        {mode === 'multiple' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Add Multiple Products</h3>
              <button
                type="button"
                onClick={addRow}
                className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Row
              </button>
            </div>

            <form onSubmit={handleSubmitMultiple} className="space-y-4">
              {productRows.map((row, index) => (
                <div key={row.id} className="grid grid-cols-12 gap-3 items-start p-4 bg-gray-50 rounded-lg">
                  <div className="col-span-12 md:col-span-3">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateRow(row.id, 'name', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      placeholder="Product name"
                    />
                  </div>
                  
                  <div className="col-span-6 md:col-span-3">
                    <select
                      value={row.category}
                      onChange={(e) => updateRow(row.id, 'category', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="col-span-3 md:col-span-2">
                    <input
                      type="number"
                      value={row.price}
                      onChange={(e) => updateRow(row.id, 'price', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      placeholder="Price"
                      step="0.01"
                      min="0.01"
                    />
                  </div>
                  
                  <div className="col-span-2 md:col-span-2">
                    <input
                      type="number"
                      value={row.opening_stock}
                      onChange={(e) => updateRow(row.id, 'opening_stock', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      placeholder="Stock"
                      min="0"
                    />
                  </div>
                  
                  <div className="col-span-1 md:col-span-2">
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      disabled={productRows.length === 1}
                      className="w-full p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-30"
                    >
                      <Trash2 className="h-5 w-5 mx-auto" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex space-x-4 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => navigate('/products')}
                  className="flex-1 px-6 py-3 bg-white border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={batchCreateMutation.isPending}
                  className="flex-1 bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 rounded-lg disabled:opacity-50"
                >
                  {batchCreateMutation.isPending ? 'Adding Products...' : `Add ${productRows.length} Product(s)`}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* CSV Upload */}
        {mode === 'csv' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="text-center py-8">
              <Upload className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-bold mb-2">Upload CSV File</h3>
              <p className="text-gray-600 mb-6">
                Upload a CSV file with your products. The file should have columns: name, category, price, opening_stock
              </p>

              <div className="flex flex-col items-center space-y-4">
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleCSVUpload}
                    className="hidden"
                    disabled={batchCreateMutation.isPending}
                  />
                  <span className="inline-flex items-center px-6 py-3 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700">
                    <File className="h-5 w-5 mr-2" />
                    {batchCreateMutation.isPending ? 'Uploading...' : 'Select CSV File'}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={downloadTemplate}
                  className="text-primary-600 hover:text-primary-700 font-medium text-sm"
                >
                  Download CSV Template
                </button>
              </div>

              <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
                <p className="font-semibold text-blue-900 mb-2">CSV Format Example:</p>
                <pre className="text-sm text-blue-800 font-mono">
                  name,category,price,opening_stock{'\n'}
                  Paracetamol 500mg,Pain Relief,5.50,100{'\n'}
                  Ibuprofen 400mg,Pain Relief,8.00,50
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AddProductPage;
