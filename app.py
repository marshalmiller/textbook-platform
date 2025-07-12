#!/usr/bin/env python3
"""
Online Bookshelf - A web application for managing and reading digital books
Supports PDF, EPUB, TXT, DOCX, and HTML files
"""

import os
import uuid
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from werkzeug.utils import secure_filename
import logging
import hashlib
import secrets
from functools import wraps
import textwrap
from PIL import Image, ImageDraw, ImageFont

# PDF processing
import pdfplumber
from PyPDF2 import PdfReader

# Document processing
from docx import Document
import ebooklib
from ebooklib import epub
from bs4 import BeautifulSoup

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

# Configuration
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB max file size
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['DATABASE'] = 'bookshelf.db'

# Ensure upload directory exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Allowed file extensions
ALLOWED_EXTENSIONS = {'.pdf', '.epub', '.txt', '.docx', '.html', '.htm'}

def allowed_file(filename):
    """Check if file extension is allowed"""
    return Path(filename).suffix.lower() in ALLOWED_EXTENSIONS

def get_db():
    """Get database connection"""
    conn = sqlite3.connect(app.config['DATABASE'])
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize database tables for educational textbook platform"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Create institutions table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS institutions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            domain TEXT UNIQUE,
            logo_path TEXT,
            settings TEXT, -- JSON string for institution-specific settings
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Create users table with educational roles
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'student',
            first_name TEXT,
            last_name TEXT,
            institution_id INTEGER,
            student_id TEXT,
            avatar_path TEXT,
            preferences TEXT, -- JSON string for user preferences
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (institution_id) REFERENCES institutions (id)
        )
    ''')
    
    # Create courses table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS courses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT NOT NULL,
            name TEXT NOT NULL,
            description TEXT,
            institution_id INTEGER,
            instructor_id INTEGER,
            semester TEXT,
            year INTEGER,
            is_active BOOLEAN DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (institution_id) REFERENCES institutions (id),
            FOREIGN KEY (instructor_id) REFERENCES users (id)
        )
    ''')
    
    # Create textbooks table (enhanced from books)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS textbooks (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            author TEXT,
            publisher TEXT,
            isbn TEXT,
            edition TEXT,
            subject TEXT,
            academic_level TEXT,
            prerequisites TEXT,
            learning_objectives TEXT,
            filename TEXT NOT NULL,
            filepath TEXT NOT NULL,
            content TEXT,
            file_type TEXT NOT NULL,
            file_size INTEGER NOT NULL,
            cover_path TEXT,
            publisher_id INTEGER,
            is_published BOOLEAN DEFAULT 0,
            publication_date TIMESTAMP,
            upload_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (publisher_id) REFERENCES users (id)
        )
    ''')
    
    # Create course_textbooks relationship table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS course_textbooks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id INTEGER NOT NULL,
            textbook_id TEXT NOT NULL,
            is_required BOOLEAN DEFAULT 1,
            assigned_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (course_id) REFERENCES courses (id),
            FOREIGN KEY (textbook_id) REFERENCES textbooks (id),
            UNIQUE(course_id, textbook_id)
        )
    ''')
    
    # Create student enrollments table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS enrollments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER NOT NULL,
            course_id INTEGER NOT NULL,
            enrollment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            status TEXT DEFAULT 'active',
            FOREIGN KEY (student_id) REFERENCES users (id),
            FOREIGN KEY (course_id) REFERENCES courses (id),
            UNIQUE(student_id, course_id)
        )
    ''')
    
    # Create reading progress table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS reading_progress (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            textbook_id TEXT NOT NULL,
            page_number INTEGER DEFAULT 0,
            total_pages INTEGER,
            reading_time INTEGER DEFAULT 0, -- in seconds
            last_read TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            completion_percentage REAL DEFAULT 0.0,
            FOREIGN KEY (user_id) REFERENCES users (id),
            FOREIGN KEY (textbook_id) REFERENCES textbooks (id),
            UNIQUE(user_id, textbook_id)
        )
    ''')
    
    # Create annotations table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS annotations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            textbook_id TEXT NOT NULL,
            page_number INTEGER NOT NULL,
            annotation_type TEXT NOT NULL, -- highlight, note, bookmark
            content TEXT,
            position_data TEXT, -- JSON for storing position coordinates
            color TEXT DEFAULT '#ffff00',
            is_shared BOOLEAN DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id),
            FOREIGN KEY (textbook_id) REFERENCES textbooks (id)
        )
    ''')
    
    # Create discussion forums table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS discussion_topics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            textbook_id TEXT,
            chapter_section TEXT,
            course_id INTEGER,
            created_by INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (textbook_id) REFERENCES textbooks (id),
            FOREIGN KEY (course_id) REFERENCES courses (id),
            FOREIGN KEY (created_by) REFERENCES users (id)
        )
    ''')
    
    # Create discussion posts table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS discussion_posts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            topic_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            parent_post_id INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (topic_id) REFERENCES discussion_topics (id),
            FOREIGN KEY (user_id) REFERENCES users (id),
            FOREIGN KEY (parent_post_id) REFERENCES discussion_posts (id)
        )
    ''')
    
    # Create user sessions table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS user_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            token TEXT UNIQUE NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    
    # Create settings table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    ''')
    
    # Insert default settings
    cursor.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
                   ('theme', 'light'))
    cursor.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
                   ('app_name', 'EduTextbook Platform'))
    cursor.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
                   ('logo_path', ''))

    # Create default institution
    cursor.execute('''INSERT OR IGNORE INTO institutions (id, name, domain)
                      VALUES (?, ?, ?)''', (1, 'Demo University', 'demo.edu'))

    # Insert default users with new roles
    user_cols = '''(username, email, password, role, first_name, 
                     last_name, institution_id)'''
    cursor.execute(f'''INSERT OR IGNORE INTO users {user_cols}
                       VALUES (?, ?, ?, ?, ?, ?, ?)''',
                   ('admin', 'admin@demo.edu', hash_password('admin'),
                    'admin', 'System', 'Administrator', 1))
    cursor.execute(f'''INSERT OR IGNORE INTO users {user_cols}
                       VALUES (?, ?, ?, ?, ?, ?, ?)''',
                   ('instructor', 'instructor@demo.edu',
                    hash_password('instructor'), 'instructor', 'Jane', 'Smith', 1))
    cursor.execute(f'''INSERT OR IGNORE INTO users {user_cols}
                       VALUES (?, ?, ?, ?, ?, ?, ?)''',
                   ('publisher', 'publisher@demo.edu',
                    hash_password('publisher'), 'publisher', 'John', 'Publisher', 1))
    cursor.execute(f'''INSERT OR IGNORE INTO users {user_cols}
                       VALUES (?, ?, ?, ?, ?, ?, ?)''',
                   ('student', 'student@demo.edu', hash_password('student'),
                    'student', 'Alice', 'Johnson', 1))
    
    conn.commit()
    conn.close()
    
    # Migrate existing books to textbooks if needed
    # migrate_existing_books()

