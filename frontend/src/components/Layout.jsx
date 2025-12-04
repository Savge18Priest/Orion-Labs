import Sidebar from './Sidebar';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AlertTriangle, X, Settings } from 'lucide-react';

const Layout = ({ children }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { mustChangePassword, user, clearMustChangePassword } = useAuth();
  const [showPasswordWarning, setShowPasswordWarning] = useState(false);
  const [warningDismissed, setWarningDismissed] = useState(false);

  // Show warning banner for employees who need to change password
  useEffect(() => {
    // Check if warning was dismissed in this session
    const dismissed = sessionStorage.getItem('password_warning_dismissed');
    if (dismissed) {
      setWarningDismissed(true);
    }
    
    // Show warning if user must change password and hasn't dismissed it
    if (mustChangePassword && !dismissed) {
      setShowPasswordWarning(true);
    }
  }, [mustChangePassword]);

  const handleDismissWarning = () => {
    setShowPasswordWarning(false);
    setWarningDismissed(true);
    sessionStorage.setItem('password_warning_dismissed', 'true');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Sidebar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />
      <main className={`flex-1 transition-all duration-300 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
        {/* Password Change Warning Banner */}
        {showPasswordWarning && !warningDismissed && (
          <div className={`bg-amber-50 border-b border-amber-200 transition-all duration-300`}>
            <div className="px-4 py-3 sm:px-6">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex-shrink-0">
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                  </div>
                  <p className="text-sm font-medium text-amber-800">
                    <span className="font-semibold">Security Notice:</span> You're using a temporary password. Please change it for your account security.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    to="/settings"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-amber-800 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors"
                  >
                    <Settings className="h-4 w-4" />
                    Go to Settings
                  </Link>
                  <button
                    onClick={handleDismissWarning}
                    className="flex-shrink-0 p-1 text-amber-600 hover:text-amber-800 hover:bg-amber-100 rounded transition-colors"
                    title="Dismiss"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {children}
      </main>
      <footer className={`bg-white border-t border-gray-200 py-3 text-center text-sm text-gray-600 transition-all duration-300 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
        Developed by <span className="font-semibold text-green-600">Orion Nerd_X</span>
      </footer>
    </div>
  );
};

export default Layout;
