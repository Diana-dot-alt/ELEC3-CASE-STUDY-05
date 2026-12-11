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

CREATE TABLE IF NOT EXISTS class_list (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  class_section VARCHAR(100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_groups (
  id SERIAL PRIMARY KEY,
  group_name VARCHAR(255) NOT NULL UNIQUE,
  project_title VARCHAR(255) NOT NULL,
  representative VARCHAR(255),
  representative_email VARCHAR(255),
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'student_groups_status_check'
      AND conrelid = 'student_groups'::regclass
  ) THEN
    ALTER TABLE student_groups
      ADD CONSTRAINT student_groups_status_check
      CHECK (status IN ('active', 'inactive', 'pending', 'approved', 'completed'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS group_members (
  id SERIAL PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  student_id INTEGER REFERENCES class_list(id) ON DELETE RESTRICT,
  student_name VARCHAR(255),
  CONSTRAINT group_members_student_reference_check
    CHECK (student_id IS NOT NULL OR student_name IS NOT NULL),
  CONSTRAINT group_members_unique_student UNIQUE (group_id, student_id)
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
  status VARCHAR(20) NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'unavailable')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE panelist_availabilities
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'available';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'panelist_availabilities_status_check'
      AND conrelid = 'panelist_availabilities'::regclass
  ) THEN
    ALTER TABLE panelist_availabilities
      ADD CONSTRAINT panelist_availabilities_status_check
      CHECK (status IN ('available', 'unavailable'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS defense_schedules (
  id SERIAL PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES student_groups(id),
  room_id INTEGER NOT NULL REFERENCES rooms(id),
  defense_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  defense_type VARCHAR(100),
  schedule_title VARCHAR(255),
  description TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  created_by INTEGER REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'defense_schedules_status_check'
      AND conrelid = 'defense_schedules'::regclass
  ) THEN
    ALTER TABLE defense_schedules
      ADD CONSTRAINT defense_schedules_status_check
      CHECK (status IN ('draft', 'published', 'cancelled'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'defense_schedules_time_check'
      AND conrelid = 'defense_schedules'::regclass
  ) THEN
    ALTER TABLE defense_schedules
      ADD CONSTRAINT defense_schedules_time_check
      CHECK (end_time > start_time);
  END IF;
END $$;

ALTER TABLE student_groups
  ALTER COLUMN representative DROP NOT NULL,
  ALTER COLUMN representative_email DROP NOT NULL;

ALTER TABLE group_members
  ADD COLUMN IF NOT EXISTS student_id INTEGER REFERENCES class_list(id) ON DELETE RESTRICT,
  ALTER COLUMN student_name DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS group_members_unique_student_id_idx
  ON group_members(group_id, student_id)
  WHERE student_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS schedule_panelists (
  schedule_id INTEGER NOT NULL REFERENCES defense_schedules(id) ON DELETE CASCADE,
  panelist_id INTEGER NOT NULL REFERENCES panelists(id) ON DELETE CASCADE,
  PRIMARY KEY (schedule_id, panelist_id)
);

CREATE TABLE IF NOT EXISTS schedule_email_logs (
  id SERIAL PRIMARY KEY,
  schedule_id INTEGER NOT NULL REFERENCES defense_schedules(id) ON DELETE CASCADE,
  recipient_email VARCHAR(255) NOT NULL,
  recipient_type VARCHAR(20) NOT NULL CHECK (recipient_type IN ('student', 'panelist')),
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'sent', 'failed')),
  attempt_count INTEGER NOT NULL DEFAULT 1,
  message_id VARCHAR(255),
  error_message TEXT,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (schedule_id, recipient_email)
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'schedule_email_logs'
      AND column_name = 'gmail_message_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'schedule_email_logs'
      AND column_name = 'message_id'
  ) THEN
    ALTER TABLE schedule_email_logs
      RENAME COLUMN gmail_message_id TO message_id;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION enforce_exact_four_group_members()
RETURNS TRIGGER AS $$
BEGIN
  IF (
    SELECT COUNT(*)
    FROM group_members
    WHERE group_id = COALESCE(NEW.group_id, OLD.group_id)
  ) <> 4 THEN
    RAISE EXCEPTION 'A student group must have exactly four members.';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS group_members_exact_four_trigger ON group_members;
CREATE CONSTRAINT TRIGGER group_members_exact_four_trigger
AFTER INSERT OR UPDATE ON group_members
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION enforce_exact_four_group_members();

ALTER TABLE defense_schedules
  ADD COLUMN IF NOT EXISTS schedule_title VARCHAR(255),
  ADD COLUMN IF NOT EXISTS description TEXT;

INSERT INTO users (full_name, email, password_hash, role, is_active)
VALUES
  ('Defense Coordinator', 'coordinator@capstone.local', '$2b$10$fazCI.PwjlvHjyEpXpg3eusL6KGoE685Py6wB46NPISSEW1wVago6', 'coordinator', TRUE),
  ('Panelist Demo', 'panelist@capstone.local', '$2b$10$WRtxEyaJRTPuFWCz.pe0ROMyW5Sj7kGPrRLqKrhDibQlaV29XB2Yi', 'panelist', TRUE),
  ('Student Group Demo', 'student@capstone.local', '$2b$10$tbPL4uTgH4DAy8C7iJSeEuUbI11G4PFXS5VGyBwR5Tu5uSDuEyvxe', 'student', TRUE)
ON CONFLICT (email) DO UPDATE SET
  password_hash = EXCLUDED.password_hash,
  role = EXCLUDED.role,
  is_active = TRUE;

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

INSERT INTO class_list (full_name, email, class_section)
VALUES
  ('Alex Santos', 'alex.santos@student.local', 'CS-4A'),
  ('Maria Reyes', 'maria.reyes@student.local', 'CS-4A'),
  ('John Cruz', 'john.cruz@student.local', 'CS-4A'),
  ('Diana Lopez', 'diana.lopez@student.local', 'CS-4A')
ON CONFLICT (email) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  class_section = EXCLUDED.class_section,
  is_active = TRUE;

INSERT INTO group_members (group_id, student_id)
SELECT student_groups.id, class_list.id
FROM student_groups
JOIN class_list ON class_list.email IN (
  'alex.santos@student.local',
  'maria.reyes@student.local',
  'john.cruz@student.local',
  'diana.lopez@student.local'
)
WHERE student_groups.group_name = 'Team Alpha'
  AND NOT EXISTS (
    SELECT 1
    FROM group_members
    WHERE group_members.group_id = student_groups.id
  )
ON CONFLICT (group_id, student_id) WHERE student_id IS NOT NULL DO NOTHING;

INSERT INTO rooms (room_name, capacity, location, is_active)
VALUES ('Conference Room A', 20, 'Engineering Building', TRUE)
ON CONFLICT (room_name) DO NOTHING;