def extract_content(filepath, file_type):
    """Extract text content from various file types"""
    try:
        if file_type == '.pdf':
            return extract_pdf_content(filepath)
        elif file_type == '.epub':
            return extract_epub_content(filepath)
        elif file_type == '.txt':
            return extract_txt_content(filepath)
        elif file_type == '.docx':
            return extract_docx_content(filepath)
        elif file_type in ['.html', '.htm']:
            return extract_html_content(filepath)
        else:
            return ''
    except Exception as e:
        logger.error(f"Error extracting content from {filepath}: {str(e)}")
        return ''

def extract_pdf_content(filepath):
    """Extract text from PDF file"""
    try:
        with pdfplumber.open(filepath) as pdf:
            text = ''
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + '\n'
            return text
    except Exception as e:
        logger.warning(f"pdfplumber failed for {filepath}, trying PyPDF2: {str(e)}")
        try:
            reader = PdfReader(filepath)
            text = ''
            for page in reader.pages:
                text += page.extract_text() + '\n'
            return text
        except Exception as e:
            logger.error(f"PyPDF2 also failed for {filepath}: {str(e)}")
            return ''

def extract_epub_content(filepath):
    """Extract text from EPUB file"""
    try:
        book = epub.read_epub(filepath)
        text = ''
        for item in book.get_items():
            if item.get_type() == ebooklib.ITEM_DOCUMENT:
                soup = BeautifulSoup(item.get_content(), 'html.parser')
                text += soup.get_text() + '\n'
        return text
    except Exception as e:
        logger.error(f"Error extracting EPUB content: {str(e)}")
        return ''

def extract_txt_content(filepath):
    """Extract text from TXT file"""
    try:
        with open(filepath, 'r', encoding='utf-8') as file:
            return file.read()
    except UnicodeDecodeError:
        try:
            with open(filepath, 'r', encoding='latin1') as file:
                return file.read()
        except Exception as e:
            logger.error(f"Error reading TXT file: {str(e)}")
            return ''

def extract_docx_content(filepath):
    """Extract text from DOCX file"""
    try:
        doc = Document(filepath)
        text = ''
        for paragraph in doc.paragraphs:
            text += paragraph.text + '\n'
        return text
    except Exception as e:
        logger.error(f"Error extracting DOCX content: {str(e)}")
        return ''

def extract_html_content(filepath):
    """Extract text from HTML file"""
    try:
        with open(filepath, 'r', encoding='utf-8') as file:
            soup = BeautifulSoup(file.read(), 'html.parser')
            return soup.get_text()
    except Exception as e:
        logger.error(f"Error extracting HTML content: {str(e)}")
        return ''

# User authentication functions
def hash_password(password):
    """Hash a password using SHA-256"""
    return hashlib.sha256(password.encode()).hexdigest()


