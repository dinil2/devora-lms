import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import type { UserRole } from '@/shared/lib/database.types';
import { Skeleton } from '@/shared/ui/States';

function FullPageLoader() {
  return (
    <div className="min-h-dvh bg-paper flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4">
        <Skeleton className="h-10 w-48 mx-auto" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

export function RequireRole({
  roles,
  loginPath = '/login',
  children,
}: {
  roles: UserRole[];
  loginPath?: string;
  children: React.ReactNode;
}) {
  const { loading, user, profile } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  if (!user || !profile) {
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }
  if (!profile.is_active) {
    return (
      <div className="min-h-dvh bg-paper flex items-center justify-center p-6">
        <div className="max-w-md bg-surface border border-hairline rounded-card p-6 text-center space-y-3">
          <h1 className="font-display text-2xl font-semibold">Account Deactivated</h1>
          <p className="text-sm text-muted">
            Your account is currently inactive. Please contact your teacher on WhatsApp.
          </p>
        </div>
      </div>
    );
  }
  if (!roles.includes(profile.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
