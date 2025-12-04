import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Download,
  TrendingUp,
  DollarSign,
  Users,
  ShoppingCart,
  Calendar,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  Package,
} from 'lucide-react';
import { salesAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';

// Category colors for charts
const CATEGORY_COLORS = [
  '#6366F1', // Indigo
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#F59E0B', // Amber
  '#10B981', // Emerald
  '#06B6D4', // Cyan
  '#3B82F6', // Blue
  '#EF4444', // Red
];

// Custom tooltip for charts
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-gray-900 text-white px-4 py-3 rounded-lg shadow-xl border border-gray-700">
        <p className="font-semibold mb-1">{label}</p>
        {payload.map((entry, index) => (
          <p key={index} className="text-sm" style={{ color: entry.color }}>
            {entry.name}: {entry.name.includes('Sales') ? `₵${entry.value.toLocaleString()}` : entry.value.toLocaleString()}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

// KPI Card Component
const KPICard = ({ title, value, icon: Icon, gradient, change, changeType, prefix = '' }) => {
  const isPositive = changeType === 'positive';
  
  return (
    <div className={`relative overflow-hidden rounded-2xl p-6 text-white shadow-lg transition-all duration-300 hover:shadow-xl hover:scale-[1.02] ${gradient}`}>
      <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
      <div className="relative">
        <div className="flex items-center justify-between mb-4">
          <div className="p-3 rounded-xl bg-white/20 backdrop-blur-sm">
            <Icon className="h-6 w-6" />
          </div>
          {change !== undefined && (
            <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
              isPositive ? 'bg-green-500/20 text-green-100' : 'bg-red-500/20 text-red-100'
            }`}>
              {isPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(change)}%
            </div>
          )}
        </div>
        <p className="text-white/80 text-sm font-medium mb-1">{title}</p>
        <p className="text-3xl font-bold">{prefix}{typeof value === 'number' ? value.toLocaleString() : value}</p>
      </div>
    </div>
  );
};

const AdminSalesReportPage = () => {
  const { user } = useAuth();
  const [selectedEmployee, setSelectedEmployee] = useState('all');
  const [dateRange, setDateRange] = useState('monthly');
  const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState(false);
  const [isDateDropdownOpen, setIsDateDropdownOpen] = useState(false);

  // Fetch employees
  const { data: employeesData } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => {
      const response = await fetch('http://127.0.0.1:8000/api/auth/users/', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      if (!response.ok) throw new Error('Failed to fetch employees');
      const data = await response.json();
      return Array.isArray(data) ? data : (data.results || []);
    },
  });

  const employees = employeesData || [];

  // Fetch sales data
  const { data: salesData, isLoading } = useQuery({
    queryKey: ['sales-report', dateRange],
    queryFn: () => salesAPI.list({ period: dateRange, page_size: 10000 }),
  });

  // Process sales data
  const processedData = useMemo(() => {
    const records = Array.isArray(salesData?.data) 
      ? salesData.data 
      : salesData?.data?.results || [];
    
    // Filter by selected employee if not "all"
    const filteredRecords = selectedEmployee === 'all' 
      ? records 
      : records.filter(sale => sale.attendant === selectedEmployee);

    // Calculate totals
    const totalSales = filteredRecords.reduce((sum, sale) => sum + parseFloat(sale.total_price || 0), 0);
    const totalOrders = filteredRecords.length;
    const avgOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

    // Calculate growth by comparing current period to previous period
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    // Define period lengths in days
    const periodDays = {
      today: 1,
      yesterday: 1,
      weekly: 7,
      monthly: 30,
      quarterly: 90,
      half_year: 180,
      yearly: 365,
    };
    
    const days = periodDays[dateRange] || 30;
    const currentPeriodStart = new Date(today);
    currentPeriodStart.setDate(currentPeriodStart.getDate() - days);
    
    const previousPeriodStart = new Date(currentPeriodStart);
    previousPeriodStart.setDate(previousPeriodStart.getDate() - days);
    
    // Split records into current and previous period
    let currentPeriodSales = 0;
    let previousPeriodSales = 0;
    
    filteredRecords.forEach(sale => {
      const saleDate = new Date(sale.created_at || sale.sale_date);
      const saleAmount = parseFloat(sale.total_price || 0);
      
      if (saleDate >= currentPeriodStart) {
        currentPeriodSales += saleAmount;
      } else if (saleDate >= previousPeriodStart && saleDate < currentPeriodStart) {
        previousPeriodSales += saleAmount;
      }
    });
    
    // Calculate growth percentage
    let growth = 0;
    if (previousPeriodSales > 0) {
      growth = Math.round(((currentPeriodSales - previousPeriodSales) / previousPeriodSales) * 100);
    } else if (currentPeriodSales > 0) {
      growth = 100; // If no previous sales but has current sales, 100% growth
    }

    // Group by month for line chart
    const monthlyData = {};
    filteredRecords.forEach(sale => {
      const date = new Date(sale.created_at || sale.sale_date);
      const monthKey = date.toLocaleString('default', { month: 'short' });
      
      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = { month: monthKey, sales: 0, orders: 0 };
      }
      monthlyData[monthKey].sales += parseFloat(sale.total_price || 0);
      monthlyData[monthKey].orders += 1;
    });

    // Convert to array and sort by month
    const monthOrder = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlySales = Object.values(monthlyData).sort((a, b) => 
      monthOrder.indexOf(a.month) - monthOrder.indexOf(b.month)
    );

    // Group by category/product for pie chart
    const categoryData = {};
    filteredRecords.forEach(sale => {
      const category = sale.product_name || 'Other';
      if (!categoryData[category]) {
        categoryData[category] = { name: category, value: 0 };
      }
      categoryData[category].value += parseFloat(sale.total_price || 0);
    });

    // Get top 6 categories and group rest as "Other"
    const sortedCategories = Object.values(categoryData)
      .sort((a, b) => b.value - a.value);
    
    let topCategories = sortedCategories.slice(0, 6);
    const otherValue = sortedCategories.slice(6).reduce((sum, cat) => sum + cat.value, 0);
    
    if (otherValue > 0) {
      topCategories.push({ name: 'Other', value: otherValue });
    }

    // Add colors to categories
    const categoryBreakdown = topCategories.map((cat, index) => ({
      ...cat,
      color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
    }));

    return {
      totalSales,
      totalOrders,
      avgOrderValue,
      growth,
      monthlySales,
      categoryBreakdown,
      currentPeriodSales,
      previousPeriodSales,
    };
  }, [salesData, selectedEmployee, dateRange]);

  // Get selected employee name
  const getSelectedEmployeeName = () => {
    if (selectedEmployee === 'all') return 'All Employees';
    const emp = employees.find(e => e.id === selectedEmployee);
    return emp?.full_name || 'Unknown';
  };

  // Date range options
  const dateRangeOptions = [
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: 'weekly', label: 'This Week' },
    { value: 'monthly', label: 'This Month' },
    { value: 'quarterly', label: 'This Quarter' },
    { value: 'half_year', label: 'Last 6 Months' },
    { value: 'yearly', label: 'This Year' },
  ];

  // Download report function - generates PDF
  const handleDownloadReport = () => {
    try {
      const employeeName = getSelectedEmployeeName();
      const timestamp = new Date().toISOString().split('T')[0];
      const dateRangeLabel = dateRangeOptions.find(d => d.value === dateRange)?.label || dateRange;
      
      // Create new PDF document
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      
      // Header
      doc.setFillColor(79, 70, 229); // Primary indigo color
      doc.rect(0, 0, pageWidth, 40, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(24);
      doc.setFont('helvetica', 'bold');
      doc.text('Sales Performance Report', pageWidth / 2, 20, { align: 'center' });
      
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.text(`${user?.pharmacy_name || 'HappyPharmacy'} - ${user?.branch_name || 'Main Branch'}`, pageWidth / 2, 32, { align: 'center' });
      
      // Report info section
      doc.setTextColor(100, 100, 100);
      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 50);
      doc.text(`Period: ${dateRangeLabel}`, 14, 57);
      doc.text(`Employee Filter: ${employeeName}`, 14, 64);
      
      // Summary Metrics Section
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Summary Metrics', 14, 78);
      
      // Metrics table
      let lastY = 82;
      autoTable(doc, {
        startY: 82,
        head: [['Metric', 'Value']],
        body: [
          ['Total Sales', `GHS ${processedData.totalSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`],
          ['Total Orders', processedData.totalOrders.toLocaleString()],
          ['Average Order Value', `GHS ${processedData.avgOrderValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`],
          ['Growth Rate', `${processedData.growth >= 0 ? '+' : ''}${processedData.growth}%`],
        ],
        theme: 'striped',
        headStyles: { fillColor: [79, 70, 229], textColor: 255 },
        alternateRowStyles: { fillColor: [245, 245, 255] },
        margin: { left: 14, right: 14 },
        didDrawPage: (data) => {
          lastY = data.cursor.y;
        },
      });
      
      // Sales by Period Section
      if (processedData.monthlySales.length > 0) {
        const currentY = lastY + 15;
        
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 30, 30);
        doc.text('Sales by Period', 14, currentY);
        
        autoTable(doc, {
          startY: currentY + 4,
          head: [['Period', 'Sales (GHS)', 'Orders']],
          body: processedData.monthlySales.map(item => [
            item.month,
            `GHS ${item.sales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            item.orders.toLocaleString(),
          ]),
          theme: 'striped',
          headStyles: { fillColor: [79, 70, 229], textColor: 255 },
          alternateRowStyles: { fillColor: [245, 245, 255] },
          margin: { left: 14, right: 14 },
          didDrawPage: (data) => {
            lastY = data.cursor.y;
          },
        });
      }
      
      // Category Breakdown Section
      if (processedData.categoryBreakdown.length > 0) {
        const currentY = lastY + 15;
        
        // Check if we need a new page
        if (currentY > 240) {
          doc.addPage();
          doc.setFontSize(14);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(30, 30, 30);
          doc.text('Product/Category Breakdown', 14, 20);
          
          autoTable(doc, {
            startY: 24,
            head: [['Product/Category', 'Sales (GHS)', 'Percentage']],
            body: processedData.categoryBreakdown.map(cat => [
              cat.name,
              `GHS ${cat.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              `${processedData.totalSales > 0 ? ((cat.value / processedData.totalSales) * 100).toFixed(1) : 0}%`,
            ]),
            theme: 'striped',
            headStyles: { fillColor: [79, 70, 229], textColor: 255 },
            alternateRowStyles: { fillColor: [245, 245, 255] },
            margin: { left: 14, right: 14 },
          });
        } else {
          doc.setFontSize(14);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(30, 30, 30);
          doc.text('Product/Category Breakdown', 14, currentY);
          
          autoTable(doc, {
            startY: currentY + 4,
            head: [['Product/Category', 'Sales (GHS)', 'Percentage']],
            body: processedData.categoryBreakdown.map(cat => [
              cat.name,
              `GHS ${cat.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              `${processedData.totalSales > 0 ? ((cat.value / processedData.totalSales) * 100).toFixed(1) : 0}%`,
            ]),
            theme: 'striped',
            headStyles: { fillColor: [79, 70, 229], textColor: 255 },
            alternateRowStyles: { fillColor: [245, 245, 255] },
            margin: { left: 14, right: 14 },
          });
        }
      }
      
      // Footer
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(
          `Page ${i} of ${pageCount}`,
          pageWidth / 2,
          doc.internal.pageSize.getHeight() - 10,
          { align: 'center' }
        );
        doc.text(
          'Generated by HappyPharmacy POS System',
          pageWidth / 2,
          doc.internal.pageSize.getHeight() - 5,
          { align: 'center' }
        );
      }
      
      // Save the PDF
      doc.save(`sales-report-${employeeName.replace(/\s+/g, '-').toLowerCase()}-${timestamp}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF report. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <Header title="Sales Analytics" subtitle="Comprehensive sales performance dashboard" />
      
      <div className="px-4 sm:px-6 lg:px-8 py-6">
        {/* Header Section */}
        <div className="mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Sales Reports</h1>
              <p className="text-gray-600 mt-1">Track performance, analyze trends, and monitor employee accountability</p>
            </div>
            
            {/* Date Range Filter */}
            <div className="relative">
              <button
                onClick={() => setIsDateDropdownOpen(!isDateDropdownOpen)}
                className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl shadow-sm hover:bg-gray-50 transition-colors"
              >
                <Calendar className="h-4 w-4 text-gray-500" />
                <span className="text-gray-700 font-medium">
                  {dateRangeOptions.find(d => d.value === dateRange)?.label}
                </span>
                <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${isDateDropdownOpen ? 'rotate-180' : ''}`} />
              </button>
              
              {isDateDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-20">
                  {dateRangeOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => {
                        setDateRange(option.value);
                        setIsDateDropdownOpen(false);
                      }}
                      className={`w-full px-4 py-2 text-left hover:bg-gray-50 transition-colors ${
                        dateRange === option.value ? 'text-blue-600 bg-blue-50' : 'text-gray-700'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Employee Filter & Download Section */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          {/* Employee Dropdown */}
          <div className="relative flex-1 max-w-xs">
            <button
              onClick={() => setIsEmployeeDropdownOpen(!isEmployeeDropdownOpen)}
              className="w-full flex items-center justify-between gap-2 px-4 py-3 bg-white border border-gray-200 rounded-xl shadow-sm hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <Users className="h-4 w-4 text-purple-600" />
                </div>
                <span className="text-gray-700 font-medium">{getSelectedEmployeeName()}</span>
              </div>
              <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${isEmployeeDropdownOpen ? 'rotate-180' : ''}`} />
            </button>
            
            {isEmployeeDropdownOpen && (
              <div className="absolute left-0 right-0 mt-2 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-20 max-h-64 overflow-y-auto">
                <button
                  onClick={() => {
                    setSelectedEmployee('all');
                    setIsEmployeeDropdownOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left hover:bg-gray-50 transition-colors flex items-center gap-3 ${
                    selectedEmployee === 'all' ? 'text-blue-600 bg-blue-50' : 'text-gray-700'
                  }`}
                >
                  <Users className="h-4 w-4" />
                  All Employees
                </button>
                {employees.map((emp) => (
                  <button
                    key={emp.id}
                    onClick={() => {
                      setSelectedEmployee(emp.id);
                      setIsEmployeeDropdownOpen(false);
                    }}
                    className={`w-full px-4 py-2.5 text-left hover:bg-gray-50 transition-colors ${
                      selectedEmployee === emp.id ? 'text-blue-600 bg-blue-50' : 'text-gray-700'
                    }`}
                  >
                    <p className="font-medium">{emp.full_name}</p>
                    <p className="text-xs text-gray-500 capitalize">{emp.role}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Download Button */}
          <button
            onClick={handleDownloadReport}
            disabled={isLoading}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl shadow-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-300 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="h-5 w-5" />
            <span className="font-medium">Download Report</span>
          </button>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <KPICard
                title="Total Sales"
                value={processedData.totalSales.toFixed(2)}
                prefix="₵"
                icon={DollarSign}
                gradient="bg-gradient-to-br from-blue-500 to-blue-700"
                change={processedData.growth > 0 ? processedData.growth : undefined}
                changeType={processedData.growth >= 0 ? 'positive' : 'negative'}
              />
              <KPICard
                title="Total Orders"
                value={processedData.totalOrders}
                icon={ShoppingCart}
                gradient="bg-gradient-to-br from-purple-500 to-purple-700"
              />
              <KPICard
                title="Average Order Value"
                value={processedData.avgOrderValue.toFixed(2)}
                prefix="₵"
                icon={Package}
                gradient="bg-gradient-to-br from-emerald-500 to-emerald-700"
              />
              <KPICard
                title="Growth Rate"
                value={`${processedData.growth >= 0 ? '+' : ''}${processedData.growth}%`}
                icon={TrendingUp}
                gradient="bg-gradient-to-br from-orange-500 to-orange-700"
                change={Math.abs(processedData.growth)}
                changeType={processedData.growth >= 0 ? 'positive' : 'negative'}
              />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              {/* Line Chart - Sales Trend */}
              <div className="lg:col-span-2 bg-white rounded-2xl shadow-lg p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Sales Trend</h3>
                    <p className="text-sm text-gray-500">Monthly sales performance</p>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                      <span className="text-gray-600">Sales</span>
                    </div>
                  </div>
                </div>
                
                {processedData.monthlySales.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={processedData.monthlySales}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis 
                        dataKey="month" 
                        stroke="#9CA3AF"
                        tick={{ fill: '#6B7280', fontSize: 12 }}
                      />
                      <YAxis 
                        stroke="#9CA3AF"
                        tick={{ fill: '#6B7280', fontSize: 12 }}
                        tickFormatter={(value) => `₵${value >= 1000 ? `${(value/1000).toFixed(0)}k` : value}`}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Line
                        type="monotone"
                        dataKey="sales"
                        name="Sales"
                        stroke="#3B82F6"
                        strokeWidth={3}
                        dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                        activeDot={{ r: 6, fill: '#3B82F6' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-gray-400">
                    <div className="text-center">
                      <TrendingUp className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No sales data available</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Doughnut Chart - Category Breakdown */}
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900">Sales by Category</h3>
                  <p className="text-sm text-gray-500">Product distribution</p>
                </div>
                
                {processedData.categoryBreakdown.length > 0 ? (
                  <>
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie
                          data={processedData.categoryBreakdown}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={2}
                          dataKey="value"
                        >
                          {processedData.categoryBreakdown.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value) => `₵${value.toLocaleString()}`}
                          contentStyle={{
                            backgroundColor: '#1F2937',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#fff',
                          }}
                          itemStyle={{
                            color: '#fff',
                          }}
                          labelStyle={{
                            color: '#fff',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    
                    {/* Legend */}
                    <div className="mt-4 space-y-2">
                      {processedData.categoryBreakdown.slice(0, 5).map((cat, index) => (
                        <div key={index} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <div 
                              className="w-3 h-3 rounded-full" 
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="text-gray-600 truncate max-w-[120px]">{cat.name}</span>
                          </div>
                          <span className="text-gray-900 font-medium">₵{cat.value.toFixed(0)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="h-[280px] flex items-center justify-center text-gray-400">
                    <div className="text-center">
                      <Package className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No category data</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bar Chart - Monthly Orders */}
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Monthly Orders</h3>
                  <p className="text-sm text-gray-500">Number of orders per month</p>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-purple-500"></div>
                    <span className="text-gray-600">Orders</span>
                  </div>
                </div>
              </div>
              
              {processedData.monthlySales.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={processedData.monthlySales}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis 
                      dataKey="month" 
                      stroke="#9CA3AF"
                      tick={{ fill: '#6B7280', fontSize: 12 }}
                    />
                    <YAxis 
                      stroke="#9CA3AF"
                      tick={{ fill: '#6B7280', fontSize: 12 }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar 
                      dataKey="orders" 
                      name="Orders"
                      fill="url(#purpleGradient)" 
                      radius={[4, 4, 0, 0]}
                      maxBarSize={50}
                    />
                    <defs>
                      <linearGradient id="purpleGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8B5CF6" />
                        <stop offset="100%" stopColor="#6366F1" />
                      </linearGradient>
                    </defs>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-gray-400">
                  <div className="text-center">
                    <ShoppingCart className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No order data available</p>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Click outside to close dropdowns */}
      {(isEmployeeDropdownOpen || isDateDropdownOpen) && (
        <div 
          className="fixed inset-0 z-10" 
          onClick={() => {
            setIsEmployeeDropdownOpen(false);
            setIsDateDropdownOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default AdminSalesReportPage;
