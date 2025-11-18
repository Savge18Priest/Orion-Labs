"""
Custom exception handler for DRF
"""

from rest_framework.views import exception_handler
from rest_framework.response import Response
import logging

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """
    Custom exception handler that returns consistent error format
    """
    # Call REST framework's default exception handler first
    response = exception_handler(exc, context)

    if response is not None:
        # Log the error
        logger.error(f"API Error: {exc}", exc_info=True)
        
        # Customize the response format
        custom_response = {
            'error': str(exc),
            'detail': response.data.get('detail', str(exc)),
            'code': getattr(exc, 'default_code', 'error').upper()
        }
        
        return Response(custom_response, status=response.status_code)
    
    # If no response, log and return generic error
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return Response(
        {
            'error': 'Internal server error',
            'detail': 'An unexpected error occurred',
            'code': 'INTERNAL_ERROR'
        },
        status=500
    )
