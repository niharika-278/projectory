-- =============================================================================
-- PROJECTORY — Seed Data (Development/Demo)
-- All passwords: Password123!
--
-- IMPORTANT: The password_hash below is a PLACEHOLDER.
-- Running this SQL file directly will NOT set working passwords because
-- bcrypt hashes contain '$' characters that may be corrupted by shells.
--
-- After running this seed, ALWAYS run:
--   node backend/scripts/reset-passwords.mjs
--
-- This will generate a correct bcrypt hash and update all user passwords.
-- =============================================================================
USE projectory;
SET FOREIGN_KEY_CHECKS = 0;

-- Clear existing data (dev only)
TRUNCATE TABLE notifications;
TRUNCATE TABLE completion_confirmations;
TRUNCATE TABLE evaluation_scores;
TRUNCATE TABLE evaluations;
TRUNCATE TABLE evaluation_panel_members;
TRUNCATE TABLE evaluation_panels;
TRUNCATE TABLE evaluation_criteria;
TRUNCATE TABLE project_discussions;
TRUNCATE TABLE project_update_attachments;
TRUNCATE TABLE project_update_versions;
TRUNCATE TABLE project_updates;
TRUNCATE TABLE project_topic_history;
TRUNCATE TABLE project_semesters;
TRUNCATE TABLE project_members;
TRUNCATE TABLE projects;
TRUNCATE TABLE mentor_requests;
TRUNCATE TABLE team_invitations;
TRUNCATE TABLE team_members;
TRUNCATE TABLE teams;
TRUNCATE TABLE coordinator_assignments;
TRUNCATE TABLE faculty_expertise;
TRUNCATE TABLE faculty_profiles;
TRUNCATE TABLE student_profiles;
TRUNCATE TABLE semesters;
TRUNCATE TABLE users;

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- USERS
-- Password: Password123! (bcrypt hash, 12 rounds)
-- =============================================================================
INSERT INTO users (id, email, password_hash, first_name, last_name, role, status) VALUES
-- Coordinator
(1,  'coordinator@university.edu', '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Admin', 'User', 'coordinator', 'active'),
-- Faculty
(2,  'faculty1@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Priya', 'Sharma', 'faculty', 'active'),
(3,  'faculty2@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Rajan', 'Mehta', 'faculty', 'active'),
(4,  'faculty3@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Aisha', 'Nair', 'faculty', 'active'),
(5,  'faculty4@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Suresh', 'Iyer', 'faculty', 'active'),
-- Students
(6,  'student1@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Arjun', 'Patel', 'student', 'active'),
(7,  'student2@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Meera', 'Krishnan', 'student', 'active'),
(8,  'student3@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Rohan', 'Desai', 'student', 'active'),
(9,  'student4@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Priya', 'Joshi', 'student', 'active'),
(10, 'student5@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Kiran', 'Rao', 'student', 'active'),
(11, 'student6@university.edu',    '$2b$12$LqnJK5q5AH5P5h/T0d5B6.WKO5/QFHv7XGJJvHPqm4MU8jxQr8Jyi', 'Anjali', 'Singh', 'student', 'active'),
-- Pending account (not yet activated)
(12, 'newstudent@university.edu',  NULL, 'New', 'Student', 'student', 'pending');

-- =============================================================================
-- STUDENT PROFILES
-- =============================================================================
INSERT INTO student_profiles (user_id, enrollment_no, department, program, year_of_study, batch) VALUES
(6,  'EN2022001', 'Computer Science and Engineering', 'B.Tech CSE', 3, '2022-2026'),
(7,  'EN2022002', 'Computer Science and Engineering', 'B.Tech CSE', 3, '2022-2026'),
(8,  'EN2022003', 'Electronics and Communication',    'B.Tech ECE', 3, '2022-2026'),
(9,  'EN2022004', 'Computer Science and Engineering', 'B.Tech CSE', 3, '2022-2026'),
(10, 'EN2022005', 'Information Technology',           'B.Tech IT',  3, '2022-2026'),
(11, 'EN2022006', 'Computer Science and Engineering', 'B.Tech CSE', 3, '2022-2026'),
(12, 'EN2023001', 'Computer Science and Engineering', 'B.Tech CSE', 2, '2023-2027');

