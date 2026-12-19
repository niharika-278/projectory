-- =============================================================================
-- PROJECTORY — MySQL Schema
-- Project-Based Learning Management and Evaluation Platform
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- Drop tables in reverse dependency order
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS completion_confirmations;
DROP TABLE IF EXISTS evaluation_scores;
DROP TABLE IF EXISTS evaluation_criteria;
DROP TABLE IF EXISTS evaluations;
DROP TABLE IF EXISTS evaluation_panel_members;
DROP TABLE IF EXISTS evaluation_panels;
DROP TABLE IF EXISTS project_discussions;
DROP TABLE IF EXISTS project_update_attachments;
DROP TABLE IF EXISTS project_update_versions;
DROP TABLE IF EXISTS project_updates;
DROP TABLE IF EXISTS project_semesters;
DROP TABLE IF EXISTS project_members;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS mentor_requests;
DROP TABLE IF EXISTS team_invitations;
DROP TABLE IF EXISTS team_members;
DROP TABLE IF EXISTS teams;
DROP TABLE IF EXISTS coordinator_assignments;
DROP TABLE IF EXISTS faculty_expertise;
DROP TABLE IF EXISTS faculty_profiles;
DROP TABLE IF EXISTS student_profiles;
DROP TABLE IF EXISTS semesters;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- USERS
-- =============================================================================
CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL COMMENT 'NULL until account is activated',
  first_name    VARCHAR(100) NOT NULL,
  last_name     VARCHAR(100) NOT NULL,
  role          ENUM('student','faculty','coordinator') NOT NULL,
  status        ENUM('pending','active','inactive') NOT NULL DEFAULT 'pending',
  avatar_url    VARCHAR(500) NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_email (email),
  INDEX idx_users_role (role),
  INDEX idx_users_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- STUDENT PROFILES
