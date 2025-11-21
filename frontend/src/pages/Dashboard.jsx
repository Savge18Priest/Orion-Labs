import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, Package, AlertTriangle, DollarSign, CreditCard, ShoppingBag, Calendar, Users, Award, Activity, Clock, LogIn, LogOut, ArrowRight } from 'lucide-react';
import { dashboardAPI, productsAPI, attendanceAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';
import SyncStatus from '../components/SyncStatus';

const Dashboard = () => {
  const { user } = useAuth();
  const [period, setPeriod] = useState('weekly'); // today, weekly
  const [activityPage, setActivityPage] = useState(1);
  const activityPerPage = 5;

  // Fetch summary
  const { data: summaryData, isLoading: summaryLoading } = useQuery({
    queryKey: ['dashboard', 'summary', period],
    queryFn: () => dashboardAPI.summary({ period }),
  });

  // Fetch low stock items
  const { data: lowStockData } = useQuery({
    queryKey: ['products', 'low-stock'],
    queryFn: () => productsAPI.lowStock(),
  });

  // Fetch employee sales performance
  const { data: employeeSalesData } = useQuery({
    queryKey: ['employee-sales', period],
    queryFn: async () => {
      const response = await fetch(`http://127.0.0.1:8000/api/sales/?period=${period}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      if (!response.ok) throw new Error('Failed to fetch sales');
      const data = await response.json();
      const sales = Array.isArray(data) ? data : (data.results || []);
      
      // Group sales by attendant
      const salesByEmployee = sales.reduce((acc, sale) => {
        const attendantId = sale.attendant || 'unknown';
        const attendantName = sale.attendant_name || 'Unknown';
        
        if (!acc[attendantId]) {
          acc[attendantId] = {
            id: attendantId,
            name: attendantName,
            totalSales: 0,
            totalTransactions: 0,
            cashSales: 0,
            momoSales: 0,
          };
        }
        
        acc[attendantId].totalSales += parseFloat(sale.total_price || 0);
        acc[attendantId].totalTransactions += 1;
        
        if (sale.payment_type === 'cash') {
          acc[attendantId].cashSales += parseFloat(sale.total_price || 0);
        } else if (sale.payment_type === 'momo') {
          acc[attendantId].momoSales += parseFloat(sale.total_price || 0);
        }
        
        return acc;
      }, {});
      
      // Convert to array and sort by total sales
      return Object.values(salesByEmployee).sort((a, b) => b.totalSales - a.totalSales);
    },
    enabled: user?.role === 'owner',
  });

  // Fetch recent activity
  const { data: recentActivityData } = useQuery({
    queryKey: ['recent-activity'],
    queryFn: async () => {
      const response = await fetch('http://127.0.0.1:8000/api/sales/?limit=10', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      if (!response.ok) throw new Error('Failed to fetch activity');
      const data = await response.json();
      return Array.isArray(data) ? data : (data.results || []);
    },
    enabled: user?.role === 'owner',
  });

  // Fetch today's attendance
  const { data: attendanceData } = useQuery({
    queryKey: ['attendance', 'today'],
    queryFn: () => attendanceAPI.today(),
    enabled: user?.role === 'owner',
  });

  const summary = summaryData?.data || {};

  const StatCard = ({ icon: Icon, title, value, subtitle, color = 'primary' }) => (
    <div className="card">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600 mb-1">{title}</p>
          <p className="text-3xl font-bold text-gray-900">{value}</p>
          {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 bg-${color}-100 rounded-lg`}>
          <Icon className={`h-6 w-6 text-${color}-600`} />
        </div>
      </div>
    </div>
  );

  return (
    <div>
      <Header title="Dashboard" subtitle="Track your pharmacy performance" />
      
      <div className="px-4 sm:px-6 lg:px-8 py-6">
        <SyncStatus />

        {/* Period Selector */}
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Sales Overview</h2>
          <div className="bg-white rounded-lg shadow p-1 flex">
            <button
              onClick={() => setPeriod('today')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                period === 'today'
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              Today
            </button>
            <button
              onClick={() => setPeriod('weekly')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                period === 'weekly'
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              This Week
            </button>
          </div>
        </div>

        {summaryLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
          </div>
        ) : (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
              <StatCard
                icon={DollarSign}
                title="Total Sales"
                value={`₵${summary.total_sales?.toFixed(2) || '0.00'}`}
                subtitle={`${summary.transaction_count || 0} transactions`}
                color="green"
              />
              <StatCard
                icon={CreditCard}
                title="Cash Sales"
                value={`₵${summary.cash_sales?.toFixed(2) || '0.00'}`}
                subtitle={`${summary.cash_percentage?.toFixed(0) || 0}% of total`}
                color="blue"
              />
              <StatCard
                icon={CreditCard}
                title="MoMo Sales"
                value={`₵${summary.momo_sales?.toFixed(2) || '0.00'}`}
                subtitle={`${summary.momo_percentage?.toFixed(0) || 0}% of total`}
                color="purple"
              />
              <StatCard
                icon={ShoppingBag}
                title="Items Sold"
                value={summary.items_sold || '0'}
                subtitle="Total units"
                color="orange"
              />
            </div>

            {/* Two Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Selling Products */}
              <div className="card">
                <div className="flex items-center mb-4">
                  <TrendingUp className="h-5 w-5 text-primary-600 mr-2" />
                  <h3 className="text-lg font-bold text-gray-900">Top Selling Products</h3>
                </div>
                <div className="space-y-3">
                  {summary.top_products && summary.top_products.length > 0 ? (
                    summary.top_products.map((product, index) => (
                      <div key={product.product_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center flex-1">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm mr-3 ${
                            index === 0 ? 'bg-yellow-100 text-yellow-700' :
                            index === 1 ? 'bg-gray-200 text-gray-700' :
                            index === 2 ? 'bg-orange-100 text-orange-700' :
                            'bg-gray-100 text-gray-600'
                          }`}>
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">{product.product_name}</p>
                            <p className="text-sm text-gray-500">{product.quantity_sold} units sold</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-primary-600">₵{product.total_revenue?.toFixed(2)}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-gray-500 text-center py-8">No sales data yet</p>
                  )}
                </div>
              </div>

              {/* Low Stock Items */}
              <div className="card">
                <div className="flex items-center mb-4">
                  <AlertTriangle className="h-5 w-5 text-red-600 mr-2" />
                  <h3 className="text-lg font-bold text-gray-900">Low Stock Alert</h3>
                </div>
                <div className="space-y-3">
                  {lowStockData?.data?.results && lowStockData.data.results.length > 0 ? (
                    lowStockData.data.results.map((item) => (
                      <div key={item.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200">
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">{item.product_name}</p>
                          <p className="text-sm text-gray-600">{item.branch_name}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-red-600">{item.quantity}</p>
                          <p className="text-xs text-gray-500">Min: {item.low_stock_threshold}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8">
                      <Package className="h-12 w-12 text-gray-300 mx-auto mb-2" />
                      <p className="text-sm text-gray-500">All stock levels are good!</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Daily Breakdown (Weekly View Only) */}
            {period === 'weekly' && summary.daily_breakdown && summary.daily_breakdown.length > 0 && (
              <div className="card mt-6">
                <div className="flex items-center mb-4">
                  <Calendar className="h-5 w-5 text-primary-600 mr-2" />
                  <h3 className="text-lg font-bold text-gray-900">Daily Breakdown</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3">
                  {summary.daily_breakdown.map((day) => {
                    const maxSales = Math.max(...summary.daily_breakdown.map(d => d.total_sales));
                    const heightPercent = maxSales > 0 ? (day.total_sales / maxSales) * 100 : 0;
                    
                    return (
                      <div key={day.date} className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs font-medium text-gray-600 mb-2">
                          {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })}
                        </p>
                        <div className="h-24 flex items-end mb-2">
                          <div 
                            className="w-full bg-primary-600 rounded-t"
                            style={{ height: `${Math.max(heightPercent, 5)}%` }}
                          ></div>
                        </div>
                        <p className="font-bold text-gray-900 text-sm">₵{day.total_sales?.toFixed(0)}</p>
                        <p className="text-xs text-gray-500">{day.count} sales</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Payment Methods Breakdown */}
            
            {/* Employee Performance Leaderboard - Owner Only */}
            {user?.role === 'owner' && employeeSalesData && employeeSalesData.length > 0 && (
              <div className="card mt-6">
                <div className="flex items-center mb-4">
                  <Users className="h-5 w-5 text-primary-600 mr-2" />
                  <h3 className="text-lg font-bold text-gray-900">Employee Performance</h3>
                </div>
                <div className="space-y-3">
                  {employeeSalesData.map((employee, index) => (
                    <div 
                      key={employee.id} 
                      className={`flex items-center justify-between p-4 rounded-lg transition-all ${
                        index < 3 
                          ? 'bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-200' 
                          : 'bg-white border-gray-200'
                      }`}
                    >
                      <div className="flex items-center flex-1">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold mr-3 ${
                          index === 0 ? 'bg-yellow-400 text-white' :
                          index === 1 ? 'bg-gray-400 text-white' :
                          index === 2 ? 'bg-orange-400 text-white' :
                          'bg-gray-200 text-gray-600'
                        }`}>
                          {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-bold text-gray-900">{employee.name}</p>
                          <div className="flex gap-4 mt-1">
                            <p className="text-xs text-gray-600">
                              {employee.totalTransactions} transactions
                            </p>
                            {employee.cashSales > 0 && (
                              <p className="text-xs text-green-600">
                                Cash: ₵{employee.cashSales.toFixed(2)}
                              </p>
                            )}
                            {employee.momoSales > 0 && (
                              <p className="text-xs text-purple-600">
                                MoMo: ₵{employee.momoSales.toFixed(2)}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-primary-600">
                          ₵{employee.totalSales.toFixed(2)}
                        </p>
                        <p className="text-xs text-gray-500">Total Sales</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Employee Attendance - Owner Only */}
            {user?.role === 'owner' && attendanceData?.data && attendanceData.data.length > 0 && (
              <div className="card mt-6">
                <div className="flex items-center mb-4">
                  <Clock className="h-5 w-5 text-primary-600 mr-2" />
                  <h3 className="text-lg font-bold text-gray-900">Today's Attendance</h3>
                  <span className="ml-auto text-sm text-gray-600">
                    {attendanceData.data.filter(a => !a.logout_time).length} currently working
                  </span>
                </div>
                <div className="space-y-3">
                  {attendanceData.data.slice(0, 5).map((attendance) => {
                    const loginTime = new Date(attendance.login_time);
                    const logoutTime = attendance.logout_time ? new Date(attendance.logout_time) : null;
                    
                    // Calculate work hours
                    let hoursWorked = null;
                    if (logoutTime) {
                      // Already logged out - calculate total hours worked
                      const diff = logoutTime - loginTime;
                      hoursWorked = (diff / (1000 * 60 * 60)).toFixed(1);
                    } else {
                      // Still working - calculate hours so far
                      const now = new Date();
                      const diff = now - loginTime;
                      hoursWorked = (diff / (1000 * 60 * 60)).toFixed(1);
                    }
                    
                    // Get initials from user_name
                    const nameParts = attendance.user_name?.split(' ') || ['U', 'N'];
                    const initials = nameParts.map(part => part.charAt(0)).join('').substring(0, 2).toUpperCase();
                    
                    return (
                      <div 
                        key={attendance.id} 
                        className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200"
                      >
                        <div className="flex items-center flex-1">
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center mr-3 ${
                            attendance.logout_time 
                              ? 'bg-gray-200 text-gray-600' 
                              : 'bg-green-100 text-green-600'
                          }`}>
                            <span className="font-bold text-lg">
                              {initials}
                            </span>
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-gray-900">
                              {attendance.user_name || 'Unknown Employee'}
                            </p>
                            <p className="text-xs text-gray-500 mb-1">
                              {attendance.branch_name || 'No Branch'} • {attendance.user_role || 'No Role'}
                            </p>
                            <div className="flex gap-4">
                              <div className="flex items-center text-xs text-gray-600">
                                <LogIn className="h-3 w-3 mr-1 text-green-600" />
                                <span>
                                  {loginTime.toLocaleTimeString('en-US', { 
                                    hour: 'numeric', 
                                    minute: '2-digit',
                                    hour12: true 
                                  })}
                                </span>
                              </div>
                              {logoutTime && (
                                <div className="flex items-center text-xs text-gray-600">
                                  <LogOut className="h-3 w-3 mr-1 text-red-600" />
                                  <span>
                                    {logoutTime.toLocaleTimeString('en-US', { 
                                      hour: 'numeric', 
                                      minute: '2-digit',
                                      hour12: true 
                                    })}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div>
                            <p className="text-lg font-bold text-gray-900">
                              {hoursWorked}h
                            </p>
                            <p className="text-xs text-gray-500">
                              {attendance.logout_time ? 'Worked' : 'Working'}
                            </p>
                          </div>
                          {!attendance.logout_time && (
                            <div className="flex items-center justify-end mt-1">
                              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse mr-2"></div>
                              <p className="text-xs font-medium text-green-600">Active</p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                
                {/* View All Button */}
                {attendanceData.data.length > 5 && (
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <button
                      onClick={() => window.location.href = '/attendance'}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-primary-600 hover:text-primary-700 hover:bg-primary-50 rounded-lg transition-colors"
                    >
                      View All {attendanceData.data.length} Records
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Recent Activity - Owner Only */}
            {user?.role === 'owner' && recentActivityData && recentActivityData.length > 0 && (
              <div className="card mt-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center">
                    <Activity className="h-5 w-5 text-primary-600 mr-2" />
                    <h3 className="text-lg font-bold text-gray-900">Recent Sales Activity</h3>
                  </div>
                  {recentActivityData && recentActivityData.length > activityPerPage && (
                    <span className="text-sm text-gray-500">
                      Page {activityPage} of {Math.ceil(recentActivityData.length / activityPerPage)}
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {recentActivityData && recentActivityData
                    .slice((activityPage - 1) * activityPerPage, activityPage * activityPerPage)
                    .map((sale) => (
                    <div 
                      key={sale.id} 
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-center flex-1">
                        <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center mr-3">
                          <Package className="h-4 w-4 text-primary-600" />
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 text-sm">
                            {sale.product_name}
                          </p>
                          <p className="text-xs text-gray-500">
                            By {sale.attendant_name || 'Unknown'} • {sale.quantity} units • {sale.payment_type}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-gray-900 text-sm">
                          ₵{parseFloat(sale.total_price || 0).toFixed(2)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(sale.created_at).toLocaleTimeString('en-US', { 
                            hour: 'numeric', 
                            minute: '2-digit',
                            hour12: true 
                          })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                {recentActivityData && recentActivityData.length > activityPerPage && (
                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-gray-200">
                    <button
                      onClick={() => setActivityPage(prev => Math.max(1, prev - 1))}
                      disabled={activityPage === 1}
                      className="flex items-center text-sm text-gray-600 hover:text-gray-900 disabled:text-gray-400 disabled:cursor-not-allowed font-medium"
                    >
                      <ArrowRight className="h-4 w-4 mr-1 rotate-180" />
                      Previous
                    </button>
                    <span className="text-sm text-gray-500">
                      {((activityPage - 1) * activityPerPage) + 1}-{Math.min(activityPage * activityPerPage, recentActivityData.length)} of {recentActivityData.length}
                    </span>
                    <button
                      onClick={() => setActivityPage(prev => Math.min(Math.ceil(recentActivityData.length / activityPerPage), prev + 1))}
                      disabled={activityPage >= Math.ceil(recentActivityData.length / activityPerPage)}
                      className="flex items-center text-sm text-gray-600 hover:text-gray-900 disabled:text-gray-400 disabled:cursor-not-allowed font-medium"
                    >
                      Next
                      <ArrowRight className="h-4 w-4 ml-1" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Dashboard;