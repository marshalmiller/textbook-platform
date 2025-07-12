import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  LinearProgress,
  Chip,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Avatar,
  Tab,
  Tabs,
  Paper
} from '@mui/material';
import {
  Book as BookIcon,
  School as SchoolIcon,
  TrendingUp as ProgressIcon,
  Assignment as AssignmentIcon,
  Forum as ForumIcon,
  Bookmark as BookmarkIcon,
  PlayArrow as ReadIcon
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const StudentDashboard = ({ user }) => {
  const [activeTab, setActiveTab] = useState(0);
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [recentTextbooks, setRecentTextbooks] = useState([]);
  const [readingProgress, setReadingProgress] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [coursesRes, textbooksRes, progressRes, bookmarksRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/student/courses`),
        axios.get(`${API_BASE_URL}/student/recent-textbooks`),
        axios.get(`${API_BASE_URL}/student/reading-progress`),
        axios.get(`${API_BASE_URL}/student/bookmarks`)
      ]);

      setEnrolledCourses(coursesRes.data);
      setRecentTextbooks(textbooksRes.data);
      setReadingProgress(progressRes.data);
      setBookmarks(bookmarksRes.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const OverviewTab = () => (
    <Grid container spacing={3}>
      {/* Stats Cards */}
      <Grid item xs={12} md={4}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <SchoolIcon color="primary" sx={{ mr: 2 }} />
              <Box>
                <Typography variant="h4">{enrolledCourses.length}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Enrolled Courses
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={4}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <BookIcon color="primary" sx={{ mr: 2 }} />
              <Box>
                <Typography variant="h4">{recentTextbooks.length}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Active Textbooks
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={4}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <ProgressIcon color="primary" sx={{ mr: 2 }} />
              <Box>
                <Typography variant="h4">
                  {readingProgress.length > 0 
                    ? Math.round(readingProgress.reduce((acc, p) => acc + p.completion_percentage, 0) / readingProgress.length)
                    : 0}%
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Average Progress
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      {/* Recent Textbooks */}
      <Grid item xs={12} md={8}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Continue Reading
            </Typography>
            <List>
              {recentTextbooks.slice(0, 5).map((textbook) => (
                <ListItem key={textbook.id}>
                  <Avatar sx={{ mr: 2 }}>
                    <BookIcon />
                  </Avatar>
                  <ListItemText
                    primary={textbook.title}
                    secondary={`${textbook.author} • ${textbook.course_name}`}
                  />
                  <Box sx={{ mr: 2, minWidth: 100 }}>
                    <LinearProgress
                      variant="determinate"
                      value={textbook.progress || 0}
                      sx={{ mb: 1 }}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {textbook.progress || 0}% complete
                    </Typography>
                  </Box>
                  <ListItemSecondaryAction>
                    <IconButton
                      edge="end"
                      onClick={() => window.location.href = `/reader/${textbook.id}`}
                    >
                      <ReadIcon />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      </Grid>

      {/* Bookmarks */}
      <Grid item xs={12} md={4}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Recent Bookmarks
            </Typography>
            <List dense>
              {bookmarks.slice(0, 5).map((bookmark) => (
                <ListItem key={bookmark.id}>
                  <BookmarkIcon color="primary" sx={{ mr: 1 }} />
                  <ListItemText
                    primary={bookmark.textbook_title}
                    secondary={`Page ${bookmark.page_number}`}
                  />
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );

  const CoursesTab = () => (
    <Grid container spacing={3}>
      {enrolledCourses.map((course) => (
        <Grid item xs={12} md={6} lg={4} key={course.id}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                {course.code}
              </Typography>
              <Typography variant="body1" gutterBottom>
                {course.name}
              </Typography>
              <Typography variant="body2" color="text.secondary" paragraph>
                {course.description}
              </Typography>
              <Box display="flex" alignItems="center" mb={2}>
                <Chip
                  label={`${course.semester} ${course.year}`}
                  size="small"
                  color="primary"
                  sx={{ mr: 1 }}
                />
                <Chip
                  label={`${course.textbook_count} textbooks`}
                  size="small"
                  variant="outlined"
                />
              </Box>
              <Button
                variant="contained"
                fullWidth
                onClick={() => window.location.href = `/course/${course.id}`}
              >
                View Course
              </Button>
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );

  const ProgressTab = () => (
    <Grid container spacing={3}>
      <Grid item xs={12}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Reading Progress
            </Typography>
            {readingProgress.map((progress) => (
              <Box key={progress.textbook_id} sx={{ mb: 3 }}>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <Typography variant="subtitle1">
                    {progress.textbook_title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {Math.round(progress.completion_percentage)}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={progress.completion_percentage}
                  sx={{ mb: 1 }}
                />
                <Typography variant="caption" color="text.secondary">
                  Page {progress.page_number} of {progress.total_pages} • 
                  {Math.round(progress.reading_time / 60)} minutes read
                </Typography>
              </Box>
            ))}
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="400px">
        <LinearProgress sx={{ width: '50%' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box display="flex" alignItems="center" mb={3}>
        <Avatar sx={{ mr: 2, bgcolor: 'primary.main' }}>
          {user?.first_name?.charAt(0) || 'S'}
        </Avatar>
        <Box>
          <Typography variant="h4">
            Welcome back, {user?.first_name || 'Student'}!
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Continue your learning journey
          </Typography>
        </Box>
      </Box>

      <Paper sx={{ mb: 3 }}>
        <Tabs value={activeTab} onChange={handleTabChange}>
          <Tab label="Overview" />
          <Tab label="My Courses" />
          <Tab label="Progress" />
        </Tabs>
      </Paper>

      {activeTab === 0 && <OverviewTab />}
      {activeTab === 1 && <CoursesTab />}
      {activeTab === 2 && <ProgressTab />}
    </Box>
  );
};

export default StudentDashboard;
