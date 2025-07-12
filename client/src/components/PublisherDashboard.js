import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  Tab,
  Tabs,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Visibility as ViewIcon,
  TrendingUp as AnalyticsIcon,
  Book as BookIcon,
  Publish as PublishIcon,
  Draft as DraftIcon
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const PublisherDashboard = ({ user }) => {
  const [activeTab, setActiveTab] = useState(0);
  const [textbooks, setTextbooks] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [publishDialog, setPublishDialog] = useState({ open: false, textbook: null });
  const [newTextbookDialog, setNewTextbookDialog] = useState(false);
  const [loading, setLoading] = useState(true);

  const [newTextbook, setNewTextbook] = useState({
    title: '',
    author: '',
    publisher: '',
    isbn: '',
    edition: '',
    subject: '',
    academic_level: '',
    prerequisites: '',
    learning_objectives: '',
    file: null
  });

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [textbooksRes, analyticsRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/publisher/textbooks`),
        axios.get(`${API_BASE_URL}/publisher/analytics`)
      ]);

      setTextbooks(textbooksRes.data);
      setAnalytics(analyticsRes.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const handlePublishTextbook = async (textbookId) => {
    try {
      await axios.patch(`${API_BASE_URL}/textbooks/${textbookId}/publish`);
      setPublishDialog({ open: false, textbook: null });
      fetchDashboardData();
    } catch (error) {
      console.error('Error publishing textbook:', error);
    }
  };

  const handleCreateTextbook = async () => {
    try {
      const formData = new FormData();
      Object.keys(newTextbook).forEach(key => {
        if (newTextbook[key]) {
          formData.append(key, newTextbook[key]);
        }
      });

      await axios.post(`${API_BASE_URL}/textbooks`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setNewTextbookDialog(false);
      setNewTextbook({
        title: '',
        author: '',
        publisher: '',
        isbn: '',
        edition: '',
        subject: '',
        academic_level: '',
        prerequisites: '',
        learning_objectives: '',
        file: null
      });
      fetchDashboardData();
    } catch (error) {
      console.error('Error creating textbook:', error);
    }
  };

  const OverviewTab = () => (
    <Grid container spacing={3}>
      {/* Stats Cards */}
      <Grid item xs={12} md={3}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <BookIcon color="primary" sx={{ mr: 2 }} />
              <Box>
                <Typography variant="h4">{analytics.total_textbooks || 0}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Textbooks
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={3}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <PublishIcon color="success" sx={{ mr: 2 }} />
              <Box>
                <Typography variant="h4">{analytics.published_textbooks || 0}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Published
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={3}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <DraftIcon color="warning" sx={{ mr: 2 }} />
              <Box>
                <Typography variant="h4">{analytics.draft_textbooks || 0}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Drafts
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={3}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <AnalyticsIcon color="info" sx={{ mr: 2 }} />
              <Box>
                <Typography variant="h4">{analytics.total_readers || 0}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Active Readers
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      {/* Recent Activity */}
      <Grid item xs={12}>
        <Card>
          <CardContent>
            <Box display="flex" justifyContent="between" alignItems="center" mb={2}>
              <Typography variant="h6">Recent Textbooks</Typography>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setNewTextbookDialog(true)}
              >
                Add New Textbook
              </Button>
            </Box>
            <List>
              {textbooks.slice(0, 5).map((textbook) => (
                <ListItem key={textbook.id}>
                  <ListItemText
                    primary={textbook.title}
                    secondary={`${textbook.author} • ${textbook.subject}`}
                  />
                  <Chip
                    label={textbook.is_published ? 'Published' : 'Draft'}
                    color={textbook.is_published ? 'success' : 'warning'}
                    size="small"
                    sx={{ mr: 1 }}
                  />
                  <ListItemSecondaryAction>
                    <IconButton edge="end" onClick={() => window.location.href = `/textbook/${textbook.id}/edit`}>
                      <EditIcon />
                    </IconButton>
                    <IconButton edge="end" onClick={() => window.location.href = `/reader/${textbook.id}`}>
                      <ViewIcon />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );

  const TextbooksTab = () => (
    <Box>
      <Box display="flex" justifyContent="between" alignItems="center" mb={3}>
        <Typography variant="h6">My Textbooks</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setNewTextbookDialog(true)}
        >
          Add New Textbook
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Title</TableCell>
              <TableCell>Author</TableCell>
              <TableCell>Subject</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Readers</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {textbooks.map((textbook) => (
              <TableRow key={textbook.id}>
                <TableCell>{textbook.title}</TableCell>
                <TableCell>{textbook.author}</TableCell>
                <TableCell>{textbook.subject}</TableCell>
                <TableCell>
                  <Chip
                    label={textbook.is_published ? 'Published' : 'Draft'}
                    color={textbook.is_published ? 'success' : 'warning'}
                    size="small"
                  />
                </TableCell>
                <TableCell>{textbook.reader_count || 0}</TableCell>
                <TableCell>
                  <IconButton onClick={() => window.location.href = `/textbook/${textbook.id}/edit`}>
                    <EditIcon />
                  </IconButton>
                  <IconButton onClick={() => window.location.href = `/reader/${textbook.id}`}>
                    <ViewIcon />
                  </IconButton>
                  {!textbook.is_published && (
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setPublishDialog({ open: true, textbook })}
                    >
                      Publish
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );

  const AnalyticsTab = () => (
    <Grid container spacing={3}>
      <Grid item xs={12}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Reading Analytics
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Detailed analytics coming soon...
            </Typography>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Publisher Dashboard
      </Typography>

      <Paper sx={{ mb: 3 }}>
        <Tabs value={activeTab} onChange={handleTabChange}>
          <Tab label="Overview" />
          <Tab label="My Textbooks" />
          <Tab label="Analytics" />
        </Tabs>
      </Paper>

      {activeTab === 0 && <OverviewTab />}
      {activeTab === 1 && <TextbooksTab />}
      {activeTab === 2 && <AnalyticsTab />}

      {/* New Textbook Dialog */}
      <Dialog 
        open={newTextbookDialog} 
        onClose={() => setNewTextbookDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Add New Textbook</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Title"
                value={newTextbook.title}
                onChange={(e) => setNewTextbook({ ...newTextbook, title: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Author"
                value={newTextbook.author}
                onChange={(e) => setNewTextbook({ ...newTextbook, author: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Publisher"
                value={newTextbook.publisher}
                onChange={(e) => setNewTextbook({ ...newTextbook, publisher: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="ISBN"
                value={newTextbook.isbn}
                onChange={(e) => setNewTextbook({ ...newTextbook, isbn: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Subject</InputLabel>
                <Select
                  value={newTextbook.subject}
                  onChange={(e) => setNewTextbook({ ...newTextbook, subject: e.target.value })}
                >
                  <MenuItem value="Mathematics">Mathematics</MenuItem>
                  <MenuItem value="Science">Science</MenuItem>
                  <MenuItem value="History">History</MenuItem>
                  <MenuItem value="Literature">Literature</MenuItem>
                  <MenuItem value="Computer Science">Computer Science</MenuItem>
                  <MenuItem value="Other">Other</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Academic Level</InputLabel>
                <Select
                  value={newTextbook.academic_level}
                  onChange={(e) => setNewTextbook({ ...newTextbook, academic_level: e.target.value })}
                >
                  <MenuItem value="Elementary">Elementary</MenuItem>
                  <MenuItem value="Middle School">Middle School</MenuItem>
                  <MenuItem value="High School">High School</MenuItem>
                  <MenuItem value="Undergraduate">Undergraduate</MenuItem>
                  <MenuItem value="Graduate">Graduate</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Learning Objectives"
                value={newTextbook.learning_objectives}
                onChange={(e) => setNewTextbook({ ...newTextbook, learning_objectives: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <input
                type="file"
                accept=".pdf,.epub,.txt,.docx,.html"
                onChange={(e) => setNewTextbook({ ...newTextbook, file: e.target.files[0] })}
                style={{ width: '100%', padding: '10px' }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewTextbookDialog(false)}>Cancel</Button>
          <Button onClick={handleCreateTextbook} variant="contained">
            Create Textbook
          </Button>
        </DialogActions>
      </Dialog>

      {/* Publish Dialog */}
      <Dialog
        open={publishDialog.open}
        onClose={() => setPublishDialog({ open: false, textbook: null })}
      >
        <DialogTitle>Publish Textbook</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to publish "{publishDialog.textbook?.title}"?
            Once published, it will be available to students.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPublishDialog({ open: false, textbook: null })}>
            Cancel
          </Button>
          <Button 
            onClick={() => handlePublishTextbook(publishDialog.textbook?.id)}
            variant="contained"
            color="primary"
          >
            Publish
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PublisherDashboard;
