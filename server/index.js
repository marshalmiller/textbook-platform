const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const { v4: uuidv4 } = require('uuid');
const sqlite3 = require('sqlite3').verbose();
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const JSZip = require('jszip');
const xml2js = require('xml2js');
const { parse } = require('node-html-parser');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.static('public'));

// Serve PDF files with proper headers
app.get('/api/books/:id/pdf', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM books WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to fetch book' });
    } else if (!row) {
      res.status(404).json({ error: 'Book not found' });
    } else {
      const filePath = row.filepath;
      if (fs.existsSync(filePath) && row.file_type === '.pdf') {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'inline');
        res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.resolve(filePath));
      } else {
        res.status(404).json({ error: 'PDF file not found' });
      }
    }
  });
});

// Ensure directories exist
const uploadsDir = path.join(__dirname, 'uploads');
const publicDir = path.join(__dirname, 'public');
fs.ensureDirSync(uploadsDir);
fs.ensureDirSync(publicDir);

// Database setup
const db = new sqlite3.Database('./bookshelf.db');

// Initialize database
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT,
      filename TEXT NOT NULL,
      filepath TEXT NOT NULL,
      content TEXT,
      file_type TEXT,
      upload_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      file_size INTEGER
    )
  `);
  
  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY,
      theme TEXT DEFAULT 'light',
      logo_path TEXT,
      app_name TEXT DEFAULT 'Online Bookshelf'
    )
  `);
  
  // Insert default settings if not exists
  db.run(`
    INSERT OR IGNORE INTO settings (id, theme, app_name) 
    VALUES (1, 'light', 'Online Bookshelf')
  `);
});

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /\.(pdf|epub|txt|docx|html|htm)$/i;
    if (allowedTypes.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, EPUB, TXT, DOCX, and HTML files are allowed'));
    }
  }
});

// File content extraction functions
async function extractPDFContent(filePath) {
  try {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text;
  } catch (error) {
    console.error('Error extracting PDF content:', error);
    return '';
  }
}

async function extractDocxContent(filePath) {
  try {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  } catch (error) {
    console.error('Error extracting DOCX content:', error);
    return '';
  }
}

async function extractEpubContent(filePath) {
  try {
    const data = fs.readFileSync(filePath);
    const zip = await JSZip.loadAsync(data);
    let content = '';
    
    // Extract text from all HTML files in the EPUB
    for (const [filename, file] of Object.entries(zip.files)) {
      if (filename.endsWith('.html') || filename.endsWith('.xhtml')) {
        const htmlContent = await file.async('text');
        const root = parse(htmlContent);
        content += root.text + '\n';
      }
    }
    
    return content;
  } catch (error) {
    console.error('Error extracting EPUB content:', error);
    return '';
  }
}

async function extractTextContent(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    console.error('Error extracting text content:', error);
    return '';
  }
}

async function extractHtmlContent(filePath) {
  try {
    const htmlContent = fs.readFileSync(filePath, 'utf8');
    const root = parse(htmlContent);
    return root.text;
  } catch (error) {
    console.error('Error extracting HTML content:', error);
    return '';
  }
}

// Extract content based on file type
async function extractContent(filePath, fileType) {
  const ext = path.extname(filePath).toLowerCase();
  
  switch (ext) {
    case '.pdf':
      return await extractPDFContent(filePath);
    case '.docx':
      return await extractDocxContent(filePath);
    case '.epub':
      return await extractEpubContent(filePath);
    case '.txt':
      return await extractTextContent(filePath);
    case '.html':
    case '.htm':
      return await extractHtmlContent(filePath);
    default:
      return '';
  }
}

// API Routes

