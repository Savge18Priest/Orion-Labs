"""
Input sanitization utilities.
Provides functions to sanitize and validate user-generated content.
"""
import re
import html
from typing import Optional


def sanitize_html(text: str) -> str:
    """
    Sanitize HTML content by escaping special characters.
    Prevents XSS attacks by converting HTML tags to safe text.
    
    Args:
        text: The text to sanitize
        
    Returns:
        Sanitized text with HTML entities escaped
    """
    if not text:
        return text
    return html.escape(str(text))


def sanitize_sql(text: str) -> str:
    """
    Basic SQL injection prevention by removing dangerous characters.
    Note: Django ORM already prevents SQL injection, but this adds extra layer.
    
    Args:
        text: The text to sanitize
        
    Returns:
        Sanitized text
    """
    if not text:
        return text
    
    # Remove common SQL injection patterns
    dangerous_patterns = [
        r"--",  # SQL comments
        r";",   # Statement terminator
        r"\/\*",  # Multi-line comment start
        r"\*\/",  # Multi-line comment end
        r"xp_",  # Extended stored procedures
        r"sp_",  # System stored procedures
    ]
    
    sanitized = str(text)
    for pattern in dangerous_patterns:
        sanitized = re.sub(pattern, "", sanitized, flags=re.IGNORECASE)
    
    return sanitized.strip()


def sanitize_filename(filename: str) -> str:
    """
    Sanitize filename to prevent directory traversal attacks.
    
    Args:
        filename: The filename to sanitize
        
    Returns:
        Safe filename without path traversal characters
    """
    if not filename:
        return filename
    
    # Remove path separators and parent directory references
    filename = filename.replace('/', '').replace('\\', '')
    filename = filename.replace('..', '')
    
    # Remove or replace special characters
    filename = re.sub(r'[^\w\s\-\.]', '_', filename)
    
    # Limit filename length
    max_length = 255
    if len(filename) > max_length:
        name, ext = filename.rsplit('.', 1) if '.' in filename else (filename, '')
        name = name[:max_length - len(ext) - 1]
        filename = f"{name}.{ext}" if ext else name
    
    return filename.strip()


def sanitize_phone_number(phone: str) -> Optional[str]:
    """
    Sanitize and validate phone numbers.
    
    Args:
        phone: The phone number to sanitize
        
    Returns:
        Sanitized phone number or None if invalid
    """
    if not phone:
        return None
    
    # Remove all non-digit characters except +
    sanitized = re.sub(r'[^\d+]', '', str(phone))
    
    # Basic validation (adjust based on your requirements)
    if len(sanitized) < 10 or len(sanitized) > 15:
        return None
    
    return sanitized


def sanitize_email(email: str) -> Optional[str]:
    """
    Basic email sanitization and validation.
    
    Args:
        email: The email to sanitize
        
    Returns:
        Sanitized email or None if invalid
    """
    if not email:
        return None
    
    # Convert to lowercase and strip whitespace
    email = str(email).lower().strip()
    
    # Basic email regex validation
    email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    if not re.match(email_pattern, email):
        return None
    
    # Check length
    if len(email) > 254:  # RFC 5321
        return None
    
    return email


def sanitize_text_input(text: str, max_length: Optional[int] = None, 
                       allow_special_chars: bool = True) -> str:
    """
    General text input sanitization.
    
    Args:
        text: The text to sanitize
        max_length: Maximum allowed length (None for no limit)
        allow_special_chars: Whether to allow special characters
        
    Returns:
        Sanitized text
    """
    if not text:
        return text
    
    # Strip leading/trailing whitespace
    sanitized = str(text).strip()
    
    # Remove control characters except newline and tab
    sanitized = ''.join(char for char in sanitized 
                       if char.isprintable() or char in ['\n', '\t'])
    
    # Remove special characters if not allowed
    if not allow_special_chars:
        sanitized = re.sub(r'[^\w\s\-]', '', sanitized)
    
    # Escape HTML
    sanitized = html.escape(sanitized)
    
    # Truncate if max_length specified
    if max_length and len(sanitized) > max_length:
        sanitized = sanitized[:max_length]
    
    return sanitized


def validate_numeric_id(value: any) -> Optional[int]:
    """
    Validate and sanitize numeric IDs.
    
    Args:
        value: The value to validate
        
    Returns:
        Integer ID or None if invalid
    """
    try:
        numeric_id = int(value)
        # Ensure it's a positive integer
        if numeric_id <= 0:
            return None
        return numeric_id
    except (ValueError, TypeError):
        return None


def sanitize_search_query(query: str) -> str:
    """
    Sanitize search queries to prevent injection attacks.
    
    Args:
        query: The search query to sanitize
        
    Returns:
        Sanitized search query
    """
    if not query:
        return query
    
    # Remove SQL wildcards and special regex characters that could be abused
    sanitized = str(query).strip()
    
    # Escape special regex characters
    special_chars = ['\\', '^', '$', '*', '+', '?', '{', '}', '[', ']', '|', '(', ')']
    for char in special_chars:
        sanitized = sanitized.replace(char, f'\\{char}')
    
    # Limit length to prevent DoS
    max_length = 200
    if len(sanitized) > max_length:
        sanitized = sanitized[:max_length]
    
    return sanitized
