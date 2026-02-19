import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import AdminLogin from './AdminLogin';
import Signup from './Signup';

const API_URL = process.env.REACT_APP_API_URL || '/api';

const Auth = ({ theme, onToggleTheme }) => {
  const [canSignup, setCanSignup] = useState(false);
  const [hasUsers, setHasUsers] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      // Check if user is already logged in
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const response = await axios.get(`${API_URL}/auth/validate`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (response.data.valid) {
            // User is logged in, redirect to admin panel
            navigate('/admin');
            return;
          }
        } catch (err) {
          // Token invalid, clear it
          localStorage.removeItem('token');
          localStorage.removeItem('username');
        }
      }

      // Check user count and signup availability
      try {
        const response = await axios.get(`${API_URL}/auth/check-users`);
        setHasUsers(response.data.hasUsers);
        setCanSignup(response.data.canSignup);
      } catch (err) {
        console.error('Error checking users:', err);
        // Default to showing login if check fails
        setHasUsers(true);
        setCanSignup(false);
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, [navigate]);

  if (loading) {
    return (
      <div className="admin-login">
        <div className="login-container">
          <div className="login-card">
            <div className="loading">Loading...</div>
          </div>
        </div>
      </div>
    );
  }

  // Show signup if signup is available, otherwise show login
  return canSignup
    ? <Signup theme={theme} onToggleTheme={onToggleTheme} />
    : <AdminLogin theme={theme} onToggleTheme={onToggleTheme} />;
};

export default Auth;