def verify_user_credentials(username, password):
    """Verify user credentials and return user info"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT id, username, password, role FROM users WHERE username = ?', (username,))
        user = cursor.fetchone()
        conn.close()
        
        if user and hash_password(password) == user['password']:
            return {
                'id': user['id'],
                'username': user['username'],
                'role': user['role']
            }
        return None
    except Exception as e:
        logger.error(f"Error verifying user credentials: {str(e)}")
        return None


def generate_user_token(user_id):
    """Generate a secure token for user authentication"""
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now() + timedelta(hours=24)  # Token expires in 24 hours
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO user_sessions (user_id, token, expires_at)
        VALUES (?, ?, ?)
    ''', (user_id, token, expires_at))
    conn.commit()
    conn.close()
    
    return token


def verify_user_token(token):
    """Verify user token and return user info"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('''
            SELECT u.id, u.username, u.role, s.expires_at
            FROM user_sessions s
            JOIN users u ON s.user_id = u.id
            WHERE s.token = ? AND s.expires_at > datetime('now')
        ''', (token,))
        result = cursor.fetchone()
        conn.close()
        
        if result:
            return {
                'id': result['id'],
                'username': result['username'],
                'role': result['role']
            }
        return None
    except Exception as e:
        logger.error(f"Error verifying user token: {str(e)}")
        return None


def cleanup_expired_tokens():
    """Clean up expired tokens"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM user_sessions WHERE expires_at <= datetime('now')")
        conn.commit()
        conn.close()
    except Exception as e:
        logger.error(f"Error cleaning up expired tokens: {str(e)}")


def revoke_user_token(token):
    """Revoke a user token"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('DELETE FROM user_sessions WHERE token = ?', (token,))
        conn.commit()
        conn.close()
    except Exception as e:
        logger.error(f"Error revoking user token: {str(e)}")


def require_auth(allowed_roles=None):
    """Decorator to require user authentication with optional role check"""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            token = request.headers.get('Authorization', '').replace('Bearer ', '')
            user = verify_user_token(token)
            
            if not user:
                return jsonify({'error': 'Authentication required'}), 401
            
            if allowed_roles and user['role'] not in allowed_roles:
                return jsonify({'error': 'Insufficient permissions'}), 403
            
            # Make user info available to the route
            kwargs['current_user'] = user
            return f(*args, **kwargs)
        return decorated_function
    return decorator


def require_admin(f):
    """Decorator to require admin authentication (legacy support)"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        user = verify_user_token(token)
        
        if not user or user['role'] != 'admin':
            return jsonify({'error': 'Admin authentication required'}), 401
        
        return f(*args, **kwargs)
    return decorated_function


def token_required(f):
    """Decorator to require authentication token"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        user = verify_user_token(token)
        
        if not user:
            return jsonify({'error': 'Authentication required'}), 401
        
        return f(user, *args, **kwargs)
    return decorated_function


def generate_admin_token():
    """Generate a secure admin token for frontend (legacy support)"""
    return secrets.token_urlsafe(32)


# Store admin tokens in memory (in production, use Redis or database)
admin_tokens = set()


def verify_admin_token(token):
    """Verify admin token (legacy support)"""
    return token in admin_tokens


# Routes

@app.route('/')
def index():
    """Serve the main application"""
    return app.send_static_file('index.html')

@app.route('/api/upload', methods=['POST'])
@require_auth(allowed_roles=['admin', 'publisher'])
def upload_book(current_user):
    """Upload a new book (requires admin or publisher role)"""
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'File type not allowed'}), 400
        
        # Generate unique filename
        book_id = str(uuid.uuid4())
        filename = secure_filename(file.filename or 'untitled')
        file_ext = Path(filename).suffix.lower()
        filepath = os.path.join(
            app.config['UPLOAD_FOLDER'], 
            f"{book_id}_{filename}"
        )
        
        # Save file
        file.save(filepath)
        file_size = os.path.getsize(filepath)
        
        # Extract content for search
        content = extract_content(filepath, file_ext)
        
        # Get metadata from form
        title = request.form.get('title', filename)
        author = request.form.get('author', '')
        publisher = request.form.get('publisher', '')
        isbn = request.form.get('isbn', '')
        edition = request.form.get('edition', '')
        subject = request.form.get('subject', '')
        academic_level = request.form.get('academic_level', '')
        prerequisites = request.form.get('prerequisites', '')
        learning_objectives = request.form.get('learning_objectives', '')
        
        # Set publisher_id from current user if they are a publisher
        publisher_id = (current_user['id']
                        if current_user['role'] in ['publisher', 'admin']
                        else None)
        
        # Handle cover image
        cover_path = None
        if 'cover' in request.files:
            cover_file = request.files['cover']
            if cover_file.filename != '':
                # Save uploaded cover
                cover_path, error = save_uploaded_cover(cover_file, book_id)
                if error:
                    return jsonify({'error': error}), 400
        
        # Generate default cover if no custom cover was uploaded
        if not cover_path:
            cover_path = generate_book_cover(book_id, title, author)
        
        # Save to database
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO textbooks
            (id, title, author, publisher, isbn, edition, subject, 
             academic_level, prerequisites, learning_objectives,
             filename, filepath, content, file_type, file_size, cover_path,
             publisher_id, is_published)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (book_id, title, author, publisher, isbn, edition, subject,
              academic_level, prerequisites, learning_objectives,
              filename, filepath, content, file_ext, file_size, cover_path,
              publisher_id, True))
        conn.commit()
        conn.close()
        
        logger.info(f"Book uploaded by {current_user['username']}: {title}")
        
        return jsonify({
            'message': 'Book uploaded successfully',
            'bookId': book_id,
            'title': title
        })
        
    except Exception as e:
        logger.error(f"Upload error: {str(e)}")
        return jsonify({'error': 'Failed to upload book'}), 500

@app.route('/api/books', methods=['GET'])
def get_books():
    """Get all books"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('''
            SELECT id, title, author, filename, file_type, upload_date, 
                   file_size, cover_path
            FROM textbooks
            ORDER BY upload_date DESC
        ''')
        books = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        return jsonify(books)
        
    except Exception as e:
        logger.error(f"Error fetching books: {str(e)}")
        return jsonify({'error': 'Failed to fetch books'}), 500

@app.route('/api/books/<book_id>', methods=['GET'])
def get_book(book_id):
    """Get a specific book"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM textbooks WHERE id = ?', (book_id,))
        book = cursor.fetchone()
        conn.close()
        
        if not book:
            return jsonify({'error': 'Book not found'}), 404
        
        return jsonify(dict(book))
        
    except Exception as e:
        logger.error(f"Error fetching book {book_id}: {str(e)}")
        return jsonify({'error': 'Failed to fetch book'}), 500

@app.route('/api/books/<book_id>/view', methods=['GET'])
def view_book(book_id):
    """View a book inline (for PDFs)"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM textbooks WHERE id = ?', (book_id,))
        book = cursor.fetchone()
        conn.close()
        
        if not book:
            return jsonify({'error': 'Book not found'}), 404
        
        filepath = book['filepath']
        if not os.path.exists(filepath):
            return jsonify({'error': 'File not found'}), 404
        
        # Set headers for inline viewing
        response = send_file(
            filepath,
            mimetype='application/pdf' if book['file_type'] == '.pdf' else 'application/octet-stream',
            as_attachment=False,
            download_name=book['filename']
        )
        
        # Add CORS and frame headers
        response.headers['Access-Control-Allow-Origin'] = '*'
        response.headers['X-Frame-Options'] = 'ALLOWALL'
        response.headers['Content-Security-Policy'] = "frame-ancestors 'self' http://localhost:3000"
        
        return response
        
    except Exception as e:
        logger.error(f"Error viewing book {book_id}: {str(e)}")
        return jsonify({'error': 'Failed to view book'}), 500

@app.route('/api/books/<book_id>/download', methods=['GET'])
def download_book(book_id):
    """Download a book"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM textbooks WHERE id = ?', (book_id,))
        book = cursor.fetchone()
        conn.close()
        
        if not book:
            return jsonify({'error': 'Book not found'}), 404
        
        filepath = book['filepath']
        if not os.path.exists(filepath):
            return jsonify({'error': 'File not found'}), 404
        
        return send_file(
            filepath,
            as_attachment=True,
            download_name=book['filename']
        )
        
    except Exception as e:
        logger.error(f"Error downloading book {book_id}: {str(e)}")
        return jsonify({'error': 'Failed to download book'}), 500

@app.route('/api/books/<book_id>', methods=['DELETE'])
@require_auth(allowed_roles=['admin', 'publisher'])
def delete_book(book_id, current_user):
    """Delete a book (requires admin or publisher role)"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            'SELECT filepath FROM textbooks WHERE id = ?', (book_id,)
        )
        book = cursor.fetchone()
        
        if not book:
            return jsonify({'error': 'Book not found'}), 404
        
        # Delete file
        filepath = book['filepath']
        if os.path.exists(filepath):
            os.remove(filepath)
        
        # Delete from database
        cursor.execute('DELETE FROM textbooks WHERE id = ?', (book_id,))
        conn.commit()
        conn.close()
        
        logger.info(f"Book deleted: {book_id}")
        
        return jsonify({'message': 'Book deleted successfully'})
        
    except Exception as e:
        logger.error(f"Error deleting book {book_id}: {str(e)}")
        return jsonify({'error': 'Failed to delete book'}), 500

@app.route('/api/search', methods=['GET'])
def search_books():
    """Search books"""
    try:
        query = request.args.get('q', '')
        if not query:
            return jsonify([])
        
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('''
            SELECT id, title, author, filename, file_type, upload_date
            FROM textbooks
            WHERE title LIKE ? OR author LIKE ? OR content LIKE ?
            ORDER BY
                CASE
                    WHEN title LIKE ? THEN 1
                    WHEN author LIKE ? THEN 2
                    ELSE 3
                END,
                upload_date DESC
        ''', (f'%{query}%', f'%{query}%', f'%{query}%', f'%{query}%', f'%{query}%'))
        
        results = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        return jsonify(results)
        
    except Exception as e:
        logger.error(f"Search error: {str(e)}")
        return jsonify({'error': 'Search failed'}), 500

@app.route('/api/settings', methods=['GET'])
def get_settings():
    """Get application settings"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT key, value FROM settings')
        settings = {row['key']: row['value'] for row in cursor.fetchall()}
        conn.close()
        
        return jsonify(settings)
        
    except Exception as e:
        logger.error(f"Error fetching settings: {str(e)}")
        return jsonify({'error': 'Failed to fetch settings'}), 500

@app.route('/api/login', methods=['POST'])
def login():
    """User login endpoint for both admins and publishers"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({'error': 'Username and password required'}), 400
        
        # Clean up expired tokens
        cleanup_expired_tokens()
        
        user = verify_user_credentials(username, password)
        if user:
            token = generate_user_token(user['id'])
            return jsonify({
                'token': token,
                'user': {
                    'id': user['id'],
                    'username': user['username'],
                    'role': user['role']
                },
                'message': 'Login successful'
            })
        else:
            return jsonify({'error': 'Invalid credentials'}), 401
            
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        return jsonify({'error': 'Login failed'}), 500


@app.route('/api/logout', methods=['POST'])
def logout():
    """User logout endpoint"""
    try:
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if token:
            revoke_user_token(token)
        return jsonify({'message': 'Logout successful'})
    except Exception as e:
        logger.error(f"Logout error: {str(e)}")
        return jsonify({'error': 'Logout failed'}), 500


@app.route('/api/verify', methods=['GET'])
def verify_token():
    """Verify user token"""
    try:
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        user = verify_user_token(token)
        if user:
            return jsonify({
                'valid': True,
                'user': {
                    'id': user['id'],
                    'username': user['username'],
                    'role': user['role']
                }
            })
        else:
            return jsonify({'valid': False}), 401
    except Exception as e:
        logger.error(f"Token verify error: {str(e)}")
        return jsonify({'valid': False}), 401


@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    """Admin login endpoint (legacy support)"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({'error': 'Username and password required'}), 400
        
        user = verify_user_credentials(username, password)
        if user and user['role'] == 'admin':
            token = generate_admin_token()
            admin_tokens.add(token)
            return jsonify({'token': token, 'message': 'Login successful'})
        else:
            return jsonify({'error': 'Invalid credentials'}), 401
            
    except Exception as e:
        logger.error(f"Admin login error: {str(e)}")
        return jsonify({'error': 'Login failed'}), 500


@app.route('/api/admin/logout', methods=['POST'])
def admin_logout():
    """Admin logout endpoint (legacy support)"""
    try:
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if token in admin_tokens:
            admin_tokens.remove(token)
        return jsonify({'message': 'Logout successful'})
    except Exception as e:
        logger.error(f"Admin logout error: {str(e)}")
        return jsonify({'error': 'Logout failed'}), 500


@app.route('/api/admin/verify', methods=['GET'])
def verify_admin():
    """Verify admin token (legacy support)"""
    try:
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if verify_admin_token(token):
            return jsonify({'valid': True})
        else:
            return jsonify({'valid': False}), 401
    except Exception as e:
        logger.error(f"Admin verify error: {str(e)}")
        return jsonify({'valid': False}), 401


def require_admin_token(f):
    """Decorator to require admin token (legacy support)"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not verify_admin_token(token):
            return jsonify({'error': 'Admin authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function


@app.route('/api/admin/debug', methods=['GET'])
@require_admin_token
def admin_debug():
    """Admin debug information"""
    try:
        return jsonify({
            'debug_mode': True,
            'admin_tokens_count': len(admin_tokens),
            'message': 'Debug mode enabled'
        })
    except Exception as e:
        logger.error(f"Admin debug error: {str(e)}")
        return jsonify({'error': 'Debug failed'}), 500


@app.route('/api/settings', methods=['POST'])
@require_auth(allowed_roles=['admin'])
def update_settings(current_user):
    """Update application settings (admin only)"""
    try:
        data = request.get_json()
        
        conn = get_db()
        cursor = conn.cursor()
        
        for key, value in data.items():
            cursor.execute(
                'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                (key, value)
            )
        
        conn.commit()
        conn.close()
        
        logger.info(f"Settings updated by {current_user['username']}: "
                    f"{list(data.keys())}")
        
        return jsonify({'message': 'Settings updated successfully'})
        
    except Exception as e:
        logger.error(f"Error updating settings: {str(e)}")
        return jsonify({'error': 'Failed to update settings'}), 500


@app.route('/api/admin/users', methods=['POST'])
@require_auth(allowed_roles=['admin'])
def create_user(current_user):
    """Create a new user (admin only)"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        role = data.get('role', 'publisher')
        
        if not username or not password:
            return jsonify({'error': 'Username and password required'}), 400
        
        if role not in ['admin', 'publisher']:
            return jsonify({'error': 'Invalid role. Must be admin or publisher'}), 400
        
        # Check if user already exists
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT id FROM users WHERE username = ?', (username,))
        if cursor.fetchone():
            return jsonify({'error': 'Username already exists'}), 409
        
        # Create new user
        cursor.execute(
            'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
            (username, hash_password(password), role)
        )
        conn.commit()
        conn.close()
        
        logger.info(f"User created by {current_user['username']}: {username} (role: {role})")
        
        return jsonify({
            'message': 'User created successfully',
            'username': username,
            'role': role
        })
        
    except Exception as e:
        logger.error(f"Error creating user: {str(e)}")
        return jsonify({'error': 'Failed to create user'}), 500


@app.route('/api/admin/users', methods=['GET'])
@require_auth(allowed_roles=['admin'])
def list_users(current_user):
    """List all users (admin only)"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT id, username, role, created_at FROM users ORDER BY created_at DESC')
        users = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        return jsonify(users)
        
    except Exception as e:
        logger.error(f"Error listing users: {str(e)}")
        return jsonify({'error': 'Failed to list users'}), 500


@app.route('/api/admin/users/<int:user_id>', methods=['DELETE'])
@require_auth(allowed_roles=['admin'])
def delete_user(user_id, current_user):
    """Delete a user (admin only)"""
    try:
        if user_id == current_user['id']:
            return jsonify({'error': 'Cannot delete your own account'}), 400
        
        conn = get_db()
        cursor = conn.cursor()
        
        # Check if user exists
        cursor.execute('SELECT username FROM users WHERE id = ?', (user_id,))
        user = cursor.fetchone()
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        # Delete user and their sessions
        cursor.execute('DELETE FROM user_sessions WHERE user_id = ?', (user_id,))
        cursor.execute('DELETE FROM users WHERE id = ?', (user_id,))
        conn.commit()
        conn.close()
        
        logger.info(f"User deleted by {current_user['username']}: {user['username']}")
        
        return jsonify({'message': 'User deleted successfully'})
        
    except Exception as e:
        logger.error(f"Error deleting user: {str(e)}")
        return jsonify({'error': 'Failed to delete user'}), 500

# Educational Platform API Endpoints

@app.route('/api/auth/verify', methods=['GET'])
@token_required
def verify_auth_token(current_user):
    """Verify authentication token and return user data"""
    return jsonify({
        'user': {
            'id': current_user['id'],
            'username': current_user['username'],
            'email': current_user.get('email'),
            'role': current_user['role'],
            'first_name': current_user.get('first_name'),
            'last_name': current_user.get('last_name'),
            'institution_id': current_user.get('institution_id')
        }
    })

@app.route('/api/student/courses', methods=['GET'])
@token_required
def get_student_courses(current_user):
    """Get courses for a student"""
    if current_user['role'] != 'student':
        return jsonify({'error': 'Student access required'}), 403
    
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT c.id, c.code, c.name, c.description, c.semester, c.year,
                   u.first_name || ' ' || u.last_name as instructor_name,
                   COUNT(ct.textbook_id) as textbook_count
            FROM courses c
            JOIN enrollments e ON c.id = e.course_id
            JOIN users u ON c.instructor_id = u.id
            LEFT JOIN course_textbooks ct ON c.id = ct.course_id
            WHERE e.student_id = ? AND e.status = 'active'
            GROUP BY c.id
        ''', (current_user['id'],))
        
        courses = []
        for row in cursor.fetchall():
            courses.append({
                'id': row[0],
                'code': row[1],
                'name': row[2],
                'description': row[3],
                'semester': row[4],
                'year': row[5],
                'instructor_name': row[6],
                'textbook_count': row[7]
            })
        
        conn.close()
        return jsonify(courses)
        
    except Exception as e:
        logger.error(f"Error fetching student courses: {str(e)}")
        return jsonify({'error': 'Failed to fetch courses'}), 500

