'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useQueryClient } from 'react-query';
import api from '@/lib/api';

interface NavItem {
  name: string;
  href: string;
  icon: React.ReactNode;
  prefetchQuery?: string; // Query key to prefetch
  prefetchFn?: () => Promise<any>; // Function to prefetch data
}

interface NavSection {
  name: string;
  icon: React.ReactNode;
  items: NavItem[];
}

const navigation: NavSection[] = [
  {
    name: 'Events',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
    items: [
      { 
        name: 'All Events', 
        href: '/events', 
        icon: null,
        prefetchQuery: 'events',
        prefetchFn: async () => {
          const response = await api.get('/events');
          return response.data;
        },
      },
      { 
        name: 'Event Categories', 
        href: '/events/categories', 
        icon: null,
        prefetchQuery: 'event-categories',
        prefetchFn: async () => {
          const response = await api.get('/categories');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Users',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    ),
    items: [
      { 
        name: 'All Users', 
        href: '/users', 
        icon: null,
        prefetchQuery: ['users', 'all', ''],
        prefetchFn: async () => {
          const response = await api.get('/users');
          return response.data;
        },
      },
      { 
        name: 'Organizers', 
        href: '/users/organizers', 
        icon: null,
        prefetchQuery: ['users', 'organizer', ''],
        prefetchFn: async () => {
          const response = await api.get('/users', { params: { role: 'organizer' } });
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Tickets',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4v-3a2 2 0 00-2-2H5z" />
      </svg>
    ),
    items: [
      { 
        name: 'All Tickets', 
        href: '/tickets', 
        icon: null,
        prefetchQuery: 'tickets',
        prefetchFn: async () => {
          const response = await api.get('/tickets');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Bookings',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
    items: [
      { 
        name: 'All Bookings', 
        href: '/bookings', 
        icon: null,
        prefetchQuery: 'bookings',
        prefetchFn: async () => {
          const response = await api.get('/bookings');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Payments',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    items: [
      { 
        name: 'Payment Management', 
        href: '/payments', 
        icon: null,
        prefetchQuery: 'payments',
        prefetchFn: async () => {
          const response = await api.get('/payments');
          return response.data;
        },
      },
      { 
        name: 'Wallet Management', 
        href: '/walletmgt', 
        icon: null,
        prefetchQuery: 'wallet-transactions',
        prefetchFn: async () => {
          const response = await api.get('/admin/wallet/transactions');
          return response.data;
        },
      },
      { 
        name: 'Points Management', 
        href: '/points', 
        icon: null,
        prefetchQuery: 'points-transactions',
        prefetchFn: async () => {
          const response = await api.get('/admin/points/transactions');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Communities',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
    items: [
      { 
        name: 'All Communities', 
        href: '/communities', 
        icon: null,
        prefetchQuery: 'communities',
        prefetchFn: async () => {
          const response = await api.get('/communities');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Analytics',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    items: [
      { 
        name: 'Overview', 
        href: '/analytics', 
        icon: null,
        prefetchQuery: 'analytics',
        prefetchFn: async () => {
          const response = await api.get('/analytics');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Promotions',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
      </svg>
    ),
    items: [
      { 
        name: 'Promotion Plans', 
        href: '/promotions', 
        icon: null,
        prefetchQuery: 'promotion-plans',
        prefetchFn: async () => {
          const response = await api.get('/promotion-plans');
          return response.data;
        },
      },
      { 
        name: 'Promoted Events', 
        href: '/promotions/events', 
        icon: null,
        prefetchQuery: 'promoted-events',
        prefetchFn: async () => {
          const response = await api.get('/events', { params: { featured: 'true' } });
          return response.data;
        },
      },
      { 
        name: 'Subscription Plans', 
        href: '/subscriptions', 
        icon: null,
        prefetchQuery: 'subscription-plans',
        prefetchFn: async () => {
          const response = await api.get('/subscription-plans');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Notifications',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
      </svg>
    ),
    items: [
      { 
        name: 'Notification Management', 
        href: '/notifications', 
        icon: null,
        prefetchQuery: 'notification-stats',
        prefetchFn: async () => {
          const response = await api.get('/admin/notifications/stats');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Airtime & Data',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
      </svg>
    ),
    items: [
      { 
        name: 'Transactions', 
        href: '/airtime-data', 
        icon: null,
        prefetchQuery: 'airtime-data',
        prefetchFn: async () => {
          const response = await api.get('/airtime-data/transactions');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Bulk SMS',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
    ),
    items: [
      { 
        name: 'Campaigns & Messages', 
        href: '/sms', 
        icon: null,
        prefetchQuery: 'sms-campaigns',
        prefetchFn: async () => {
          const response = await api.get('/sms/campaigns');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Support',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    ),
    items: [
      { 
        name: 'Support Tickets', 
        href: '/support-tickets', 
        icon: null,
        prefetchQuery: 'support-tickets',
        prefetchFn: async () => {
          const response = await api.get('/support-tickets');
          return response.data;
        },
      },
    ],
  },
  {
    name: 'Settings',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
    items: [
      { 
        name: 'Platform Settings', 
        href: '/settings', 
        icon: null,
        prefetchQuery: 'admin-settings',
        prefetchFn: async () => {
          const response = await api.get('/admin/settings');
          return response.data;
        },
      },
      { 
        name: 'Platform Fees', 
        href: '/settings/platform-fees', 
        icon: null,
        prefetchQuery: 'platform-fees',
        prefetchFn: async () => {
          const response = await api.get('/platform-fees?include_inactive=true');
          return response.data;
        },
      },
    ],
  },
];

export default function Sidebar() {
  // Initialize with all sections collapsed
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(() => {
    return new Set(navigation.map((section) => section.name));
  });
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const toggleSection = (sectionName: string) => {
    const newCollapsed = new Set(collapsedSections);
    if (newCollapsed.has(sectionName)) {
      newCollapsed.delete(sectionName);
    } else {
      newCollapsed.add(sectionName);
    }
    setCollapsedSections(newCollapsed);
  };

  const isActive = (href: string) => {
    if (href === '/dashboard') {
      return pathname === '/dashboard';
    }
    return pathname.startsWith(href);
  };

  const handleLinkHover = (item: NavItem) => {
    // Prefetch data on hover
    if (item.prefetchQuery && item.prefetchFn) {
      queryClient.prefetchQuery(item.prefetchQuery, item.prefetchFn, {
        staleTime: 5 * 60 * 1000, // 5 minutes
      });
    }
  };

  const handleLinkClick = (item: NavItem) => {
    // Prefetch data on click as well (in case hover didn't trigger)
    if (item.prefetchQuery && item.prefetchFn) {
      queryClient.prefetchQuery(item.prefetchQuery, item.prefetchFn, {
        staleTime: 5 * 60 * 1000, // 5 minutes
      });
    }
  };

  return (
    <div className="h-full bg-white border-r border-gray-200 flex flex-col">
      {/* Logo/Brand */}
      <div className="h-16 flex items-center justify-between px-6 border-b border-gray-200">
        <Link href="/dashboard" prefetch={true} className="flex items-center">
          <Image
            src="/logo-dark.png"
            alt="Passpro"
            width={140}
            height={40}
            className="h-8 w-auto object-contain"
            priority
          />
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        {/* Dashboard Link */}
        <Link
          href="/dashboard"
          prefetch={true}
          onMouseEnter={() => {
            // Prefetch dashboard data on hover
            queryClient.prefetchQuery('dashboard-stats', async () => {
              const response = await api.get('/dashboard/stats');
              return response.data.data;
            }, {
              staleTime: 5 * 60 * 1000,
            });
          }}
          className={`flex items-center space-x-3 px-4 py-3 rounded-lg mb-2 transition-colors ${
            isActive('/dashboard')
              ? 'bg-passpro-orange-500/10 text-passpro-orange-500 font-medium'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <span>Dashboard</span>
        </Link>

        {/* Navigation Sections */}
        <div className="space-y-1">
          {navigation.map((section) => {
            const isCollapsed = collapsedSections.has(section.name);
            const hasActiveItem = section.items.some((item) => isActive(item.href));

            return (
              <div key={section.name}>
                <button
                  onClick={() => toggleSection(section.name)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-lg transition-colors ${
                    hasActiveItem
                      ? 'bg-passpro-orange-500/10 text-passpro-orange-500 font-medium'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    {section.icon}
                    <span>{section.name}</span>
                  </div>
                  <svg
                    className={`w-4 h-4 transition-transform ${isCollapsed ? '' : 'rotate-180'}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {!isCollapsed && (
                  <div className="ml-4 mt-1 space-y-1">
                    {section.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={true}
                        onMouseEnter={() => handleLinkHover(item)}
                        onClick={() => handleLinkClick(item)}
                        className={`block px-4 py-2 rounded-lg transition-colors ${
                          isActive(item.href)
                            ? 'bg-passpro-orange-500/10 text-passpro-orange-500 font-medium'
                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                        }`}
                      >
                        {item.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
