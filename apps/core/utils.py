"""
Core utility functions for PharmTrack
"""

import random
import string
import secrets


def generate_strong_password(length=14):
    """
    Generate a strong random password with mixed case, numbers, and symbols.
    
    Args:
        length (int): Length of password (default: 14)
    
    Returns:
        str: A strong random password
    """
    if length < 8:
        length = 8  # Minimum secure length
    
    # Define character sets
    lowercase = string.ascii_lowercase
    uppercase = string.ascii_uppercase
    digits = string.digits
    symbols = "!@#$%^&*()-_=+[]{}|;:,.<>?"
    
    # Ensure at least one character from each set
    password = [
        secrets.choice(lowercase),
        secrets.choice(uppercase),
        secrets.choice(digits),
        secrets.choice(symbols),
    ]
    
    # Fill the rest with random characters from all sets
    all_characters = lowercase + uppercase + digits + symbols
    password.extend(secrets.choice(all_characters) for _ in range(length - 4))
    
    # Shuffle to avoid predictable patterns
    random.shuffle(password)
    
    return ''.join(password)


def generate_credential_text(username, password, first_name, branch_name=None):
    """
    Generate formatted credential text for download.
    
    Args:
        username (str): User's email/username
        password (str): Generated password
        first_name (str): User's first name
        branch_name (str, optional): Branch name if applicable
    
    Returns:
        str: Formatted credential text
    """
    text = f"""
=====================================
   EMPLOYEE LOGIN CREDENTIALS
=====================================

Hello {first_name},

Welcome to HappyPharmacy! Below are your login credentials:

Username/Email: {username}
Temporary Password: {password}
"""
    
    if branch_name:
        text += f"Branch: {branch_name}\n"
    
    text += """
Login URL: http://127.0.0.1:8000/login/

IMPORTANT SECURITY INSTRUCTIONS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚠️  This is a TEMPORARY password that expires in 7 days.
⚠️  You MUST change your password upon first login.
⚠️  Do NOT share your credentials with anyone.
⚠️  Keep this information secure and confidential.

FIRST LOGIN STEPS:
──────────────────
1. Go to the login URL above
2. Enter your email and temporary password
3. You will be prompted to create a new password
4. Choose a strong password (min. 8 characters)
5. Complete your profile setup if required

If you have any issues logging in, please contact your branch manager.

Generated on: {from datetime import datetime; datetime.now().strftime('%B %d, %Y at %I:%M %p')}

=====================================
    HappyPharmacy System
=====================================
"""
    
    return text.strip()
