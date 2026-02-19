import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Journal from './components/Journal';
import Auth from './components/Auth';
import AdminPanel from './components/AdminPanel';
import './App.css';

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/" element={<Auth theme={theme} onToggleTheme={toggleTheme} />} />
          <Route path="/trips" element={<Journal theme={theme} onToggleTheme={toggleTheme} />} />
          <Route path="/admin" element={<AdminPanel theme={theme} onToggleTheme={toggleTheme} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;