@app.route('/api/student/recent-textbooks', methods=['GET'])
@token_required
def get_student_recent_textbooks(current_user):
    """Get recently accessed textbooks for a student"""
    if current_user['role'] != 'student':
        return jsonify({'error': 'Student access required'}), 403
    
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT t.id, t.title, t.author, t.subject,
                   rp.completion_percentage as progress,
                   c.name as course_name,
                   rp.last_read
            FROM textbooks t
            JOIN course_textbooks ct ON t.id = ct.textbook_id
            JOIN courses c ON ct.course_id = c.id
            JOIN enrollments e ON c.id = e.course_id
            LEFT JOIN reading_progress rp ON t.id = rp.textbook_id AND rp.user_id = ?
            WHERE e.student_id = ? AND e.status = 'active' AND t.is_published = 1
            ORDER BY rp.last_read DESC
            LIMIT 10
        ''', (current_user['id'], current_user['id']))
        
        textbooks = []
        for row in cursor.fetchall():
            textbooks.append({
                'id': row[0],
                'title': row[1],
                'author': row[2],
                'subject': row[3],
                'progress': row[4] or 0,
                'course_name': row[5],
                'last_read': row[6]
            })
        
        conn.close()
        return jsonify(textbooks)
        
    except Exception as e:
        logger.error(f"Error fetching recent textbooks: {str(e)}")
        return jsonify({'error': 'Failed to fetch textbooks'}), 500

@app.route('/api/student/reading-progress', methods=['GET'])
@token_required
def get_student_reading_progress(current_user):
    """Get reading progress for a student"""
    if current_user['role'] != 'student':
        return jsonify({'error': 'Student access required'}), 403
    
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT t.title, rp.textbook_id, rp.page_number, rp.total_pages,
                   rp.completion_percentage, rp.reading_time
            FROM reading_progress rp
            JOIN textbooks t ON rp.textbook_id = t.id
            WHERE rp.user_id = ?
            ORDER BY rp.last_read DESC
        ''', (current_user['id'],))
        
        progress = []
        for row in cursor.fetchall():
            progress.append({
                'textbook_title': row[0],
                'textbook_id': row[1],
                'page_number': row[2],
                'total_pages': row[3],
                'completion_percentage': row[4],
                'reading_time': row[5]
            })
        
        conn.close()
        return jsonify(progress)
        
    except Exception as e:
        logger.error(f"Error fetching reading progress: {str(e)}")
        return jsonify({'error': 'Failed to fetch progress'}), 500

