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
  Chip,
  Avatar,
  Divider,
  Tab,
  Tabs,
  Paper,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow
} from '@mui/material';
import {
  School as CourseIcon,
  People as StudentsIcon,
  Book as TextbookIcon,
  Assignment as AssignmentIcon,
  Forum as DiscussionIcon,
  Add as AddIcon,
  Edit as EditIcon,
  Visibility as ViewIcon,
  PersonAdd as EnrollIcon
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const CourseManagement = ({ user, courseId }) => {
  const [activeTab, setActiveTab] = useState(0);
  const [course, setCourse] = useState(null);
  const [students, setStudents] = useState([]);
  const [textbooks, setTextbooks] = useState([]);
  const [discussions, setDiscussions] = useState([]);
  const [enrollmentDialog, setEnrollmentDialog] = useState(false);
  const [textbookDialog, setTextbookDialog] = useState(false);
  const [availableTextbooks, setAvailableTextbooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [enrollmentData, setEnrollmentData] = useState({
    studentEmail: '',
    studentId: ''
  });

  useEffect(() => {
    if (courseId) {
      fetchCourseData();
    }
  }, [courseId]);

  const fetchCourseData = async () => {
    try {
      setLoading(true);
      const [courseRes, studentsRes, textbooksRes, discussionsRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/courses/${courseId}`),
        axios.get(`${API_BASE_URL}/courses/${courseId}/students`),
        axios.get(`${API_BASE_URL}/courses/${courseId}/textbooks`),
        axios.get(`${API_BASE_URL}/courses/${courseId}/discussions`)
      ]);

      setCourse(courseRes.data);
      setStudents(studentsRes.data);
      setTextbooks(textbooksRes.data);
      setDiscussions(discussionsRes.data);
    } catch (error) {
      console.error('Error fetching course data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableTextbooks = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/textbooks/published`);
      setAvailableTextbooks(response.data);
    } catch (error) {
      console.error('Error fetching available textbooks:', error);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const handleEnrollStudent = async () => {
    try {
      await axios.post(`${API_BASE_URL}/courses/${courseId}/enroll`, enrollmentData);
      setEnrollmentDialog(false);
      setEnrollmentData({ studentEmail: '', studentId: '' });
      fetchCourseData();
    } catch (error) {
      console.error('Error enrolling student:', error);
    }
  };

  const handleAddTextbook = async (textbookId, isRequired = true) => {
    try {
      await axios.post(`${API_BASE_URL}/courses/${courseId}/textbooks`, {
        textbook_id: textbookId,
        is_required: isRequired
      });
      setTextbookDialog(false);
      fetchCourseData();
    } catch (error) {
      console.error('Error adding textbook:', error);
    }
  };

  const OverviewTab = () => (
    <Grid container spacing={3}>
      {/* Course Info Card */}
      <Grid item xs={12} md={8}>
        <Card>
          <CardContent>
            <Typography variant="h5" gutterBottom>
              {course?.name}
            </Typography>
            <Typography variant="h6" color="primary" gutterBottom>
              {course?.code}
            </Typography>
            <Typography variant="body1" paragraph>
              {course?.description}
            </Typography>
            <Box display="flex" gap={1} mb={2}>
              <Chip label={`${course?.semester} ${course?.year}`} color="primary" />
              <Chip label={course?.is_active ? 'Active' : 'Inactive'} 
                    color={course?.is_active ? 'success' : 'default'} />
            </Box>
            <Typography variant="body2" color="text.secondary">
              Instructor: {course?.instructor_name}
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      {/* Quick Stats */}
      <Grid item xs={12} md={4}>
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Box display="flex" alignItems="center">
                  <StudentsIcon color="primary" sx={{ mr: 2 }} />
                  <Box>
                    <Typography variant="h4">{students.length}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Enrolled Students
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Box display="flex" alignItems="center">
                  <TextbookIcon color="primary" sx={{ mr: 2 }} />
                  <Box>
                    <Typography variant="h4">{textbooks.length}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Course Textbooks
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Grid>

      {/* Recent Activity */}
      <Grid item xs={12}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Recent Discussions
            </Typography>
            <List>
              {discussions.slice(0, 5).map((discussion) => (
                <ListItem key={discussion.id}>
                  <ListItemText
                    primary={discussion.title}
                    secondary={`${discussion.author_name} • ${new Date(discussion.created_at).toLocaleDateString()}`}
                  />
                  <ListItemSecondaryAction>
                    <Button size="small" onClick={() => window.location.href = `/discussion/${discussion.id}`}>
                      View
                    </Button>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );

  const StudentsTab = () => (
    <Box>
      <Box display="flex" justifyContent="between" alignItems="center" mb={3}>
        <Typography variant="h6">Enrolled Students</Typography>
        <Button
          variant="contained"
          startIcon={<EnrollIcon />}
          onClick={() => setEnrollmentDialog(true)}
        >
          Enroll Student
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Student</TableCell>
              <TableCell>Student ID</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Enrollment Date</TableCell>
              <TableCell>Progress</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {students.map((student) => (
              <TableRow key={student.id}>
                <TableCell>
                  <Box display="flex" alignItems="center">
                    <Avatar sx={{ mr: 2 }}>
                      {student.first_name?.charAt(0)}
                    </Avatar>
                    {student.first_name} {student.last_name}
                  </Box>
                </TableCell>
                <TableCell>{student.student_id}</TableCell>
                <TableCell>{student.email}</TableCell>
                <TableCell>
                  {new Date(student.enrollment_date).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <Box sx={{ minWidth: 100 }}>
                    <LinearProgress
                      variant="determinate"
                      value={student.progress || 0}
                      sx={{ mb: 1 }}
                    />
                    <Typography variant="caption">
                      {student.progress || 0}%
                    </Typography>
                  </Box>
                </TableCell>
                <TableCell>
                  <IconButton onClick={() => window.location.href = `/student/${student.id}`}>
                    <ViewIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );

  const TextbooksTab = () => (
    <Box>
      <Box display="flex" justifyContent="between" alignItems="center" mb={3}>
        <Typography variant="h6">Course Textbooks</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            fetchAvailableTextbooks();
            setTextbookDialog(true);
          }}
        >
          Add Textbook
        </Button>
      </Box>

      <Grid container spacing={3}>
        {textbooks.map((textbook) => (
          <Grid item xs={12} md={6} lg={4} key={textbook.id}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  {textbook.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" paragraph>
                  by {textbook.author}
                </Typography>
                <Box display="flex" gap={1} mb={2}>
                  <Chip
                    label={textbook.is_required ? 'Required' : 'Optional'}
                    color={textbook.is_required ? 'primary' : 'default'}
                    size="small"
                  />
                  <Chip
                    label={textbook.subject}
                    variant="outlined"
                    size="small"
                  />
                </Box>
                <Button
                  variant="outlined"
                  fullWidth
                  onClick={() => window.location.href = `/reader/${textbook.id}`}
                >
                  Open Textbook
                </Button>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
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
      <Typography variant="h4" gutterBottom>
        Course Management
      </Typography>

      <Paper sx={{ mb: 3 }}>
        <Tabs value={activeTab} onChange={handleTabChange}>
          <Tab label="Overview" />
          <Tab label="Students" />
          <Tab label="Textbooks" />
        </Tabs>
      </Paper>

      {activeTab === 0 && <OverviewTab />}
      {activeTab === 1 && <StudentsTab />}
      {activeTab === 2 && <TextbooksTab />}

      {/* Enrollment Dialog */}
      <Dialog 
        open={enrollmentDialog} 
        onClose={() => setEnrollmentDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Enroll Student</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Student Email"
                type="email"
                value={enrollmentData.studentEmail}
                onChange={(e) => setEnrollmentData({ 
                  ...enrollmentData, 
                  studentEmail: e.target.value 
                })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Student ID (optional)"
                value={enrollmentData.studentId}
                onChange={(e) => setEnrollmentData({ 
                  ...enrollmentData, 
                  studentId: e.target.value 
                })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEnrollmentDialog(false)}>Cancel</Button>
          <Button onClick={handleEnrollStudent} variant="contained">
            Enroll Student
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Textbook Dialog */}
      <Dialog
        open={textbookDialog}
        onClose={() => setTextbookDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Add Textbook to Course</DialogTitle>
        <DialogContent>
          <List>
            {availableTextbooks.map((textbook) => (
              <ListItem key={textbook.id}>
                <ListItemText
                  primary={textbook.title}
                  secondary={`${textbook.author} • ${textbook.subject}`}
                />
                <ListItemSecondaryAction>
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={() => handleAddTextbook(textbook.id, false)}
                    sx={{ mr: 1 }}
                  >
                    Add as Optional
                  </Button>
                  <Button
                    variant="contained"
                    size="small"
                    onClick={() => handleAddTextbook(textbook.id, true)}
                  >
                    Add as Required
                  </Button>
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTextbookDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CourseManagement;
