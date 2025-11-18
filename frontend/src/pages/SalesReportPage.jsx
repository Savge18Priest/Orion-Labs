import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, Calendar, Search, FileSpreadsheet, FileText, DollarSign, CreditCard, ShoppingBag, Filter } from 'lucide-react';
import { salesAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';
import { exportToCSV, exportToPDF, formatSalesForExport } from '../utils/exportUtils';

const SalesReportPage = () => {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('today');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Fetch sales data
  const { data: salesData, isLoading } = useQuery({
    queryKey: ['sales-report', dateFilter, startDate, endDate],
    queryFn: () => {
      if (dateFilter === 'custom' && startDate && endDate) {
        // For custom range, fetch all and filter client-side
        return salesAPI.list({ page_size: 10000 });
      }
      return salesAPI.list({ period: dateFilter });
    },
    enabled: dateFilter !== 'custom' || (!!startDate && !!endDate),
  });

  const salesRecords = Array.isArray(salesData?.data) 
    ? salesData.data 
    : salesData?.data?.results || [];

  // Filter by date range for custom dates
  const dateFilteredRecords = dateFilter === 'custom' && startDate && endDate
    ? salesRecords.filter(record => {
        const recordDate = new Date(record.created_at).toISOString().split('T')[0];
        return recordDate >= startDate && recordDate <= endDate;
      })
    : salesRecords;

  // Filter by search term and payment type
  const filteredRecords = dateFilteredRecords.filter(record => {
    const matchesSearch = 
      record.product_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.attendant_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.branch_name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesPayment = paymentFilter === 'all' || record.payment_type === paymentFilter;
    
    return matchesSearch && matchesPayment;
  });

  // Calculate totals
  const totalSales = filteredRecords.reduce((sum, sale) => sum + parseFloat(sale.total_price || 0), 0);
  const totalItems = filteredRecords.reduce((sum, sale) => sum + parseInt(sale.quantity || 0), 0);
  const cashSales = filteredRecords
    .filter(s => s.payment_type === 'cash')
    .reduce((sum, sale) => sum + parseFloat(sale.total_price || 0), 0);
  const momoSales = filteredRecords
    .filter(s => s.payment_type === 'momo')
    .reduce((sum, sale) => sum + parseFloat(sale.total_price || 0), 0);

  // Get date range label
  const getDateRangeLabel = () => {
    if (dateFilter === 'custom' && startDate && endDate) {
      return `${new Date(startDate).toLocaleDateString()} - ${new Date(endDate).toLocaleDateString()}`;
    }
    return dateFilter.charAt(0).toUpperCase() + dateFilter.slice(1);
  };

  // Export handlers with totals
  const handleExportCSV = () => {
    const summary = {
      'SALES SUMMARY': '',
      'Date Range': getDateRangeLabel(),
      'Total Sales': `₵${totalSales.toFixed(2)}`,
      'Total Transactions': filteredRecords.length,
      'Total Items Sold': totalItems,
      'Cash Sales': `₵${cashSales.toFixed(2)}`,
      'Mobile Money Sales': `₵${momoSales.toFixed(2)}`,
      '': ''
    };
    
    const formattedData = formatSalesForExport(filteredRecords);
    const dataWithSummary = [summary, ...formattedData];
    
    const filename = `sales-report-${dateFilter === 'custom' ? 'custom' : dateFilter}-${new Date().toISOString().split('T')[0]}`;
    exportToCSV(dataWithSummary, filename);
  };

  const handleExportPDF = () => {
    const formattedData = formatSalesForExport(filteredRecords);
    const title = `Sales Report - ${getDateRangeLabel()}`;
    const summary = {
      totalSales,
      totalTransactions: filteredRecords.length,
      totalItems,
      cashSales,
      momoSales
    };
    exportToPDF(formattedData, 'sales-report', title, summary);
  };

  return (
    <div>
      <Header title="Sales Reports" subtitle="View and export sales data" />
      
      <div className="px-4 sm:px-6 lg:px-8 py-6">
        {/* Filters and Export */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search product, attendant..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            {/* Date Filter */}
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 appearance-none"
              >
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="weekly">This Week</option>
                <option value="monthly">This Month</option>
                <option value="custom">Custom Range</option>
              </select>
            </div>

            {/* Payment Filter */}
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 appearance-none"
              >
                <option value="all">All Payments</option>
                <option value="cash">Cash Only</option>
                <option value="momo">MoMo Only</option>
              </select>
            </div>

            {/* Export Buttons (only show when not in custom date mode or dates are selected) */}
            <div className="flex gap-2">
              {dateFilter !== 'custom' && (
                <>
                  <button
                    onClick={handleExportCSV}
                    disabled={filteredRecords.length === 0}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    <span className="hidden sm:inline">Excel</span>
                  </button>
                  <button
                    onClick={handleExportPDF}
                    disabled={filteredRecords.length === 0}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                  >
                    <FileText className="h-4 w-4" />
                    <span className="hidden sm:inline">PDF</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Custom Date Range Picker */}
          {dateFilter === 'custom' && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    max={endDate || new Date().toISOString().split('T')[0]}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    min={startDate}
                    max={new Date().toISOString().split('T')[0]}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleExportCSV}
                    disabled={!startDate || !endDate || filteredRecords.length === 0}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    Excel
                  </button>
                  <button
                    onClick={handleExportPDF}
                    disabled={!startDate || !endDate || filteredRecords.length === 0}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                  >
                    <FileText className="h-4 w-4" />
                    PDF
                  </button>
                </div>
              </div>
              {startDate && endDate && (
                <p className="mt-2 text-sm text-gray-600">
                  Showing sales from <span className="font-semibold">{new Date(startDate).toLocaleDateString()}</span> to <span className="font-semibold">{new Date(endDate).toLocaleDateString()}</span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg mr-3">
                <DollarSign className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Sales</p>
                <p className="text-2xl font-bold text-gray-900">&#8373;{totalSales.toFixed(2)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg mr-3">
                <CreditCard className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Cash Sales</p>
                <p className="text-2xl font-bold text-gray-900">₵{cashSales.toFixed(2)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg mr-3">
                <CreditCard className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">MoMo Sales</p>
                <p className="text-2xl font-bold text-gray-900">₵{momoSales.toFixed(2)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="p-2 bg-orange-100 rounded-lg mr-3">
                <ShoppingBag className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Items Sold</p>
                <p className="text-2xl font-bold text-gray-900">{totalItems}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Sales Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-12">
              <TrendingUp className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No sales records found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date/Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Product
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Quantity
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Unit Price
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Payment
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Attendant
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredRecords.map((record) => (
                    <tr key={record.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {new Date(record.created_at).toLocaleDateString()}
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(record.created_at).toLocaleTimeString('en-US', { hour12: true })}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-900">
                          {record.product_name || 'N/A'}
                        </div>
                        <div className="text-xs text-gray-500">
                          {record.branch_name || 'No Branch'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {record.quantity}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        ₵{parseFloat(record.unit_price || 0).toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                        ₵{parseFloat(record.total_price || 0).toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          record.payment_type === 'cash' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-purple-100 text-purple-800'
                        }`}>
                          {record.payment_type}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {record.attendant_name || 'Unknown'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SalesReportPage;
