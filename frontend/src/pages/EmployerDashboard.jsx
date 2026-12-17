import React, { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function EmployerDashboard() {
  const { user, logout } = useAuth();
  const [info, setInfo] = useState('');

  useEffect(() => {
    api.get('/employer/overview').then((res) => setInfo(res.data.message));
  }, []);

  return (
    <div style={{ maxWidth: 800, margin: '2rem auto', fontFamily: 'sans-serif', padding: '0 1rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Employer Dashboard — {user?.name}</h2>
        <button onClick={logout}>Logout</button>
      </header>
      <p>{info}</p>
      <p>Employers can manage job postings here. Job seeker portfolio routes are restricted.</p>
    </div>
  );
}
