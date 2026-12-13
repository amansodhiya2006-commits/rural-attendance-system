# Offline-First Automated Attendance Management System for Rural Schools

A full-stack Progressive Web Application (PWA) built with **React.js**, **Spring Boot 3**, **MySQL 8.0**, **IndexedDB**, and **Service Workers** so teachers in low-connectivity rural schools can record attendance offline (manually or via QR badges) and automatically synchronize records when internet connectivity returns.

---

## Key Features

- **Offline-First Architecture:** Service Worker (`sw.js`) caches the application shell; **IndexedDB** (`RuralAttendanceDB`) persists classes, student rosters, attendance sessions, records, and pending sync queues across page refreshes.
- **Automatic & Idempotent Sync Engine:** Client-generated `clientOperationId` prevents duplicate records during network retries, detects conflicts between local and server updates, and exposes resolution controls in the **Sync Center**.
- **QR-Based & Manual Attendance:** Generates unique, opaque QR badges (`qrcode.react`) and scans them via camera (`html5-qrcode`) completely offline using cached student rosters, with duplicate-scan prevention and audio feedback.
- **Role-Based Access Control (RBAC):** Stateless **JWT** authentication with BCrypt password hashing enforcing `ROLE_ADMIN` and `ROLE_TEACHER` authorization on Spring Boot REST APIs.
- **Corrections & Audit Trail:** Attendance changes require a reason and record `previous_status`, `new_status`, `changed_by`, and timestamp in `attendance_audit_logs`.
- **Daily & Monthly Reporting:** Calculates attendance percentages, flags students below a configurable threshold (default `75%`), and exports to **PDF** (`jspdf-autotable`), **Excel** (`.xlsx`), and print-friendly views.

---

## Technology Stack

- **Frontend:** React 18, Vite, React Router, Tailwind CSS, Axios, `idb` (IndexedDB), `html5-qrcode`, `qrcode.react`, `jspdf`, `jspdf-autotable`, `xlsx`, `lucide-react`
- **Backend:** Java 17, Spring Boot 3.2.5, Spring Web, Spring Security, JWT (`jjwt`), Spring Data JPA / Hibernate, Bean Validation, Maven
- **Database:** MySQL 8.0, Flyway Migrations

---

## Project Structure

```text
rural-attendance-system/
├── .env.example                 # Environment variables template
├── .gitignore                   # Excludes secrets, node_modules, target, dist
├── README.md                    # Documentation
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/rural/attendance/
│       │   ├── config/          # Development seed initializer (app.seed.enabled)
│       │   ├── controller/      # Auth, Class, Student, Attendance, Sync, Report, Dashboard
│       │   ├── dto/             # Request & Response DTOs
│       │   ├── entity/          # JPA Entities
│       │   ├── exception/       # GlobalExceptionHandler & custom exceptions
│       │   ├── repository/      # Spring Data JPA repositories
│       │   ├── security/        # JwtTokenProvider, JwtAuthenticationFilter, WebSecurityConfig
│       │   └── service/         # Business logic & SyncService
│       └── main/resources/
│           ├── application.yml
│           ├── application-prod.yml
│           └── db/migration/V1__initial_schema.sql
└── frontend/
    ├── index.html
    ├── package.json
    ├── vercel.json
    ├── vite.config.js
    ├── public/
    │   ├── manifest.json
    │   └── sw.js                # Offline PWA Service Worker
    └── src/
        ├── components/common/   # Navbar, Sidebar, OfflineBanner, StatusBadge
        ├── hooks/               # useAuth, useNetworkStatus
        ├── layouts/             # DashboardLayout
        ├── offline/             # db.js & offlineStorage.js
        ├── pages/               # 10 Application Pages
        ├── services/            # Axios API & service modules
        ├── sync/                # SyncManager
        └── utils/               # PDF & Excel exporters
```

---

## Setup Instructions (Local Development)

### 1. Configure MySQL
Install and start MySQL Server 8.0. On Windows, open PowerShell as Administrator and start the installed service if needed:
```powershell
Start-Service MySQL80
```
Then, from the project folder in a normal PowerShell window, create `.env` only if needed and run the setup script:
```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-mysql.ps1
```
The script asks for your local MySQL administrator username and password in the PowerShell window. The password is not shown or saved in `.env`. It creates the database and a limited `attendance_app` login with a random password, updates `.env`, and does not print the app password. Flyway creates and updates the tables when the backend starts.

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the project root (on Windows, use `Copy-Item .env.example .env`) and set the database password and a fresh JWT secret. Generate the JWT secret with `openssl rand -base64 32`. If `.env` already exists, edit it without replacing your existing credentials.
```bash
cp .env.example .env
```
Keep `DB_SSL_MODE=DISABLED` only for a local MySQL server. Set `DB_SSL_MODE=REQUIRED` when the MySQL server supports TLS. Never commit `.env`; it is excluded by `.gitignore`.

### 3. Run the Backend
```bash
cd backend
mvn spring-boot:run
```
Flyway automatically runs `V1__initial_schema.sql` on startup and Hibernate checks that the schema matches the entities. The API runs at `http://localhost:8080/api`; `GET /api/auth/health` reports service health.

### 4. Create the First Administrator
The application does not have public sign-up. After the database schema has been created, run this from PowerShell in the project folder:
```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\create-first-admin.ps1
```
The tool prompts for the administrator's name, username, email, optional Indian mobile number, and password. Password input is hidden, the password is stored as a BCrypt hash, and setup stops if any account already exists. The email must use a domain listed in `ALLOWED_EMAIL_DOMAINS`. Choose a password with at least 12 characters.

### 5. Run the Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

For local demo data only, set `SEED_DEMO_DATA=true`; this inserts predictable demo accounts and sample student records. Leave it `false` for any real school data. The OTP option `OTP_DEMO_MODE=true` returns the generated OTP to the client for demonstrations only; this project does not currently integrate an SMS delivery provider, so use a real SMS provider before enabling mobile OTP login for real users.

---

## Development Demo Accounts

When `SEED_DEMO_DATA=true` is set in `.env` (for local development only):
- **Administrator:** `admin` / `admin123`
- **Teacher 1:** `teacher1` / `teacher123`
- **Teacher 2:** `teacher2` / `teacher123`

> **Production Warning:** Set `SEED_DEMO_DATA=false` (or use `--spring.profiles.active=prod`) before deploying to production so demo accounts are never created on a live server.

---

## Testing Offline Attendance & QR Scanning

1. **Initial Online Caching:** Log in while online, open **Class Management** and **Student Management** (or start an attendance session) so classes and student rosters are cached in IndexedDB.
2. **Simulate Offline Mode:** Open Browser DevTools (`F12`) → **Network** tab → change throttling to **Offline** (or disconnect Wi-Fi).
3. **Mark Attendance Offline:** Open **Take Attendance**, mark students manually or via **QR Scan Attendance**, and save. Notice the **Offline Mode** banner and the pending sync count in **Sync Center**.
4. **Verify Refresh Persistence:** Refresh the browser while still offline. Pending records remain safely stored in IndexedDB.
5. **Automatic Sync on Reconnect:** Switch DevTools Network back to **No throttling** (Online). `SyncManager` detects connectivity and uploads pending operations to MySQL via `POST /api/sync/batch`.
6. **QR Testing Tip:** Open a student's printable QR badge in **Student Management** on a second screen or phone and scan it with your webcam on **QR Scan Attendance**.
