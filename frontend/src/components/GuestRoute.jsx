import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth, getDashboardPath } from '../context/AuthContext';

export default function GuestRoute() {
  const { user, loading } = useAuth();

  if (loading) return <div style={{ padding: '2rem' }}>Loading...</div>;
  if (user) return <Navigate to={getDashboardPath(user.role)} replace />;

  return <Outlet />;
}
