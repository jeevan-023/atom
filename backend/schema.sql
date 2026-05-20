-- 1. thrust_areas
CREATE TABLE IF NOT EXISTS thrust_areas (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. goal_cycles
CREATE TABLE IF NOT EXISTS goal_cycles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phase VARCHAR(50) NOT NULL CHECK (phase IN ('goal_setting', 'q1', 'q2', 'q3', 'q4')),
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. goal_sheets
CREATE TABLE IF NOT EXISTS goal_sheets (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cycle_id INTEGER NOT NULL REFERENCES goal_cycles(id) ON DELETE CASCADE,
  status VARCHAR(50) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'returned')),
  submitted_at TIMESTAMP,
  approved_at TIMESTAMP,
  approved_by INTEGER REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. goals
CREATE TABLE IF NOT EXISTS goals (
  id SERIAL PRIMARY KEY,
  goal_sheet_id INTEGER NOT NULL REFERENCES goal_sheets(id) ON DELETE CASCADE,
  thrust_area_id INTEGER NOT NULL REFERENCES thrust_areas(id),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  uom_type VARCHAR(50) NOT NULL CHECK (uom_type IN ('min', 'max', 'timeline', 'zero')),
  target_value NUMERIC,
  weightage NUMERIC,
  is_shared BOOLEAN DEFAULT false,
  shared_from_id INTEGER REFERENCES goals(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. goal_achievements
CREATE TABLE IF NOT EXISTS goal_achievements (
  id SERIAL PRIMARY KEY,
  goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  quarter VARCHAR(50) NOT NULL CHECK (quarter IN ('q1', 'q2', 'q3', 'q4')),
  planned_value NUMERIC,
  actual_value NUMERIC,
  status VARCHAR(50) NOT NULL CHECK (status IN ('not_started', 'on_track', 'completed')),
  progress_score NUMERIC DEFAULT 0.0,
  logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. checkin_comments
CREATE TABLE IF NOT EXISTS checkin_comments (
  id SERIAL PRIMARY KEY,
  goal_sheet_id INTEGER NOT NULL REFERENCES goal_sheets(id) ON DELETE CASCADE,
  manager_id INTEGER NOT NULL REFERENCES users(id),
  quarter VARCHAR(50) NOT NULL CHECK (quarter IN ('q1', 'q2', 'q3', 'q4')),
  raw_comment TEXT,
  ai_summary JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  changed_by INTEGER NOT NULL REFERENCES users(id),
  change_type VARCHAR(100),
  old_value TEXT,
  new_value TEXT,
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. escalations
CREATE TABLE IF NOT EXISTS escalations (
  id SERIAL PRIMARY KEY,
  target_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  escalation_type VARCHAR(100) NOT NULL CHECK (escalation_type IN ('goal_not_submitted', 'approval_pending', 'checkin_missed')),
  triggered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP,
  notified_chain JSONB
);
