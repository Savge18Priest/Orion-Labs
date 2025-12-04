"""
User serializers
"""

from rest_framework import serializers
from django.contrib.auth import authenticate
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User, Branch, AuditLog, Attendance
from apps.core.utils.sanitization import (
    sanitize_text_input, sanitize_email, sanitize_phone_number
)


class BranchSerializer(serializers.ModelSerializer):
    """Serializer for Branch model"""
    
    owner_name = serializers.SerializerMethodField()
    
    class Meta:
        model = Branch
        fields = [
            'id', 'owner', 'owner_name', 'pharmacy_name', 'name', 'location', 
            'phone', 'is_active', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'owner_name']
    
    def validate_pharmacy_name(self, value):
        """Sanitize pharmacy name"""
        return sanitize_text_input(value, max_length=200, allow_special_chars=False)
    
    def validate_name(self, value):
        """Sanitize branch name"""
        return sanitize_text_input(value, max_length=200, allow_special_chars=False)
    
    def validate_location(self, value):
        """Sanitize location"""
        return sanitize_text_input(value, max_length=500)
    
    def validate_phone(self, value):
        """Sanitize and validate phone number"""
        sanitized = sanitize_phone_number(value)
        if not sanitized:
            raise serializers.ValidationError("Invalid phone number format")
        return sanitized
    
    def get_owner_name(self, obj):
        return obj.owner.get_full_name()


class UserSerializer(serializers.ModelSerializer):
    """Serializer for User model"""
    
    pharmacy_name = serializers.SerializerMethodField()
    branch_name = serializers.SerializerMethodField()
    full_name = serializers.SerializerMethodField()
    branch = serializers.CharField(required=False, allow_blank=True, allow_null=True, help_text="Branch name or UUID")
    
    class Meta:
        model = User
        fields = [
            'id', 'email', 'phone', 'first_name', 'last_name', 'full_name',
            'role', 'branch', 'pharmacy_name', 'branch_name', 'is_active', 
            'must_change_password', 'permissions', 'created_at'
        ]
        read_only_fields = ['id', 'created_at', 'full_name', 'pharmacy_name', 'branch_name']
        extra_kwargs = {
            'password': {'write_only': True}
        }
    
    def validate_branch(self, value):
        """Handle branch as either UUID or name"""
        import uuid as uuid_module
        
        if not value:
            return None
            
        # Try parsing as UUID first
        try:
            branch_uuid = uuid_module.UUID(str(value))
            try:
                return Branch.objects.get(id=branch_uuid)
            except Branch.DoesNotExist:
                raise serializers.ValidationError(f"Branch with ID {value} not found")
        except (ValueError, AttributeError):
            # Not a UUID, treat as branch name
            request = self.context.get('request')
            request_user = request.user if request and hasattr(request, 'user') else None
            
            if request_user and request_user.branch:
                # Look for branch with same pharmacy_name and this name
                branch_obj = Branch.objects.filter(
                    pharmacy_name=request_user.branch.pharmacy_name,
                    name=value
                ).first()
                
                if not branch_obj:
                    # Create new branch under the same pharmacy
                    branch_obj = Branch.objects.create(
                        pharmacy_name=request_user.branch.pharmacy_name,
                        name=value,
                        location=request_user.branch.location,
                        phone=request_user.branch.phone,
                        owner=request_user.branch.owner
                    )
                return branch_obj
            else:
                raise serializers.ValidationError("Cannot resolve branch name without pharmacy context")
    
    def get_pharmacy_name(self, obj):
        return obj.branch.pharmacy_name if obj.branch else None
    
    def get_branch_name(self, obj):
        return obj.branch.name if obj.branch else None
    
    def get_full_name(self, obj):
        return obj.get_full_name()
    
    def to_representation(self, instance):
        """Convert branch object to UUID string for output"""
        representation = super().to_representation(instance)
        # Ensure branch is output as UUID string, not the Branch object's str representation
        if instance.branch:
            representation['branch'] = str(instance.branch.id)
        else:
            representation['branch'] = None
        return representation


class UserCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating new users"""
    
    password = serializers.CharField(write_only=True, required=True, style={'input_type': 'password'})
    password_confirm = serializers.CharField(write_only=True, required=True, style={'input_type': 'password'})
    location = serializers.CharField(write_only=True, required=False, help_text="Pharmacy location (for owners)")
    pharmacy_name = serializers.CharField(write_only=True, required=False, help_text="Pharmacy business name (for owners)")
    branch_name = serializers.CharField(write_only=True, required=False, help_text="Branch name (for owners)")
    branch = serializers.CharField(required=False, allow_blank=True, help_text="Branch name or UUID - will create if doesn't exist")
    
    class Meta:
        model = User
        fields = [
            'email', 'phone', 'first_name', 'last_name',
            'role', 'branch', 'location', 'pharmacy_name', 'branch_name', 'password', 'password_confirm'
        ]
    
    def validate(self, attrs):
        """Validate passwords match"""
        if attrs.get('password') != attrs.get('password_confirm'):
            raise serializers.ValidationError({"password": "Passwords do not match"})
        
        # For owners, location, pharmacy_name, and branch_name are required if no branch specified
        if attrs.get('role') == 'owner' and not attrs.get('branch'):
            if not attrs.get('location'):
                raise serializers.ValidationError({"location": "Owners must provide a pharmacy location"})
            if not attrs.get('pharmacy_name'):
                raise serializers.ValidationError({"pharmacy_name": "Pharmacy name is required"})
            if not attrs.get('branch_name'):
                raise serializers.ValidationError({"branch_name": "Branch name is required"})
        
        # Validate attendants/managers/cashiers have branch or owner provides it
        if attrs.get('role') in ['attendant', 'cashier', 'manager'] and not attrs.get('branch'):
            # Branch will be assigned automatically from creating user's branch
            pass
        
        return attrs
    
    def create(self, validated_data):
        """Create user with hashed password and auto-create branch for owners"""
        from datetime import timedelta
        from django.utils import timezone
        from django.core.mail import send_mail
        from django.template.loader import render_to_string
        from django.conf import settings
        import uuid
        
        validated_data.pop('password_confirm')
        password = validated_data.pop('password')
        location = validated_data.pop('location', None)
        pharmacy_name = validated_data.pop('pharmacy_name', None)
        branch_name = validated_data.pop('branch_name', None)
        branch_input = validated_data.pop('branch', None)
        
        # Store password for email (before hashing)
        plain_password = password
        
        # Get the request user for context
        request = self.context.get('request')
        request_user = request.user if request and hasattr(request, 'user') else None
        
        # Handle branch assignment/creation
        branch_obj = None
        
        # Try to determine if branch_input is a UUID or a name
        if branch_input:
            # Try parsing as UUID first
            try:
                branch_uuid = uuid.UUID(str(branch_input))
                # It's a valid UUID, try to get the branch
                try:
                    branch_obj = Branch.objects.get(id=branch_uuid)
                except Branch.DoesNotExist:
                    raise serializers.ValidationError({"branch": f"Branch with ID {branch_input} not found"})
            except (ValueError, AttributeError):
                # Not a UUID, treat as branch name
                # Try to find branch by name within the same pharmacy
                if request_user and request_user.branch:
                    # Look for branch with same pharmacy_name and this name
                    branch_obj = Branch.objects.filter(
                        pharmacy_name=request_user.branch.pharmacy_name,
                        name=branch_input
                    ).first()
                    
                    if not branch_obj:
                        # Create new branch under the same pharmacy
                        branch_obj = Branch.objects.create(
                            pharmacy_name=request_user.branch.pharmacy_name,
                            name=branch_input,
                            location=request_user.branch.location,  # Default to main branch location
                            phone=request_user.branch.phone,  # Default to main branch phone
                            owner=request_user.branch.owner
                        )
                else:
                    raise serializers.ValidationError({"branch": "Cannot create branch without pharmacy context"})
        
        # If creating an employee and no branch specified, use request user's branch
        elif validated_data.get('role') != 'owner':
            if request_user and request_user.branch:
                branch_obj = request_user.branch
        
        # For owners creating a new pharmacy, we'll create the branch AFTER creating the user
        owner_needs_branch = (
            validated_data.get('role') == 'owner' and 
            not branch_obj and 
            location and pharmacy_name and branch_name
        )
        
        # Assign the branch object if we have one
        if branch_obj:
            validated_data['branch'] = branch_obj
        
        # All users created by admin must change their password on first login
        validated_data['must_change_password'] = True
        validated_data['password_expires_at'] = timezone.now() + timedelta(days=7)
        
        user = User.objects.create_user(**validated_data)
        user.set_password(password)
        user.save()
        
        # Create branch for new owner AFTER user is created
        if owner_needs_branch:
            branch_obj = Branch.objects.create(
                pharmacy_name=pharmacy_name,
                name=branch_name,
                location=location,
                phone=validated_data.get('phone') or user.phone,
                owner=user  # Now we can set the owner
            )
            # Assign branch to user
            user.branch = branch_obj
            user.save()
        
        # Send email with credentials for all new accounts
        if user.branch:
            try:
                # Build change password URL (frontend URL)
                frontend_url = settings.CORS_ALLOWED_ORIGINS[0] if settings.CORS_ALLOWED_ORIGINS else 'http://localhost:5173'
                change_password_url = f"{frontend_url}/change-password"
                
                # Render email template
                html_message = render_to_string('users/pharmacy-welcome-email.html', {
                    'pharmacy_name': user.branch.pharmacy_name,
                    'branch_name': user.branch.name,
                    'employee_name': user.get_full_name(),
                    'email': user.email,
                    'password': plain_password,
                    'role': user.get_role_display(),
                    'change_password_url': change_password_url,
                    'owner_email': user.branch.owner.email if user.branch.owner else 'support@pharmacy.com',
                })
                
                # Send email
                send_mail(
                    subject=f'Your {user.branch.pharmacy_name} Account Credentials',
                    message=f'Your login credentials:\n\nEmail: {user.email}\nTemporary Password: {plain_password}\n\nPlease change your password at: {change_password_url}',
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    html_message=html_message,
                    fail_silently=False,
                )
            except Exception as e:
                # Log error but don't fail user creation
                import logging
                logger = logging.getLogger(__name__)
                logger.error(f"Failed to send credentials email to {user.email}: {str(e)}")
        
        return user


class LoginSerializer(serializers.Serializer):
    """Serializer for user login"""
    
    email = serializers.EmailField(required=True)
    password = serializers.CharField(required=True, write_only=True, style={'input_type': 'password'})
    
    def validate(self, attrs):
        """Authenticate user"""
        from django.utils import timezone
        
        email = attrs.get('email')
        password = attrs.get('password')
        
        if email and password:
            user = authenticate(username=email, password=password)
            
            if not user:
                raise serializers.ValidationError({
                    "detail": "The email or password you entered is incorrect. Please check your credentials and try again."
                })
            
            if not user.is_active:
                raise serializers.ValidationError({
                    "detail": "Your account has been deactivated. Please contact your administrator for assistance."
                })
            
            # Check if temporary password has expired
            if user.password_expires_at and timezone.now() > user.password_expires_at:
                raise serializers.ValidationError({
                    "detail": "Your temporary password has expired. Please contact your administrator for a new password."
                })

            attrs['user'] = user
            return attrs
        else:
            raise serializers.ValidationError({
                "detail": "Please enter both your email and password to login."
            })


class LoginResponseSerializer(serializers.Serializer):
    """Serializer for login response"""

    access = serializers.CharField()
    refresh = serializers.CharField()
    user = UserSerializer()


class LogoutSerializer(serializers.Serializer):
    """Serializer for user logout"""

    refresh = serializers.CharField(required=True)

    def validate(self, attrs):
        """Validate refresh token"""
        self.token = attrs.get('refresh')
        return attrs
    
    def save(self, **kwargs):
        """Blacklist the refresh token"""
        try:
            RefreshToken(self.token).blacklist()
        except Exception as e:
            raise serializers.ValidationError(f"Invalid or expired token: {str(e)}")


class AuditLogSerializer(serializers.ModelSerializer):
    """Serializer for AuditLog model"""
    
    user_name = serializers.SerializerMethodField()
    
    class Meta:
        model = AuditLog
        fields = [
            'id', 'user', 'user_name', 'action', 'table_name',
            'record_id', 'details', 'created_at'
        ]
        read_only_fields = ['id', 'created_at', 'user_name']
    
    def get_user_name(self, obj):
        return obj.user.get_full_name() if obj.user else "System"


class AttendanceSerializer(serializers.ModelSerializer):
    """Serializer for Attendance model"""
    
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)
    branch_name = serializers.CharField(source='branch.name', read_only=True)
    duration = serializers.ReadOnlyField()
    status = serializers.ReadOnlyField()
    
    class Meta:
        model = Attendance
        fields = [
            'id', 'user', 'user_name', 'user_email', 'user_role',
            'branch', 'branch_name', 'login_time', 'logout_time',
            'date', 'duration', 'status'
        ]
        read_only_fields = [
            'id', 'login_time', 'date', 'user_name', 
            'user_email', 'user_role', 'branch_name', 
            'duration', 'status'
        ]