-- =============================================================================
-- FACULTY PROFILES
-- =============================================================================
INSERT INTO faculty_profiles (user_id, employee_id, department, designation, research_interests, supervision_domains, max_supervision_slots, is_available) VALUES
(2, 'FAC001', 'Computer Science and Engineering', 'Associate Professor',
   'Machine Learning, Deep Learning, Computer Vision, Natural Language Processing',
   'AI/ML, Data Science, Computer Vision, NLP', 10, 1),
(3, 'FAC002', 'Computer Science and Engineering', 'Professor',
   'Distributed Systems, Cloud Computing, Microservices Architecture',
   'Cloud Computing, Distributed Systems, Backend Development', 10, 1),
(4, 'FAC003', 'Electronics and Communication', 'Assistant Professor',
   'IoT, Embedded Systems, Wireless Communication, Edge Computing',
   'IoT, Embedded Systems, Wireless Networks, Edge Computing', 8, 1),
(5, 'FAC004', 'Information Technology', 'Associate Professor',
   'Cybersecurity, Network Security, Cryptography, Ethical Hacking',
   'Cybersecurity, Network Security, Cryptography', 10, 1);

-- =============================================================================
-- FACULTY EXPERTISE
-- =============================================================================
INSERT INTO faculty_expertise (faculty_id, expertise) VALUES
-- Dr. Priya Sharma (faculty_profiles.id = 1 → user_id=2)
(1, 'Machine Learning'),
(1, 'Deep Learning'),
(1, 'Computer Vision'),
(1, 'Natural Language Processing'),
(1, 'Python'),
(1, 'TensorFlow'),
-- Dr. Rajan Mehta (faculty_profiles.id = 2 → user_id=3)
(2, 'Cloud Computing'),
(2, 'Distributed Systems'),
(2, 'Docker'),
(2, 'Kubernetes'),
(2, 'Microservices'),
(2, 'AWS'),
-- Dr. Aisha Nair (faculty_profiles.id = 3 → user_id=4)
(3, 'IoT'),
(3, 'Embedded Systems'),
(3, 'Arduino'),
(3, 'Raspberry Pi'),
(3, 'Edge Computing'),
(3, 'MQTT'),
-- Dr. Suresh Iyer (faculty_profiles.id = 4 → user_id=5)
(4, 'Cybersecurity'),
(4, 'Network Security'),
(4, 'Ethical Hacking'),
(4, 'Cryptography'),
(4, 'Penetration Testing');

-- =============================================================================
-- COORDINATOR ASSIGNMENT
-- =============================================================================
INSERT INTO coordinator_assignments (user_id, semester_id) VALUES (1, NULL); -- Global coordinator

-- =============================================================================
-- SEMESTERS
-- =============================================================================
INSERT INTO semesters (id, name, academic_year, term, start_date, end_date, mentor_request_deadline, status) VALUES
(1, 'Odd Semester 2024-25',  '2024-2025', 'odd',  '2024-07-01', '2024-11-30', '2024-07-20', 'completed'),
(2, 'Even Semester 2024-25', '2024-2025', 'even', '2025-01-01', '2025-05-31', '2025-01-20', 'completed'),
(3, 'Odd Semester 2025-26',  '2025-2026', 'odd',  '2025-07-01', '2025-11-30', '2025-07-20', 'active');

-- =============================================================================
-- TEAMS
-- =============================================================================
INSERT INTO teams (id, name, status) VALUES
(1, 'Team Alpha',  'locked'),
(2, 'Team Beta',   'locked'),
(3, 'Team Gamma',  'active');

-- =============================================================================
-- TEAM MEMBERS
-- =============================================================================
INSERT INTO team_members (team_id, user_id) VALUES
(1, 6), (1, 7),   -- Arjun + Meera = Team Alpha
(2, 8), (2, 9),   -- Rohan + Priya = Team Beta
(3, 10), (3, 11); -- Kiran + Anjali = Team Gamma (forming)

-- =============================================================================
-- MENTOR REQUESTS (historical)
-- =============================================================================
INSERT INTO mentor_requests (id, requester_id, team_id, faculty_id, semester_id, proposed_title, proposed_desc, proposed_domain, difficulty_level, status, faculty_note, responded_at) VALUES
-- Approved requests
(1, 6, 1, 2, 1,
  'Smart Traffic Management using Deep Learning',
  'A system that uses CCTV footage and deep learning models to dynamically manage traffic signals at intersections, reducing congestion and improving flow in urban areas.',
  'AI/ML', 'advanced', 'approved', NULL, '2024-07-18 10:00:00'),