// Upload book
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { title, author } = req.body;
    const bookId = uuidv4();
    const filePath = req.file.path;
    const fileType = path.extname(req.file.originalname).toLowerCase();
    
    // Extract content for search
    const content = await extractContent(filePath, fileType);
    
    // Save to database
    db.run(`
      INSERT INTO books (id, title, author, filename, filepath, content, file_type, file_size)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [bookId, title || req.file.originalname, author || '', req.file.originalname, filePath, content, fileType, req.file.size]);
    
    res.json({ 
      message: 'Book uploaded successfully',
      bookId,
      title: title || req.file.originalname
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload book' });
  }
});

// Get all books
app.get('/api/books', (req, res) => {
  db.all(`
    SELECT id, title, author, filename, file_type, upload_date, file_size
    FROM books
    ORDER BY upload_date DESC
  `, (err, rows) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to fetch books' });
    } else {
      res.json(rows);
    }
  });
});

// Get book by ID
app.get('/api/books/:id', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM books WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to fetch book' });
    } else if (!row) {
      res.status(404).json({ error: 'Book not found' });
    } else {
      res.json(row);
    }
  });
});

// Search books
app.get('/api/search', (req, res) => {
  const { q } = req.query;
  
  if (!q) {
    return res.json([]);
  }
  
  db.all(`
    SELECT id, title, author, filename, file_type, upload_date
    FROM books
    WHERE title LIKE ? OR author LIKE ? OR content LIKE ?
    ORDER BY 
      CASE 
        WHEN title LIKE ? THEN 1
        WHEN author LIKE ? THEN 2
        ELSE 3
      END,
      upload_date DESC
  `, [
    `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`
  ], (err, rows) => {
    if (err) {
      console.error('Search error:', err);
      res.status(500).json({ error: 'Search failed' });
    } else {
      res.json(rows);
    }
  });
});

// View book inline (for reading)
app.get('/api/books/:id/view', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM books WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to fetch book' });
    } else if (!row) {
      res.status(404).json({ error: 'Book not found' });
    } else {
      const filePath = row.filepath;
      if (fs.existsSync(filePath)) {
        // Set headers for inline viewing
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'inline; filename="' + row.filename + '"');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('X-Frame-Options', 'ALLOWALL');
        res.setHeader('Content-Security-Policy', "frame-ancestors 'self' http://localhost:3000 http://localhost:3001");
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Accept-Ranges', 'bytes');
        
        res.sendFile(path.resolve(filePath));
      } else {
        res.status(404).json({ error: 'File not found' });
      }
    }
  });
});

// Download/Read book
app.get('/api/books/:id/download', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM books WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to fetch book' });
    } else if (!row) {
      res.status(404).json({ error: 'Book not found' });
    } else {
      const filePath = row.filepath;
      if (fs.existsSync(filePath)) {
        // Force download with attachment headers
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${row.filename}"`);
        res.setHeader('Access-Control-Allow-Origin', '*');
        
        res.sendFile(path.resolve(filePath));
      } else {
        res.status(404).json({ error: 'File not found' });
      }
    }
  });
});

// Delete book
app.delete('/api/books/:id', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT filepath FROM books WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to delete book' });
    } else if (!row) {
      res.status(404).json({ error: 'Book not found' });
    } else {
      // Delete file
      if (fs.existsSync(row.filepath)) {
        fs.unlinkSync(row.filepath);
      }
      
      // Delete from database
      db.run('DELETE FROM books WHERE id = ?', [id], (err) => {
        if (err) {
          console.error('Database error:', err);
          res.status(500).json({ error: 'Failed to delete book' });
        } else {
          res.json({ message: 'Book deleted successfully' });
        }
      });
    }
  });
});

// Settings endpoints
app.get('/api/settings', (req, res) => {
  db.get('SELECT * FROM settings WHERE id = 1', (err, row) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to fetch settings' });
    } else {
      res.json(row || { theme: 'light', app_name: 'Online Bookshelf' });
    }
  });
});

app.put('/api/settings', (req, res) => {
  const { theme, app_name } = req.body;
  
  db.run(`
    UPDATE settings 
    SET theme = ?, app_name = ?
    WHERE id = 1
  `, [theme, app_name], (err) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to update settings' });
    } else {
      res.json({ message: 'Settings updated successfully' });
    }
  });
});

// Logo upload
const logoUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, publicDir);
    },
    filename: (req, file, cb) => {
      cb(null, `logo-${Date.now()}${path.extname(file.originalname)}`);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /\.(jpg|jpeg|png|gif|svg)$/i;
    if (allowedTypes.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

app.post('/api/upload-logo', logoUpload.single('logo'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No logo uploaded' });
    }

    const logoPath = `/logo/${req.file.filename}`;
    
    db.run(`
      UPDATE settings 
      SET logo_path = ?
      WHERE id = 1
    `, [logoPath], (err) => {
      if (err) {
        console.error('Database error:', err);
        res.status(500).json({ error: 'Failed to update logo' });
      } else {
        res.json({ message: 'Logo uploaded successfully', logoPath });
      }
    });
  } catch (error) {
    console.error('Logo upload error:', error);
    res.status(500).json({ error: 'Failed to upload logo' });
  }
});

// Serve logo files
app.use('/logo', express.static(publicDir));

// Test endpoint to debug PDF serving
app.get('/api/test-pdf/:id', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM books WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to fetch book' });
    } else if (!row) {
      res.status(404).json({ error: 'Book not found' });
    } else {
      console.log('Book found:', {
        id: row.id,
        title: row.title,
        file_type: row.file_type,
        filepath: row.filepath,
        file_exists: fs.existsSync(row.filepath)
      });
      
      res.json({
        id: row.id,
        title: row.title,
        file_type: row.file_type,
        filepath: row.filepath,
        file_exists: fs.existsSync(row.filepath),
        file_size: row.file_size
      });
    }
  });
});

// Debug endpoint to list all books
app.get('/api/debug/books', (req, res) => {
  db.all('SELECT id, title, file_type, filepath FROM books', (err, rows) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Failed to fetch books' });
    } else {
      res.json(rows);
    }
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
