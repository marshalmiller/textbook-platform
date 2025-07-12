import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  TextField,
  InputAdornment,
  IconButton,
  Menu,
  MenuItem,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tab,
  Tabs,
  Chip
} from '@mui/material';
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  Upload as UploadIcon,
  Settings as SettingsIcon,
  Home as HomeIcon,
  Dashboard as DashboardIcon,
  School as CourseIcon,
  Book as BookIcon,
  AccountCircle as AccountIcon,
  Logout as LogoutIcon
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const Navbar = ({ appName, logoPath, user, onSearch, onClearSearch, onLogin, onLogout }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [anchorEl, setAnchorEl] = useState(null);
  const [loginDialog, setLoginDialog] = useState(false);
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const navigate = useNavigate();

  const handleSearchChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    onSearch(query);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    onClearSearch();
  };

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogin = async () => {
    try {
      setLoginError('');
      const response = await axios.post(`${API_BASE_URL}/auth/login`, loginData);
      localStorage.setItem('auth_token', response.data.token);
      onLogin(response.data.user);
      setLoginDialog(false);
      setLoginData({ username: '', password: '' });
    } catch (error) {
      setLoginError(error.response?.data?.error || 'Login failed');
    }
  };

  const handleLogout = () => {
    onLogout();
    handleMenuClose();
    navigate('/textbooks');
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'student': return 'primary';
      case 'instructor': return 'secondary';
      case 'publisher': return 'success';
      case 'admin': return 'error';
      default: return 'default';
    }
  };

  const getNavigationItems = () => {
    const items = [
      { label: 'Textbooks', path: '/textbooks', icon: <BookIcon /> }
    ];

    if (user) {
      items.unshift({ label: 'Dashboard', path: '/dashboard', icon: <DashboardIcon /> });
      
      if (user.role === 'instructor' || user.role === 'admin') {
        items.push({ label: 'Courses', path: '/courses', icon: <CourseIcon /> });
      }
      
      if (user.role === 'publisher' || user.role === 'admin') {
        items.push({ label: 'Upload', path: '/upload', icon: <UploadIcon /> });
      }
      
      if (user.role === 'admin') {
        items.push({ label: 'Settings', path: '/settings', icon: <SettingsIcon /> });
      }
    }

    return items;
  };

  const handleNavigation = (path) => {
    navigate(path);
    handleMenuClose();
    if (path === '/textbooks') {
      handleClearSearch();
    }
  };

  return (
    <AppBar position="static" elevation={2}>
      <Toolbar>
        <Box sx={{ display: 'flex', alignItems: 'center', mr: 3 }}>
          {logoPath && (
            <Avatar
              src={`http://localhost:5000${logoPath}`}
              alt="Logo"
              sx={{ width: 40, height: 40, mr: 1 }}
            />
          )}
          <Typography
            variant="h6"
            component="div"
            sx={{ cursor: 'pointer' }}
            onClick={() => handleNavigation('/dashboard')}
          >
            {appName}
          </Typography>
        </Box>

        {/* Navigation Items */}
        <Box sx={{ display: 'flex', alignItems: 'center', mr: 2 }}>
          {getNavigationItems().map((item) => (
            <Button
              key={item.path}
              color="inherit"
              startIcon={item.icon}
              onClick={() => handleNavigation(item.path)}
              sx={{ mx: 1 }}
            >
              {item.label}
            </Button>
          ))}
        </Box>

        <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', mx: 2 }}>
          <TextField
            variant="outlined"
            size="small"
            placeholder="Search textbooks and content..."
            value={searchQuery}
            onChange={handleSearchChange}
            sx={{
              minWidth: 300,
              '& .MuiOutlinedInput-root': {
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                '& fieldset': {
                  borderColor: 'rgba(255, 255, 255, 0.3)',
                },
                '&:hover fieldset': {
                  borderColor: 'rgba(255, 255, 255, 0.5)',
                },
                '&.Mui-focused fieldset': {
                  borderColor: 'white',
                },
              },
              '& .MuiInputBase-input': {
                color: 'white',
                '&::placeholder': {
                  color: 'rgba(255, 255, 255, 0.7)',
                },
              },
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: 'rgba(255, 255, 255, 0.7)' }} />
                </InputAdornment>
              ),
              endAdornment: searchQuery && (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={handleClearSearch}
                    sx={{ color: 'rgba(255, 255, 255, 0.7)' }}
                  >
                    <ClearIcon />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        </Box>

        {/* User Menu */}
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          {user ? (
            <>
              <Chip
                label={user.role}
                color={getRoleColor(user.role)}
                size="small"
                sx={{ mr: 2, textTransform: 'capitalize' }}
              />
              <IconButton
                size="large"
                onClick={handleMenuOpen}
                color="inherit"
              >
                <Avatar sx={{ width: 32, height: 32 }}>
                  {user.first_name?.charAt(0) || user.username?.charAt(0)}
                </Avatar>
              </IconButton>
              <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleMenuClose}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
              >
                <MenuItem disabled>
                  <Box>
                    <Typography variant="subtitle2">
                      {user.first_name} {user.last_name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {user.email}
                    </Typography>
                  </Box>
                </MenuItem>
                <MenuItem onClick={() => handleNavigation('/dashboard')}>
                  <DashboardIcon sx={{ mr: 1 }} />
                  Dashboard
                </MenuItem>
                <MenuItem onClick={() => handleNavigation('/settings')}>
                  <SettingsIcon sx={{ mr: 1 }} />
                  Profile Settings
                </MenuItem>
                <MenuItem onClick={handleLogout}>
                  <LogoutIcon sx={{ mr: 1 }} />
                  Logout
                </MenuItem>
              </Menu>
            </>
          ) : (
            <Button
              color="inherit"
              startIcon={<AccountIcon />}
              onClick={() => setLoginDialog(true)}
            >
              Login
            </Button>
          )}
        </Box>
      </Toolbar>

      {/* Login Dialog */}
      <Dialog open={loginDialog} onClose={() => setLoginDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Login to EduTextbook Platform</DialogTitle>
        <DialogContent>
          {loginError && (
            <Typography color="error" sx={{ mb: 2 }}>
              {loginError}
            </Typography>
          )}
          <TextField
            fullWidth
            label="Username"
            value={loginData.username}
            onChange={(e) => setLoginData({ ...loginData, username: e.target.value })}
            sx={{ mb: 2 }}
          />
          <TextField
            fullWidth
            type="password"
            label="Password"
            value={loginData.password}
            onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
            onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
          />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Demo credentials:
            <br />• Student: student / student
            <br />• Instructor: instructor / instructor  
            <br />• Publisher: publisher / publisher
            <br />• Admin: admin / admin
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLoginDialog(false)}>Cancel</Button>
          <Button onClick={handleLogin} variant="contained">Login</Button>
        </DialogActions>
      </Dialog>
    </AppBar>
  );
            onChange={handleSearchChange}
            sx={{
              width: '100%',
              maxWidth: 600,
              '& .MuiOutlinedInput-root': {
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                '& fieldset': {
                  borderColor: 'rgba(255, 255, 255, 0.3)',
                },
                '&:hover fieldset': {
                  borderColor: 'rgba(255, 255, 255, 0.5)',
                },
                '&.Mui-focused fieldset': {
                  borderColor: 'rgba(255, 255, 255, 0.7)',
                },
              },
              '& .MuiInputBase-input': {
                color: 'white',
              },
              '& .MuiInputBase-input::placeholder': {
                color: 'rgba(255, 255, 255, 0.7)',
                opacity: 1,
              },
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: 'rgba(255, 255, 255, 0.7)' }} />
                </InputAdornment>
              ),
              endAdornment: searchQuery && (
                <InputAdornment position="end">
                  <IconButton
                    onClick={handleClearSearch}
                    size="small"
                    sx={{ color: 'rgba(255, 255, 255, 0.7)' }}
                  >
                    <ClearIcon />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        </Box>

        <Box sx={{ display: { xs: 'none', md: 'flex' } }}>
          <Button
            color="inherit"
            startIcon={<HomeIcon />}
            onClick={() => handleNavigation('/')}
            sx={{ mr: 1 }}
          >
            Home
          </Button>
          <Button
            color="inherit"
            startIcon={<UploadIcon />}
            onClick={() => handleNavigation('/upload')}
            sx={{ mr: 1 }}
          >
            Upload
          </Button>
          <Button
            color="inherit"
            startIcon={<SettingsIcon />}
            onClick={() => handleNavigation('/settings')}
          >
            Settings
          </Button>
        </Box>

        <Box sx={{ display: { xs: 'flex', md: 'none' } }}>
          <IconButton
            color="inherit"
            onClick={handleMenuOpen}
          >
            <MoreIcon />
          </IconButton>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleMenuClose}
          >
            <MenuItem onClick={() => handleNavigation('/')}>
              <HomeIcon sx={{ mr: 1 }} />
              Home
            </MenuItem>
            <MenuItem onClick={() => handleNavigation('/upload')}>
              <UploadIcon sx={{ mr: 1 }} />
              Upload
            </MenuItem>
            <MenuItem onClick={() => handleNavigation('/settings')}>
              <SettingsIcon sx={{ mr: 1 }} />
              Settings
            </MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
