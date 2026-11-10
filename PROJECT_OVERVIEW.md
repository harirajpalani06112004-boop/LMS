# Hadescore LMS - Comprehensive Project Overview & Architecture Guide

Welcome to **Hadescore LMS**, an enterprise-grade, high-performance Learning Management System designed and built for modern educational institutions, corporate training, and interactive live mentoring. 

---

## 1. Executive Summary & Core Philosophy

Hadescore LMS bridges self-paced digital course delivery with interactive live mentor-led training. The system is designed around four foundational pillars:

1. **Zero Friction & Instant Responsiveness:** Optimistic UI state updates powered by TanStack React Query and Redux Toolkit, providing a desktop-native application feel with zero unnecessary page refreshes.
2. **AI-Powered Learning Assistance:** Embedded context-aware AI Tutor Core, AI-assisted curriculum quiz generation from uploaded files/topics, and intelligent automated mentor triage in discussions.
3. **Structured Pedagogical Progression:** Strict sequential unlocking of modules and lessons (watch >= 90% or finish), milestone checkpoint evaluation quizzes with configurable pass targets, and assignment deliverables.
4. **Enterprise Security & Reliability:** JWT-based role separation (`SUPER_ADMIN`, `STAFF`, `STUDENT`), PBKDF2 password cryptography, tamper-resistant PDF certificate generation, and live audit logging.

---

## 2. Technical Stack & System Architecture

```mermaid
flowchart TD
    Client["Client Browsers (Desktop / Tablet / Mobile)"]
    Next["Next.js 16 (App Router + React 19)\nPort 3000"]
    Nest["NestJS 10.x API Gateway & Services\nPort 8000 /api"]
    MySQL[("MySQL 8.0 Database\nPort 3306 (apex_lms)")]
    CF_R2["Cloudflare R2 (S3 Assets / PDFs)"]
    CF_Stream["Cloudflare Stream / Video Proxy (HTTP 206)"]
    Gemini["Google Gemini API (AI Tutor & Quizzes)"]

    Client <-->|HTTPS / REST / WebSocket| Next
    Next <-->|Axios Bearer JWT / JSON| Nest
    Nest <-->|TypeORM 0.3.x QueryBuilder| MySQL
    Nest <-->|Presigned URLs & Uploads| CF_R2
    Nest <-->|Byte Range Video Streaming| CF_Stream
    Nest <-->|Generative AI Integrations| Gemini
```

### Full Stack Matrix

| Layer | Technologies & Libraries | Key Responsibilities |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js 16 (App Router)** & **React 19** | High-speed client hydration, dynamic routing, code splitting, Turbopack support. |
| **Styling & UI Engine** | **Tailwind CSS v3.4**, **Framer Motion**, **Lucide React** | Warm neutral & light-brown palette, glassmorphism, responsive drawers, smooth transition physics. |
| **State & Cache Sync** | **TanStack React Query v5**, **Redux Toolkit** | Instant optimistic cache invalidation, automated polling, background refetching, and persistent auth slices. |
| **Backend Core** | **Node.js 20 LTS** & **NestJS 10.x** | Enterprise modular TypeScript framework, strong dependency injection, validation pipes, interceptors. |
| **ORM / Data Access** | **TypeORM 0.3.x** | Relational mapping for 30+ tables, custom query builders, automated migrations, entity relations. |
| **Database** | **MySQL 8.0** (`apex_lms`) | High-concurrency relational data store with foreign key integrity, index optimizations, and LONGTEXT support. |
| **Authentication** | **Passport JWT**, **PBKDF2 SHA-256** | Bearer tokens, role-based guards, 6-digit OTP verification for secure password recovery. |
| **Background Tasks** | **NestJS Schedule (`@Cron`)** | Lightweight in-memory scheduling for live class status syncing, reminder emails, and cleanup tasks. |
| **Document Parsing** | **officeparser**, **pdf-parse** | Server-side extraction of presentation slides and documents for AI automated quiz generation. |
| **Certificate Engine** | **PDFKit** | Server-side vector PDF generation with unique verification hashes and QR codes. |
| **Media Delivery** | **Cloudflare Stream**, **Cloudflare R2** | Resumable video streaming via HTTP 206 byte-range proxy, secure asset uploads. |

---

## 3. Directory Structure

