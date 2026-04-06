# HealthCore Backend API

> Node.js + Express REST API for the [HealthCore](https://keinapraisy386-blip.github.io/HealthCore/) frontend.

---

## 🚀 Quick Start

### 1. Prerequisites
- [Node.js](https://nodejs.org/) v16+ installed

### 2. Install & Run

```bash
# Navigate into the folder
cd HealthCore-Backend

# Install dependencies
npm install

# Start the server (with auto-reload)
npm run dev

# OR start normally
npm start
```

Server runs at: **http://localhost:3000**

---

## 🔑 Demo Credentials

| Role    | Email              | Password    |
|---------|--------------------|-------------|
| Patient | patient@demo.com   | patient123  |
| Staff   | staff@demo.com     | staff123    |
| Admin   | admin@demo.com     | admin123    |

---

## 🌐 Connect Frontend to Backend

In your HealthCore frontend JS, set the base URL:

```js
const API_BASE = 'http://localhost:3000/api';

// Example: Login
const res = await fetch(`${API_BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'patient@demo.com', password: 'patient123', role: 'patient' })
});
const { token, user } = await res.json();
localStorage.setItem('hc_token', token);

// Authenticated request helper
async function api(path, options = {}) {
  const token = localStorage.getItem('hc_token');
  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  }).then(r => r.json());
}
```

---

## 📖 API Endpoints

### Auth

| Method | Endpoint         | Description             | Auth |
|--------|------------------|-------------------------|------|
| POST   | /api/auth/login  | Login, returns JWT token | ❌  |
| GET    | /api/auth/me     | Get current user info   | ✅   |

**Login request body:**
```json
{ "email": "patient@demo.com", "password": "patient123", "role": "patient" }
```

---

### Notifications

| Method | Endpoint                          | Description         | Roles |
|--------|-----------------------------------|---------------------|-------|
| GET    | /api/notifications                | Get my notifications | all  |
| PATCH  | /api/notifications/:id/read       | Mark one as read     | all  |
| PATCH  | /api/notifications/read-all       | Mark all as read     | all  |

---

### Doctors

| Method | Endpoint      | Description       | Roles |
|--------|---------------|-------------------|-------|
| GET    | /api/doctors  | List all doctors  | all   |

---

### Appointments

| Method | Endpoint                          | Description              | Roles         |
|--------|-----------------------------------|--------------------------|---------------|
| GET    | /api/appointments                 | List appointments        | all           |
| POST   | /api/appointments                 | Book an appointment      | patient       |
| PATCH  | /api/appointments/:id/status      | Update appointment status| staff, admin  |
| DELETE | /api/appointments/:id             | Cancel appointment       | all           |

**Book appointment body:**
```json
{
  "doctorId": "d1",
  "date": "2026-04-10",
  "time": "10:00 AM",
  "type": "In-Person Consultation",
  "reason": "Chest pain follow-up"
}
```

---

### Prescriptions

| Method | Endpoint            | Description           | Roles        |
|--------|---------------------|-----------------------|--------------|
| GET    | /api/prescriptions  | Get prescriptions     | all          |
| POST   | /api/prescriptions  | Issue prescription    | staff, admin |

---

### Emergency SOS

| Method | Endpoint                      | Description             | Roles        |
|--------|-------------------------------|-------------------------|--------------|
| POST   | /api/emergency/sos            | Trigger SOS alert       | all          |
| POST   | /api/emergency/:id/cancel     | Cancel an SOS           | all          |
| GET    | /api/emergency/active         | View active emergencies | staff, admin |

**SOS request body:**
```json
{ "location": "Ward B, Room 204", "ward": "Ward B" }
```

---

### HealthBot Chat

| Method | Endpoint            | Description         | Roles |
|--------|---------------------|---------------------|-------|
| POST   | /api/chat           | Send chat message   | all   |
| GET    | /api/chat/history   | Get chat history    | all   |

**Chat request body:**
```json
{ "message": "I need to book an appointment" }
```

---

### Dashboard Stats *(staff/admin only)*

| Method | Endpoint               | Description        |
|--------|------------------------|--------------------|
| GET    | /api/dashboard/stats   | Get summary stats  |

---

### Health Check

| Method | Endpoint      | Description      |
|--------|---------------|------------------|
| GET    | /api/health   | Server status    |

---

## 🔐 Authentication

All protected routes require a Bearer token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

Tokens expire in **8 hours**.

---

## 📁 Project Structure

```
HealthCore-Backend/
├── server.js       # All routes + in-memory database
├── package.json    # Dependencies
└── README.md       # This file
```

---

## ⚙️ Environment Variables

Create a `.env` file to override defaults:

```
PORT=3000
JWT_SECRET=your_super_secret_key_here
```

---

## 🛠️ Production Notes

- Replace the in-memory `db` object with a real database (PostgreSQL / MongoDB)
- Use environment variables for secrets
- Add rate limiting (`express-rate-limit`)
- Add input validation (`zod` or `joi`)
- Use HTTPS in production