(2, 8, 2, 3, 1,
  'Serverless Microservices Architecture for E-Learning',
  'Design and implementation of a scalable e-learning backend using serverless functions and microservices architecture deployed on AWS.',
  'Cloud Computing', 'advanced', 'approved', NULL, '2024-07-19 14:00:00'),
-- Pending request for current semester
(3, 10, 3, 4, 3,
  'Smart Home Automation using IoT and Edge Computing',
  'A home automation system that processes sensor data locally using edge computing to enable real-time responses without cloud dependency.',
  'IoT', 'intermediate', 'pending', NULL, NULL);

-- =============================================================================
-- PROJECTS
-- =============================================================================
INSERT INTO projects (id, title, description, domain, difficulty_level, mentor_id, team_id, topic_status, overall_status) VALUES
(1, 'Smart Traffic Management using Deep Learning',
   'A system that uses CCTV footage and deep learning models to dynamically manage traffic signals at intersections, reducing congestion and improving flow in urban areas.',
   'AI/ML', 'advanced', 2, 1, 'approved', 'active'),
(2, 'Serverless Microservices Architecture for E-Learning',
   'Design and implementation of a scalable e-learning backend using serverless functions and microservices architecture deployed on AWS.',
   'Cloud Computing', 'advanced', 3, 2, 'approved', 'completed');

-- =============================================================================
-- PROJECT MEMBERS
-- =============================================================================
INSERT INTO project_members (project_id, user_id, role) VALUES
(1, 6, 'lead'), (1, 7, 'member'),
(2, 8, 'lead'), (2, 9, 'member');

-- =============================================================================
-- PROJECT SEMESTERS
-- =============================================================================
INSERT INTO project_semesters (id, project_id, semester_id, status, is_carried_forward) VALUES
-- Project 1: active, now in sem 3 (carried from sem 1)
(1, 1, 1, 'carried_forward', 0),
(2, 1, 3, 'active', 1),
-- Project 2: completed in sem 1
(3, 2, 1, 'completed', 0);

-- =============================================================================
-- EVALUATION CRITERIA (Semester 1, Odd 2024-25)
-- =============================================================================
INSERT INTO evaluation_criteria (id, semester_id, stage, name, description, max_marks, weightage) VALUES
-- Mid-term
(1, 1, 'midterm', 'Problem Definition & Relevance', 'Clarity and relevance of the problem being solved', 25.00, 25.00),
(2, 1, 'midterm', 'Technical Approach',             'Quality of technical methodology and tools chosen', 25.00, 25.00),
(3, 1, 'midterm', 'Progress & Execution',           'Milestone completion and progress demonstrated', 25.00, 25.00),
(4, 1, 'midterm', 'Presentation & Communication',   'Clarity of presentation and ability to answer questions', 25.00, 25.00),
-- End-term
(5, 1, 'endterm', 'Completeness & Functionality',   'Extent to which the project meets stated objectives', 30.00, 30.00),
(6, 1, 'endterm', 'Technical Depth',                'Depth of technical implementation and complexity', 25.00, 25.00),
(7, 1, 'endterm', 'Innovation & Originality',       'Novelty and creativity of the solution', 20.00, 20.00),
(8, 1, 'endterm', 'Documentation & Report',         'Quality of project documentation and final report', 15.00, 15.00),
(9, 1, 'endterm', 'Presentation & Viva',            'Final presentation quality and viva performance', 10.00, 10.00);

-- Semester 3 Criteria
INSERT INTO evaluation_criteria (id, semester_id, stage, name, description, max_marks, weightage) VALUES
(10, 3, 'midterm', 'Problem Definition & Relevance', 'Clarity and relevance of the problem being solved', 25.00, 25.00),
(11, 3, 'midterm', 'Technical Approach',             'Quality of technical methodology and tools chosen', 25.00, 25.00),
(12, 3, 'midterm', 'Progress & Execution',           'Milestone completion and progress demonstrated', 25.00, 25.00),
(13, 3, 'midterm', 'Presentation & Communication',   'Clarity of presentation and ability to answer questions', 25.00, 25.00),
(14, 3, 'endterm', 'Completeness & Functionality',   'Extent to which the project meets stated objectives', 30.00, 30.00),
(15, 3, 'endterm', 'Technical Depth',                'Depth of technical implementation and complexity', 25.00, 25.00),
(16, 3, 'endterm', 'Innovation & Originality',       'Novelty and creativity of the solution', 20.00, 20.00),
(17, 3, 'endterm', 'Documentation & Report',         'Quality of project documentation and final report', 15.00, 15.00),
(18, 3, 'endterm', 'Presentation & Viva',            'Final presentation quality and viva performance', 10.00, 10.00);

