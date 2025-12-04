import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const ProtectedRoute = ({ children, requireOwner = false }) => {
  const { isAuthenticated, isOwner, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Note: Password change is now optional - users see a warning banner instead of being forced to change
  // The warning banner is shown in Layout.jsx when user.must_change_password is true

  if (requireOwner && !isOwner) {
    return <Navigate to="/sales" replace />;
  }

  return children;
};

export default ProtectedRoute;
