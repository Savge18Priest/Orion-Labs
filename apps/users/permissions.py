"""
Custom permissions for users app
"""

from rest_framework import permissions


class IsOwner(permissions.BasePermission):
    """
    Permission to only allow owners to access certain resources
    """
    
    def has_permission(self, request, view):
        """Check if user is owner"""
        return request.user and request.user.is_authenticated and request.user.role == 'owner'


class IsOwnerOrReadOnly(permissions.BasePermission):
    """
    Permission to allow owners to edit, others can only read
    """
    
    def has_permission(self, request, view):
        """Allow read permissions for any authenticated user"""
        if request.user and request.user.is_authenticated:
            if request.method in permissions.SAFE_METHODS:
                return True
            return request.user.role == 'owner'
        return False


class IsAttendant(permissions.BasePermission):
    """
    Permission to only allow attendants to access certain resources
    """
    
    def has_permission(self, request, view):
        """Check if user is attendant"""
        return request.user and request.user.is_authenticated and request.user.role == 'attendant'


class IsBranchStaff(permissions.BasePermission):
    """
    Permission to only allow staff of the same branch
    """
    
    def has_object_permission(self, request, view, obj):
        """Check if user belongs to same branch"""
        if request.user.role == 'owner':
            return obj.branch and obj.branch.owner == request.user
        return obj.branch == request.user.branch
