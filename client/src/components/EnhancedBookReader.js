import React, { useState, useEffect, useCallback } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { useParams, useNavigate } from 'react-router-dom';
import './EnhancedBookReader.css';
import {
  Box,
  Paper,
  Typography,
  Button,
  CircularProgress,
  Alert,
  Chip,
  IconButton,
  Tooltip,
  Slider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Pagination,
  Card,
  CardContent
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  Download as DownloadIcon,
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
  NavigateBefore as PrevIcon,
  NavigateNext as NextIcon,
  FirstPage as FirstPageIcon,
  LastPage as LastPageIcon,
  ViewModule as ViewModeIcon,
  ChromeReaderMode as ReaderModeIcon
} from '@mui/icons-material';
import axios from 'axios';

// Configure PDF.js worker - more robust configuration
if (typeof window !== 'undefined') {
  // First try to use the local worker
  try {
    pdfjs.GlobalWorkerOptions.workerSrc = `/pdf.worker.min.js`;
  } catch (e) {
    // Fallback to CDN
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;
  }
}

const API_BASE_URL = 'http://localhost:5000/api';

const EnhancedBookReader = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [fontSize, setFontSize] = useState(16);
  const [viewMode, setViewMode] = useState('document'); // 'document' or 'text'
  
  // PDF-specific state
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    const fetchBook = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`${API_BASE_URL}/books/${id}`);
        setBook(response.data);
        setError('');
        
        // Set default view mode based on file type
        if (response.data.file_type === '.pdf') {
          setViewMode('document');
        } else {
          setViewMode('text');
        }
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

  const handleScaleChange = (event, newValue) => {
    setScale(newValue);
  };

  const increaseFontSize = () => {
    setFontSize(prevSize => Math.min(prevSize + 2, 32));
  };

  const decreaseFontSize = () => {
    setFontSize(prevSize => Math.max(prevSize - 2, 10));
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    console.log('PDF loaded successfully:', numPages, 'pages');
    setNumPages(numPages);
    setPdfLoading(false);
    setPdfError('');
  };

  const onDocumentLoadError = (error) => {
    console.error('PDF load error:', error);
    setPdfError(`Failed to load PDF document: ${error.message || 'Unknown error'}`);
    setPdfLoading(false);
  };

  const onPageLoadStart = () => {
    setPdfLoading(true);
  };

  const onPageLoadSuccess = () => {
    setPdfLoading(false);
  };

  const changePage = (newPage) => {
    setPageNumber(Math.max(1, Math.min(newPage, numPages)));
  };

  const handlePageChange = (event, value) => {
    setPageNumber(value);
  };

  const handleKeyDown = useCallback((event) => {
    if (viewMode === 'document' && numPages) {
      switch (event.key) {
        case 'ArrowLeft':
          setPageNumber(prev => Math.max(1, prev - 1));
          break;
        case 'ArrowRight':
          setPageNumber(prev => Math.min(prev + 1, numPages));
          break;
        case 'Home':
          setPageNumber(1);
          break;
        case 'End':
          setPageNumber(numPages);
          break;
        default:
          break;
      }
    }
  }, [numPages, viewMode]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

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

  const renderDocumentView = () => {
    if (book.file_type !== '.pdf') {
      return (
        <Alert severity="info" sx={{ mb: 2 }}>
          Document view is only available for PDF files. Switch to text view for this file type.
        </Alert>
      );
    }

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Document
          file={{
            url: `${API_BASE_URL}/books/${id}/download`,
            httpHeaders: {
              'Accept': 'application/pdf',
            },
            withCredentials: false,
          }}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={onDocumentLoadError}
          loading={
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <CircularProgress />
              <Typography variant="body2" color="text.secondary">
                Loading PDF document...
              </Typography>
            </Box>
          }
          error={
            <Alert severity="error" sx={{ mb: 2 }}>
              Failed to load PDF document. Error: {pdfError}
              <br />
              Try switching to text view or downloading the file.
            </Alert>
          }
        >
          <Box sx={{ 
            border: '1px solid #ccc', 
            borderRadius: 2, 
            boxShadow: 3,
            mb: 2,
            maxWidth: '100%',
            overflow: 'auto'
          }}>
            <Page
              pageNumber={pageNumber}
              scale={scale}
              onLoadStart={onPageLoadStart}
              onLoadSuccess={onPageLoadSuccess}
              loading={<CircularProgress />}
              error={<Alert severity="error">Failed to load page</Alert>}
            />
          </Box>
        </Document>

        {pdfLoading && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <CircularProgress size={20} />
            <Typography variant="body2">Loading page...</Typography>
          </Box>
        )}

        {pdfError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {pdfError}
          </Alert>
        )}

        {numPages && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
            <Tooltip title="First page">
              <IconButton 
                onClick={() => changePage(1)}
                disabled={pageNumber === 1}
                size="small"
              >
                <FirstPageIcon />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Previous page">
              <IconButton 
                onClick={() => changePage(pageNumber - 1)}
                disabled={pageNumber === 1}
                size="small"
              >
                <PrevIcon />
              </IconButton>
            </Tooltip>

            <Pagination
              count={numPages}
              page={pageNumber}
              onChange={handlePageChange}
              color="primary"
              size="small"
              showFirstButton
              showLastButton
            />

            <Tooltip title="Next page">
              <IconButton 
                onClick={() => changePage(pageNumber + 1)}
                disabled={pageNumber === numPages}
                size="small"
              >
                <NextIcon />
              </IconButton>
            </Tooltip>

            <Tooltip title="Last page">
              <IconButton 
                onClick={() => changePage(numPages)}
                disabled={pageNumber === numPages}
                size="small"
              >
                <LastPageIcon />
              </IconButton>
            </Tooltip>
          </Box>
        )}

        <Typography variant="body2" color="text.secondary">
          Use arrow keys or click buttons to navigate • Page {pageNumber} of {numPages}
        </Typography>
      </Box>
    );
  };

  const renderTextView = () => {
    if (!book.content) {
      return (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Alert severity="info" sx={{ mb: 2 }}>
            Text content not available for this file type or the content could not be extracted.
          </Alert>
          <Button
            variant="contained"
            onClick={handleDownload}
            startIcon={<DownloadIcon />}
          >
            Download to Read
          </Button>
        </Box>
      );
    }

    return (
      <Card sx={{ maxWidth: '800px', mx: 'auto', p: 3 }}>
        <CardContent>
          <Box
            sx={{
              fontSize: `${fontSize}px`,
              lineHeight: 1.8,
              fontFamily: 'Georgia, serif',
              textAlign: 'justify',
              color: 'text.primary',
              '& p': { mb: 2 },
              '& h1, & h2, & h3, & h4, & h5, & h6': { 
                mt: 3, 
                mb: 2,
                fontWeight: 'bold',
                color: 'primary.main'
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
                    textIndent: viewMode === 'text' ? '2em' : 0,
                    fontSize: 'inherit',
                    lineHeight: 'inherit'
                  }}
                >
                  {paragraph}
                </Typography>
              )
            ))}
          </Box>
        </CardContent>
      </Card>
    );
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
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
            
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>View Mode</InputLabel>
              <Select
                value={viewMode}
                onChange={(e) => setViewMode(e.target.value)}
                label="View Mode"
              >
                <MenuItem value="document">
                  <ViewModeIcon sx={{ mr: 1 }} />
                  Document
                </MenuItem>
                <MenuItem value="text">
                  <ReaderModeIcon sx={{ mr: 1 }} />
                  Text
                </MenuItem>
              </Select>
            </FormControl>
            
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

        {/* Controls */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
          {viewMode === 'document' && book.file_type === '.pdf' && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2">Zoom:</Typography>
              <IconButton size="small" onClick={() => setScale(Math.max(0.5, scale - 0.1))}>
                <ZoomOutIcon />
              </IconButton>
              <Box sx={{ width: 100 }}>
                <Slider
                  value={scale}
                  onChange={handleScaleChange}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  size="small"
                />
              </Box>
              <IconButton size="small" onClick={() => setScale(Math.min(2.0, scale + 0.1))}>
                <ZoomInIcon />
              </IconButton>
              <Typography variant="body2" sx={{ minWidth: 40 }}>
                {Math.round(scale * 100)}%
              </Typography>
            </Box>
          )}

          {viewMode === 'text' && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2">Font:</Typography>
              <Tooltip title="Decrease font size">
                <IconButton onClick={decreaseFontSize} size="small">
                  <ZoomOutIcon />
                </IconButton>
              </Tooltip>
              <Typography variant="body2" sx={{ minWidth: 40, textAlign: 'center' }}>
                {fontSize}px
              </Typography>
              <Tooltip title="Increase font size">
                <IconButton onClick={increaseFontSize} size="small">
                  <ZoomInIcon />
                </IconButton>
              </Tooltip>
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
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
        </Box>
      </Paper>

      {/* Content */}
      <Box sx={{ p: 2, minHeight: fullscreen ? 'calc(100vh - 200px)' : '500px' }}>
        {viewMode === 'document' ? renderDocumentView() : renderTextView()}
      </Box>
    </Box>
  );
};

export default EnhancedBookReader;
