import { useAuth } from '../contexts/AuthContext';

const Header = ({ title, subtitle }) => {
  const { user } = useAuth();

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-10">
      <div className="px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
            {subtitle && (
              <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
            )}
          </div>
          
          <div className="flex items-center space-x-4">
            <div className="text-right">
              <p className="text-sm font-medium text-gray-900">
                {user?.pharmacy_name || 'No Pharmacy'}
              </p>
              <p className="text-xs text-gray-500">
                {user?.branch_name || 'No Branch'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
