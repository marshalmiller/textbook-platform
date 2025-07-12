import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Paper,
  IconButton,
  Typography,
  Slider,
  Fab,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Drawer,
  Divider,
  Avatar,
  Select,
  FormControl,
  InputLabel
} from '@mui/material';
import {
  NavigateBefore,
  NavigateNext,
  Fullscreen,
  FullscreenExit,
  Settings as SettingsIcon,
  Bookmark as BookmarkIcon,
  BookmarkBorder as BookmarkBorderIcon,
  Highlight as HighlightIcon,
  Note as NoteIcon,
  Forum as DiscussionIcon,
  Share as ShareIcon,
  Search as SearchIcon,
  Menu as MenuIcon,
  Close as CloseIcon
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const EnhancedTextbookReader = ({ textbookId, user }) => {
  const [textbook, setTextbook] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [settingsMenu, setSettingsMenu] = useState(null);
  const [annotations, setAnnotations] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [selectedText, setSelectedText] = useState('');
  const [annotationDialog, setAnnotationDialog] = useState(false);
  const [noteDialog, setNoteDialog] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [fontSize, setFontSize] = useState(16);
  const [theme, setTheme] = useState('light');
  const [loading, setLoading] = useState(true);

  const readerRef = useRef(null);
  const selectionRef = useRef(null);

  const [newAnnotation, setNewAnnotation] = useState({
    type: 'highlight',
    content: '',
    color: '#ffff00'
  });

  const [newNote, setNewNote] = useState({
    content: '',
    isShared: false
  });

  useEffect(() => {
    if (textbookId) {
      fetchTextbookData();
      fetchUserProgress();
      fetchAnnotations();
      fetchBookmarks();
    }
  }, [textbookId]);

  useEffect(() => {
    // Update reading progress when page changes
    if (textbook && currentPage > 0) {
      updateReadingProgress();
    }
  }, [currentPage, textbook]);

  const fetchTextbookData = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/textbooks/${textbookId}`);
      setTextbook(response.data);
      setTotalPages(response.data.total_pages || 100);
    } catch (error) {
      console.error('Error fetching textbook:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserProgress = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/reading-progress/${textbookId}`);
      if (response.data) {
        setCurrentPage(response.data.page_number || 1);
      }
    } catch (error) {
      console.error('Error fetching progress:', error);
    }
  };

  const fetchAnnotations = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/textbooks/${textbookId}/annotations`);
      setAnnotations(response.data);
    } catch (error) {
      console.error('Error fetching annotations:', error);
    }
  };

  const fetchBookmarks = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/textbooks/${textbookId}/bookmarks`);
      setBookmarks(response.data);
    } catch (error) {
      console.error('Error fetching bookmarks:', error);
    }
  };

  const updateReadingProgress = async () => {
    try {
      await axios.patch(`${API_BASE_URL}/reading-progress/${textbookId}`, {
        page_number: currentPage,
        total_pages: totalPages
      });
    } catch (error) {
      console.error('Error updating progress:', error);
    }
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  const handleTextSelection = () => {
    const selection = window.getSelection();
    if (selection.rangeCount > 0 && selection.toString().trim()) {
      setSelectedText(selection.toString());
      selectionRef.current = selection.getRangeAt(0);
    }
  };

  const handleAddAnnotation = async () => {
    try {
      await axios.post(`${API_BASE_URL}/textbooks/${textbookId}/annotations`, {
        page_number: currentPage,
        annotation_type: newAnnotation.type,
        content: newAnnotation.content,
        color: newAnnotation.color,
        selected_text: selectedText
      });

      setAnnotationDialog(false);
      setNewAnnotation({ type: 'highlight', content: '', color: '#ffff00' });
      setSelectedText('');
      fetchAnnotations();
    } catch (error) {
      console.error('Error adding annotation:', error);
    }
  };

  const handleAddNote = async () => {
    try {
      await axios.post(`${API_BASE_URL}/textbooks/${textbookId}/annotations`, {
        page_number: currentPage,
        annotation_type: 'note',
        content: newNote.content,
        is_shared: newNote.isShared
      });

      setNoteDialog(false);
      setNewNote({ content: '', isShared: false });
      fetchAnnotations();
    } catch (error) {
      console.error('Error adding note:', error);
    }
  };

  const handleBookmark = async () => {
    try {
      const isBookmarked = bookmarks.some(b => b.page_number === currentPage);
      
      if (isBookmarked) {
        await axios.delete(`${API_BASE_URL}/textbooks/${textbookId}/bookmarks/${currentPage}`);
      } else {
        await axios.post(`${API_BASE_URL}/textbooks/${textbookId}/bookmarks`, {
          page_number: currentPage
        });
      }
      
      fetchBookmarks();
    } catch (error) {
      console.error('Error handling bookmark:', error);
    }
  };

  const handleSearch = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/textbooks/${textbookId}/search`, {
        params: { q: searchQuery }
      });
      setSearchResults(response.data);
    } catch (error) {
      console.error('Error searching:', error);
    }
  };

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      readerRef.current?.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
    setIsFullscreen(!isFullscreen);
  };

  const isCurrentPageBookmarked = bookmarks.some(b => b.page_number === currentPage);
  const currentPageAnnotations = annotations.filter(a => a.page_number === currentPage);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="80vh">
        <Typography>Loading textbook...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box display="flex" alignItems="center">
          <IconButton onClick={() => setSidebarOpen(true)}>
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" sx={{ ml: 2 }}>
            {textbook?.title}
          </Typography>
        </Box>
        
        <Box display="flex" alignItems="center" gap={1}>
          <Typography variant="body2">
            Page {currentPage} of {totalPages}
          </Typography>
          <Slider
            value={currentPage}
            min={1}
            max={totalPages}
            onChange={(e, value) => handlePageChange(value)}
            sx={{ width: 200, mx: 2 }}
          />
          
          <IconButton onClick={handleBookmark}>
            {isCurrentPageBookmarked ? <BookmarkIcon color="primary" /> : <BookmarkBorderIcon />}
          </IconButton>
          
          <IconButton onClick={(e) => setSettingsMenu(e.currentTarget)}>
            <SettingsIcon />
          </IconButton>
          
          <IconButton onClick={toggleFullscreen}>
            {isFullscreen ? <FullscreenExit /> : <Fullscreen />}
          </IconButton>
        </Box>
      </Paper>

      {/* Reader Content */}
      <Box
        ref={readerRef}
        sx={{
          flex: 1,
          position: 'relative',
          overflow: 'auto',
          backgroundColor: theme === 'dark' ? '#333' : '#fff',
          color: theme === 'dark' ? '#fff' : '#000'
        }}
        onMouseUp={handleTextSelection}
      >
        <Box
          sx={{
            p: 4,
            maxWidth: '800px',
            margin: '0 auto',
            fontSize: `${fontSize}px`,
            lineHeight: 1.6
          }}
        >
          {/* This would be replaced with actual textbook content rendering */}
          <Typography variant="h4" gutterBottom>
            Chapter {Math.ceil(currentPage / 10)}: Sample Content
          </Typography>
          <Typography paragraph>
            This is sample textbook content for page {currentPage}. In a real implementation,
            this would render the actual textbook content from PDF, EPUB, or other formats.
          </Typography>
          
          {/* Show annotations for current page */}
          {currentPageAnnotations.map((annotation) => (
            <Box
              key={annotation.id}
              sx={{
                backgroundColor: annotation.color + '40',
                p: 1,
                my: 1,
                borderLeft: `4px solid ${annotation.color}`
              }}
            >
              {annotation.annotation_type === 'note' && (
                <Typography variant="body2">
                  📝 {annotation.content}
                </Typography>
              )}
            </Box>
          ))}
        </Box>
      </Box>

      {/* Navigation */}
      <Paper sx={{ p: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <IconButton
          onClick={() => handlePageChange(currentPage - 1)}
          disabled={currentPage <= 1}
        >
          <NavigateBefore />
        </IconButton>
        
        <Typography sx={{ mx: 2 }}>
          Page {currentPage}
        </Typography>
        
        <IconButton
          onClick={() => handlePageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
        >
          <NavigateNext />
        </IconButton>
      </Paper>

      {/* Floating Action Buttons */}
      {selectedText && (
        <Box sx={{ position: 'fixed', right: 20, top: '50%', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Fab
            size="small"
            color="primary"
            onClick={() => setAnnotationDialog(true)}
          >
            <HighlightIcon />
          </Fab>
          <Fab
            size="small"
            color="secondary"
            onClick={() => setNoteDialog(true)}
          >
            <NoteIcon />
          </Fab>
        </Box>
      )}

      {/* Sidebar */}
      <Drawer
        anchor="left"
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        sx={{ '& .MuiDrawer-paper': { width: 350 } }}
      >
        <Box sx={{ p: 2 }}>
          <Box display="flex" justifyContent="between" alignItems="center" mb={2}>
            <Typography variant="h6">Navigation</Typography>
            <IconButton onClick={() => setSidebarOpen(false)}>
              <CloseIcon />
            </IconButton>
          </Box>

          <Divider sx={{ my: 2 }} />

          {/* Search */}
          <Box sx={{ mb: 3 }}>
            <TextField
              fullWidth
              placeholder="Search in textbook..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              InputProps={{
                endAdornment: (
                  <IconButton onClick={handleSearch}>
                    <SearchIcon />
                  </IconButton>
                )
              }}
            />
            {searchResults.length > 0 && (
              <List dense>
                {searchResults.map((result, index) => (
                  <ListItem
                    key={index}
                    button
                    onClick={() => handlePageChange(result.page)}
                  >
                    <ListItemText
                      primary={`Page ${result.page}`}
                      secondary={result.snippet}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </Box>

          <Divider sx={{ my: 2 }} />

          {/* Bookmarks */}
          <Typography variant="subtitle1" gutterBottom>
            Bookmarks
          </Typography>
          <List dense>
            {bookmarks.map((bookmark) => (
              <ListItem
                key={bookmark.id}
                button
                onClick={() => handlePageChange(bookmark.page_number)}
              >
                <BookmarkIcon color="primary" sx={{ mr: 1 }} />
                <ListItemText primary={`Page ${bookmark.page_number}`} />
              </ListItem>
            ))}
          </List>

          <Divider sx={{ my: 2 }} />

          {/* Annotations */}
          <Typography variant="subtitle1" gutterBottom>
            My Notes
          </Typography>
          <List dense>
            {annotations.filter(a => a.annotation_type === 'note').map((note) => (
              <ListItem
                key={note.id}
                button
                onClick={() => handlePageChange(note.page_number)}
              >
                <NoteIcon sx={{ mr: 1 }} />
                <ListItemText
                  primary={`Page ${note.page_number}`}
                  secondary={note.content.substring(0, 50) + '...'}
                />
              </ListItem>
            ))}
          </List>
        </Box>
      </Drawer>

      {/* Settings Menu */}
      <Menu
        anchorEl={settingsMenu}
        open={Boolean(settingsMenu)}
        onClose={() => setSettingsMenu(null)}
      >
        <MenuItem>
          <Box sx={{ minWidth: 200 }}>
            <Typography variant="subtitle2" gutterBottom>Font Size</Typography>
            <Slider
              value={fontSize}
              min={12}
              max={24}
              onChange={(e, value) => setFontSize(value)}
            />
          </Box>
        </MenuItem>
        <MenuItem>
          <FormControl fullWidth size="small">
            <InputLabel>Theme</InputLabel>
            <Select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              <MenuItem value="light">Light</MenuItem>
              <MenuItem value="dark">Dark</MenuItem>
              <MenuItem value="sepia">Sepia</MenuItem>
            </Select>
          </FormControl>
        </MenuItem>
      </Menu>

      {/* Annotation Dialog */}
      <Dialog open={annotationDialog} onClose={() => setAnnotationDialog(false)}>
        <DialogTitle>Add Highlight</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2, p: 1, bgcolor: 'grey.100', borderRadius: 1 }}>
            "{selectedText}"
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Note (optional)"
            value={newAnnotation.content}
            onChange={(e) => setNewAnnotation({ ...newAnnotation, content: e.target.value })}
            sx={{ mb: 2 }}
          />
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Typography variant="body2">Color:</Typography>
            {['#ffff00', '#00ff00', '#ff9900', '#ff0099', '#0099ff'].map((color) => (
              <Box
                key={color}
                sx={{
                  width: 24,
                  height: 24,
                  backgroundColor: color,
                  borderRadius: '50%',
                  cursor: 'pointer',
                  border: newAnnotation.color === color ? '2px solid #000' : 'none'
                }}
                onClick={() => setNewAnnotation({ ...newAnnotation, color })}
              />
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAnnotationDialog(false)}>Cancel</Button>
          <Button onClick={handleAddAnnotation} variant="contained">Add Highlight</Button>
        </DialogActions>
      </Dialog>

      {/* Note Dialog */}
      <Dialog open={noteDialog} onClose={() => setNoteDialog(false)}>
        <DialogTitle>Add Note</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Your note"
            value={newNote.content}
            onChange={(e) => setNewNote({ ...newNote, content: e.target.value })}
            sx={{ mb: 2 }}
          />
          <FormControl component="fieldset">
            <Box display="flex" alignItems="center">
              <input
                type="checkbox"
                checked={newNote.isShared}
                onChange={(e) => setNewNote({ ...newNote, isShared: e.target.checked })}
              />
              <Typography variant="body2" sx={{ ml: 1 }}>
                Share with classmates
              </Typography>
            </Box>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNoteDialog(false)}>Cancel</Button>
          <Button onClick={handleAddNote} variant="contained">Add Note</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default EnhancedTextbookReader;
