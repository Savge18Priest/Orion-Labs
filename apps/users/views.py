"""
User views
"""

from datetime import date, timedelta
from rest_framework import viewsets, status
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from drf_spectacular.utils import extend_schema, extend_schema_view
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.utils import timezone
from django.core.mail import send_mail
from django.template.loader import render_to_string
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.contrib.auth.tokens import default_token_generator
import secrets

# Import throttle classes
from .throttles import LoginThrottle, RegisterThrottle, PasswordResetThrottle

from .models import User, Branch, AuditLog, Attendance
from .serializers import (
    UserSerializer, UserCreateSerializer, LoginSerializer,
    LoginResponseSerializer, LogoutSerializer, BranchSerializer, 
    AuditLogSerializer, AttendanceSerializer
)
from .permissions import IsOwner, IsOwnerOrReadOnly


@extend_schema_view(
    list=extend_schema(description="List all users", tags=["Users"]),
    retrieve=extend_schema(description="Get user details", tags=["Users"]),
    create=extend_schema(description="Create new user", tags=["Users"]),
    update=extend_schema(description="Update user", tags=["Users"]),
    partial_update=extend_schema(description="Partial update user", tags=["Users"]),
)
class UserViewSet(viewsets.ModelViewSet):
    """ViewSet for User CRUD operations"""
    
    queryset = User.objects.all()
    permission_classes = [IsAuthenticated, IsOwner]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['role', 'branch', 'is_active']
    search_fields = ['email', 'phone', 'first_name', 'last_name']
    ordering_fields = ['created_at', 'email']
    
    def get_throttles(self):
        """Apply different throttles based on action"""
        if self.action == 'create':
            # Apply stricter throttle for user creation (registration)
            from .throttles import RegisterThrottle
            return [RegisterThrottle()]
        return super().get_throttles()
    
    def get_serializer_class(self):
        """Return appropriate serializer class"""
        if self.action == 'create':
            return UserCreateSerializer
        return UserSerializer
    
    def get_queryset(self):
        """Filter queryset based on user role"""
        user = self.request.user
        if user.role == 'owner':
            # Owners can see all users in their branches
            return User.objects.filter(branch__owner=user).select_related('branch')
        else:
            # Attendants can only see themselves
            return User.objects.filter(id=user.id).select_related('branch')
    
    @extend_schema(
        description="Get current user profile",
        tags=["Users"],
        responses={200: UserSerializer}
    )
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def me(self, request):
        """Get current user profile"""
        # Refresh user from database with related branch to get latest data
        user = User.objects.select_related('branch').get(pk=request.user.pk)
        serializer = self.get_serializer(user)
        return Response(serializer.data)
    
    def create(self, request, *args, **kwargs):
        """Create user and return response using UserSerializer for complete data"""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        
        # Refresh user with related branch data
        user = User.objects.select_related('branch').get(pk=user.pk)
        
        # Use UserSerializer for the response to include pharmacy_name and branch_name
        response_serializer = UserSerializer(user)
        headers = self.get_success_headers(response_serializer.data)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED, headers=headers)


@extend_schema_view(
    list=extend_schema(description="List all branches", tags=["Branches"]),
    retrieve=extend_schema(description="Get branch details", tags=["Branches"]),
    create=extend_schema(description="Create new branch", tags=["Branches"]),
    update=extend_schema(description="Update branch", tags=["Branches"]),
)
class BranchViewSet(viewsets.ModelViewSet):
    """ViewSet for Branch CRUD operations"""
    
    queryset = Branch.objects.all()
    serializer_class = BranchSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['owner', 'is_active']
    search_fields = ['name', 'location']
    
    def get_queryset(self):
        """Filter branches based on user role"""
        user = self.request.user
        if user.role == 'owner':
            return Branch.objects.filter(owner=user)
        else:
            # Attendants can only see their branch
            return Branch.objects.filter(id=user.branch_id) if user.branch else Branch.objects.none()
    
    def perform_create(self, serializer):
        """Set owner to current user and assign branch to user"""
        branch = serializer.save(owner=self.request.user)
        
        # If the user doesn't have a branch yet, assign this new branch to them
        if not self.request.user.branch:
            self.request.user.branch = branch
            self.request.user.save(update_fields=['branch'])


