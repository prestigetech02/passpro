'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';

export default function ProtectedRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, user, _hasHydrated, token } = useAuthStore();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    // Wait for Zustand to hydrate from localStorage
    if (!_hasHydrated) {
      return;
    }

    // Check if we have a token in localStorage as fallback
    const storedToken = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const hasToken = token || storedToken;

    // Skip auth check for login page
    if (pathname === '/login') {
      setIsChecking(false);
      return;
    }

    if (!hasToken || !isAuthenticated || user?.role !== 'admin') {
      router.push('/login');
    } else {
      setIsChecking(false);
    }
  }, [_hasHydrated, isAuthenticated, user, token, router, pathname]);

  // Skip protection for login page
  if (pathname === '/login') {
    return <>{children}</>;
  }

  // Show loading while checking authentication (minimal delay)
  if (!_hasHydrated || isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}