```text
LMS/
├── backend/                       # NestJS Enterprise TypeScript Backend
│   ├── src/
│   │   ├── auth/                  # JWT auth, OTP forgot password, role guards
│   │   ├── users/                 # User entity, staff/student profiles, RBAC
│   │   ├── courses/               # Courses, modules, lessons, live sessions, video proxy
│   │   ├── quizzes/               # Quizzes, questions, attempts evaluation, AI generation
│   │   ├── assignments/           # Homework tasks, file deliverables, grading
│   │   ├── students/              # Student progress, badges, achievements, leaderboard
│   │   ├── staff/                 # Staff directory, assignment grading dashboard
│   │   ├── analytics/             # Executive analytics, completion rates, audit trails
│   │   ├── certificates/          # Dynamic PDF certificate generation & verification
│   │   ├── notifications/         # Notification engine, read tracking, deletion endpoints
│   │   ├── common/                # Shared decorators, guards, interceptors, emailer
│   │   ├── entities/              # 30 TypeORM Synchronized Database Models
│   │   ├── app.module.ts          # Root module registering all micro-features
│   │   └── main.ts                # App bootstrapper (port 8000, CORS, validation)
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/                      # Next.js 16 + React 19 Frontend
│   ├── src/
│   │   ├── app/                   # App Router entry points & catch-all routes
│   │   ├── components/            # Shared & modular component library
│   │   │   ├── shared/            # Dynamic Sidebar, TopHeader, Modal wrappers
│   │   │   └── student/           # NotificationCenter, Leaderboard, CyberHeader
│   │   ├── views/                 # Core Portal Views
│   │   │   ├── admin/             # Super Admin control center (14 management tabs)
│   │   │   ├── staff/             # Mentor & instructor workspace
│   │   │   ├── student/           # Student course player, live mode dashboard
│   │   │   └── auth/              # Clean unified multi-role login interface
│   │   ├── routes/                # ProtectedRoute wrapper and permission guards
│   │   ├── store/                 # Redux Toolkit store (authSlice, themeSlice)
│   │   ├── services/              # Axios instance configured with auto JWT interceptors
│   │   ├── hooks/                 # Custom React hooks (security, storage, audio)
│   │   └── utils/                 # Date/time formatters, string helpers, file downloaders
│   ├── public/                    # Static logos, badges, certificates, audio assets
│   ├── tailwind.config.js         # Theme color tokens (warm neutral / light brown)
│   └── package.json
│
├── docker-compose.yml             # Full-stack container orchestration
├── build.sh                       # Unified production build script
└── PROJECT_OVERVIEW.md            # System specification & architectural handbook
```

---

## 4. Key Subsystems & Feature Workflows

### 4.1. Course Player & Learning Path
* **Sequential Locking:** In Course Mode, students must complete earlier lessons (watching >= 90% or reaching the final 3 seconds) before subsequent lessons unlock.
* **Checkpoint Quizzes:** Modules contain milestone quizzes. Submitting a quiz evaluates answers instantly and renders a comprehensive review directly on the page (no awkward floating modals).
* **Pass Target Calculation:** Evaluates `score = (correct / total) * 100`. If `score >= passing_score` (e.g., 70% or 100%), the milestone is cleared and subsequent lessons unlock. Students have unlimited attempts to retake.
* **Inline Study Notes & AI Save:** Students can jot down notes during video lessons or save AI Tutor insights directly to their persistent notebook with one click.
* **Homework Assignments:** Supports downloading instructor guidelines and uploading student deliverables (PDF, ZIP, code) with feedback and grading history.

### 4.2. WhatsApp-Style Discussion & Q&A
* **Design & Aesthetics:** Warm neutral light-brown theme designed for readability and focus.
* **Read Receipts:** Double tick system:
  * Single grey tick: Sent to server.
  * Double grey tick: Delivered to channel.
  * **Blue double tick (`#34B7F1`):** Seen/read by mentor or admin, tracked via `course_discussion_posts.is_read`.
* **Daily AI Mentor Greeting:** Automated assistant acknowledges student queries with an SLA greeting ("A mentor will connect with you within 24 hours"), firing only once per student per calendar day.
* **Rich Attachments:** Supports image previews, modal zoom viewers, audio voice note recordings via Web MediaRecorder, and direct document downloads.
* **Live Message Operations:** Real-time editing, deletion, reply threads, and emoji reactions.

