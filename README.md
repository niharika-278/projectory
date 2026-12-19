# Projectory

A Project-Based Learning (PBL) management and evaluation platform.
**Projectory** is a web application for coordinating student projects, mentorship, weekly progress and academic evaluations.

## 1. Overview

Projectory centralises the lifecycle of a project-based learning course. Instead of tracking teams, mentor approvals, weekly submissions and evaluation scores across spreadsheets and email, it provides one place for:

- **Students** to form teams, request a faculty mentor, submit weekly progress and view published results.
- **Faculty** to review and approve mentor requests, supervise projects, review progress and score projects as panel members.
- **Coordinators** to manage users and semesters, configure evaluation criteria, form panels, publish results and oversee all activity.

The application is organised around academic **semesters**: a project can be carried forward across semesters, while its progress updates, evaluation panels and scores are tied to a specific project–semester pairing.

## 2. Key Features

### Accounts and access control

- Three roles: `student`, `faculty` and `coordinator`. A faculty account can additionally act as a coordinator through a coordinator assignment record.
- Account activation flow: coordinator-created accounts start as `pending` and are activated by the user with a self-chosen password; coordinators can set accounts to `active` or `inactive`.
- JWT bearer authentication (token stored in browser `localStorage`), bcrypt password hashing (12 rounds), and rate limiting on login and activation endpoints.
- Role and ownership checks enforced in the API on a per-endpoint basis (for example, only the assigned mentor can review that project's progress).

### Student workflows

- **Teams:** send, accept, reject and withdraw invitations. A student may belong to one active team and teams are capped at two members; accepting an invitation forms/locks the team.
- **Mentor requests:** propose a title, description, domain and difficulty to a faculty member; track, withdraw and view decisions. Approval transactionally creates the project, its members and a project–semester record, subject to the faculty member's supervision capacity.
- **Project topics:** propose a topic, respond to a mentor's modification request, and view the topic history.
- **Weekly progress:** submit a progress update with up to five file attachments, revise it when a mentor requests changes, and see mentor feedback.
- **GitHub URL:** set or update a repository link on the project.
- **Notifications:** inbox with unread count, mark-one-read and mark-all-read.
- Role-specific dashboards summarising the active project, pending feedback and current semester.

### Faculty workflows

- Browse and manage their own profile, including expertise tags and supervision settings.
- View incoming mentor requests and approve or reject them with a note.
- View supervised projects, review weekly progress (approve / request revision / under review), and see their supervision load.
- Serve on evaluation panels (3–4 faculty, including the project mentor), submit per-criterion marks and view their panel assignments.
- Role-specific dashboard with pending requests, pending reviews and active projects.

### Coordinator workflows

- Create and manage student, faculty and coordinator accounts, and activate/deactivate users.
- Manage semesters (including deadlines and status) and configure per-semester, per-stage evaluation criteria with max marks and weightage.
- View all mentor requests and all projects, carry active projects forward into another semester, and change project status.
- Create evaluation panels, schedule midterm/endterm dates and venues, and publish consolidated results once all panel members have submitted.
- Dashboard with institution-wide counts (students, faculty, active projects, pending reviews/requests/evaluations, published results).

### Evaluation model

- Two stages per project–semester: `midterm` and `endterm`.
- Criteria are configurable per semester and stage; panel members submit marks bounded by each criterion's maximum.
- The consolidated score is the average of the panel members' weighted scores; students only see evaluations once published.

### Communication (API implemented)

- Threaded project discussions with access checks.
- Dual-confirmation completion flow: all students and the mentor must confirm before a project is marked complete.
- Notifications generated across teams, mentor decisions, topics, progress, panels, evaluations and completion.

## 3. Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, React Router 7, Axios, Tailwind CSS 4 (via `@tailwindcss/vite`), Lucide React icons, Recharts, react-hot-toast |
| Frontend tooling | Vite 8, `@vitejs/plugin-react`, Oxlint |
| Backend | Node.js (ES modules), Express 5, mysql2 (promise API), bcrypt, jsonwebtoken, cors, express-rate-limit, multer, uuid, dotenv |
| Database | MySQL (InnoDB tables, `utf8mb4`), schema and seed scripts checked into `database/` |
| Infrastructure | Two local processes with a Vite dev-server proxy |


## 4. Architecture


```mermaid
flowchart LR
    U[Browser] -->|HTTP| V[Vite dev server<br/>port 5173]
    V -->|proxy /api| A[Express API<br/>port 5000]
    A --> M[auth / role middleware]
    M --> C[Controllers]
    C --> R[Repositories]
    R --> D[(MySQL<br/>database: projectory)]
    R --> F[backend/uploads/]
    A -.->|JSON responses| V
```

- **Routes** define paths, HTTP methods and which middleware guards each endpoint.
- **Controllers** implement request validation, business rules, access checks and notification side effects.
- **Repositories** encapsulate SQL; multi-step operations such as mentor-request approval use database transactions.
- **Middleware** verifies JWTs, reloads the user from the database, derives coordinator status and handles errors consistently.


## 5. Installation and Setup

Two processes are required: the API and the Vite dev server. Start the backend first.

### 1. Clone and install dependencies

```bash
git clone <repository-url> projectory
cd projectory

cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

### 2. Configure the backend environment

```bash
cd backend
cp .env.example .env        # Windows: copy .env.example .env
```


### 3. Create and initialise the database

From the repository root:

```bash
mysql -u root -p -e "CREATE DATABASE projectory CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p projectory < database/schema.sql
mysql -u root -p projectory < database/seed.sql
```

`database/seed.sql` warns that its password hashes are placeholders. After importing it, regenerate working hashes:

```bash
cd backend
npm run reset-passwords
```

This sets the password for the seed accounts to the demo password documented in the header of `database/seed.sql` and marks those accounts active. Demo accounts include `coordinator@university.edu`, `faculty1@university.edu` and `student1@university.edu`.


### 4. Start the backend

```bash
cd backend
npm run dev       # node --watch src/server.js
```


### 5. Start the frontend

In a second terminal:

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`. The Vite config proxies `/api` to `http://localhost:5000`, so the browser only talks to the frontend origin.

### 

## 6. Database

`database/schema.sql` creates 25 tables.. `database/seed.sql` truncates the tables and inserts demo data: users and profiles, semesters, teams, mentor requests, two projects, topic history, progress versions, discussions, evaluation panels/scores and notifications.

Main entity groups:

- **Identity:** `users`, `student_profiles`, `faculty_profiles`, `faculty_expertise`, `coordinator_assignments`.
- **Academic structure:** `semesters`.
- **Teams and mentorship:** `teams`, `team_members`, `team_invitations`, `mentor_requests`.
- **Projects:** `projects`, `project_members`, `project_topic_history`, `project_semesters`.
- **Progress:** `project_updates`, `project_update_versions`, `project_update_attachments`.
- **Evaluation:** `evaluation_criteria`, `evaluation_panels`, `evaluation_panel_members`, `evaluations`, `evaluation_scores`.
- **Communication:** `project_discussions`, `completion_confirmations`, `notifications`.

Notable modelling choices: a project can span several `project_semesters`; progress versions are immutable snapshots with the latest referenced by `current_version_id`; mentor approval is transactional and enforces `max_supervision_slots`.

Initialisation order is `schema.sql` → `seed.sql` → `npm run reset-passwords` 


