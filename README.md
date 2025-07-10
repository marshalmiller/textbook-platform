# Online Bookshelf

A modern web application for managing and reading your digital book collection with realistic page-turning animations.

## Features

### 📚 Book Management
- Upload and store books in multiple formats (PDF, EPUB, TXT, DOCX, HTML)
- Full-text search across all books
- Organize books with title, author, and metadata
- Download books for offline reading

### 📖 Advanced Ebook Reader
- **Realistic Page-Turning Animations**: Experience natural page flips with smooth animations
- **Two-Page Spread View**: Read books like a real book with side-by-side pages
- **Multiple Format Support**: 
  - PDF rendering with high quality using PDF.js
  - EPUB support for industry-standard ebooks
  - Text-based books with automatic pagination
- **Interactive Navigation**: 
  - Click page edges to flip pages
  - Navigation controls with Previous/Next buttons
  - Page indicator showing current position
- **Fullscreen Mode**: Immersive reading experience
- **Responsive Design**: Works on different screen sizes

### ⚙️ System Features
- Modern Python Flask backend
- Vue.js frontend with reactive UI
- SQLite database for metadata storage
- File upload and processing
- Configurable settings (theme, app name)

### 🔐 Role-Based Authentication
- **Two User Types**: Admin and Publisher roles with different permissions
- **Admin Users**: Full access to upload, settings, and debug features
- **Publisher Users**: Can upload books but cannot access settings or debug mode
- **Unauthenticated Access**: Read-only access to the book library
- **Protected Settings**: Only admin users can modify application settings
- **Debug Mode**: Debug features are only available to admin users
- **Secure Login**: Token-based authentication with automatic token expiration
- **Default Credentials**: 
  - Admin: `admin` / `admin`
  - Publisher: `publisher` / `publisher`
- **Session Management**: Secure token-based sessions with logout functionality

## Technology Stack

### Backend
- **Flask**: Web framework
- **SQLite**: Database
- **Text Processing**: PyPDF2, python-docx, ebooklib, BeautifulSoup4
- **File Handling**: Werkzeug, UUID-based file naming

### Frontend
- **Vue.js 3**: Reactive framework
- **PDF.js**: PDF rendering
- **ePub.js**: EPUB support
- **Turn.js**: Page-flipping animations
- **Axios**: HTTP client

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd online-bookshelf
```

2. Create a virtual environment:
```bash
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
```

3. Install dependencies:
```bash
pip install -r requirements.txt
```

4. Run the application:
```bash
python run.py
```

The application will start at `http://localhost:5000`

## Usage

1. **Upload Books**: Click "Upload" and select your book files
2. **Browse Library**: View all your books in the main library view
3. **Read Books**: Click any book to open it in the advanced ebook reader
4. **Navigation**: Use the controls at the bottom or click page edges to flip pages
5. **Search**: Use the search bar to find books by title, author, or content
6. **Settings**: Configure app name and theme preferences

## Supported Formats

- **PDF**: Full support with high-quality rendering
- **EPUB**: Industry-standard ebook format
- **TXT**: Plain text files with automatic pagination
- **DOCX**: Microsoft Word documents
- **HTML**: Web pages and HTML documents

## Development

The application uses:
- Hot reloading in development mode
- Automatic database initialization
- Error handling and logging
- CORS support for API access

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Contributing

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## Support

For issues and questions, please create an issue in the repository.

## Authentication System

The application implements role-based authentication with three access levels:

### User Roles

**Admin Users**
- Full access to all features
- Can upload books
- Can modify settings
- Can access debug mode
- **Can create and manage user accounts**
- **Can create new publisher accounts**
- **Cannot delete their own account**
- Default credentials: `admin` / `admin`

**Publisher Users**
- Can upload and manage books
- Cannot access settings or debug mode
- Default credentials: `publisher` / `publisher`

**Unauthenticated Users**
- Read-only access to the book library
- Can search and read books
- Cannot upload content

### Authentication Flow

1. Click **Login** button in the navigation
2. Enter username and password
3. System validates credentials and creates secure token
4. Token is stored in browser localStorage
5. All API requests include authentication token
6. Tokens automatically expire after 24 hours

### API Endpoints

- `POST /api/login` - User login (returns user info and token)
- `POST /api/logout` - User logout (revokes token)
- `GET /api/verify` - Verify current token validity
- `POST /api/upload` - Upload books (requires admin or publisher role)
- `POST /api/settings` - Update settings (requires admin role)
- `POST /api/admin/users` - Create new user (requires admin role)
- `GET /api/admin/users` - List all users (requires admin role)
- `DELETE /api/admin/users/<id>` - Delete user (requires admin role)

### UI Features

- **Single Login Button**: Replaces separate Admin/Upload buttons
- **Role-Based Navigation**: Upload button only visible to authenticated users
- **Settings Access**: Only admins can access settings page
- **User Management**: Admins can create and manage publisher accounts
- **Debug Mode**: Only available to admin users
- **User Display**: Shows username and role in logout button