@app.route('/api/student/bookmarks', methods=['GET'])
@token_required
def get_student_bookmarks(current_user):
    """Get bookmarks for a student"""
    if current_user['role'] != 'student':
        return jsonify({'error': 'Student access required'}), 403
    
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT a.id, a.textbook_id, a.page_number, t.title as textbook_title
            FROM annotations a
            JOIN textbooks t ON a.textbook_id = t.id
            WHERE a.user_id = ? AND a.annotation_type = 'bookmark'
            ORDER BY a.created_at DESC
        ''', (current_user['id'],))
        
        bookmarks = []
        for row in cursor.fetchall():
            bookmarks.append({
                'id': row[0],
                'textbook_id': row[1],
                'page_number': row[2],
                'textbook_title': row[3]
            })
        
        conn.close()
        return jsonify(bookmarks)
        
    except Exception as e:
        logger.error(f"Error fetching bookmarks: {str(e)}")
        return jsonify({'error': 'Failed to fetch bookmarks'}), 500

@app.route('/api/publisher/textbooks', methods=['GET'])
@token_required
def get_publisher_textbooks(current_user):
    """Get textbooks for a publisher"""
    if current_user['role'] not in ['publisher', 'admin']:
        return jsonify({'error': 'Publisher access required'}), 403
    
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Admin can see all textbooks, publisher only their own
        if current_user['role'] == 'admin':
            cursor.execute('''
                SELECT id, title, author, subject, is_published, 
                       publication_date, upload_date
                FROM textbooks
                ORDER BY upload_date DESC
            ''')
        else:
            cursor.execute('''
                SELECT id, title, author, subject, is_published, 
                       publication_date, upload_date
                FROM textbooks
                WHERE publisher_id = ?
                ORDER BY upload_date DESC
            ''', (current_user['id'],))
        
        textbooks = []
        for row in cursor.fetchall():
            textbooks.append({
                'id': row[0],
                'title': row[1],
                'author': row[2],
                'subject': row[3],
                'is_published': bool(row[4]),
                'publication_date': row[5],
                'upload_date': row[6],
                'reader_count': 0  # TODO: Calculate actual reader count
            })
        
        conn.close()
        return jsonify(textbooks)
        
    except Exception as e:
        logger.error(f"Error fetching publisher textbooks: {str(e)}")
        return jsonify({'error': 'Failed to fetch textbooks'}), 500

@app.route('/api/publisher/analytics', methods=['GET'])
@token_required
def get_publisher_analytics(current_user):
    """Get analytics for a publisher"""
    if current_user['role'] not in ['publisher', 'admin']:
        return jsonify({'error': 'Publisher access required'}), 403
    
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Get textbook counts
        if current_user['role'] == 'admin':
            cursor.execute('SELECT COUNT(*) FROM textbooks')
        else:
            cursor.execute('SELECT COUNT(*) FROM textbooks WHERE publisher_id = ?', 
                         (current_user['id'],))
        total_textbooks = cursor.fetchone()[0]
        
        if current_user['role'] == 'admin':
            cursor.execute('SELECT COUNT(*) FROM textbooks WHERE is_published = 1')
        else:
            cursor.execute('SELECT COUNT(*) FROM textbooks WHERE publisher_id = ? AND is_published = 1', 
                         (current_user['id'],))
        published_textbooks = cursor.fetchone()[0]
        
        draft_textbooks = total_textbooks - published_textbooks
        
        # TODO: Calculate active readers
        total_readers = 0
        
        conn.close()
        return jsonify({
            'total_textbooks': total_textbooks,
            'published_textbooks': published_textbooks,
            'draft_textbooks': draft_textbooks,
            'total_readers': total_readers
        })
        
    except Exception as e:
        logger.error(f"Error fetching analytics: {str(e)}")
        return jsonify({'error': 'Failed to fetch analytics'}), 500

@app.route('/api/textbooks/<textbook_id>/publish', methods=['PATCH'])
@token_required
def publish_textbook(current_user, textbook_id):
    """Publish a textbook"""
    if current_user['role'] not in ['publisher', 'admin']:
        return jsonify({'error': 'Publisher access required'}), 403
    
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Check if user owns the textbook (unless admin)
        if current_user['role'] != 'admin':
            cursor.execute('SELECT publisher_id FROM textbooks WHERE id = ?', (textbook_id,))
            result = cursor.fetchone()
            if not result or result[0] != current_user['id']:
                return jsonify({'error': 'Textbook not found or access denied'}), 404
        
        # Publish the textbook
        cursor.execute('''
            UPDATE textbooks 
            SET is_published = 1, publication_date = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (textbook_id,))
        
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'Textbook published successfully'})
        
    except Exception as e:
        logger.error(f"Error publishing textbook: {str(e)}")
        return jsonify({'error': 'Failed to publish textbook'}), 500