-- =============================================================================
-- EVALUATION PANELS
-- =============================================================================
INSERT INTO evaluation_panels (id, project_semester_id, created_by, midterm_scheduled_at, endterm_scheduled_at) VALUES
-- Project 2 (Sem 1) — completed
(1, 3, 1, '2024-09-15 10:00:00', '2024-11-15 10:00:00'),
-- Project 1 (Sem 1 — carried forward, so sem 1 panel exists)
(2, 1, 1, '2024-09-16 10:00:00', NULL),
-- Project 1 (Sem 3 — new panel)
(3, 2, 1, NULL, NULL);

-- =============================================================================
-- PANEL MEMBERS
-- =============================================================================
INSERT INTO evaluation_panel_members (panel_id, faculty_id, is_mentor) VALUES
-- Panel 1 (Project 2, Sem 1) — mentor is Rajan (user 3)
(1, 3, 1), (1, 2, 0), (1, 5, 0),
-- Panel 2 (Project 1, Sem 1) — mentor is Priya (user 2)
(2, 2, 1), (2, 3, 0), (2, 5, 0),
-- Panel 3 (Project 1, Sem 3 — new semester) — mentor is Priya (user 2)
(3, 2, 1), (3, 4, 0), (3, 5, 0);

-- =============================================================================
-- EVALUATIONS
-- =============================================================================
INSERT INTO evaluations (id, project_semester_id, panel_id, stage, status, consolidated_score, published_at, published_by) VALUES
-- Project 2, Sem 1, Midterm — published
(1, 3, 1, 'midterm', 'published', 88.00, '2024-09-20 15:00:00', 1),
-- Project 2, Sem 1, Endterm — published
(2, 3, 1, 'endterm', 'published', 91.50, '2024-11-20 15:00:00', 1),
-- Project 1, Sem 1, Midterm — published (before carry forward)
(3, 1, 2, 'midterm', 'published', 82.00, '2024-09-18 15:00:00', 1);

-- =============================================================================
-- EVALUATION SCORES (for published evaluations)
-- =============================================================================
-- Evaluation 1 (Project 2 Midterm) — 3 panel members × 4 criteria
INSERT INTO evaluation_scores (evaluation_id, panel_member_id, criterion_id, marks_obtained, feedback) VALUES
-- Rajan (mentor, panel_member id=1)
(1, 1, 1, 23.00, 'Well-defined problem with clear scope.'),
(1, 1, 2, 22.00, 'Good technical choices, could explore more alternatives.'),
(1, 1, 3, 20.00, 'Solid progress, slightly behind timeline.'),
(1, 1, 4, 24.00, 'Excellent presentation skills.'),
-- Priya (panel_member id=2)
(1, 2, 1, 22.50, 'Problem is relevant and well articulated.'),
(1, 2, 2, 23.00, 'Strong technical approach.'),
(1, 2, 3, 21.00, 'Good progress overall.'),
(1, 2, 4, 23.00, 'Clear communication.'),
-- Suresh (panel_member id=3)
(1, 3, 1, 22.00, 'Relevant problem statement.'),
(1, 3, 2, 21.50, 'Reasonable technical approach.'),
(1, 3, 3, 20.50, 'Acceptable progress.'),
(1, 3, 4, 22.00, 'Good presentation.');

-- Evaluation 3 (Project 1 Midterm) — panel 2: Priya(4), Rajan(5), Suresh(6)
INSERT INTO evaluation_scores (evaluation_id, panel_member_id, criterion_id, marks_obtained, feedback) VALUES
(3, 4, 1, 21.00, 'Problem is well defined.'),
(3, 4, 2, 20.00, 'Technical approach is sound.'),
(3, 4, 3, 19.00, 'Progress is on track.'),
(3, 4, 4, 22.00, 'Good presentation.'),
(3, 5, 1, 20.50, 'Clear problem definition.'),
(3, 5, 2, 21.00, 'Good technical choices.'),
(3, 5, 3, 20.00, 'Progress is acceptable.'),
(3, 5, 4, 20.00, 'Decent presentation.'),
(3, 6, 1, 20.00, 'Problem is reasonable.'),
(3, 6, 2, 19.00, 'Could explore more tools.'),
(3, 6, 3, 18.00, 'Progress is slightly slow.'),
(3, 6, 4, 21.00, 'Satisfactory presentation.');

