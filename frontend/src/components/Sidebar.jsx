import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  Users, 
  Settings, 
  LogOut, 
  Menu,
  X,
  ChevronLeft,
  Activity,
  TrendingUp,
  FileText,
  Tag,
  PackagePlus,
  Receipt
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Sidebar = ({ isCollapsed, setIsCollapsed }) => {
  const { user, logout, isOwner } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const menuItems = [
    // Employee items
    ...(!isOwner ? [
      {
        icon: ShoppingCart,
        label: 'Sales Entry',
        path: '/sales',
        color: 'text-green-600',
        bgColor: 'bg-green-50',
        hoverColor: 'hover:bg-green-100',
      },
      {
        icon: Package,
        label: 'Restock',
        path: '/restock',
        color: 'text-blue-600',
        bgColor: 'bg-blue-50',
        hoverColor: 'hover:bg-blue-100',
      },
      {
        icon: Tag,
        label: 'Products',
        path: '/products',
        color: 'text-teal-600',
        bgColor: 'bg-teal-50',
        hoverColor: 'hover:bg-teal-100',
      },
      {
        icon: PackagePlus,
        label: 'Add Product',
        path: '/products/add',
        color: 'text-indigo-600',
        bgColor: 'bg-indigo-50',
        hoverColor: 'hover:bg-indigo-100',
      },
      {
        icon: Receipt,
        label: 'My Sales',
        path: '/my-sales',
        color: 'text-emerald-600',
        bgColor: 'bg-emerald-50',
        hoverColor: 'hover:bg-emerald-100',
      },
      {
        icon: Settings,
        label: 'Settings',
        path: '/settings',
        color: 'text-gray-600',
        bgColor: 'bg-gray-50',
        hoverColor: 'hover:bg-gray-100',
      },
    ] : []),
    
    // Manager and Owner items
    ...((isOwner || user?.role === 'manager') ? [
      {
        icon: Users,
        label: 'Employees',
        path: '/employees',
        color: 'text-purple-600',
        bgColor: 'bg-purple-50',
        hoverColor: 'hover:bg-purple-100',
      },
    ] : []),
    
    // Owner only items
    ...(isOwner ? [
      {
        icon: LayoutDashboard,
        label: 'Dashboard',
        path: '/dashboard',
        color: 'text-orange-600',
        bgColor: 'bg-orange-50',
        hoverColor: 'hover:bg-orange-100',
      },
      {
        icon: FileText,
        label: 'Sales Analytics',
        path: '/admin-reports',
        color: 'text-blue-600',
        bgColor: 'bg-blue-50',
        hoverColor: 'hover:bg-blue-100',
      },
      {
        icon: Settings,
        label: 'Settings',
        path: '/settings',
        color: 'text-gray-600',
        bgColor: 'bg-gray-50',
        hoverColor: 'hover:bg-gray-100',
      },
    ] : []),
  ];

  const handleNavigate = (path) => {
    navigate(path);
    setIsMobileOpen(false);
  };

  const isActive = (path) => location.pathname === path;

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setIsMobileOpen(!isMobileOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-lg shadow-md hover:bg-gray-50 transition-colors"
      >
        {isMobileOpen ? (
          <X className="h-6 w-6 text-gray-700" />
        ) : (
          <Menu className="h-6 w-6 text-gray-700" />
        )}
      </button>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black bg-opacity-50 z-30"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full bg-white border-r border-gray-200 shadow-lg z-40
          transition-all duration-300 ease-in-out
          ${isCollapsed ? 'w-20' : 'w-64'}
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            {!isCollapsed && (
              <div className="flex items-center space-x-2">
                <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-700 rounded-lg flex items-center justify-center">
                  <Activity className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-gray-900">{user?.pharmacy_name || 'HappyPharmacy'}</h1>
                  <p className="text-xs text-gray-500">{user?.branch_name || 'Main Branch'}</p>
                </div>
              </div>
            )}
            
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="hidden lg:block p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronLeft className={`h-5 w-5 text-gray-600 transition-transform ${isCollapsed ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* User Info */}
          <div className={`p-4 border-b border-gray-200 ${isCollapsed ? 'px-2' : ''}`}>
            <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'space-x-3'}`}>
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-sm">
                  {user?.first_name?.charAt(0)}{user?.last_name?.charAt(0)}
                </span>
              </div>
              {!isCollapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">
                    {user?.full_name}
                  </p>
                  <p className="text-xs text-gray-500 capitalize">{user?.role}</p>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="flex-1 overflow-y-auto py-4 px-3">
            <div className="space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                
                return (
                  <button
                    key={item.path}
                    onClick={() => handleNavigate(item.path)}
                    className={`
                      w-full flex items-center rounded-lg transition-all duration-200
                      ${isCollapsed ? 'justify-center p-3' : 'space-x-3 px-3 py-2.5'}
                      ${active 
                        ? `${item.bgColor} ${item.color} shadow-sm` 
                        : `text-gray-700 ${item.hoverColor}`
                      }
                    `}
                    title={isCollapsed ? item.label : ''}
                  >
                    <Icon className={`h-5 w-5 flex-shrink-0 ${active ? item.color : ''}`} />
                    {!isCollapsed && (
                      <span className={`text-sm font-medium ${active ? 'font-semibold' : ''}`}>
                        {item.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Logout Button */}
          <div className="p-3 border-t border-gray-200">
            <button
              onClick={handleLogout}
              className={`
                w-full flex items-center text-red-600 hover:bg-red-50 rounded-lg transition-colors
                ${isCollapsed ? 'justify-center p-3' : 'space-x-3 px-3 py-2.5'}
              `}
              title={isCollapsed ? 'Logout' : ''}
            >
              <LogOut className="h-5 w-5 flex-shrink-0" />
              {!isCollapsed && <span className="text-sm font-medium">Logout</span>}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