@extend_schema_view(
    list=extend_schema(description="List audit logs", tags=["Audit"]),
    create=extend_schema(description="Create audit log entry", tags=["Audit"]),
)
class AuditLogViewSet(viewsets.ModelViewSet):
    """ViewSet for AuditLog"""
    
    queryset = AuditLog.objects.all()
    serializer_class = AuditLogSerializer
    permission_classes = [IsAuthenticated, IsOwner]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['user', 'action', 'table_name']
    ordering_fields = ['created_at']
    ordering = ['-created_at']
    http_method_names = ['get', 'post', 'head', 'options']  # Allow GET and POST only
    
    def get_queryset(self):
        """Filter audit logs based on user role"""
        user = self.request.user
        if user.role == 'owner':
            # Owners can see all logs for their branches
            return AuditLog.objects.filter(user__branch__owner=user)
        else:
            # Attendants can only see their own logs
            return AuditLog.objects.filter(user=user)
    
    def perform_create(self, serializer):
        """Set user to current user when creating audit log"""
        serializer.save(user=self.request.user)


@extend_schema_view(
    list=extend_schema(description="List attendance records", tags=["Attendance"]),
    retrieve=extend_schema(description="Get attendance details", tags=["Attendance"]),
)
class AttendanceViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for Attendance (read-only)"""
    
    queryset = Attendance.objects.all()
    serializer_class = AttendanceSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['user', 'date', 'branch']
    ordering_fields = ['login_time', 'date']
    ordering = ['-login_time']
    
    def get_queryset(self):
        """Filter attendance based on user role"""
        user = self.request.user
        if user.role == 'owner':
            # Owners can see all attendance for their branches
            return Attendance.objects.filter(branch__owner=user)
        elif user.role == 'manager':
            # Managers can see attendance for their branch
            return Attendance.objects.filter(branch=user.branch) if user.branch else Attendance.objects.none()
        else:
            # Attendants can only see their own attendance
            return Attendance.objects.filter(user=user)
    
    @extend_schema(
        description="Get today's attendance for all employees",
        tags=["Attendance"],
        responses={200: AttendanceSerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def today(self, request):
        """Get today's attendance"""
        from datetime import date
        today = date.today()
        queryset = self.get_queryset().filter(date=today)
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)


@extend_schema(
    description="Login user and get JWT tokens",
    tags=["Authentication"],
    request=LoginSerializer,
    responses={200: LoginResponseSerializer}
)
@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
@csrf_exempt
def login_view(request):
    """Login user and return JWT tokens"""
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    
    user = serializer.validated_data['user']
    
    # Refresh user from database with related branch to get latest data
    user = User.objects.select_related('branch').get(pk=user.pk)
    
    refresh = RefreshToken.for_user(user)
    
    # Create attendance record for login
    if user.branch:
        from datetime import date
        # Check if user already has an active attendance for today
        today = date.today()
        active_attendance = Attendance.objects.filter(
            user=user,
            date=today,
            logout_time__isnull=True
        ).first()
        
        if not active_attendance:
            # Create new attendance record
            Attendance.objects.create(
                user=user,
                branch=user.branch
            )
    
    return Response({
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'user': UserSerializer(user).data
    }, status=status.HTTP_200_OK)


@extend_schema(
    description="Logout user and blacklist refresh token",
    tags=["Authentication"],
    request=LogoutSerializer,
    responses={205: None}
)
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """Logout user by blacklisting refresh token"""
    serializer = LogoutSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    
    # Update attendance record for logout
    user = request.user
    if user.branch:
        today = date.today()
        # Find active attendance for today
        active_attendance = Attendance.objects.filter(
            user=user,
            date=today,
            logout_time__isnull=True
        ).first()
        
        if active_attendance:
            active_attendance.logout_time = timezone.now()
            active_attendance.save()
    
    return Response(
        {"detail": "Successfully logged out"},
        status=status.HTTP_205_RESET_CONTENT
    )


