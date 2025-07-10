import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Alert,
  LinearProgress,
  Chip,
  IconButton,
  List,
  ListItem
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  Delete as DeleteIcon,
  InsertDriveFile as FileIcon
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const UploadBook = () => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleFileSelect = (event) => {
    const selectedFiles = Array.from(event.target.files);
    const validFiles = selectedFiles.filter(file => {
      const validExtensions = ['.pdf', '.epub', '.txt', '.docx', '.html', '.htm'];
      return validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
    });

    if (validFiles.length !== selectedFiles.length) {
      setError('Some files were skipped. Only PDF, EPUB, TXT, DOCX, and HTML files are supported.');
    } else {
      setError('');
    }

    const newFiles = validFiles.map(file => ({
      file,
      id: Math.random().toString(36).substr(2, 9),
      title: file.name.replace(/\.[^/.]+$/, ''), // Remove extension
      author: ''
    }));

    setFiles(prevFiles => [...prevFiles, ...newFiles]);
  };

  const handleFileRemove = (fileId) => {
    setFiles(files.filter(f => f.id !== fileId));
  };

  const handleTitleChange = (fileId, title) => {
    setFiles(files.map(f => f.id === fileId ? { ...f, title } : f));
  };

  const handleAuthorChange = (fileId, author) => {
    setFiles(files.map(f => f.id === fileId ? { ...f, author } : f));
  };

  const handleUpload = async () => {
    if (files.length === 0) {
      setError('Please select at least one file to upload');
      return;
    }

    setUploading(true);
    setMessage('');
    setError('');

    try {
      const uploadPromises = files.map(async (fileData) => {
        const formData = new FormData();
        formData.append('file', fileData.file);
        formData.append('title', fileData.title);
        formData.append('author', fileData.author);

        return axios.post(`${API_BASE_URL}/upload`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        });
      });

      await Promise.all(uploadPromises);
      
      setMessage(`Successfully uploaded ${files.length} book(s)!`);
      setFiles([]);
      
      setTimeout(() => {
        navigate('/');
      }, 2000);
    } catch (error) {
      console.error('Upload error:', error);
      setError(error.response?.data?.error || 'Failed to upload files');
    } finally {
      setUploading(false);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileTypeColor = (filename) => {
    const ext = filename.split('.').pop().toLowerCase();
    const colors = {
      'pdf': 'error',
      'epub': 'primary',
      'txt': 'secondary',
      'docx': 'info',
      'html': 'success',
      'htm': 'success'
    };
    return colors[ext] || 'default';
  };

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto' }}>
      <Typography variant="h4" gutterBottom>
        Upload Books
      </Typography>
      
      <Paper sx={{ p: 3, mb: 3 }}>
        <Box
          sx={{
            border: '2px dashed',
            borderColor: 'primary.main',
            borderRadius: 2,
            p: 4,
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s',
            '&:hover': {
              borderColor: 'primary.dark',
              backgroundColor: 'action.hover'
            }
          }}
          onClick={() => document.getElementById('file-input').click()}
        >
          <input
            id="file-input"
            type="file"
            multiple
            accept=".pdf,.epub,.txt,.docx,.html,.htm"
            onChange={handleFileSelect}
            style={{ display: 'none' }}
          />
          
          <UploadIcon sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            Click to select files or drag and drop
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Supported formats: PDF, EPUB, TXT, DOCX, HTML
          </Typography>
        </Box>
      </Paper>

      {files.length > 0 && (
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Selected Files ({files.length})
          </Typography>
          
          <List>
            {files.map((fileData) => (
              <ListItem key={fileData.id} sx={{ mb: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Box sx={{ width: '100%' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <FileIcon sx={{ mr: 1, color: 'primary.main' }} />
                    <Typography variant="body1" sx={{ flex: 1 }}>
                      {fileData.file.name}
                    </Typography>
                    <Chip
                      label={fileData.file.name.split('.').pop().toUpperCase()}
                      size="small"
                      color={getFileTypeColor(fileData.file.name)}
                      variant="outlined"
                      sx={{ mr: 1 }}
                    />
                    <Typography variant="caption" color="text.secondary" sx={{ mr: 1 }}>
                      {formatFileSize(fileData.file.size)}
                    </Typography>
                    <IconButton
                      onClick={() => handleFileRemove(fileData.id)}
                      size="small"
                      color="error"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                  
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    <TextField
                      label="Title"
                      value={fileData.title}
                      onChange={(e) => handleTitleChange(fileData.id, e.target.value)}
                      fullWidth
                      size="small"
                      required
                    />
                    <TextField
                      label="Author"
                      value={fileData.author}
                      onChange={(e) => handleAuthorChange(fileData.id, e.target.value)}
                      fullWidth
                      size="small"
                    />
                  </Box>
                </Box>
              </ListItem>
            ))}
          </List>
        </Paper>
      )}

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

      {uploading && (
        <Box sx={{ mb: 2 }}>
          <LinearProgress />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Uploading and processing files...
          </Typography>
        </Box>
      )}

      <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
        <Button
          variant="outlined"
          onClick={() => navigate('/')}
          disabled={uploading}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleUpload}
          disabled={files.length === 0 || uploading}
          startIcon={<UploadIcon />}
        >
          Upload {files.length > 0 && `(${files.length})`}
        </Button>
      </Box>
    </Box>
  );
};

export default UploadBook;
