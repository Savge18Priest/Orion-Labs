"""
Custom throttle classes for authentication endpoints.
Implements rate limiting to prevent brute force attacks and abuse.
"""
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle


class LoginThrottle(AnonRateThrottle):
    """
    Throttle for login endpoint.
    Allows 5 login attempts per minute per IP address.
    """
    rate = '5/min'
    scope = 'login'


class RegisterThrottle(AnonRateThrottle):
    """
    Throttle for registration endpoint.
    Allows 3 registration attempts per minute per IP address.
    """
    rate = '3/min'
    scope = 'register'


class PasswordResetThrottle(AnonRateThrottle):
    """
    Throttle for password reset endpoint.
    Allows 3 password reset requests per hour per IP address.
    """
    rate = '3/hour'
    scope = 'password_reset'


class StrictUserThrottle(UserRateThrottle):
    """
    Strict throttle for authenticated users on sensitive operations.
    Allows 10 requests per minute for sensitive operations.
    """
    rate = '10/min'
    scope = 'strict_user'
