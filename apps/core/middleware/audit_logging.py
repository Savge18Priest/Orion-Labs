"""
Audit logging middleware.
Logs all API requests for security audit trail and compliance.
"""
import logging
import json
from django.utils.deprecation import MiddlewareMixin
from django.utils import timezone

# Create a dedicated logger for audit logs
audit_logger = logging.getLogger('audit')


class AuditLoggingMiddleware(MiddlewareMixin):
    """
    Middleware to log all API requests for audit purposes.
    
    Logs include:
    - Timestamp
    - User (if authenticated)
    - IP address
    - HTTP method
    - Request path
    - Query parameters
    - Response status code
    - Request duration
    """
    
    def process_request(self, request):
        """Store request start time."""
        request._audit_start_time = timezone.now()
        return None
    
    def process_response(self, request, response):
        """Log the request details after response is generated."""
        
        # Only log API requests (skip static files, admin, etc.)
        if not request.path.startswith('/api/'):
            return response
        
        # Calculate request duration
        start_time = getattr(request, '_audit_start_time', timezone.now())
        duration = (timezone.now() - start_time).total_seconds() * 1000  # in milliseconds
        
        # Get client IP address
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip_address = x_forwarded_for.split(',')[0].strip()
        else:
            ip_address = request.META.get('REMOTE_ADDR', 'unknown')
        
        # Get user information
        user = 'anonymous'
        user_id = None
        if hasattr(request, 'user') and request.user.is_authenticated:
            user = request.user.username
            user_id = request.user.id
        
        # Build log data
        log_data = {
            'timestamp': start_time.isoformat(),
            'user': user,
            'user_id': user_id,
            'ip_address': ip_address,
            'method': request.method,
            'path': request.path,
            'query_params': dict(request.GET),
            'status_code': response.status_code,
            'duration_ms': round(duration, 2),
            'user_agent': request.META.get('HTTP_USER_AGENT', 'unknown')[:200],
        }
        
        # Add request body for POST/PUT/PATCH (excluding sensitive data)
        if request.method in ['POST', 'PUT', 'PATCH']:
            try:
                # Don't log password fields
                if hasattr(request, 'data'):
                    body_data = dict(request.data)
                    # Remove sensitive fields
                    sensitive_fields = ['password', 'password1', 'password2', 'old_password', 
                                       'new_password', 'token', 'secret', 'api_key']
                    for field in sensitive_fields:
                        if field in body_data:
                            body_data[field] = '***REDACTED***'
                    log_data['request_body'] = body_data
            except Exception:
                pass  # Skip if we can't parse the body
        
        # Log based on response status
        log_message = f"{request.method} {request.path} - {response.status_code} - {duration:.2f}ms"
        
        if 200 <= response.status_code < 300:
            audit_logger.info(log_message, extra=log_data)
        elif 400 <= response.status_code < 500:
            audit_logger.warning(log_message, extra=log_data)
        elif response.status_code >= 500:
            audit_logger.error(log_message, extra=log_data)
        
        return response
