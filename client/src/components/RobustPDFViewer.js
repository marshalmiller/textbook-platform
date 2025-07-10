import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Typography,
  Alert,
  CircularProgress,
  Paper,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  OpenInNew as OpenInNewIcon,
  Download as DownloadIcon,
  Refresh as RefreshIcon,
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon
} from '@mui/icons-material';

const RobustPDFViewer = ({ bookId, title, onDownload }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentMethod, setCurrentMethod] = useState('iframe');
  const [zoom, setZoom] = useState(100);
  
  const API_BASE_URL = 'http://localhost:5000/api';
  const pdfUrl = `${API_BASE_URL}/books/${bookId}/view`;
  
  // Test if PDF URL is accessible
  useEffect(() => {
    const testPDFAccess = async () => {
      try {
        const response = await fetch(pdfUrl, { method: 'HEAD' });
        if (response.ok) {
          console.log('PDF URL is accessible:', pdfUrl);
        } else {
          console.error('PDF URL returned error:', response.status);
          setError(`PDF file not accessible (HTTP ${response.status})`);
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Error testing PDF URL:', error);
        setError('Network error accessing PDF file');
        setIsLoading(false);
      }
    };
    
    testPDFAccess();
  }, [pdfUrl]);
  
  useEffect(() => {
    // Different timeout for different methods
    const timeouts = {
      object: 5000,  // Shorter timeout for object tag
      iframe: 8000,
      embed: 8000
    };
    
    const timeout = setTimeout(() => {
      if (isLoading) {
        console.log(`PDF loading timeout for ${currentMethod} method`);
        setError(`PDF viewer is taking too long to load with ${currentMethod} method`);
        setIsLoading(false);
      }
    }, timeouts[currentMethod] || 8000);
    
    return () => clearTimeout(timeout);
  }, [isLoading, currentMethod]);
  
  const handleRetry = (method) => {
    setCurrentMethod(method);
    setError(null);
    setIsLoading(true);
    console.log(`Attempting to load PDF with ${method} method`);
  };
  
  const handleSuccess = () => {
    console.log(`PDF loaded successfully with ${currentMethod} method`);
    setIsLoading(false);
    setError(null);
  };
  
  const handleError = (errorMsg) => {
    console.error(`PDF loading error with ${currentMethod} method:`, errorMsg);
    
    // Auto-fallback logic
    if (currentMethod === 'iframe') {
      console.log('IFrame method failed, trying object...');
      setCurrentMethod('object');
      setIsLoading(true);
      setError(null);
      return;
    } else if (currentMethod === 'object') {
      console.log('Object method failed, trying embed...');
      setCurrentMethod('embed');
      setIsLoading(true);
      setError(null);
      return;
    }
    
    // If all methods failed, show error
    setError(errorMsg);
    setIsLoading(false);
  };
  
  // Special handling for object tag - check if it loaded after a delay
  useEffect(() => {
    if (currentMethod === 'object' && isLoading && !error) {
      const checkObjectLoaded = () => {
        const objectElement = document.querySelector(`object[data="${pdfUrl}"]`);
        if (objectElement) {
          // Check if the object has loaded content
          try {
            const hasContent = objectElement.contentDocument || objectElement.contentWindow;
            if (hasContent) {
              console.log('PDF loaded successfully with object method (detected content)');
              setIsLoading(false);
              setError(null);
              return;
            }
          } catch (e) {
            // Cross-origin issues are expected, but if we get here, the PDF might be loading
            console.log('Object tag likely loading (cross-origin blocked)');
          }
          
          // If object exists but no clear indication of loading, wait a bit more
          setTimeout(() => {
            if (isLoading) {
              // Assume it's loaded if the object tag is still present after some time
              console.log('PDF assumed loaded with object method (timeout approach)');
              setIsLoading(false);
              setError(null);
            }
          }, 2000);
        }
      };
      
      // Check after a short delay to allow object to initialize
      const checkTimeout = setTimeout(checkObjectLoaded, 1000);
      return () => clearTimeout(checkTimeout);
    }
  }, [currentMethod, isLoading, error, pdfUrl]);
  
  const openInNewTab = () => {
    window.open(pdfUrl, '_blank');
  };
  
  const styles = {
    width: '100%',
    height: '100%',
    border: 'none',
    minHeight: '600px'
  };
  
  const renderPDFViewer = () => {
    if (error) {
      return (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
          
          <Alert severity="info" sx={{ mb: 3 }}>
            <Typography variant="body2">
              <strong>Direct PDF link:</strong>{' '}
              <a 
                href={pdfUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                style={{ wordBreak: 'break-all' }}
              >
                {pdfUrl}
              </a>
            </Typography>
          </Alert>
          
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              startIcon={<RefreshIcon />}
              onClick={() => handleRetry('iframe')}
              color="primary"
            >
              Try IFrame Method
            </Button>
            
            <Button
              variant="outlined"
              startIcon={<OpenInNewIcon />}
              onClick={openInNewTab}
            >
              Open in New Tab
            </Button>
            
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={onDownload}
            >
              Download File
            </Button>
            
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => handleRetry('object')}
            >
              Try Object Tag
            </Button>
            
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => handleRetry('embed')}
            >
              Try Embed
            </Button>
          </Box>
        </Box>
      );
    }
    
    // Show loading spinner
    const loadingOverlay = isLoading && (
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'rgba(255, 255, 255, 0.8)',
          zIndex: 1
        }}
      >
        <CircularProgress />
        <Typography variant="body2" sx={{ mt: 2 }}>
          Loading PDF with {currentMethod} method...
        </Typography>
      </Box>
    );
    
    const createContent = () => {
      const commonProps = {
        style: { ...styles, opacity: isLoading ? 0.3 : 1 },
      };
      
      switch (currentMethod) {
        case 'object':
          return (
            <object
              data={pdfUrl}
              type="application/pdf"
              {...commonProps}
              onLoad={() => {
                console.log('Object onLoad event fired');
                handleSuccess();
              }}
              onError={() => {
                console.log('Object onError event fired');
                handleError(`Failed to load PDF using ${currentMethod} method`);
              }}
            >
              <div style={{ padding: '20px', textAlign: 'center' }}>
                <p>Unable to display PDF in this browser.</p>
                <p>
                  <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                    Click here to download or view in a new tab
                  </a>
                </p>
              </div>
            </object>
          );
        
        case 'iframe':
          return (
            <iframe
              src={pdfUrl}
              title={title}
              {...commonProps}
              onLoad={() => {
                console.log('IFrame onLoad event fired');
                handleSuccess();
              }}
              onError={() => {
                console.log('IFrame onError event fired');
                handleError(`Failed to load PDF using ${currentMethod} method`);
              }}
            />
          );
        
        case 'embed':
          return (
            <embed
              src={pdfUrl}
              type="application/pdf"
              {...commonProps}
              onLoad={() => {
                console.log('Embed onLoad event fired');
                handleSuccess();
              }}
              onError={() => {
                console.log('Embed onError event fired');
                handleError(`Failed to load PDF using ${currentMethod} method`);
              }}
            />
          );
        
        default:
          return null;
      }
    };
    
    return (
      <Box sx={{ position: 'relative', height: '100%' }}>
        {loadingOverlay}
        {createContent()}
      </Box>
    );
  };
  
  return (
    <Box sx={{ width: '100%', height: '80vh' }}>
      {/* Controls */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography variant="body2" color="text.secondary">
          Using {currentMethod} method
        </Typography>
        
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title="Zoom out">
            <IconButton
              size="small"
              onClick={() => setZoom(Math.max(50, zoom - 10))}
              disabled={zoom <= 50}
            >
              <ZoomOutIcon />
            </IconButton>
          </Tooltip>
          
          <Typography variant="body2" sx={{ alignSelf: 'center', minWidth: 50, textAlign: 'center' }}>
            {zoom}%
          </Typography>
          
          <Tooltip title="Zoom in">
            <IconButton
              size="small"
              onClick={() => setZoom(Math.min(200, zoom + 10))}
              disabled={zoom >= 200}
            >
              <ZoomInIcon />
            </IconButton>
          </Tooltip>
          
          <Button
            size="small"
            variant="outlined"
            startIcon={<OpenInNewIcon />}
            onClick={openInNewTab}
          >
            New Tab
          </Button>
          
          <Button
            size="small"
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={onDownload}
          >
            Download
          </Button>
        </Box>
      </Box>
      
      {/* PDF Viewer */}
      <Paper 
        elevation={3} 
        sx={{ 
          width: '100%', 
          height: 'calc(100% - 48px)',
          overflow: 'hidden',
          position: 'relative',
          transform: `scale(${zoom / 100})`,
          transformOrigin: 'top left'
        }}
      >
        {renderPDFViewer()}
      </Paper>
    </Box>
  );
};

export default RobustPDFViewer;
