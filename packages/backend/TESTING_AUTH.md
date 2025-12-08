# Testing Authentication Endpoints

## Prerequisites

1. Make sure your `.env` file is configured with:
   - Database credentials
   - JWT secrets
   - Server port

2. Start the server:
   ```bash
   npm run dev
   ```

## Test Endpoints

### 1. Register User

**Endpoint:** `POST http://localhost:3000/api/v1/auth/register`

**Request Body:**
```json
{
  "email": "test@example.com",
  "password": "Test1234",
  "name": "Test User",
  "role": "user"
}
```

**Expected Response (201):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "...",
      "email": "test@example.com",
      "name": "Test User",
      "role": "user",
      ...
    },
    "accessToken": "...",
    "refreshToken": "..."
  }
}
```

### 2. Login

**Endpoint:** `POST http://localhost:3000/api/v1/auth/login`

**Request Body:**
```json
{
  "email": "test@example.com",
  "password": "Test1234"
}
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "...",
      "email": "test@example.com",
      ...
    },
    "accessToken": "...",
    "refreshToken": "..."
  }
}
```

### 3. Refresh Token

**Endpoint:** `POST http://localhost:3000/api/v1/auth/refresh`

**Request Body:**
```json
{
  "refreshToken": "your-refresh-token-here"
}
```

**Expected Response (200):**
```json
{
  "success": true,
  "data": {
    "accessToken": "new-access-token"
  }
}
```

### 4. Forgot Password

**Endpoint:** `POST http://localhost:3000/api/v1/auth/forgot-password`

**Request Body:**
```json
{
  "email": "test@example.com"
}
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "If email exists, password reset link has been sent"
}
```

## Testing with cURL

### Register:
```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test1234","name":"Test User"}'
```

### Login:
```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test1234"}'
```

## Testing with Postman

1. Create a new request
2. Set method to POST
3. Enter URL: `http://localhost:3000/api/v1/auth/register`
4. Go to Body tab → raw → JSON
5. Paste the request body
6. Click Send

## Common Errors

### 400 - Validation Error
- Check password requirements (min 6 chars, uppercase, lowercase, number)
- Check email format
- Check name length (2-100 chars)

### 409 - Email Already Exists
- Email is already registered
- Try a different email

### 401 - Invalid Credentials
- Wrong email or password
- User doesn't exist

### 500 - Server Error
- Check database connection
- Check server logs
- Verify .env configuration

