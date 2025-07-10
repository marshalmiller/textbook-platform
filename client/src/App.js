import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { Box } from '@mui/material';
import axios from 'axios';

import Navbar from './components/Navbar';
import BookList from './components/BookList';
import SimpleBookReader from './components/SimpleBookReader';
import UploadBook from './components/UploadBook';
import Settings from './components/Settings';
import SearchResults from './components/SearchResults';

const API_BASE_URL = 'http://localhost:5000/api';

function App() {
  const [settings, setSettings] = useState({
    theme: 'light',
    app_name: 'Online Bookshelf',
    logo_path: null
  });
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/settings`);
      setSettings(response.data);
    } catch (error) {
      console.error('Error fetching settings:', error);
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
            onSearch={handleSearch}
            onClearSearch={clearSearch}
          />
          <Box sx={{ flex: 1, p: 3 }}>
            <Routes>
              <Route 
                path="/" 
                element={
                  isSearching ? (
                    <SearchResults results={searchResults} />
                  ) : (
                    <BookList />
                  )
                } 
              />
              <Route path="/book/:id" element={<SimpleBookReader />} />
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
