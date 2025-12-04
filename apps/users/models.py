"""
User models for PharmTrack
"""

import uuid
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.core.validators import RegexValidator


class UserManager(BaseUserManager):
    """Custom user manager for User model"""
    
    def create_user(self, email, password=None, **extra_fields):
        """Create and return a regular user"""
        if not email:
            raise ValueError('Users must have an email address')
        
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user
    
    def create_superuser(self, email, password=None, **extra_fields):
        """Create and return a superuser"""
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', 'owner')
        
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    """Custom user model with phone and role fields"""
    
    ROLE_CHOICES = [
        ('owner', 'Owner'),
        ('manager', 'Manager'),
        ('cashier', 'Cashier'),
        ('attendant', 'Attendant'),
    ]
    
    # Ghana phone number regex: +233 followed by 9 digits or 0 followed by 9 digits
    phone_regex = RegexValidator(
        regex=r'^(\+233|0)[0-9]{9}$',
        message="Phone number must be in format: '+233XXXXXXXXX' or '0XXXXXXXXX'"
    )
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    username = models.CharField(max_length=150, blank=True, null=True)
    email = models.EmailField(unique=True, db_index=True)
    phone = models.CharField(
        validators=[phone_regex],
        max_length=13,
        unique=True,
        db_index=True
    )
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='attendant')
    branch = models.ForeignKey(
        'Branch',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='staff'
    )
    must_change_password = models.BooleanField(default=False, help_text='User must change password on next login')
    password_expires_at = models.DateTimeField(null=True, blank=True, help_text='Temporary password expiration date')
    
    # Access permissions stored as JSON
    permissions = models.JSONField(
        default=dict,
        blank=True,
        help_text='Custom access permissions for the user'
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Use email as the unique identifier
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['phone', 'first_name', 'last_name']
    
    objects = UserManager()
    
    class Meta:
        db_table = 'users'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.get_full_name()} ({self.email})"
    
    def save(self, *args, **kwargs):
        """Override save to auto-generate username from email"""
        if not self.username:
            self.username = self.email.split('@')[0]
        super().save(*args, **kwargs)


class Branch(models.Model):
    """Branch model for pharmacy locations"""
    
    phone_regex = RegexValidator(
        regex=r'^(\+233|0)[0-9]{9}$',
        message="Phone number must be in format: '+233XXXXXXXXX' or '0XXXXXXXXX'"
    )
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='branches',
        limit_choices_to={'role': 'owner'}
    )
    pharmacy_name = models.CharField(max_length=255, help_text='Name of the pharmacy business')
    name = models.CharField(max_length=255, help_text='Branch name/location identifier')
    location = models.CharField(max_length=500, blank=True, null=True)
    phone = models.CharField(validators=[phone_regex], max_length=13)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'branches'
        ordering = ['-created_at']
        verbose_name_plural = 'Branches'
    
    def __str__(self):
        return f"{self.pharmacy_name} - {self.name}"


class AuditLog(models.Model):
    """Audit log for tracking all user actions"""
    
    ACTION_CHOICES = [
        ('sale', 'Sale'),
        ('stock_in', 'Stock In'),
        ('edit', 'Edit'),
        ('delete', 'Delete'),
        ('download_credentials', 'Download Credentials'),
    ]
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='audit_logs')
    action = models.CharField(max_length=20, choices=ACTION_CHOICES)
    table_name = models.CharField(max_length=100)
    record_id = models.UUIDField()
    details = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'audit_logs'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['-created_at']),
            models.Index(fields=['user', 'action']),
        ]
    
    def __str__(self):
        return f"{self.user} - {self.action} on {self.table_name} at {self.created_at}"


class Attendance(models.Model):
    """Model to track employee login/logout times"""
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='attendances')
    branch = models.ForeignKey(Branch, on_delete=models.CASCADE, related_name='attendances')
    login_time = models.DateTimeField(auto_now_add=True)
    logout_time = models.DateTimeField(null=True, blank=True)
    date = models.DateField(auto_now_add=True)
    
    class Meta:
        db_table = 'attendance'
        ordering = ['-login_time']
        indexes = [
            models.Index(fields=['user', 'date']),
            models.Index(fields=['branch', 'date']),
            models.Index(fields=['-login_time']),
        ]
    
    def __str__(self):
        return f"{self.user.get_full_name()} - {self.date}"
    
    @property
    def duration(self):
        """Calculate work duration in hours"""
        if self.logout_time:
            delta = self.logout_time - self.login_time
            return round(delta.total_seconds() / 3600, 2)  # Convert to hours
        return None
    
    @property
    def status(self):
        """Return attendance status"""
        if not self.logout_time:
            return 'active'
        return 'completed'
