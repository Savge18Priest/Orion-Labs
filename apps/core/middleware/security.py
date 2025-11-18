"""
Security headers middleware.
Adds various security headers to HTTP responses to protect against common vulnerabilities.
"""
from django.utils.deprecation import MiddlewareMixin


class SecurityHeadersMiddleware(MiddlewareMixin):
    """
    Middleware to add security headers to all HTTP responses.
    
    Headers added:
    - X-Content-Type-Options: Prevents MIME type sniffing
    - X-Frame-Options: Prevents clickjacking attacks
    - X-XSS-Protection: Enables XSS filtering in older browsers
    - Referrer-Policy: Controls referrer information
    - Permissions-Policy: Controls browser features
    - Content-Security-Policy: Prevents XSS and data injection attacks
    """
    
    def process_response(self, request, response):
        """Add security headers to the response."""
        
        # Prevent MIME type sniffing
        response['X-Content-Type-Options'] = 'nosniff'
        
        # Prevent clickjacking by not allowing the site to be framed
        response['X-Frame-Options'] = 'DENY'
        
        # Enable XSS protection in older browsers (modern browsers have this by default)
        response['X-XSS-Protection'] = '1; mode=block'
        
        # Control referrer information sent with requests
        response['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        
        # Control which browser features can be used
        response['Permissions-Policy'] = 'geolocation=(), microphone=(), camera=()'
        
        # Content Security Policy - adjust based on your needs
        # This is a basic policy; customize for your application
        csp_directives = [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net",  # Allow Chart.js CDN
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: https:",
            "font-src 'self' data:",
            "connect-src 'self' https://cdn.jsdelivr.net",  # Allow Chart.js source maps
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self'",
        ]
        response['Content-Security-Policy'] = '; '.join(csp_directives)
        
        return response
