# Django Admin Guide for HappyPharmacy System

## Overview

The Django Admin panel is exclusively for **you, the system maintainer/developer**. This is separate from the pharmacy owners who manage their businesses through the React frontend.

## Access

**URL**: `http://localhost:8000/admin/`

**Who Can Access**:
- ✅ You (superuser/staff)
- ❌ Pharmacy owners (they use the frontend)
- ❌ Attendants, cashiers, managers (they use the frontend)

## Features

### 🏠 Admin Dashboard

**URL**: `http://localhost:8000/admin/dashboard/`

A comprehensive system overview showing:
- Total users, owners, branches
- User breakdown by role
- Sales and revenue statistics (all-time, 30 days, 7 days)
- Product and inventory stats
- Low stock alerts
- Pharmacy owner details with employee counts
- Top performing branches
- Recent activity (users, branches, sales)
- Payment method breakdown

### 👥 User Management

**Location**: Admin → Users → Users

**Features**:
- View all users across the entire system
- See employee count for each pharmacy owner
- Filter by role, status, branch, date
- Search by email, phone, name
- Activate/deactivate users (bulk actions)
- View detailed user information
- See which branch they belong to

**What You Can See**:
- Owner's total employees and branches
- User's role and status
- Registration date
- Contact information

### 🏢 Branch Management

**Location**: Admin → Users → Branches

**Features**:
- View all pharmacy branches
- See owner details for each branch
- Inline view of all employees in a branch
- Branch statistics (employee count, total sales, revenue)
- Filter by owner, status, creation date
- Search by name, location, owner

**What You Can See**:
- How many employees each branch has
- Total sales and revenue per branch
- Branch owner information
- All staff working at the branch

### 📦 Product Management

**Location**: Admin → Products → Products

**Features**:
- View all products in the system
- See total stock across all branches
- View which branches carry each product
- Inline stock levels for each branch
- Filter by category, status
- Search by name or category

**What You Can See**:
- Total inventory units across all branches
- How many branches stock each product
- Stock levels at each branch
- Low stock warnings

### 📊 Stock Levels

**Location**: Admin → Products → Stock levels

**Features**:
- View inventory across all branches
- Low stock warnings (color-coded)
- Filter by branch, product category
- See last update times

### 💰 Sales Monitoring

**Location**: Admin → Sales → Sales

**Features**:
- View all sales across the system (read-only)
- Filter by payment type, date, branch, status
- Search by product, branch, attendant
- See voided sales
- Color-coded payment types and statuses
- Cannot delete (use void instead)

**What You Can See**:
- Who made the sale (attendant)
- Which branch
- Payment method (Cash/MoMo)
- Sale status (Active/Voided/Synced)

### 📝 Audit Logs

**Location**: Admin → Users → Audit logs

**Features**:
- Read-only view of all system changes
- Track who did what and when
- Filter by action type, table, date
- Cannot be modified (security feature)

### ⏰ Attendance Records

**Location**: Admin → Users → Attendances

**Features**:
- View employee login/logout times
- See duration of work sessions
- Filter by date, branch, role
- Date hierarchy for easy navigation

## Key Differences: You vs Pharmacy Owners

| Feature | You (System Admin) | Pharmacy Owner |
|---------|-------------------|----------------|
| **Access** | Django Admin Panel | React Frontend |
| **Can See** | All pharmacies, all data | Only their pharmacy |
| **Users** | View all users system-wide | Manage only their employees |
| **Branches** | See all branches | See only their branches |
| **Sales** | Monitor all sales (read-only) | Full sales management |
| **Products** | View all products & inventory | Manage their inventory |
| **Permissions** | `is_staff=True`, `is_superuser=True` | `is_staff=False` |

## Security Features

### ✅ What's Protected:
1. **Pharmacy owners cannot access admin**
   - They don't have `is_staff` permission
   - They're redirected to frontend

2. **Read-only for sensitive data**
   - Sales cannot be deleted (only voided)
   - Audit logs cannot be modified
   - Attendance records cannot be manually created

3. **Bulk actions available**
   - Activate/deactivate multiple users
   - Quick management operations

4. **Data isolation in frontend**
   - Owners only see their data in the app
   - Admin sees everything for monitoring

## Creating a Superuser

If you haven't created your superuser account yet:

```bash
python manage.py createsuperuser
```

You'll be prompted for:
- Email address
- Password (minimum 8 characters)
- First name (optional)
- Last name (optional)

## Common Tasks

### View System Statistics
1. Go to `http://localhost:8000/admin/`
2. Click "View System Dashboard" button
3. Review all metrics

### Check a Pharmacy Owner's Setup
1. Go to Admin → Users → Users
2. Filter by Role: "owner"
3. Look at "Team Size" column to see employees/branches
4. Click on owner to see detailed info

### Monitor Low Stock Items
1. Go to Admin → Products → Stock levels
2. Look for items with ⚠ Low Stock warning (red)
3. Items are color-coded for easy identification

### View Top Performing Branches
1. Go to Dashboard
2. Scroll to "Top Performing Branches" section
3. See rankings by revenue

### Check Recent Activity
1. Go to Dashboard
2. View "Recently Registered Users" section
3. Monitor new signups and activity

## Tips

### 🔍 Search & Filter
- Use search bars to find specific users, branches, products
- Use filters on the right sidebar to narrow results
- Date hierarchy helps navigate time-based data

### 📊 Statistics
- All computed fields (employee counts, sales totals) update automatically
- Click on owners/branches to see detailed breakdowns
- Inline views show related data without leaving the page

### 🎨 Color Coding
- **Green**: Active, good stock, successful
- **Red**: Inactive, low stock, voided, warnings
- **Blue**: Information, synced status
- **Yellow**: Warnings, attention needed

### ⚡ Quick Actions
- Select multiple items using checkboxes
- Use "Action" dropdown for bulk operations
- Operations are logged in audit trail

## Best Practices

1. **Regular Monitoring**
   - Check dashboard weekly
   - Review low stock alerts
   - Monitor new registrations

2. **Data Integrity**
   - Don't manually modify sales (use app)
   - Don't delete audit logs
   - Be careful with user deactivation

3. **Security**
   - Keep your superuser password secure
   - Don't share admin credentials
   - Pharmacy owners should NEVER have admin access

4. **Support**
   - Review audit logs when troubleshooting
   - Check attendance records for employee issues
   - Monitor top/bottom performing branches

## Troubleshooting

### Can't access admin?
- Make sure you're using superuser credentials
- Check `is_staff=True` and `is_superuser=True`
- Verify the server is running

### Dashboard not loading?
- Check that migrations are run: `python manage.py migrate`
- Ensure templates directory is configured
- Verify URL: `/admin/dashboard/`

### Data not showing?
- Confirm data exists in database
- Check filters aren't hiding results
- Try clearing search terms

## Next Steps

1. **Create your superuser** (if not done)
   ```bash
   python manage.py createsuperuser
   ```

2. **Access admin panel**
   - Navigate to `http://localhost:8000/admin/`
   - Login with superuser credentials

3. **Explore the dashboard**
   - Click "View System Dashboard"
   - Review all statistics

4. **Test pharmacy owner separation**
   - Create a test owner account
   - Login to frontend (not admin)
   - Verify they cannot access admin panel

---

**Remember**: The admin panel is for system-level monitoring and management. Day-to-day pharmacy operations happen in the React frontend!
