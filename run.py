#!/usr/bin/env python3
"""
Startup script for Online Bookshelf
"""

import os
import sys
from pathlib import Path


def main():
    # Add current directory to Python path
    current_dir = Path(__file__).parent
    sys.path.insert(0, str(current_dir))
    
    # Set environment variables
    os.environ['FLASK_APP'] = 'app.py'
    os.environ['FLASK_ENV'] = 'development'
    
    # Import and run the app
    from app import app, init_db
    
    print("🚀 Starting Online Bookshelf...")
    print("📚 Initializing database...")
    init_db()
    
    print("🌐 Server starting at http://localhost:5000")
    print("📖 Access your bookshelf in your web browser")
    print("⚡ Press Ctrl+C to stop the server")
    
    try:
        app.run(debug=True, host='0.0.0.0', port=5000)
    except KeyboardInterrupt:
        print("\n👋 Server stopped. Goodbye!")


if __name__ == '__main__':
    main()