-- =============================================================================
CREATE TABLE student_profiles (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED NOT NULL UNIQUE,
  enrollment_no   VARCHAR(50)  NOT NULL UNIQUE,
  department      VARCHAR(100) NOT NULL,
  program         VARCHAR(100) NOT NULL,
  year_of_study   TINYINT UNSIGNED NOT NULL,
  batch           VARCHAR(20)  NOT NULL COMMENT 'e.g. 2022-2026',
  bio             TEXT NULL,
  phone           VARCHAR(20)  NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sp_department (department)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- FACULTY PROFILES
-- =============================================================================
CREATE TABLE faculty_profiles (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id                 INT UNSIGNED NOT NULL UNIQUE,
  employee_id             VARCHAR(50)  NOT NULL UNIQUE,
  department              VARCHAR(100) NOT NULL,
  designation             VARCHAR(100) NOT NULL,
  research_interests      TEXT NULL,
  supervision_domains     TEXT NULL COMMENT 'Comma-separated or JSON array of domains',
  max_supervision_slots   INT UNSIGNED NOT NULL DEFAULT 10,
  is_available            TINYINT(1)   NOT NULL DEFAULT 1,
  bio                     TEXT NULL,
  phone                   VARCHAR(20)  NULL,
  office_location         VARCHAR(100) NULL,
  created_at              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_fp_department (department),
  INDEX idx_fp_available (is_available)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- FACULTY EXPERTISE (normalized, one row per expertise tag)
-- =============================================================================
CREATE TABLE faculty_expertise (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  faculty_id  INT UNSIGNED NOT NULL,
  expertise   VARCHAR(150) NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (faculty_id) REFERENCES faculty_profiles(id) ON DELETE CASCADE,
  UNIQUE KEY uq_faculty_expertise (faculty_id, expertise),
  INDEX idx_fe_expertise (expertise)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- COORDINATOR ASSIGNMENTS
-- A faculty user can also be assigned as coordinator for a semester or globally
-- =============================================================================
CREATE TABLE coordinator_assignments (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  semester_id INT UNSIGNED NULL COMMENT 'NULL = global coordinator',
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_ca_user (user_id),
  INDEX idx_ca_semester (semester_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SEMESTERS
-- =============================================================================
CREATE TABLE semesters (
  id                        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name                      VARCHAR(100) NOT NULL,
  academic_year             VARCHAR(20)  NOT NULL COMMENT 'e.g. 2024-2025',
  term                      ENUM('odd','even','summer') NOT NULL,
  start_date                DATE NOT NULL,
  end_date                  DATE NOT NULL,
  mentor_request_deadline   DATE NULL,
  progress_submission_day   VARCHAR(20) NULL COMMENT 'e.g. Friday',
  status                    ENUM('upcoming','active','completed','archived') NOT NULL DEFAULT 'upcoming',
  created_at                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_semesters_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- FK for coordinator_assignments -> semesters (added after semesters table)
ALTER TABLE coordinator_assignments
  ADD CONSTRAINT fk_ca_semester FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE SET NULL;

-- =============================================================================
-- TEAMS
-- =============================================================================
CREATE TABLE teams (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(200) NOT NULL,
  status      ENUM('forming','active','locked','dissolved') NOT NULL DEFAULT 'forming',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- TEAM MEMBERS
-- =============================================================================
CREATE TABLE team_members (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  team_id    INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  joined_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_team_user (team_id, user_id),
  INDEX idx_tm_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- TEAM INVITATIONS
-- =============================================================================
CREATE TABLE team_invitations (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inviter_id   INT UNSIGNED NOT NULL COMMENT 'Student who sent the invite',
  invitee_id   INT UNSIGNED NOT NULL COMMENT 'Student being invited',
  team_id      INT UNSIGNED NULL COMMENT 'Set when inviter already has a team',
  status       ENUM('pending','accepted','rejected','withdrawn','expired') NOT NULL DEFAULT 'pending',
  message      TEXT NULL,
  responded_at DATETIME NULL,
  expires_at   DATETIME NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inviter_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (invitee_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (team_id)    REFERENCES teams(id) ON DELETE SET NULL,
  INDEX idx_ti_invitee (invitee_id),
  INDEX idx_ti_inviter (inviter_id),
  INDEX idx_ti_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- PROJECTS
-- Long-term project identity — spans multiple semesters
-- =============================================================================
CREATE TABLE projects (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title               VARCHAR(300) NOT NULL,
  description         TEXT NOT NULL,
  domain              VARCHAR(150) NOT NULL,
  difficulty_level    ENUM('beginner','intermediate','advanced') NULL,
  mentor_id           INT UNSIGNED NOT NULL COMMENT 'Assigned faculty user id',
  team_id             INT UNSIGNED NULL COMMENT 'NULL for individual projects',
  topic_status        ENUM('proposed','modification_requested','approved','rejected') NOT NULL DEFAULT 'proposed',
  overall_status      ENUM('active','completed','archived','on_hold') NOT NULL DEFAULT 'active',
  github_url          VARCHAR(500) NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at        DATETIME NULL,
  FOREIGN KEY (mentor_id) REFERENCES users(id),
  FOREIGN KEY (team_id)   REFERENCES teams(id) ON DELETE SET NULL,
  INDEX idx_projects_mentor (mentor_id),
  INDEX idx_projects_status (overall_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- PROJECT TOPIC HISTORY
-- Tracks all topic proposal versions (for modification requests)
-- =============================================================================
CREATE TABLE project_topic_history (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id    INT UNSIGNED NOT NULL,
  title         VARCHAR(300) NOT NULL,
  description   TEXT NOT NULL,
  domain        VARCHAR(150) NOT NULL,
  difficulty_level ENUM('beginner','intermediate','advanced') NULL,
  status        ENUM('proposed','modification_requested','approved','rejected') NOT NULL,
  mentor_note   TEXT NULL COMMENT 'Feedback from mentor when requesting modification',
  submitted_by  INT UNSIGNED NOT NULL COMMENT 'User who submitted this version',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id)   REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (submitted_by) REFERENCES users(id),
  INDEX idx_pth_project (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- PROJECT MEMBERS
-- Individual student members of a project (even for team projects, explicit)
-- =============================================================================
CREATE TABLE project_members (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  role       ENUM('member','lead') NOT NULL DEFAULT 'member',
  joined_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_project_user (project_id, user_id),
  INDEX idx_pm_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- PROJECT SEMESTERS
-- Tracks a project's activity in a specific semester
-- =============================================================================
CREATE TABLE project_semesters (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id       INT UNSIGNED NOT NULL,
  semester_id      INT UNSIGNED NOT NULL,
  status           ENUM('active','completed','carried_forward','incomplete') NOT NULL DEFAULT 'active',
  is_carried_forward TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 if this semester was carried from previous',
  notes            TEXT NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id)  REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (semester_id) REFERENCES semesters(id),
  UNIQUE KEY uq_project_semester (project_id, semester_id),
  INDEX idx_ps_project (project_id),
  INDEX idx_ps_semester (semester_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- MENTOR REQUESTS
-- Pre-project, students request a faculty member as mentor with proposed topic
-- =============================================================================
CREATE TABLE mentor_requests (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  requester_id    INT UNSIGNED NOT NULL COMMENT 'Student (or team lead) who submitted',
  team_id         INT UNSIGNED NULL COMMENT 'NULL for individual requests',
  faculty_id      INT UNSIGNED NOT NULL COMMENT 'Faculty being requested',
  semester_id     INT UNSIGNED NOT NULL,
  proposed_title  VARCHAR(300) NOT NULL,
  proposed_desc   TEXT NOT NULL,
  proposed_domain VARCHAR(150) NOT NULL,
  difficulty_level ENUM('beginner','intermediate','advanced') NULL,
  status          ENUM('pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'pending',
  faculty_note    TEXT NULL,
  responded_at    DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (requester_id) REFERENCES users(id),
  FOREIGN KEY (team_id)      REFERENCES teams(id) ON DELETE SET NULL,
  FOREIGN KEY (faculty_id)   REFERENCES users(id),
  FOREIGN KEY (semester_id)  REFERENCES semesters(id),
  INDEX idx_mr_requester (requester_id),
  INDEX idx_mr_faculty (faculty_id),
  INDEX idx_mr_status (status),
  INDEX idx_mr_semester (semester_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- PROJECT UPDATES (parent — one per week/iteration)
-- =============================================================================
CREATE TABLE project_updates (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id           INT UNSIGNED NOT NULL,
  project_semester_id  INT UNSIGNED NOT NULL,
  submitted_by         INT UNSIGNED NOT NULL,
  week_number          INT UNSIGNED NOT NULL,
  current_version_id   INT UNSIGNED NULL COMMENT 'FK to latest project_update_versions',
  review_status        ENUM('submitted','under_review','approved','revision_requested') NOT NULL DEFAULT 'submitted',
  mentor_feedback      TEXT NULL,
  reviewed_by          INT UNSIGNED NULL,
  reviewed_at          DATETIME NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id)          REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (project_semester_id) REFERENCES project_semesters(id),
  FOREIGN KEY (submitted_by)        REFERENCES users(id),
  FOREIGN KEY (reviewed_by)         REFERENCES users(id),
  UNIQUE KEY uq_project_week (project_id, project_semester_id, week_number),
  INDEX idx_pu_project (project_id),
  INDEX idx_pu_status (review_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- PROJECT UPDATE VERSIONS (immutable content snapshots)
-- =============================================================================
CREATE TABLE project_update_versions (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  update_id       INT UNSIGNED NOT NULL,
  version_number  INT UNSIGNED NOT NULL,
  work_completed  TEXT NOT NULL,
  work_in_progress TEXT NOT NULL,
  challenges      TEXT NULL,
  planned_next    TEXT NULL,
  github_url      VARCHAR(500) NULL,
  submitted_by    INT UNSIGNED NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (update_id)    REFERENCES project_updates(id) ON DELETE CASCADE,
  FOREIGN KEY (submitted_by) REFERENCES users(id),
  UNIQUE KEY uq_update_version (update_id, version_number),
  INDEX idx_puv_update (update_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- FK back to versions from updates
ALTER TABLE project_updates
  ADD CONSTRAINT fk_pu_current_version FOREIGN KEY (current_version_id) REFERENCES project_update_versions(id) ON DELETE SET NULL;

-- =============================================================================
-- PROJECT UPDATE ATTACHMENTS
-- =============================================================================
CREATE TABLE project_update_attachments (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  version_id         INT UNSIGNED NOT NULL,
  original_name      VARCHAR(255) NOT NULL,
  stored_name        VARCHAR(255) NOT NULL,
  mime_type          VARCHAR(100) NOT NULL,
  file_size          BIGINT UNSIGNED NOT NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (version_id) REFERENCES project_update_versions(id) ON DELETE CASCADE,
  INDEX idx_pua_version (version_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- PROJECT DISCUSSIONS
-- =============================================================================
CREATE TABLE project_discussions (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id  INT UNSIGNED NOT NULL,
  author_id   INT UNSIGNED NOT NULL,
  message     TEXT NOT NULL,
  parent_id   INT UNSIGNED NULL COMMENT 'For threaded replies (optional)',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id)  REFERENCES users(id),
  FOREIGN KEY (parent_id)  REFERENCES project_discussions(id) ON DELETE SET NULL,
  INDEX idx_pd_project (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- EVALUATION CRITERIA
-- Configurable per semester + evaluation stage
-- =============================================================================
CREATE TABLE evaluation_criteria (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  semester_id      INT UNSIGNED NOT NULL,
  stage            ENUM('midterm','endterm') NOT NULL,
  name             VARCHAR(200) NOT NULL,
  description      TEXT NULL,
  max_marks        DECIMAL(6,2) NOT NULL,
  weightage        DECIMAL(5,2) NOT NULL COMMENT 'As a percentage, e.g. 25.00',
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (semester_id) REFERENCES semesters(id),
  INDEX idx_ec_semester (semester_id),
  INDEX idx_ec_stage (stage)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- EVALUATION PANELS (one per project_semester)
-- =============================================================================
CREATE TABLE evaluation_panels (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_semester_id  INT UNSIGNED NOT NULL UNIQUE,
  created_by           INT UNSIGNED NOT NULL COMMENT 'Coordinator who created it',
  midterm_scheduled_at DATETIME NULL,
  endterm_scheduled_at DATETIME NULL,
  midterm_venue        VARCHAR(200) NULL,
  endterm_venue        VARCHAR(200) NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (project_semester_id) REFERENCES project_semesters(id),
  FOREIGN KEY (created_by)          REFERENCES users(id),
  INDEX idx_ep_project_sem (project_semester_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- EVALUATION PANEL MEMBERS
-- =============================================================================
CREATE TABLE evaluation_panel_members (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  panel_id    INT UNSIGNED NOT NULL,
  faculty_id  INT UNSIGNED NOT NULL COMMENT 'User id of faculty',
  is_mentor   TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '1 if this is the project mentor',
  added_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (panel_id)   REFERENCES evaluation_panels(id) ON DELETE CASCADE,
  FOREIGN KEY (faculty_id) REFERENCES users(id),
  UNIQUE KEY uq_panel_faculty (panel_id, faculty_id),
  INDEX idx_epm_faculty (faculty_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- EVALUATIONS
-- One per project_semester + stage
-- =============================================================================
CREATE TABLE evaluations (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_semester_id  INT UNSIGNED NOT NULL,
  panel_id             INT UNSIGNED NOT NULL,
  stage                ENUM('midterm','endterm') NOT NULL,
  status               ENUM('scheduled','in_progress','marks_pending','consolidating','published') NOT NULL DEFAULT 'scheduled',
  consolidated_score   DECIMAL(7,2) NULL COMMENT 'Calculated average after all marks submitted',
  published_at         DATETIME NULL,
  published_by         INT UNSIGNED NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (project_semester_id) REFERENCES project_semesters(id),
  FOREIGN KEY (panel_id)            REFERENCES evaluation_panels(id),
  FOREIGN KEY (published_by)        REFERENCES users(id),
  UNIQUE KEY uq_eval_sem_stage (project_semester_id, stage),
  INDEX idx_eval_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- EVALUATION SCORES (individual panel member scores per criterion)
-- =============================================================================
CREATE TABLE evaluation_scores (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  evaluation_id    INT UNSIGNED NOT NULL,
  panel_member_id  INT UNSIGNED NOT NULL COMMENT 'evaluation_panel_members.id',
  criterion_id     INT UNSIGNED NOT NULL,
  marks_obtained   DECIMAL(6,2) NOT NULL,
  feedback         TEXT NULL,
  submitted_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evaluation_id)    REFERENCES evaluations(id) ON DELETE CASCADE,
  FOREIGN KEY (panel_member_id)  REFERENCES evaluation_panel_members(id),
  FOREIGN KEY (criterion_id)     REFERENCES evaluation_criteria(id),
  UNIQUE KEY uq_score_member_criterion (evaluation_id, panel_member_id, criterion_id),
  INDEX idx_es_evaluation (evaluation_id),
  INDEX idx_es_member (panel_member_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- COMPLETION CONFIRMATIONS
-- Student(s) + mentor must all confirm before project is marked complete
-- =============================================================================
CREATE TABLE completion_confirmations (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id  INT UNSIGNED NOT NULL,
  user_id     INT UNSIGNED NOT NULL,
  role        ENUM('student','mentor') NOT NULL,
  confirmed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note        TEXT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)    REFERENCES users(id),
  UNIQUE KEY uq_completion_user (project_id, user_id),
  INDEX idx_cc_project (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- NOTIFICATIONS
-- =============================================================================
CREATE TABLE notifications (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  type        VARCHAR(60) NOT NULL COMMENT 'e.g. team_invitation, mentor_decision, etc.',
  title       VARCHAR(255) NOT NULL,
  message     TEXT NOT NULL,
  link        VARCHAR(500) NULL COMMENT 'Frontend route to navigate to',
  is_read     TINYINT(1) NOT NULL DEFAULT 0,
  reference_type VARCHAR(60) NULL COMMENT 'e.g. mentor_request, project, evaluation',
  reference_id   INT UNSIGNED NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id),
  INDEX idx_notif_read (user_id, is_read),
  INDEX idx_notif_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

