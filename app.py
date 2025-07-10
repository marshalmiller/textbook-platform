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

# PDF processing
import pdfplumber
from PyPDF2 import PdfReader

# Document processing
from docx import Document
import ebooklib
from ebooklib import epub
from bs4 import BeautifulSoup

# Image processing for covers
from PIL import Image, ImageDraw, ImageFont
import textwrap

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
    """Initialize database tables"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Create books table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS books (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            author TEXT,
            filename TEXT NOT NULL,
            filepath TEXT NOT NULL,
            content TEXT,
            file_type TEXT NOT NULL,
            file_size INTEGER NOT NULL,
            cover_path TEXT,
            upload_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Add cover_path column if it doesn't exist (for existing databases)
    try:
        cursor.execute('ALTER TABLE books ADD COLUMN cover_path TEXT')
    except sqlite3.OperationalError:
        # Column already exists
        pass
    
    # Create settings table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    ''')
    
    # Create users table with roles
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'publisher',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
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
    
    # Insert default settings
    cursor.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', 
                   ('theme', 'light'))
    cursor.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', 
                   ('app_name', 'Online Bookshelf'))
    cursor.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', 
                   ('logo_path', ''))
    
    # Insert default users
    cursor.execute('INSERT OR IGNORE INTO users (username, password, role) VALUES (?, ?, ?)',
                   ('admin', hash_password('admin'), 'admin'))
    cursor.execute('INSERT OR IGNORE INTO users (username, password, role) VALUES (?, ?, ?)',
                   ('publisher', hash_password('publisher'), 'publisher'))
    
    conn.commit()
    conn.close()
    
    # Generate covers for existing books
    migrate_existing_books()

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
            INSERT INTO books
            (id, title, author, filename, filepath, content, file_type, 
             file_size, cover_path)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (book_id, title, author, filename, filepath, content, file_ext,
              file_size, cover_path))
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
            FROM books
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
        cursor.execute('SELECT * FROM books WHERE id = ?', (book_id,))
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
        cursor.execute('SELECT * FROM books WHERE id = ?', (book_id,))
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
        cursor.execute('SELECT * FROM books WHERE id = ?', (book_id,))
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
def delete_book(book_id):
    """Delete a book"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT filepath FROM books WHERE id = ?', (book_id,))
        book = cursor.fetchone()
        
        if not book:
            return jsonify({'error': 'Book not found'}), 404
        
        # Delete file
        filepath = book['filepath']
        if os.path.exists(filepath):
            os.remove(filepath)
        
        # Delete from database
        cursor.execute('DELETE FROM books WHERE id = ?', (book_id,))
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
            FROM books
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

# Image processing functions

def create_cover_directories():
    """Create directories for storing book covers"""
    covers_dir = os.path.join(app.config['UPLOAD_FOLDER'], 'covers')
    os.makedirs(covers_dir, exist_ok=True)
    return covers_dir


