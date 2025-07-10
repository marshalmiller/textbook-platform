import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CardActions,
  Button,
  Chip,
  Grid
} from '@mui/material';
import {
  MenuBook as BookIcon,
  Visibility as ViewIcon,
  Search as SearchIcon
} from '@mui/icons-material';

const SearchResults = ({ results }) => {
  const navigate = useNavigate();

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
      month: 'short',
      day: 'numeric'
    });
  };

  if (results.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', mt: 8 }}>
        <SearchIcon sx={{ fontSize: 80, color: 'text.secondary', mb: 2 }} />
        <Typography variant="h4" gutterBottom color="text.secondary">
          No Results Found
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Try adjusting your search terms or browse all books instead
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom sx={{ mb: 3 }}>
        Search Results ({results.length} found)
      </Typography>
      
      <Grid container spacing={3}>
        {results.map((book) => (
          <Grid item xs={12} sm={6} md={4} lg={3} key={book.id}>
            <Card 
              sx={{ 
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                transition: 'transform 0.2s, box-shadow 0.2s',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: 6
                }
              }}
            >
              <CardContent sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <BookIcon sx={{ mr: 1, color: 'primary.main' }} />
                  <Chip
                    label={book.file_type?.toUpperCase() || 'UNKNOWN'}
                    size="small"
                    color={getFileTypeColor(book.file_type)}
                    variant="outlined"
                  />
                </Box>
                
                <Typography
                  variant="h6"
                  component="h2"
                  gutterBottom
                  sx={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    minHeight: '3rem'
                  }}
                >
                  {book.title}
                </Typography>
                
                {book.author && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    gutterBottom
                    sx={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    by {book.author}
                  </Typography>
                )}
                
                <Typography variant="caption" color="text.secondary">
                  Added {formatDate(book.upload_date)}
                </Typography>
              </CardContent>
              
              <CardActions sx={{ p: 2, pt: 0 }}>
                <Button
                  size="small"
                  startIcon={<ViewIcon />}
                  onClick={() => navigate(`/book/${book.id}`)}
                  variant="contained"
                  fullWidth
                >
                  Read
                </Button>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};

export default SearchResults;
