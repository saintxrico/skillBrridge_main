import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDashboardPathByRole } from './ProtectedRoute';

export default function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return <div style={{ padding: '2rem' }}>Loading...</div>;

  if (user) {
    return <Navigate to={getDashboardPathByRole(user.role)} replace />;
  }

  return children;
}
