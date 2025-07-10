import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Button,
  CircularProgress,
  Alert,
  Chip,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  Download as DownloadIcon,
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const BookReader = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [fontSize, setFontSize] = useState(16);

  useEffect(() => {
    const fetchBook = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`${API_BASE_URL}/books/${id}`);
        setBook(response.data);
        setError('');
      } catch (error) {
        console.error('Error fetching book:', error);
        setError(error.response?.status === 404 ? 'Book not found' : 'Failed to load book');
      } finally {
        setLoading(false);
      }
    };

    fetchBook();
  }, [id]);

  const handleDownload = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/books/${id}/download`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', book.filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading book:', error);
      setError('Failed to download book');
    }
  };

  const toggleFullscreen = () => {
    if (!fullscreen) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
    setFullscreen(!fullscreen);
  };

  const increaseFontSize = () => {
    setFontSize(prevSize => Math.min(prevSize + 2, 32));
  };

  const decreaseFontSize = () => {
    setFontSize(prevSize => Math.max(prevSize - 2, 10));
  };

  const getFileTypeColor = (fileType) => {
    const colors = {
      '.pdf': 'error',
      '.epub': 'primary',
      '.txt': 'secondary',
      '.docx': 'info',
      '.html': 'success',
      '.htm': 'success'
    };
    return colors[fileType] || 'default';
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ mt: 2 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
        <Button
          startIcon={<BackIcon />}
          onClick={() => navigate('/')}
          variant="outlined"
        >
          Back to Library
        </Button>
      </Box>
    );
  }

  if (!book) {
    return (
      <Box sx={{ mt: 2 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          Book not found
        </Alert>
        <Button
          startIcon={<BackIcon />}
          onClick={() => navigate('/')}
          variant="outlined"
        >
          Back to Library
        </Button>
      </Box>
    );
  }

  return (
    <Box sx={{ height: fullscreen ? '100vh' : 'auto' }}>
      {/* Header */}
      <Paper sx={{ p: 2, mb: 2, position: 'sticky', top: 0, zIndex: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <Button
              startIcon={<BackIcon />}
              onClick={() => navigate('/')}
              variant="text"
              sx={{ mr: 2 }}
            >
              Back
            </Button>
            
            <Box sx={{ flex: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                {book.title}
              </Typography>
              {book.author && (
                <Typography variant="body2" color="text.secondary">
                  by {book.author}
                </Typography>
              )}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Chip
              label={book.file_type?.toUpperCase() || 'UNKNOWN'}
              size="small"
              color={getFileTypeColor(book.file_type)}
              variant="outlined"
            />
            
            <Tooltip title="Decrease font size">
              <IconButton onClick={decreaseFontSize} size="small">
                <ZoomOutIcon />
              </IconButton>
            </Tooltip>
            
            <Typography variant="body2" sx={{ minWidth: 30, textAlign: 'center' }}>
              {fontSize}px
            </Typography>
            
            <Tooltip title="Increase font size">
              <IconButton onClick={increaseFontSize} size="small">
                <ZoomInIcon />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Download">
              <IconButton onClick={handleDownload} size="small">
                <DownloadIcon />
              </IconButton>
            </Tooltip>
            
            <Tooltip title={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}>
              <IconButton onClick={toggleFullscreen} size="small">
                {fullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {/* Book metadata */}
        <Box sx={{ mt: 2, display: 'flex', gap: 3, flexWrap: 'wrap' }}>
          <Typography variant="body2" color="text.secondary">
            <strong>Uploaded:</strong> {formatDate(book.upload_date)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            <strong>Size:</strong> {formatFileSize(book.file_size)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            <strong>Format:</strong> {book.file_type?.toUpperCase()}
          </Typography>
        </Box>
      </Paper>

      {/* Content */}
      <Paper sx={{ p: 3, minHeight: fullscreen ? 'calc(100vh - 200px)' : '500px' }}>
        {book.content ? (
          <Box
            sx={{
              fontSize: `${fontSize}px`,
              lineHeight: 1.6,
              fontFamily: 'serif',
              textAlign: 'justify',
              '& p': { mb: 2 },
              '& h1, & h2, & h3, & h4, & h5, & h6': { 
                mt: 3, 
                mb: 2,
                fontWeight: 'bold'
              }
            }}
          >
            {book.content.split('\n').map((paragraph, index) => (
              paragraph.trim() && (
                <Typography
                  key={index}
                  variant="body1"
                  component="p"
                  sx={{
                    mb: 2,
                    textIndent: '2em',
                    fontSize: 'inherit',
                    lineHeight: 'inherit'
                  }}
                >
                  {paragraph}
                </Typography>
              )
            ))}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 8 }}>
            <Alert severity="info" sx={{ mb: 2 }}>
              Content extraction not available for this file type or the file content could not be processed.
            </Alert>
            <Button
              variant="contained"
              onClick={handleDownload}
              startIcon={<DownloadIcon />}
            >
              Download to Read
            </Button>
          </Box>
        )}
      </Paper>
    </Box>
  );
};

export default BookReader;
