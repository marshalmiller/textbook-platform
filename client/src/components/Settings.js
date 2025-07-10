import React, { useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Avatar,
  Grid,
  Card,
  CardContent
} from '@mui/material';
import {
  Save as SaveIcon,
  PhotoCamera as PhotoIcon
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const Settings = ({ settings, onSettingsUpdate }) => {
  const [formData, setFormData] = useState({
    theme: settings.theme || 'light',
    app_name: settings.app_name || 'Online Bookshelf'
  });
  const [logoFile, setLogoFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        setError('Logo file must be less than 5MB');
        return;
      }
      
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/svg+xml'];
      if (!allowedTypes.includes(file.type)) {
        setError('Logo must be a JPEG, PNG, GIF, or SVG image');
        return;
      }
      
      setLogoFile(file);
      setError('');
    }
  };

  const handleSaveSettings = async () => {
    try {
      setLoading(true);
      setMessage('');
      setError('');

      // Save general settings
      await axios.put(`${API_BASE_URL}/settings`, formData);

      // Upload logo if selected
      if (logoFile) {
        const logoFormData = new FormData();
        logoFormData.append('logo', logoFile);
        await axios.post(`${API_BASE_URL}/upload-logo`, logoFormData);
      }

      setMessage('Settings saved successfully!');
      onSettingsUpdate();
      setLogoFile(null);
      
      // Reset file input
      const fileInput = document.getElementById('logo-input');
      if (fileInput) {
        fileInput.value = '';
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      setError(error.response?.data?.error || 'Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto' }}>
      <Typography variant="h4" gutterBottom>
        Settings
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {message && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {message}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* General Settings */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                General Settings
              </Typography>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <TextField
                  label="Application Name"
                  name="app_name"
                  value={formData.app_name}
                  onChange={handleInputChange}
                  fullWidth
                  variant="outlined"
                />

                <FormControl fullWidth>
                  <InputLabel>Theme</InputLabel>
                  <Select
                    name="theme"
                    value={formData.theme}
                    onChange={handleInputChange}
                    label="Theme"
                  >
                    <MenuItem value="light">Light</MenuItem>
                    <MenuItem value="dark">Dark</MenuItem>
                  </Select>
                </FormControl>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Logo Settings */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Logo Settings
              </Typography>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                {settings.logo_path && (
                  <Avatar
                    src={`${API_BASE_URL.replace('/api', '')}${settings.logo_path}`}
                    alt="Current Logo"
                    sx={{ width: 100, height: 100 }}
                  />
                )}
                
                <input
                  id="logo-input"
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  style={{ display: 'none' }}
                />
                
                <Button
                  variant="outlined"
                  startIcon={<PhotoIcon />}
                  onClick={() => document.getElementById('logo-input').click()}
                  fullWidth
                >
                  {settings.logo_path ? 'Change Logo' : 'Upload Logo'}
                </Button>
                
                {logoFile && (
                  <Typography variant="body2" color="text.secondary">
                    Selected: {logoFile.name}
                  </Typography>
                )}
                
                <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
                  Supported formats: JPEG, PNG, GIF, SVG<br />
                  Maximum size: 5MB
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Application Info */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Application Information
              </Typography>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Version:
                  </Typography>
                  <Typography variant="body2">
                    1.0.0
                  </Typography>
                </Box>
                
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Supported Formats:
                  </Typography>
                  <Typography variant="body2">
                    PDF, EPUB, TXT, DOCX, HTML
                  </Typography>
                </Box>
                
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Max File Size:
                  </Typography>
                  <Typography variant="body2">
                    50MB
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Box sx={{ mt: 4, display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSaveSettings}
          disabled={loading}
          size="large"
        >
          {loading ? 'Saving...' : 'Save Settings'}
        </Button>
      </Box>
    </Box>
  );
};

export default Settings;
