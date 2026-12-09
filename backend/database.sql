CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('coordinator', 'panelist', 'student')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS panelists (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  department VARCHAR(255),
  specialization VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_groups (
  id SERIAL PRIMARY KEY,
  group_name VARCHAR(255) NOT NULL UNIQUE,
  project_title VARCHAR(255) NOT NULL,
  representative VARCHAR(255) NOT NULL,
  representative_email VARCHAR(255) NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS group_members (
  id SERIAL PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  student_name VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  room_name VARCHAR(255) NOT NULL UNIQUE,
  capacity INTEGER NOT NULL,
  location VARCHAR(255),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS panelist_availabilities (
  id SERIAL PRIMARY KEY,
  panelist_id INTEGER NOT NULL REFERENCES panelists(id) ON DELETE CASCADE,
  availability_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS defense_schedules (
  id SERIAL PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES student_groups(id),
  room_id INTEGER NOT NULL REFERENCES rooms(id),
  defense_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  defense_type VARCHAR(100),
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  created_by INTEGER REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schedule_panelists (
  schedule_id INTEGER NOT NULL REFERENCES defense_schedules(id) ON DELETE CASCADE,
  panelist_id INTEGER NOT NULL REFERENCES panelists(id) ON DELETE CASCADE,
  PRIMARY KEY (schedule_id, panelist_id)
);

INSERT INTO users (full_name, email, password_hash, role, is_active)
VALUES
  ('Defense Coordinator', 'coordinator@capstone.local', '$2b$10$fazCI.PwjlvHjyEpXpg3eusL6KGoE685Py6wB46NPISSEW1wVago6', 'coordinator', TRUE),
  ('Panelist Demo', 'panelist@capstone.local', '$2b$10$bdY.cl0mav7WBjidNOCNtuJYulnTom6wG9UnAQXXieWmlhN4zWtvW', 'panelist', TRUE),
  ('Student Group Demo', 'student@capstone.local', '$2b$10$tbPL4uTgH4DAy8C7iJSeEuUbI11G4PFXS5VGyBwR5Tu5uSDuEyvxe', 'student', TRUE)
ON CONFLICT (email) DO NOTHING;

INSERT INTO panelists (user_id, department, specialization)
SELECT id, 'Computer Science', 'Software Engineering'
FROM users
WHERE email = 'panelist@capstone.local'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO student_groups (group_name, project_title, representative, representative_email, status)
VALUES ('Team Alpha', 'Smart Campus Defense Scheduler', 'Alex Santos', 'student@capstone.local', 'active')
ON CONFLICT (group_name) DO NOTHING;

INSERT INTO users (full_name, email, password_hash, role, is_active)
VALUES ('Alex Santos', 'alex.santos@student.local', '$2b$10$tbPL4uTgH4DAy8C7iJSeEuUbI11G4PFXS5VGyBwR5Tu5uSDuEyvxe', 'student', TRUE)
ON CONFLICT (email) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  role = 'student',
  is_active = TRUE;

INSERT INTO group_members (group_id, student_name)
SELECT id, member_name
FROM student_groups
CROSS JOIN (VALUES ('Alex Santos'), ('Maria Reyes'), ('John Cruz')) AS members(member_name)
WHERE student_groups.group_name = 'Team Alpha'
ON CONFLICT DO NOTHING;

INSERT INTO rooms (room_name, capacity, location, is_active)
VALUES ('Conference Room A', 20, 'Engineering Building', TRUE)
ON CONFLICT (room_name) DO NOTHING;
