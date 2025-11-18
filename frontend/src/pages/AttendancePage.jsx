import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, LogIn, LogOut, Calendar, Filter, Search, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { attendanceAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';
import { exportToCSV, exportToPDF, formatAttendanceForExport } from '../utils/exportUtils';

const AttendancePage = () => {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('today');

  // Calculate date range based on filter
  const getDateParam = (filter) => {
    const today = new Date();
    let date = new Date();
    
    switch(filter) {
      case 'yesterday':
        date.setDate(today.getDate() - 1);
        return date.toISOString().split('T')[0];
      case 'week':
        date.setDate(today.getDate() - 7);
        return date.toISOString().split('T')[0];
      case 'month':
        date.setMonth(today.getMonth() - 1);
        return date.toISOString().split('T')[0];
      case 'today':
      default:
        return null; // Use today endpoint
    }
  };

  // Fetch ALL attendance records once (use a stable query key)
  const { data: allAttendanceData, isLoading: isLoadingAll } = useQuery({
    queryKey: ['attendance', 'all'],
    queryFn: () => attendanceAPI.list({ page_size: 1000 }),
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Also fetch today's data as fallback (we know this works)
  const { data: todayAttendanceData, isLoading: isLoadingToday } = useQuery({
    queryKey: ['attendance', 'today'],
    queryFn: () => attendanceAPI.today(),
    staleTime: 60 * 1000, // Cache for 1 minute
  });

  const isLoading = isLoadingAll && isLoadingToday;

  // Extract records - prefer all records if available, fallback to today's data
  const allFromList = Array.isArray(allAttendanceData?.data) 
    ? allAttendanceData.data 
    : Array.isArray(allAttendanceData?.results)
    ? allAttendanceData.results
    : [];

  const todayRecords = Array.isArray(todayAttendanceData?.data) 
    ? todayAttendanceData.data 
    : Array.isArray(todayAttendanceData?.results)
    ? todayAttendanceData.results
    : [];

  // Use whichever has data (prefer all records)
  const allRecords = allFromList.length > 0 ? allFromList : todayRecords;

  console.log('All records from list:', allFromList.length);
  console.log('Today records:', todayRecords.length);
  console.log('Using records:', allRecords.length);
  console.log('Date filter:', dateFilter);
  
  // Show sample dates if we have records
  if (allRecords.length > 0) {
    console.log('Sample record dates:', allRecords.slice(0, 3).map(r => r.date));
  }

  // Filter by date range on frontend
  const filterByDate = (records) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    console.log('Today normalized:', today);
    console.log('Starting to filter', records.length, 'records');
    
    const filtered = records.filter(record => {
      const recordDate = new Date(record.date);
      // Normalize to start of day for comparison
      const recordDay = new Date(recordDate.getFullYear(), recordDate.getMonth(), recordDate.getDate());
      
      let matches = false;
      
      switch(dateFilter) {
        case 'today': {
          matches = recordDay.getTime() === today.getTime();
          break;
        }
        case 'yesterday': {
          const yesterday = new Date(today);
          yesterday.setDate(today.getDate() - 1);
          matches = recordDay.getTime() === yesterday.getTime();
          break;
        }
        case 'week': {
          const weekAgo = new Date(today);
          weekAgo.setDate(today.getDate() - 6); // Last 7 days including today
          matches = recordDay >= weekAgo && recordDay <= today;
          if (matches || record.date === allRecords[0]?.date) { // Log first match or first record
            console.log('Week filter - Record:', record.date, 'RecordDay:', recordDay, 'WeekAgo:', weekAgo, 'Today:', today, 'Matches:', matches);
          }
          break;
        }
        case 'month': {
          const monthAgo = new Date(today);
          monthAgo.setDate(today.getDate() - 29); // Last 30 days including today
          matches = recordDay >= monthAgo && recordDay <= today;
          if (matches || record.date === allRecords[0]?.date) { // Log first match or first record
            console.log('Month filter - Record:', record.date, 'RecordDay:', recordDay, 'MonthAgo:', monthAgo, 'Today:', today, 'Matches:', matches);
          }
          break;
        }
        default:
          matches = true;
      }
      
      return matches;
    });
    
    console.log('Filtered down to', filtered.length, 'records');
    return filtered;
  };

  // Apply date filter first
  const dateFilteredRecords = filterByDate(allRecords);

  // Filter by search term
  const filteredRecords = dateFilteredRecords.filter(record => 
    record.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.branch_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.user_role?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Export handlers
  const handleExportCSV = () => {
    const formattedData = formatAttendanceForExport(filteredRecords);
    const filename = `attendance-${dateFilter}-${new Date().toISOString().split('T')[0]}`;
    exportToCSV(formattedData, filename);
  };

  const handleExportPDF = () => {
    const formattedData = formatAttendanceForExport(filteredRecords);
    const title = `Attendance Records - ${dateFilter.charAt(0).toUpperCase() + dateFilter.slice(1)}`;
    exportToPDF(formattedData, 'attendance-report', title);
  };

  return (
    <div>
      <Header title="Attendance Records" subtitle="Track employee work hours and attendance" />
      
      <div className="px-4 sm:px-6 lg:px-8 py-6">
        {/* Filters and Export */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name, branch, or role..."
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
                <option value="week">This Week</option>
                <option value="month">This Month</option>
              </select>
            </div>

            {/* Export Buttons */}
            <div className="flex gap-2">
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
            </div>
          </div>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg mr-3">
                <Clock className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Records</p>
                <p className="text-2xl font-bold text-gray-900">{filteredRecords.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg mr-3">
                <LogIn className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Currently Working</p>
                <p className="text-2xl font-bold text-gray-900">
                  {filteredRecords.filter(r => !r.logout_time).length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="p-2 bg-red-100 rounded-lg mr-3">
                <LogOut className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Completed</p>
                <p className="text-2xl font-bold text-gray-900">
                  {filteredRecords.filter(r => r.logout_time).length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg mr-3">
                <Clock className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Avg Hours</p>
                <p className="text-2xl font-bold text-gray-900">
                  {filteredRecords.length > 0
                    ? (filteredRecords.reduce((acc, r) => {
                        if (r.logout_time) {
                          const diff = new Date(r.logout_time) - new Date(r.login_time);
                          return acc + diff / (1000 * 60 * 60);
                        }
                        return acc;
                      }, 0) / filteredRecords.filter(r => r.logout_time).length || 0).toFixed(1)
                    : '0'}h
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Attendance Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-12">
              <Clock className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No attendance records found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Employee
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Branch
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Login Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Logout Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Hours Worked
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredRecords.map((record) => {
                    const loginTime = new Date(record.login_time);
                    const logoutTime = record.logout_time ? new Date(record.logout_time) : null;
                    
                    let hoursWorked = null;
                    if (logoutTime) {
                      const diff = logoutTime - loginTime;
                      hoursWorked = (diff / (1000 * 60 * 60)).toFixed(1);
                    } else {
                      const now = new Date();
                      const diff = now - loginTime;
                      hoursWorked = (diff / (1000 * 60 * 60)).toFixed(1);
                    }

                    const nameParts = record.user_name?.split(' ') || ['U', 'N'];
                    const initials = nameParts.map(part => part.charAt(0)).join('').substring(0, 2).toUpperCase();

                    return (
                      <tr key={record.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center mr-3 ${
                              record.logout_time ? 'bg-gray-200 text-gray-600' : 'bg-green-100 text-green-600'
                            }`}>
                              <span className="font-bold text-sm">{initials}</span>
                            </div>
                            <div>
                              <div className="text-sm font-medium text-gray-900">
                                {record.user_name || 'Unknown'}
                              </div>
                              <div className="text-sm text-gray-500 capitalize">
                                {record.user_role || 'No Role'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{record.branch_name || 'No Branch'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center text-sm text-gray-900">
                            <LogIn className="h-4 w-4 text-green-600 mr-2" />
                            {loginTime.toLocaleTimeString('en-US', {
                              hour: 'numeric',
                              minute: '2-digit',
                              hour12: true
                            })}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {logoutTime ? (
                            <div className="flex items-center text-sm text-gray-900">
                              <LogOut className="h-4 w-4 text-red-600 mr-2" />
                              {logoutTime.toLocaleTimeString('en-US', {
                                hour: 'numeric',
                                minute: '2-digit',
                                hour12: true
                              })}
                            </div>
                          ) : (
                            <span className="text-sm text-gray-500">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">{hoursWorked}h</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {record.logout_time ? (
                            <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">
                              Completed
                            </span>
                          ) : (
                            <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse mr-1.5 mt-0.5"></div>
                              Active
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AttendancePage;