@extend_schema(
    description="Change user password",
    tags=["Authentication"],
    request={
        'type': 'object',
        'properties': {
            'old_password': {'type': 'string'},
            'new_password': {'type': 'string'},
        },
        'required': ['old_password', 'new_password']
    },
    responses={200: {'description': 'Password changed successfully'}}
)
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def change_password_view(request):
    """Change user password"""
    old_password = request.data.get('old_password')
    new_password = request.data.get('new_password')
    
    if not old_password or not new_password:
        return Response(
            {"detail": "Both old and new passwords are required"},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    user = request.user
    
    # Verify old password
    if not user.check_password(old_password):
        return Response(
            {"old_password": ["Incorrect password"]},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Validate new password strength
    if len(new_password) < 8:
        return Response(
            {"new_password": ["Password must be at least 8 characters long"]},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Set new password
    user.set_password(new_password)
    
    # Clear temporary password flags
    user.must_change_password = False
    user.password_expires_at = None
    user.save()
    
    return Response(
        {"detail": "Password changed successfully"},
        status=status.HTTP_200_OK
    )


@extend_schema(
    description="Request password reset - sends reset link to email",
    tags=["Authentication"],
    request={
        'type': 'object',
        'properties': {
            'email': {'type': 'string', 'format': 'email'},
        },
        'required': ['email']
    },
    responses={200: {'description': 'Reset email sent if user exists'}}
)
@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PasswordResetThrottle])
def forgot_password_view(request):
    """Request password reset - sends email with reset token"""
    email = request.data.get('email', '').strip().lower()
    
    if not email:
        return Response(
            {"detail": "Email address is required"},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        user = User.objects.get(email=email, is_active=True)
        
        # Generate secure reset token
        token = default_token_generator.make_token(user)
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        
        # Create reset URL (frontend will handle this route)
        from django.conf import settings
        frontend_url = settings.CORS_ALLOWED_ORIGINS[0] if settings.CORS_ALLOWED_ORIGINS else 'http://localhost:5173'
        reset_url = f"{frontend_url}/reset-password/{uid}/{token}"
        
        # Send email
        subject = f"Password Reset - {user.branch.pharmacy_name if user.branch else 'PharmTrack'}"
        html_message = render_to_string('users/password-reset-email.html', {
            'user_name': user.get_full_name(),
            'reset_url': reset_url,
            'pharmacy_name': user.branch.pharmacy_name if user.branch else 'PharmTrack',
            'valid_hours': 24,
        })
        
        send_mail(
            subject=subject,
            message=f"Reset your password: {reset_url}",
            html_message=html_message,
            from_email=None,  # Uses DEFAULT_FROM_EMAIL
            recipient_list=[user.email],
            fail_silently=False,
        )
        
    except User.DoesNotExist:
        # Don't reveal whether user exists - security best practice
        pass
    
    # Always return success to prevent email enumeration
    return Response(
        {"detail": "If an account exists with this email, a password reset link has been sent."},
        status=status.HTTP_200_OK
    )


@extend_schema(
    description="Reset password using token from email",
    tags=["Authentication"],
    request={
        'type': 'object',
        'properties': {
            'uid': {'type': 'string'},
            'token': {'type': 'string'},
            'new_password': {'type': 'string'},
        },
        'required': ['uid', 'token', 'new_password']
    },
    responses={200: {'description': 'Password reset successful'}}
)
@api_view(['POST'])
@permission_classes([AllowAny])
def reset_password_view(request):
    """Reset password using token from email"""
    uid = request.data.get('uid')
    token = request.data.get('token')
    new_password = request.data.get('new_password')
    
    if not all([uid, token, new_password]):
        return Response(
            {"detail": "UID, token, and new password are required"},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Validate password strength
    if len(new_password) < 8:
        return Response(
            {"new_password": ["Password must be at least 8 characters long"]},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        # Decode user ID
        user_id = force_str(urlsafe_base64_decode(uid))
        user = User.objects.get(pk=user_id, is_active=True)
        
        # Verify token
        if not default_token_generator.check_token(user, token):
            return Response(
                {"detail": "Invalid or expired reset link"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Set new password
        user.set_password(new_password)
        user.must_change_password = False
        user.password_expires_at = None
        user.save()
        
        return Response(
            {"detail": "Password reset successful. You can now login with your new password."},
            status=status.HTTP_200_OK
        )
        
    except (User.DoesNotExist, ValueError, TypeError, OverflowError):
        return Response(
            {"detail": "Invalid reset link"},
            status=status.HTTP_400_BAD_REQUEST
        )