@app.route('/api/reading-progress/<textbook_id>', methods=['GET', 'PATCH'])
@token_required
def handle_reading_progress(current_user, textbook_id):
    """Get or update reading progress"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        if request.method == 'GET':
            cursor.execute('''
                SELECT page_number, total_pages, completion_percentage, reading_time
                FROM reading_progress
                WHERE user_id = ? AND textbook_id = ?
            ''', (current_user['id'], textbook_id))
            
            result = cursor.fetchone()
            if result:
                progress = {
                    'page_number': result[0],
                    'total_pages': result[1],
                    'completion_percentage': result[2],
                    'reading_time': result[3]
                }
            else:
                progress = None
            
            conn.close()
            return jsonify(progress)
            
        elif request.method == 'PATCH':
            data = request.get_json()
            page_number = data.get('page_number', 1)
            total_pages = data.get('total_pages', 100)
            
            # Calculate completion percentage
            completion_percentage = (page_number / total_pages) * 100 if total_pages > 0 else 0
            
            # Update or insert progress
            cursor.execute('''
                INSERT OR REPLACE INTO reading_progress 
                (user_id, textbook_id, page_number, total_pages, completion_percentage, last_read)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ''', (current_user['id'], textbook_id, page_number, total_pages, completion_percentage))
            
            conn.commit()
            conn.close()
            
            return jsonify({'message': 'Progress updated successfully'})
            
    except Exception as e:
        logger.error(f"Error handling reading progress: {str(e)}")
        return jsonify({'error': 'Failed to handle progress'}), 500

@app.route('/api/textbooks/<textbook_id>/annotations', methods=['GET', 'POST'])
@token_required
def handle_annotations(current_user, textbook_id):
    """Get or create annotations"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        if request.method == 'GET':
            cursor.execute('''
                SELECT id, page_number, annotation_type, content, color, created_at
                FROM annotations
                WHERE user_id = ? AND textbook_id = ?
                ORDER BY page_number, created_at
            ''', (current_user['id'], textbook_id))
            
            annotations = []
            for row in cursor.fetchall():
                annotations.append({
                    'id': row[0],
                    'page_number': row[1],
                    'annotation_type': row[2],
                    'content': row[3],
                    'color': row[4],
                    'created_at': row[5]
                })
            
            conn.close()
            return jsonify(annotations)
            
        elif request.method == 'POST':
            data = request.get_json()
            
            cursor.execute('''
                INSERT INTO annotations 
                (user_id, textbook_id, page_number, annotation_type, content, color, is_shared)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', (
                current_user['id'],
                textbook_id,
                data.get('page_number'),
                data.get('annotation_type'),
                data.get('content', ''),
                data.get('color', '#ffff00'),
                data.get('is_shared', False)
            ))
            
            conn.commit()
            conn.close()
            
            return jsonify({'message': 'Annotation added successfully'}), 201
            
    except Exception as e:
        logger.error(f"Error handling annotations: {str(e)}")
        return jsonify({'error': 'Failed to handle annotations'}), 500


def generate_book_cover(book_id, title, author=''):
    """Generate a simple book cover image"""
    try:
        # Create cover directories
        covers_dir = os.path.join(app.config['UPLOAD_FOLDER'], 'covers')
        os.makedirs(covers_dir, exist_ok=True)
        
        # Create a simple cover
        width, height = 400, 600
        cover = Image.new('RGB', (width, height), color='#2E7D89')
        draw = ImageDraw.Draw(cover)
        
        try:
            # Try to use a nice font
            title_font = ImageFont.truetype(
                "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 32
            )
            author_font = ImageFont.truetype(
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 24
            )
        except Exception:
            # Fallback to default font
            title_font = ImageFont.load_default()
            author_font = ImageFont.load_default()
        
        # Wrap title text
        wrapper = textwrap.TextWrapper(width=20)
        title_lines = wrapper.wrap(title)
        
        # Draw title
        y_offset = height // 3
        for line in title_lines:
            bbox = draw.textbbox((0, 0), line, font=title_font)
            text_width = bbox[2] - bbox[0]
            x = (width - text_width) // 2
            draw.text((x, y_offset), line, fill='white', font=title_font)
            y_offset += 40
        
        # Draw author
        if author:
            y_offset += 40
            bbox = draw.textbbox((0, 0), f"by {author}", font=author_font)
            text_width = bbox[2] - bbox[0]
            x = (width - text_width) // 2
            draw.text(
                (x, y_offset), f"by {author}",
                fill='lightgray', font=author_font
            )
        
        # Save cover
        cover_filename = f'{book_id}_cover.png'
        cover_path = os.path.join(covers_dir, cover_filename)
        cover.save(cover_path)
        
        # Return relative path for database storage
        return f'/uploads/covers/{cover_filename}'
        
    except Exception as e:
        logger.error(f"Error generating book cover: {str(e)}")
        return None


def save_uploaded_cover(cover_file, book_id):
    """Save uploaded cover file"""
    try:
        # Create cover directories
        covers_dir = os.path.join(app.config['UPLOAD_FOLDER'], 'covers')
        os.makedirs(covers_dir, exist_ok=True)
        
        # Generate secure filename
        filename = secure_filename(cover_file.filename)
        file_ext = os.path.splitext(filename)[1].lower()
        
        # Check if it's an image
        if file_ext not in ['.jpg', '.jpeg', '.png', '.gif', '.bmp']:
            return None, 'Cover must be an image file'
        
        # Save with book ID prefix
        cover_filename = f'{book_id}_cover{file_ext}'
        cover_path = os.path.join(covers_dir, cover_filename)
        cover_file.save(cover_path)
        
        # Return relative path for database storage
        return f'/uploads/covers/{cover_filename}', None
        
    except Exception as e:
        logger.error(f"Error saving cover file: {str(e)}")
        return None, 'Failed to save cover file'


@app.route('/api/covers/<filename>')
def serve_cover(filename):
    """Serve cover images"""
    try:
        covers_dir = os.path.join(app.config['UPLOAD_FOLDER'], 'covers')
        cover_path = os.path.join(covers_dir, filename)
        
        if not os.path.exists(cover_path):
            return jsonify({'error': 'Cover not found'}), 404
        
        return send_file(cover_path)
        
    except Exception as e:
        logger.error(f"Error serving cover {filename}: {str(e)}")
        return jsonify({'error': 'Failed to serve cover'}), 500


if __name__ == '__main__':
    # Initialize database
    init_db()
    
    # Start Flask development server
    app.run(debug=True, host='127.0.0.1', port=5000)
