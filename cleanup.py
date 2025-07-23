#!/usr/bin/env python3
"""
Cleanup script to remove unused Node.js directories
"""
import os
import shutil
import time

def cleanup():
    """Remove unused directories"""
    dirs_to_remove = ['client', 'server']
    
    for dir_name in dirs_to_remove:
        if os.path.exists(dir_name):
            try:
                shutil.rmtree(dir_name)
                print(f"✅ Removed {dir_name}/ directory")
            except Exception as e:
                print(f"⚠️  Could not remove {dir_name}/: {e}")
    
    # Remove .mypy_cache and __pycache__ directories
    cache_dirs = ['.mypy_cache', '__pycache__']
    for dir_name in cache_dirs:
        if os.path.exists(dir_name):
            try:
                shutil.rmtree(dir_name)
                print(f"✅ Removed {dir_name}/ directory")
            except Exception as e:
                print(f"⚠️  Could not remove {dir_name}/: {e}")
    
    print("🧹 Cleanup complete!")
    print("📁 Keeping only essential Python files:")
    print("   - app.py (main Flask application)")
    print("   - run.py (startup script)")
    print("   - requirements.txt (Python dependencies)")
    print("   - static/ (HTML/CSS/JavaScript)")
    print("   - uploads/ (book files)")
    print("   - bookshelf.db (SQLite database)")

if __name__ == '__main__':
    cleanup()
