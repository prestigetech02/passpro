'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';

export default function Home() {
  const router = useRouter();
  const { isAuthenticated, _hasHydrated, token } = useAuthStore();

  useEffect(() => {
    // Wait for Zustand to hydrate from localStorage
    if (!_hasHydrated) {
      return;
    }

    // Check if we have a token in localStorage as fallback
    const storedToken = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const hasToken = token || storedToken;

    if (hasToken && isAuthenticated) {
      router.push('/dashboard');
    } else {
      router.push('/login');
    }
  }, [_hasHydrated, isAuthenticated, token, router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading...</p>
      </div>
    </div>
  );
}