-- =============================================================================
-- PROJECT UPDATES (Progress Submissions)
-- =============================================================================
INSERT INTO project_updates (id, project_id, project_semester_id, submitted_by, week_number, review_status, mentor_feedback, reviewed_by, reviewed_at) VALUES
(1, 1, 1, 6, 1, 'approved', 'Good start! Dataset collection approach looks solid. Keep up the momentum.', 2, '2024-07-20 11:00:00'),
(2, 1, 1, 6, 2, 'approved', 'Model training baseline is encouraging. Document your experiments well.', 2, '2024-08-03 11:00:00'),
(3, 1, 1, 6, 3, 'revision_requested', 'The accuracy numbers need more context. Please include confusion matrix and per-class metrics.', 2, '2024-08-17 11:00:00'),
(4, 1, 1, 6, 3, 'approved', 'Revised submission with proper metrics. Much better!', 2, '2024-08-20 09:00:00'),
-- Current semester updates for project 1
(5, 1, 2, 6, 1, 'approved', 'Good re-start. The carry-forward context is clear.', 2, '2025-07-20 11:00:00'),
(6, 1, 2, 6, 2, 'submitted', NULL, NULL, NULL),
-- Project 2 updates
(7, 2, 3, 8, 1, 'approved', 'Architecture diagram is clear. Good planning.', 3, '2024-07-20 11:00:00'),
(8, 2, 3, 8, 2, 'approved', 'Lambda functions are coming along well.', 3, '2024-08-03 11:00:00');

-- =============================================================================
-- PROJECT UPDATE VERSIONS
-- =============================================================================
INSERT INTO project_update_versions (id, update_id, version_number, work_completed, work_in_progress, challenges, planned_next, github_url, submitted_by) VALUES
-- Update 1 (approved)
(1, 1, 1, 'Collected 5000 traffic camera images from open datasets. Set up data pipeline.', 'Labeling and annotation of images using LabelImg.', 'Finding diverse traffic scenarios for training data.', 'Begin YOLOv8 baseline training.', 'https://github.com/arjun-patel/traffic-ml', 6),
-- Update 2 (approved)
(2, 2, 1, 'Completed baseline YOLOv8 training. Achieved 72% mAP on test set.', 'Hyperparameter tuning and data augmentation.', 'Overfitting on night-time images.', 'Implement data augmentation and test on video stream.', 'https://github.com/arjun-patel/traffic-ml', 6),
-- Update 3 original (revision requested)
(3, 3, 1, 'Model accuracy improved to 81%. Signal control logic implemented.', 'Real-time video processing pipeline.', 'Latency is higher than expected at 200ms per frame.', 'Optimize inference speed using TensorRT.', 'https://github.com/arjun-patel/traffic-ml', 6),
-- Update 3 revised (approved)
(4, 4, 1, 'Model accuracy 81% (precision 0.84, recall 0.78). Confusion matrix shows strong performance on cars and buses, weak on motorcycles. Signal control logic implemented.', 'Real-time video processing pipeline and latency optimization.', 'Per-class breakdown: Cars 91%, Buses 88%, Motorcycles 65%. Working on motorcycle detection improvement.', 'Optimize inference using TensorRT. Target <100ms latency.', 'https://github.com/arjun-patel/traffic-ml', 6),
-- Current semester
(5, 5, 1, 'Resumed project. Reviewed previous semester work and set up new development environment.', 'Integrating real traffic simulation environment.', 'Some library version conflicts with new OS.', 'Set up SUMO traffic simulator integration.', 'https://github.com/arjun-patel/traffic-ml', 6),
(6, 6, 1, 'SUMO simulator integrated. Basic traffic scenario running.', 'RL-based signal control algorithm.', 'SUMO API documentation is sparse.', 'Implement Q-learning agent for signal control.', 'https://github.com/arjun-patel/traffic-ml', 6),
-- Project 2
(7, 7, 1, 'Designed overall microservices architecture. 5 services identified: auth, course, content, progress, notification.', 'Setting up API Gateway and Lambda scaffolding.', 'IAM permissions are complex to configure correctly.', 'Deploy first Lambda function with API Gateway.', 'https://github.com/rohan-desai/elearning-cloud', 8),
(8, 8, 1, 'Auth and course Lambda functions deployed. API Gateway configured.', 'Content delivery service using S3 and CloudFront.', 'Cold start latency for Lambda is noticeable.', 'Implement caching and explore provisioned concurrency.', 'https://github.com/rohan-desai/elearning-cloud', 8);

