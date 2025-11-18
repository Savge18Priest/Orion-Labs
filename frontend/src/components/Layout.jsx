import Sidebar from './Sidebar';
import { useState } from 'react';

const Layout = ({ children }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Sidebar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />
      <main className={`flex-1 transition-all duration-300 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
        {children}
      </main>
      <footer className={`bg-white border-t border-gray-200 py-3 text-center text-sm text-gray-600 transition-all duration-300 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
        Developed by <span className="font-semibold text-green-600">Orion Nerd_X</span>
      </footer>
    </div>
  );
};

export default Layout;