### 4.3. AI Tutor & Automated Quiz Generator
* **Hadescore AI Tutor Core:** Embedded in every lesson with predefined quick actions (*Summarize Lesson*, *Generate Notes*, *Build Practice Flashcards*, *3-Question Practice Quiz*, *Explain Concepts*).
* **AI Quiz Generation from Files:** Instructors can upload lecture slides (PPTX, PDF, DOCX). The backend extracts text using `officeparser` and prompts Gemini to create balanced MCQ and MSQ questions with distractors and explanations.

### 4.4. Doubt Clearing & Live Class Mode
* **Super Admin Live Toggle:** Allows switching system focus to live cohort instruction.
* **Doubt Clearing Sessions:** Instructors can schedule 1-on-1 or group doubt clinics with meeting URLs, automated reminders, and attendance logging.
* **Real-time Live Classroom:** Roster display, active participant lists, and integrated live chat.

### 4.5. Notification Center
* **Real-time Chime & Top-Right Banner:** Instant sound alert and discrete top-right popup for new course events, quiz evaluations, or mentor replies.
* **Cancel & Dismiss Reliability:** Clicking `X` on individual notifications invokes `DELETE /api/notifications/:id/`, purging the item from MySQL so it never re-appears.
* **Flyout Controls:** Includes an explicit `X` close button, *Mark all read*, and *Clear all* actions.

### 4.6. Admin Command Center & Ledger Portals
* **Quiz Attempts Ledger:** Grouped by student email; displays attempt dates, scores, retry counts, pass status, and provides options to delete individual attempts or wipe a student's attempt history.
* **Assignments Inbox:** Unified grading portal for reviewing submissions, inspecting uploaded files, entering grades, and leaving feedback.
* **Course Catalog Management:** Add/edit/delete courses, modules, video lessons, quizzes, and homework with instant cache sync.

---

## 5. Security & Access Control (RBAC)

The system enforces 3 distinct authorization roles via NestJS `JwtAuthGuard` and `RolesGuard`:

```mermaid
graph LR
    User([User Request]) --> JWT{Valid Bearer JWT?}
    JWT -- No --> Reject[401 Unauthorized]
    JWT -- Yes --> RoleCheck{Role Check}
    RoleCheck -- SUPER_ADMIN --> AdminAccess[Full System & Database Control]
    RoleCheck -- STAFF --> StaffAccess[Courses, Grading, Doubt Sessions]
    RoleCheck -- STUDENT --> StudentAccess[Enrolled Courses, Quizzes, Chat]
```

* **SUPER_ADMIN:** Complete system oversight, audit logs, SMTP configuration, live mode control, user permissions.
* **STAFF:** Course creation, curriculum design, assignment grading, doubt clearing session hosting, mentor discussions.
* **STUDENT:** Self-paced course consumption, live classroom participation, assignment submission, quiz checkpoints, notes.

---

## 6. How to Run the Platform

### Option A: Local Development (Recommended)

#### 1. Start MySQL 8.0
Ensure MySQL is running on `localhost:3306` with database `apex_lms`.

#### 2. Start Backend (NestJS on Port 8000)
```bash
cd LMS/backend
npm install
npm run build
node dist/main.js
# Or for live hot-reload development:
npm run start:dev
```
* API Base: `http://localhost:8000/api`
* Health Endpoint: `http://localhost:8000/api/categories/`

#### 3. Start Frontend (Next.js on Port 3000)
```bash
cd LMS/frontend
npm install
npm run dev -- -p 3000
```
* Web Portal: `http://localhost:3000`

---

### Option B: Docker Compose

To run all services (MySQL 8.0, NestJS Backend, Next.js Frontend) in isolated containers:
```bash
cd LMS
docker-compose up --build -d
```
To stop the services:
```bash
docker-compose down
```

---

## 7. Default Credentials & Access

* **Root Super Admin Email:** `hadescore.apex.technologies@gmail.com`
* **Default Password:** `@Hadescore.com`
* **Admin Login URL:** `http://localhost:3000/admin/login`
* **Student Portal URL:** `http://localhost:3000/student/login`

---

## 8. Verification & Maintenance Commands

```bash
# Verify backend TypeScript compilation
npm --prefix LMS/backend run build

# Verify frontend TypeScript types and routing
npx --prefix LMS/frontend tsc -p LMS/frontend/tsconfig.json --noEmit

# Lint frontend codebase
npm --prefix LMS/frontend run lint
```
