# EduTextbook Platform (Pure Python)

A comprehensive online platform for publishing, distributing, and reading educational textbooks designed specifically for students and educators. Built entirely with Python Flask - no Node.js required!

## Features

### 📚 Textbook Publishing & Management
- **Publisher Dashboard**: Complete publishing workflow for educators and content creators
- **Multi-format Support**: Upload textbooks in PDF, EPUB, TXT, DOCX, HTML formats
- **Course Organization**: Organize textbooks by subjects, courses, and academic levels
- **Metadata Management**: Rich metadata including ISBN, edition, prerequisites, learning objectives
- **Version Control**: Track textbook revisions and updates
- **Access Control**: Manage student access through enrollment systems

### 📖 Enhanced Student Reading Experience
- **Interactive Textbook Reader**: Modern reading interface with realistic page-turning animations
- **Study Tools Integration**: 
  - Highlighting and annotations with color coding
  - Bookmarks and note-taking system
  - Progress tracking and reading analytics
  - Search within textbooks and across library
- **Collaborative Features**:
  - Shared annotations and study groups
  - Discussion forums by chapter/section
  - Peer-to-peer study notes sharing
- **Accessibility Features**:
  - Text-to-speech support
  - Adjustable font sizes and themes
  - High contrast modes for visual accessibility
  - Keyboard navigation support

### 🎓 Educational Features
- **Learning Management Integration**: 
  - Assignment integration with textbook sections
  - Quiz and assessment tools embedded in textbooks
  - Progress tracking for educators
  - Grade passback to LMS systems
- **Analytics Dashboard**:
  - Reading engagement metrics
  - Time spent per chapter/section
  - Comprehension analytics
  - Class-wide performance insights
- **Adaptive Learning**:
  - Personalized reading recommendations
  - Difficulty adjustment based on comprehension
  - Supplementary material suggestions

### 🏫 Institution Management
- **Multi-tenant Architecture**: Support for multiple schools/institutions
- **Course Catalog Management**: Organize textbooks by academic programs
- **Student Enrollment System**: Automated access management
- **Instructor Tools**: 
  - Curriculum planning integration
  - Assignment creation and management
  - Student progress monitoring
  - Communication tools

### ⚙️ System Features
- Pure Python Flask backend
- HTML/CSS/JavaScript frontend with Vue.js (CDN)
- SQLite database for metadata storage
- File upload and processing
- Configurable settings (theme, app name)

### 🔐 Advanced Authentication & Authorization
- **Multi-Role System**: Students, Instructors, Publishers, Administrators
- **Student Portal**: Personalized dashboard with enrolled courses and textbooks
- **Instructor Dashboard**: Course management and student progress monitoring
- **Publisher Tools**: Content creation, publishing workflow, and analytics
- **Institution Admin**: User management, course setup, and platform configuration
- **Secure Access Control**: Granular permissions and content protection

## Technology Stack

### Backend
- **Flask**: Web framework
- **SQLite**: Database
- **Text Processing**: PyPDF2, python-docx, ebooklib, BeautifulSoup4
- **File Handling**: Werkzeug, UUID-based file naming

### Frontend
- **HTML/CSS/JavaScript**: Modern web standards
- **Vue.js**: Reactive framework (via CDN)
- **PDF.js**: PDF rendering
- **ePub.js**: EPUB support
- **Turn.js**: Page-flipping animations
- **Axios**: HTTP client (via CDN)

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd textbook-platform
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

The application will start at `http://localhost:5001`

## Usage

1. **Access the Platform**: Navigate to `http://localhost:5001`
2. **Login**: Use admin/admin or publisher/publisher, or browse as guest
3. **Upload Books**: Click "Upload" and select your book files
4. **Browse Library**: View all books in the main library view
5. **Read Books**: Click any book to open it in the advanced ebook reader
6. **Navigation**: Use the controls at the bottom or click page edges to flip pages
7. **Search**: Use the search bar to find books by title, author, or content
8. **Settings**: Configure app name and theme preferences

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

## File Structure

```
textbook-platform/
├── app.py              # Main Flask application (1600+ lines)
├── run.py              # Application startup script
├── requirements.txt    # Python dependencies
├── bookshelf.db       # SQLite database
├── static/            # Static files (HTML, CSS, JS)
│   └── index.html     # Main application interface
├── uploads/           # Uploaded book files
│   └── covers/        # Generated book covers
└── README.md          # This file
```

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

## License

This project is licensed under the GPL-3.0 License - see the LICENSE file for details.

## Contributing

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## Support

For issues and questions, please create an issue in the repository.