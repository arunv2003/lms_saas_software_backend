# LMS SaaS Multi-Tenant Authentication & Authorization API Documentation

Base URL: `http://localhost:5000/api/v1/auth`

---

## Architecture & Authentication Rules

1. **Multi-Tenant Token Scheme**:
   - **Access Token**: Short-lived (15 minutes), passed via `Authorization: Bearer <token>`.
   - **Refresh Token**: Long-lived (7 days), stored in an `HttpOnly`, `SameSite=Strict`, `Secure` cookie and hashed in MongoDB for active revocation and rotation detection.
2. **Server-Side Tenant Validation**:
   - Client sends subdomains for routing context (`subdomain` field in login, or `X-Tenant-ID` header).
   - Authoritative `instituteId` is derived strictly from server-side authenticated session data.
3. **Roles**:
   - `SUPER_ADMIN`: Platform-wide oversight (no institute requirement).
   - `INSTITUTE_ADMIN`: School/Academy management (tied to verified institute).
   - `TEACHER`: Course creation, batch management, grading.
   - `STUDENT`: Enrolled course access, assignments, timed exams.
   - `PARENT`: Student performance, attendance, fee receipt inspection.

---

## API Endpoints

### 1. Register Institute & Admin
- **Endpoint**: `POST /register-institute`
- **Rate Limit**: 20 requests / 15 minutes
- **Body**:
```json
{
  "instituteName": "Cambridge International Academy",
  "subdomain": "cambridge-intl",
  "adminFirstName": "John",
  "adminLastName": "Doe",
  "adminEmail": "admin@cambridge.edu",
  "adminPassword": "Password@123",
  "adminPhone": "+1987654321",
  "contactAddress": "100 Academic Way, Cambridge, MA"
}
```
- **Response** (`201 Created`):
```json
{
  "success": true,
  "message": "Institute registered successfully.",
  "data": {
    "institute": {
      "id": "6adaefcc0b59a80085b54fbd",
      "name": "Cambridge International Academy",
      "subdomain": "cambridge-intl",
      "status": "ACTIVE"
    },
    "adminUser": {
      "id": "6adaefcc0b59a80085b54fbe",
      "email": "admin@cambridge.edu",
      "role": "INSTITUTE_ADMIN",
      "name": "John Doe"
    },
    "verificationToken": "7b8d4f02ac9..."
  }
}
```

---

### 2. Register Member (Teacher, Student, Parent)
- **Endpoint**: `POST /register-user`
- **Auth**: Bearer Token (`INSTITUTE_ADMIN` or `SUPER_ADMIN`)
- **Body**:
```json
{
  "firstName": "Jane",
  "lastName": "Smith",
  "email": "teacher.smith@cambridge.edu",
  "password": "SecurePassword@123",
  "role": "TEACHER",
  "phone": "+1234567890"
}
```
- **Response** (`201 Created`):
```json
{
  "success": true,
  "message": "TEACHER account created successfully.",
  "data": {
    "user": {
      "id": "6adaf0e20b59a80085b54fc5",
      "email": "teacher.smith@cambridge.edu",
      "role": "TEACHER",
      "name": "Jane Smith",
      "status": "ACTIVE"
    },
    "verificationToken": "5e1b2f3..."
  }
}
```

---

