'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Sidebar from './Sidebar';
import { useAuthStore } from '@/store/authStore';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { user, logout } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();

  // Map routes to page titles
  const getPageTitle = (path: string): string => {
    const routeMap: Record<string, string> = {
      '/dashboard': 'Dashboard',
      '/events': 'Events',
      '/events/categories': 'Event Categories',
      '/users': 'Users',
      '/users/organizers': 'Organizers',
      '/bookings': 'Bookings',
      '/tickets': 'Tickets',
      '/payments': 'Payments',
      '/payments/transactions': 'Transactions',
      '/walletmgt': 'Wallet Management',
      '/points': 'Points Management',
      '/airtime-data': 'Airtime & Data',
      '/sms': 'SMS Campaigns',
      '/promotions': 'Promotions',
      '/promotions/events': 'Featured Events',
      '/subscriptions': 'Subscriptions',
      '/analytics': 'Analytics',
      '/communities': 'Communities',
      '/notifications': 'Notifications',
      '/support-tickets': 'Support Tickets',
      '/settings': 'Settings',
      '/settings/platform-fees': 'Platform Fees Configuration',
    };

    // Check for exact match first
    if (routeMap[path]) {
      return routeMap[path];
    }

    // Check for dynamic routes (e.g., /events/[id], /users/[id])
    if (path.startsWith('/events/') && path !== '/events/categories') {
      return 'Event Details';
    }
    if (path.startsWith('/users/') && path !== '/users/organizers') {
      if (path.includes('/organizers/')) {
        return 'Organizer Details';
      }
      return 'User Details';
    }
    if (path.startsWith('/support-tickets/')) {
      return 'Support Ticket';
    }

    // Default fallback
    return 'Admin';
  };

  // Update document title when route changes
  useEffect(() => {
    const pageTitle = getPageTitle(pathname);
    document.title = `Passpro Admin - ${pageTitle}`;
  }, [pathname]);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="flex h-screen bg-gray-50 relative">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } fixed md:static inset-y-0 left-0 z-50 w-64 transition-transform duration-300 border-r border-gray-200 bg-white`}
      >
        <Sidebar />
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="bg-white shadow-sm border-b border-gray-200 h-16 flex items-center justify-between px-6">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">Admin Dashboard</h1>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right">
              <p className="text-sm font-medium text-gray-900">{user?.name}</p>
              <p className="text-xs text-gray-500">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="px-4 py-2 text-sm text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Logout
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