def generate_book_cover(title, author='', book_id=''):
    """Generate a simple book cover image"""
    try:
        # Create cover image (300x400 pixels - typical book ratio)
        width, height = 300, 400
        
        # Create gradient background
        img = Image.new('RGB', (width, height), color='#667eea')
        draw = ImageDraw.Draw(img)
        
        # Create a gradient effect
        for y in range(height):
            color_ratio = y / height
            r = int(102 + (118 - 102) * color_ratio)  # 667eea to 764ba2
            g = int(126 + (75 - 126) * color_ratio)
            b = int(234 + (162 - 234) * color_ratio)
            draw.line([(0, y), (width, y)], fill=(r, g, b))
        
        # Try to load a font, fall back to default if not available
        try:
            title_font = ImageFont.truetype("arial.ttf", 24)
            author_font = ImageFont.truetype("arial.ttf", 16)
        except:
            try:
                title_font = ImageFont.truetype("/System/Library/Fonts/Arial.ttf", 24)
                author_font = ImageFont.truetype("/System/Library/Fonts/Arial.ttf", 16)
            except:
                title_font = ImageFont.load_default()
                author_font = ImageFont.load_default()
        
        # Wrap title text
        max_chars_per_line = 15
        wrapped_title = textwrap.fill(title[:50], max_chars_per_line)
        title_lines = wrapped_title.split('\n')
        
        # Calculate text position for title
        y_offset = height // 3
        for i, line in enumerate(title_lines):
            bbox = draw.textbbox((0, 0), line, font=title_font)
            text_width = bbox[2] - bbox[0]
            x_pos = (width - text_width) // 2
            y_pos = y_offset + (i * 30)
            
            # Add text shadow
            draw.text((x_pos + 2, y_pos + 2), line, fill='black', font=title_font)
            # Add main text
            draw.text((x_pos, y_pos), line, fill='white', font=title_font)
        
        # Add author text if provided
        if author:
            author_text = f"by {author[:30]}"
            bbox = draw.textbbox((0, 0), author_text, font=author_font)
            text_width = bbox[2] - bbox[0]
            x_pos = (width - text_width) // 2
            y_pos = height - 60
            
            # Add text shadow
            draw.text((x_pos + 1, y_pos + 1), author_text, fill='black', font=author_font)
            # Add main text
            draw.text((x_pos, y_pos), author_text, fill='white', font=author_font)
        
        # Save the cover
        covers_dir = create_cover_directories()
        cover_filename = f"cover_{book_id}.png"
        cover_path = os.path.join(covers_dir, cover_filename)
        img.save(cover_path, 'PNG')
        
        return cover_path
        
    except Exception as e:
        logger.error(f"Error generating book cover: {str(e)}")
        return None


def save_uploaded_cover(cover_file, book_id):
    """Save an uploaded cover image"""
    try:
        covers_dir = create_cover_directories()
        
        # Get file extension
        file_ext = Path(cover_file.filename).suffix.lower()
        if file_ext not in ['.jpg', '.jpeg', '.png', '.gif', '.webp']:
            return None, 'Invalid image format. Use JPG, PNG, GIF, or WebP.'
        
        # Generate filename
        cover_filename = f"cover_{book_id}{file_ext}"
        cover_path = os.path.join(covers_dir, cover_filename)
        
        # Open and resize image if needed
        img = Image.open(cover_file)
        
        # Convert to RGB if necessary (for PNG with transparency)
        if img.mode in ('RGBA', 'LA', 'P'):
            # Create white background
            background = Image.new('RGB', img.size, (255, 255, 255))
            if img.mode == 'P':
                img = img.convert('RGBA')
            background.paste(img, mask=img.split()[-1] if img.mode == 'RGBA' else None)
            img = background
        
        # Resize to standard cover size while maintaining aspect ratio
        max_width, max_height = 300, 400
        img.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
        
        # Save the cover
        img.save(cover_path, 'JPEG', quality=85)
        
        return cover_path, None
        
    except Exception as e:
        logger.error(f"Error saving uploaded cover: {str(e)}")
        return None, 'Failed to process cover image'


# Route to serve cover images
@app.route('/api/covers/<path:filename>')
def serve_cover(filename):
    """Serve cover images"""
    covers_dir = os.path.join(app.config['UPLOAD_FOLDER'], 'covers')
    return send_file(os.path.join(covers_dir, filename))

def migrate_existing_books():
    """Generate covers for existing books that don't have one"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Get books without covers
        cursor.execute('''
            SELECT id, title, author 
            FROM books 
            WHERE cover_path IS NULL OR cover_path = ''
        ''')
        books_without_covers = cursor.fetchall()
        
        for book in books_without_covers:
            book_id, title, author = book
            logger.info(f"Generating cover for book: {title}")
            
            # Generate cover
            cover_path = generate_book_cover(book_id, title, author)
            
            if cover_path:
                # Update database
                cursor.execute('''
                    UPDATE books 
                    SET cover_path = ? 
                    WHERE id = ?
                ''', (cover_path, book_id))
        
        conn.commit()
        conn.close()
        logger.info(f"Generated covers for {len(books_without_covers)} books")
        
    except Exception as e:
        logger.error(f"Error migrating existing books: {str(e)}")