### 3. Multi-Tenant Login
- **Endpoint**: `POST /login`
- **Rate Limit**: 20 requests / 15 minutes
- **Body**:
```json
{
  "email": "teacher.smith@cambridge.edu",
  "password": "SecurePassword@123",
  "subdomain": "cambridge-intl"
}
```
- **Response** (`200 OK`):
  - Sets HttpOnly cookie: `Set-Cookie: refreshToken=...; Path=/api/v1/auth; HttpOnly; SameSite=Strict`
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "accessToken": "eyJhbGciOi...",
    "user": {
      "id": "6adaf0e20b59a80085b54fc5",
      "email": "teacher.smith@cambridge.edu",
      "role": "TEACHER",
      "firstName": "Jane",
      "lastName": "Smith",
      "avatarUrl": "",
      "isEmailVerified": false,
      "status": "ACTIVE"
    },
    "institute": {
      "id": "6adaefcc0b59a80085b54fbd",
      "name": "Cambridge International Academy",
      "subdomain": "cambridge-intl",
      "brandColor": "#4f46e5",
      "logoUrl": ""
    }
  }
}
```

---

### 4. Refresh Token & Token Rotation
- **Endpoint**: `POST /refresh-token`
- **Cookie**: `refreshToken=<token>` (or in body `{ "refreshToken": "..." }`)
- **Response** (`200 OK`):
  - Sets rotated cookie: `Set-Cookie: refreshToken=<new_token>; ...`
```json
{
  "success": true,
  "message": "Token refreshed successfully.",
  "data": {
    "accessToken": "eyJhbGciOi...",
    "user": {
      "id": "6adaf0e20b59a80085b54fc5",
      "email": "teacher.smith@cambridge.edu",
      "role": "TEACHER"
    }
  }
}
```

---

### 5. Email Verification
- **Endpoint**: `POST /verify-email`
- **Body**:
```json
{
  "token": "7b8d4f02ac9..."
}
```
- **Response** (`200 OK`):
```json
{
  "success": true,
  "message": "Email verified successfully. You may now access all features.",
  "data": null
}
```

---

### 5b. Send Phone Verification OTP
- **Endpoint**: `POST /send-phone-otp`
- **Auth**: Bearer Token
- **Rate Limit**: 20 requests / 15 minutes
- **Body**:
```json
{
  "phone": "+1987654321"
}
```
- **Response** (`200 OK`):
```json
{
  "success": true,
  "message": "Verification code dispatched to phone number.",
  "data": {
    "phone": "+1987654321",
    "otpCode": "292982"
  }
}
```

---

### 5c. Verify Phone OTP
- **Endpoint**: `POST /verify-phone-otp`
- **Auth**: Bearer Token
- **Rate Limit**: 20 requests / 15 minutes
- **Body**:
```json
{
  "code": "292982"
}
```
- **Response** (`200 OK`):
```json
{
  "success": true,
  "message": "Phone number verified successfully.",
  "data": null
}
```

---

### 6. Forgot Password
- **Endpoint**: `POST /forgot-password`
- **Rate Limit**: 5 requests / 30 minutes
- **Body**:
```json
{
  "email": "teacher.smith@cambridge.edu",
  "subdomain": "cambridge-intl"
}
```
- **Response** (`200 OK`):
```json
{
  "success": true,
  "message": "Password reset instructions have been dispatched.",
  "data": {
    "token": "a1b2c3d4..."
  }
}
```

---

### 7. Reset Password
- **Endpoint**: `POST /reset-password`
- **Rate Limit**: 5 requests / 30 minutes
- **Body**:
```json
{
  "token": "a1b2c3d4...",
  "newPassword": "NewStrongPassword@999"
}
```
- **Response** (`200 OK`):
```json
{
  "success": true,
  "message": "Password has been reset successfully. Please log in with your new password.",
  "data": null
}
```

---

### 8. Authenticated User Profile (`/me`)
- **Endpoint**: `GET /me`
- **Auth**: Bearer Token
- **Response** (`200 OK`):
```json
{
  "success": true,
  "message": "Profile fetched successfully.",
  "data": {
    "user": {
      "_id": "6adaf0e20b59a80085b54fc5",
      "instituteId": "6adaefcc0b59a80085b54fbd",
      "role": "TEACHER",
      "firstName": "Jane",
      "lastName": "Smith",
      "email": "teacher.smith@cambridge.edu",
      "isEmailVerified": true,
      "status": "ACTIVE"
    },
    "tenant": {
      "_id": "6adaefcc0b59a80085b54fbd",
      "name": "Cambridge International Academy",
      "subdomain": "cambridge-intl"
    }
  }
}
```

---

### 9. Account Lifecycle Management (Super Admin & Institute Admin)
- **Suspend/Activate Account**: `PATCH /users/:id/status`
  - Body: `{ "status": "SUSPENDED" }` or `{ "status": "ACTIVE" }`
- **Soft Delete Account**: `DELETE /users/:id`
  - Sets `isDeleted: true` and marks `deletedAt: <timestamp>`
- **Logout & Invalidate Session**: `POST /logout`
  - Clears `refreshToken` cookie and removes active refresh token hash from MongoDB.
