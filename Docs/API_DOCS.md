# PharmTrack API Documentation

Base URL: `http://localhost:8000/api` (development)
Production: `https://your-backend-url.railway.app/api`

All endpoints require authentication unless specified otherwise.
Include JWT token in Authorization header: `Authorization: Bearer <token>`

---

## 📋 Table of Contents

1. [Authentication](#authentication)
2. [Products](#products)
3. [Sales](#sales)
4. [Stock Levels](#stock-levels)
5. [Dashboard](#dashboard)
6. [Sync](#sync)
7. [Users & Branches](#users--branches)

---

## 🔐 Authentication

### Login
```http
POST /api/auth/login/
```

**Request Body:**
```json
{
  "email": "attendant@pharmacy.com",
  "password": "securepassword"
}
```

**Response (200 OK):**
```json
{
  "access": "eyJ0eXAiOiJKV1QiLCJhbGc...",
  "refresh": "eyJ0eXAiOiJKV1QiLCJhbGc...",
  "user": {
    "id": "uuid",
    "email": "attendant@pharmacy.com",
    "phone": "+233501234567",
    "first_name": "John",
    "last_name": "Doe",
    "full_name": "John Doe",
    "role": "attendant",
    "branch": "branch-uuid",
    "branch_name": "Main Branch",
    "is_active": true,
    "created_at": "2024-01-15T10:30:00Z"
  }
}
```

### Refresh Token
```http
POST /api/auth/refresh/
```

**Request Body:**
```json
{
  "refresh": "eyJ0eXAiOiJKV1QiLCJhbGc..."
}
```

**Response (200 OK):**
```json
{
  "access": "eyJ0eXAiOiJKV1QiLCJhbGc..."
}
```

### Logout
```http
POST /api/auth/logout/
```

**Request Body:**
```json
{
  "refresh": "eyJ0eXAiOiJKV1QiLCJhbGc..."
}
```

**Response (205 Reset Content):**
```json
{
  "detail": "Successfully logged out"
}
```

---

## 📦 Products

### List Products
```http
GET /api/products/
```

**Query Parameters:**
- `search` - Search by name or category
- `category` - Filter by category
- `page` - Page number (default: 1)
- `page_size` - Items per page (default: 20)

**Response (200 OK):**
```json
{
  "count": 36,
  "next": "http://localhost:8000/api/products/?page=2",
  "previous": null,
  "results": [
    {
      "id": "product-uuid",
      "name": "Paracetamol 500mg",
      "category": "Pain Relief",
      "price": "2.50",
      "is_active": true,
      "created_at": "2024-01-15T10:00:00Z",
      "updated_at": "2024-01-15T10:00:00Z"
    }
  ]
}
```

### Search Products
```http
GET /api/products/?search=paracetamol
```

### Get Products with Stock Levels
```http
GET /api/products/with_stock/
```

**Response (200 OK):**
```json
{
  "results": [
    {
      "id": "product-uuid",
      "name": "Paracetamol 500mg",
      "category": "Pain Relief",
      "price": "2.50",
      "current_stock": 45,
      "is_low_stock": false,
      "is_active": true
    }
  ]
}
```

---

## 💰 Sales

### Create Sale
```http
POST /api/sales/
```

**Request Body:**
```json
{
  "product": "product-uuid",
  "quantity": 2,
  "unit_price": "2.50",
  "payment_type": "cash"
}
```

**Note:** `branch` and `attendant` are auto-set from authenticated user.

**Response (201 Created):**
```json
{
  "id": "sale-uuid",
  "branch": "branch-uuid",
  "branch_name": "Main Branch",
  "product": "product-uuid",
  "product_name": "Paracetamol 500mg",
  "attendant": "user-uuid",
  "attendant_name": "John Doe",
  "quantity": 2,
  "unit_price": "2.50",
  "total_price": "5.00",
  "payment_type": "cash",
  "sale_date": "2024-01-15T14:30:00Z",
  "synced": false,
  "is_voided": false,
  "created_at": "2024-01-15T14:30:00Z"
}
```

### List Sales
```http
GET /api/sales/
```

**Query Parameters:**
- `date` - Filter by date (format: YYYY-MM-DD)
- `payment_type` - Filter by payment type (cash/momo)
- `product` - Filter by product UUID
- `page` - Page number

**Response (200 OK):**
```json
{
  "results": [
    {
      "id": "sale-uuid",
      "product_name": "Paracetamol 500mg",
      "quantity": 2,
      "total_price": "5.00",
      "payment_type": "cash",
      "sale_date": "2024-01-15T14:30:00Z"
    }
  ]
}
```

### Get Today's Total
```http
GET /api/sales/today_total/
```

**Response (200 OK):**
```json
{
  "total": 125.50,
  "count": 15,
  "date": "2024-01-15"
}
```

### Get Recent Sales
```http
GET /api/sales/recent/
```

Returns last 5 sales.

### Void Sale
```http
DELETE /api/sales/{sale-uuid}/
```

**Note:** Can only void sales within 1 hour of creation.

**Response (204 No Content)**

---

## 📊 Stock Levels

### List Stock Levels
```http
GET /api/products/stock-levels/
```

**Response (200 OK):**
```json
{
  "results": [
    {
      "id": "stock-uuid",
      "branch": "branch-uuid",
      "branch_name": "Main Branch",
      "product": "product-uuid",
      "product_name": "Paracetamol 500mg",
      "product_price": "2.50",
      "product_category": "Pain Relief",
      "quantity": 45,
      "low_stock_threshold": 5,
      "is_low_stock": false,
      "updated_at": "2024-01-15T14:30:00Z"
    }
  ]
}
```

### Get Low Stock Items
```http
GET /api/products/stock-levels/low/
```

Returns only items where quantity <= threshold.

### Update Stock Quantity
```http
POST /api/products/stock-levels/{stock-uuid}/update_quantity/
```

**Request Body:**
```json
{
  "quantity": 100,
  "reason": "New stock delivery"
}
```

**Response (200 OK):**
```json
{
  "id": "stock-uuid",
  "quantity": 100,
  "updated_at": "2024-01-15T15:00:00Z"
}
```

---

## 📈 Dashboard

### Today's Summary
```http
GET /api/dashboard/today/
```

**Response (200 OK):**
```json
{
  "date": "2024-01-15",
  "total_sales": 125.50,
  "total_items": 42,
  "cash_sales": 80.00,
  "momo_sales": 45.50,
  "transaction_count": 15,
  "top_products": [
    {
      "product__name": "Paracetamol 500mg",
      "quantity": 12,
      "revenue": 30.00
    }
  ]
}
```

### Weekly Summary
```http
GET /api/dashboard/week/
```

**Response (200 OK):**
```json
{
  "start_date": "2024-01-08",
  "end_date": "2024-01-15",
  "total_sales": 850.00,
  "total_items": 285,
  "transaction_count": 98,
  "daily_breakdown": [
    {
      "date": "2024-01-15",
      "total": 125.50,
      "count": 15
    }
  ],
  "top_products": [...]
}
```

### Branch Statistics
```http
GET /api/dashboard/branch/{branch-uuid}/
```

**Response (200 OK):**
```json
{
  "date": "2024-01-15",
  "branch_id": "branch-uuid",
  "total_sales": 125.50,
  "total_items": 42,
  "transaction_count": 15
}
```

---

## 🔄 Sync

### Batch Sync Offline Sales
```http
POST /api/sync/
```

**Request Body:**
```json
{
  "sales": [
    {
      "id": "client-generated-uuid-1",
      "branch": "branch-uuid",
      "product": "product-uuid",
      "attendant": "user-uuid",
      "quantity": 2,
      "unit_price": "2.50",
      "total_price": "5.00",
      "payment_type": "cash",
      "synced": true
    },
    {
      "id": "client-generated-uuid-2",
      "branch": "branch-uuid",
      "product": "product-uuid-2",
      "attendant": "user-uuid",
      "quantity": 1,
      "unit_price": "10.00",
      "total_price": "10.00",
      "payment_type": "momo",
      "synced": true
    }
  ]
}
```

**Response (200 OK):**
```json
{
  "created_count": 2,
  "error_count": 0,
  "errors": []
}
```

**Note:** Idempotent - duplicate IDs are ignored.

---

## 👥 Users & Branches

### Get Current User
```http
GET /api/auth/users/me/
```

### List Branches
```http
GET /api/auth/branches/
```

**Response (200 OK):**
```json
{
  "results": [
    {
      "id": "branch-uuid",
      "owner": "owner-uuid",
      "owner_name": "Jane Smith",
      "name": "Main Branch",
      "location": "Accra, Ghana",
      "phone": "+233501234567",
      "is_active": true,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

## ⚠️ Error Responses

### 400 Bad Request
```json
{
  "error": "Validation error",
  "detail": {
    "quantity": ["This field is required."]
  },
  "code": "VALIDATION_ERROR"
}
```

### 401 Unauthorized
```json
{
  "error": "Authentication credentials were not provided",
  "detail": "Authentication credentials were not provided.",
  "code": "NOT_AUTHENTICATED"
}
```

### 403 Forbidden
```json
{
  "error": "Permission denied",
  "detail": "You do not have permission to perform this action.",
  "code": "PERMISSION_DENIED"
}
```

### 404 Not Found
```json
{
  "error": "Not found",
  "detail": "No Sale matches the given query.",
  "code": "NOT_FOUND"
}
```

### 500 Internal Server Error
```json
{
  "error": "Internal server error",
  "detail": "An unexpected error occurred",
  "code": "INTERNAL_ERROR"
}
```

---

## 📝 Notes

1. **Authentication**: All endpoints except `/api/auth/login/` require JWT token
2. **Pagination**: Default page size is 20, max is 100
3. **Date Format**: ISO 8601 format (YYYY-MM-DDTHH:MM:SSZ)
4. **Currency**: Ghanaian Cedi (₵) - amounts are in GHS
5. **Phone Format**: +233XXXXXXXXX or 0XXXXXXXXX
6. **UUIDs**: All IDs are UUIDv4

---

## 🔗 Interactive Documentation

Visit these URLs when server is running:

- **Swagger UI**: http://localhost:8000/api/docs/
- **OpenAPI Schema**: http://localhost:8000/api/schema/

---

## 📞 Rate Limits

- Login endpoint: 5 requests per minute
- Other endpoints: 100 requests per minute

---

**API Version**: 1.0.0
**Last Updated**: January 2024
