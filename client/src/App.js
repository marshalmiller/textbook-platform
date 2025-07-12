import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { Box } from '@mui/material';
import axios from 'axios';

import Navbar from './components/EnhancedNavbar';
import BookList from './components/BookList';
import SimpleBookReader from './components/SimpleBookReader';
import EnhancedTextbookReader from './components/EnhancedTextbookReader';
import UploadBook from './components/UploadBook';
import Settings from './components/Settings';
import SearchResults from './components/SearchResults';
import StudentDashboard from './components/StudentDashboard';
import PublisherDashboard from './components/PublisherDashboard';
import CourseManagement from './components/CourseManagement';

const API_BASE_URL = 'http://localhost:5000/api';

function App() {
  const [settings, setSettings] = useState({
    theme: 'light',
    app_name: 'EduTextbook Platform',
    logo_path: null
  });
  const [user, setUser] = useState(null);
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    fetchSettings();
    checkAuthStatus();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/settings`);
      setSettings(response.data);
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const checkAuthStatus = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      if (token) {
        const response = await axios.get(`${API_BASE_URL}/auth/verify`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUser(response.data.user);
      }
    } catch (error) {
      localStorage.removeItem('auth_token');
    }
  };

  const handleSearch = async (query) => {
    if (!query.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/search`, {
        params: { q: query }
      });
      setSearchResults(response.data);
    } catch (error) {
      console.error('Error searching:', error);
      setSearchResults([]);
    }
  };

  const clearSearch = () => {
    setSearchResults([]);
    setIsSearching(false);
  };

  const handleLogin = (userData) => {
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    setUser(null);
  };

  // Role-based dashboard routing
  const getDashboardComponent = () => {
    if (!user) return <Navigate to="/textbooks" />;
    
    switch (user.role) {
      case 'student':
        return <StudentDashboard user={user} />;
      case 'publisher':
        return <PublisherDashboard user={user} />;
      case 'instructor':
        return <CourseManagement user={user} />;
      case 'admin':
        return <PublisherDashboard user={user} />; // Admin gets publisher view + more
      default:
        return <Navigate to="/textbooks" />;
    }
  };

  const theme = createTheme({
    palette: {
      mode: settings.theme,
      primary: {
        main: settings.theme === 'dark' ? '#90caf9' : '#1976d2',
      },
      secondary: {
        main: settings.theme === 'dark' ? '#f48fb1' : '#dc004e',
      },
      background: {
        default: settings.theme === 'dark' ? '#121212' : '#f5f5f5',
        paper: settings.theme === 'dark' ? '#1e1e1e' : '#ffffff',
      },
    },
  });

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
          <Navbar
            appName={settings.app_name}
            logoPath={settings.logo_path}
            user={user}
            onSearch={handleSearch}
            onClearSearch={clearSearch}
            onLogin={handleLogin}
            onLogout={handleLogout}
          />
          <Box sx={{ flex: 1, p: 3 }}>
            <Routes>
              <Route 
                path="/" 
                element={<Navigate to="/dashboard" />}
              />
              <Route 
                path="/dashboard" 
                element={getDashboardComponent()}
              />
              <Route 
                path="/textbooks" 
                element={
                  isSearching ? (
                    <SearchResults results={searchResults} />
                  ) : (
                    <BookList />
                  )
                } 
              />
              <Route path="/textbook/:id" element={<EnhancedTextbookReader user={user} />} />
              <Route path="/book/:id" element={<SimpleBookReader />} />
              <Route path="/course/:id" element={<CourseManagement user={user} />} />
              <Route path="/upload" element={<UploadBook />} />
              <Route 
                path="/settings" 
                element={
                  <Settings 
                    settings={settings} 
                    onSettingsUpdate={fetchSettings} 
                  />
                } 
              />
            </Routes>
          </Box>
        </Box>
      </Router>
    </ThemeProvider>
  );
}

export default App;