-- Set current_version_id on project_updates
UPDATE project_updates SET current_version_id = 1 WHERE id = 1;
UPDATE project_updates SET current_version_id = 2 WHERE id = 2;
UPDATE project_updates SET current_version_id = 3 WHERE id = 3;
UPDATE project_updates SET current_version_id = 4 WHERE id = 4;
UPDATE project_updates SET current_version_id = 5 WHERE id = 5;
UPDATE project_updates SET current_version_id = 6 WHERE id = 6;
UPDATE project_updates SET current_version_id = 7 WHERE id = 7;
UPDATE project_updates SET current_version_id = 8 WHERE id = 8;

-- =============================================================================
-- PROJECT DISCUSSIONS
-- =============================================================================
INSERT INTO project_discussions (project_id, author_id, message) VALUES
(1, 6,  'Team check-in: I''ve pushed the latest model weights. Meera, can you run the validation script?'),
(1, 7,  'On it! Will share results by evening.'),
(1, 2,  'Good progress team. Make sure to log all your experiment parameters in the notebook.'),
(1, 6,  'Dr. Sharma, should we try YOLOv9 for the next iteration?'),
(1, 2,  'Worth experimenting. Set up an A/B comparison so we can make a data-driven decision.'),
(2, 8,  'Architecture finalized. I''ve uploaded the diagram to the repo.'),
(2, 3,  'Looks solid. The event-driven approach for notifications is a good call.'),
(2, 9,  'Working on the DynamoDB schema for courses. Will share draft tomorrow.');

-- =============================================================================
-- COMPLETION CONFIRMATIONS (Project 2 is completed)
-- =============================================================================
INSERT INTO completion_confirmations (project_id, user_id, role, confirmed_at, note) VALUES
(2, 8, 'student', '2024-11-25 10:00:00', 'All deliverables completed and submitted.'),
(2, 9, 'student', '2024-11-25 10:30:00', 'Agreed, project goals fully met.'),
(2, 3, 'mentor',  '2024-11-25 15:00:00', 'Excellent work. Project meets all stated objectives. Approved for completion.');

-- Update project 2 status to completed
UPDATE projects SET overall_status = 'completed', completed_at = '2024-11-25 15:00:00' WHERE id = 2;
UPDATE teams SET status = 'dissolved' WHERE id = 2;

-- =============================================================================
-- NOTIFICATIONS (sample)
-- =============================================================================
INSERT INTO notifications (user_id, type, title, message, link, is_read, reference_type, reference_id) VALUES
(6, 'progress_feedback', 'Feedback on Week 2 Update', 'Dr. Priya Sharma approved your Week 2 progress update with feedback.', '/projects/1/progress', 1, 'project_update', 2),
(6, 'progress_revision', 'Revision Requested on Week 3 Update', 'Dr. Priya Sharma has requested revisions on your Week 3 progress update. Please review the feedback and resubmit.', '/projects/1/progress', 1, 'project_update', 3),
(6, 'evaluation_result', 'Mid-term Results Published', 'Mid-term evaluation results for Project 1 (Odd Sem 2024-25) have been published. Check your scores.', '/projects/1/evaluations', 0, 'evaluation', 3),
(7, 'evaluation_result', 'Mid-term Results Published', 'Mid-term evaluation results for your project have been published.', '/projects/1/evaluations', 0, 'evaluation', 3),
(8, 'completion_confirmed', 'Project Completed', 'Your project "Serverless Microservices Architecture for E-Learning" has been marked as complete. Congratulations!', '/projects/2', 1, 'project', 2),
(10, 'mentor_request_pending', 'Mentorship Request Sent', 'Your mentorship request has been sent to Dr. Aisha Nair.', '/mentor-requests', 0, 'mentor_request', 3);

