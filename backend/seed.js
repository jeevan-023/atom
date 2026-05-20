const { pool } = require('./db');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

async function seed() {
  try {
    console.log('Connecting to database...');

    // 1. Create users table (if not exists)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100),
        email VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL,
        manager_id INTEGER REFERENCES users(id),
        department VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Read and execute schema
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
    await pool.query(schemaSql);

    // 3. Clear data
    await pool.query(`
      TRUNCATE TABLE 
        escalations, 
        audit_logs, 
        checkin_comments, 
        goal_achievements, 
        goals, 
        goal_sheets, 
        goal_cycles, 
        thrust_areas, 
        users 
      RESTART IDENTITY CASCADE;
    `);

    // 4. Seed Users
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('password123', salt);

    const usersQuery = `
      INSERT INTO users (name, email, password_hash, role, department)
      VALUES 
        ('Admin', 'admin@company.com', $1, 'admin', 'HR'),
        ('Michael', 'manager@company.com', $1, 'manager', 'Management'),
        ('Sarah', 'employee@company.com', $1, 'employee', 'Sales'),
        ('Ravi', 'ravi@company.com', $1, 'employee', 'Operations'),
        ('Priya', 'priya@company.com', $1, 'employee', 'People & Culture')
      RETURNING id, email;
    `;
    const usersRes = await pool.query(usersQuery, [passwordHash]);
    const users = usersRes.rows;

    const adminId = users.find(u => u.email === 'admin@company.com').id;
    const michaelId = users.find(u => u.email === 'manager@company.com').id;
    const sarahId = users.find(u => u.email === 'employee@company.com').id;
    const raviId = users.find(u => u.email === 'ravi@company.com').id;
    const priyaId = users.find(u => u.email === 'priya@company.com').id;

    await pool.query(`UPDATE users SET manager_id = $1 WHERE id IN ($2, $3, $4)`, [michaelId, sarahId, raviId, priyaId]);

    // 5. Thrust Areas
    const taRes = await pool.query(`
      INSERT INTO thrust_areas (name, description) VALUES
        ('Revenue Growth', 'Sales and revenue goals'),
        ('Operational Excellence', 'Cost and process goals'),
        ('People & Culture', 'HR and engagement goals')
      RETURNING id, name;
    `);
    const ta = taRes.rows;
    const revTaId = ta.find(t => t.name === 'Revenue Growth').id;
    const opsTaId = ta.find(t => t.name === 'Operational Excellence').id;
    const hrTaId = ta.find(t => t.name === 'People & Culture').id;

    // 6. Goal Cycle
    const cycleRes = await pool.query(`
      INSERT INTO goal_cycles (name, phase, start_date, end_date, is_active) VALUES
        ('FY2025', 'goal_setting', '2025-01-01', '2025-12-31', true)
      RETURNING id;
    `);
    const cycleId = cycleRes.rows[0].id;

    // 7. Goal Sheets
    const sheetsRes = await pool.query(`
      INSERT INTO goal_sheets (employee_id, cycle_id, status, submitted_at, approved_at, approved_by) VALUES
        ($1, $2, 'approved', CURRENT_TIMESTAMP - INTERVAL '30 days', CURRENT_TIMESTAMP - INTERVAL '29 days', $4),
        ($3, $2, 'approved', CURRENT_TIMESTAMP - INTERVAL '30 days', CURRENT_TIMESTAMP - INTERVAL '29 days', $4),
        ($5, $2, 'submitted', CURRENT_TIMESTAMP - INTERVAL '2 days', NULL, NULL)
      RETURNING id, employee_id;
    `, [sarahId, cycleId, raviId, michaelId, priyaId]);
    const sheets = sheetsRes.rows;
    const sarahSheetId = sheets.find(s => s.employee_id === sarahId).id;
    const raviSheetId = sheets.find(s => s.employee_id === raviId).id;
    const priyaSheetId = sheets.find(s => s.employee_id === priyaId).id;

    // 8. Goals
    const goalsQuery = `
      INSERT INTO goals (goal_sheet_id, thrust_area_id, title, description, uom_type, target_value, weightage) VALUES
        -- Sarah
        ($1, $4, 'Increase quarterly sales revenue by 20% by Q4', 'Boost revenue aggressively', 'min', 120, 30),
        ($1, $5, 'Reduce sales cycle TAT from 45 to 30 days', 'Faster closing', 'max', 30, 25),
        ($1, $6, 'Complete 3 product certification courses by Q3', 'L&D', 'timeline', 20, 20),
        ($1, $5, 'Zero customer escalations in Q4', 'Quality focus', 'zero', 0, 15),
        ($1, $5, 'Achieve 90% CRM data accuracy by year end', 'Hygiene', 'min', 90, 10),
        -- Ravi
        ($2, $5, 'Reduce operational costs by 15% by Q4', 'Save money', 'max', 85, 35),
        ($2, $5, 'Implement 2 process automation initiatives by Q3', 'Tech upgrades', 'timeline', 30, 30),
        ($2, $5, 'Achieve 0 safety incidents for the year', 'Safety first', 'zero', 0, 20),
        ($2, $5, 'Increase team productivity score to 85', 'Velocity', 'min', 85, 15),
        -- Priya
        ($3, $6, 'Reduce employee attrition to below 10%', 'Retention', 'max', 10, 40),
        ($3, $6, 'Launch 3 L&D programs by Q3', 'Training', 'timeline', 35, 35),
        ($3, $6, 'Achieve 80% employee engagement score', 'Morale', 'min', 80, 25)
      RETURNING id, title;
    `;
    const insertedGoalsRes = await pool.query(goalsQuery, [sarahSheetId, raviSheetId, priyaSheetId, revTaId, opsTaId, hrTaId]);
    const allGoals = insertedGoalsRes.rows;

    const getGoalId = (titlePiece) => allGoals.find(g => g.title.includes(titlePiece)).id;

    // 9. Achievements
    const achQuery = `
      INSERT INTO goal_achievements (goal_id, quarter, planned_value, actual_value, status, progress_score) VALUES
        -- Sarah Q1
        ($1, 'q1', 105, 110, 'on_track', 0.91),
        ($2, 'q1', 40, 32, 'on_track', 0.93),
        ($3, 'q1', 0, 0, 'not_started', 0),
        ($4, 'q1', 0, 0, 'on_track', 1.0),
        ($5, 'q1', 80, 80, 'on_track', 0.88),
        -- Sarah Q2
        ($1, 'q2', 110, 105, 'on_track', 0.87),
        ($2, 'q2', 35, 38, 'on_track', 0.78),
        ($3, 'q2', 0, 0, 'not_started', 0),
        ($4, 'q2', 0, 0, 'on_track', 1.0),
        ($5, 'q2', 85, 85, 'on_track', 0.94),
        -- Ravi Q1
        ($6, 'q1', 95, 88, 'on_track', 0.96),
        ($7, 'q1', 0, 0, 'not_started', 0),
        ($8, 'q1', 0, 0, 'on_track', 1.0),
        ($9, 'q1', 75, 78, 'on_track', 0.91),
        -- Ravi Q2
        ($6, 'q2', 90, 90, 'on_track', 0.94),
        ($7, 'q2', 0, 0, 'not_started', 0),
        ($8, 'q2', 0, 0, 'on_track', 1.0),
        ($9, 'q2', 80, 80, 'on_track', 0.94)
    `;
    await pool.query(achQuery, [
      getGoalId('Increase quarterly sales'), getGoalId('TAT'), getGoalId('certification'), getGoalId('escalations'), getGoalId('CRM'),
      getGoalId('costs'), getGoalId('automation'), getGoalId('safety incidents'), getGoalId('productivity score')
    ]);

    // 10. Check-in Comments
    const commentQuery = `
      INSERT INTO checkin_comments (goal_sheet_id, manager_id, quarter, raw_comment, ai_summary) VALUES
        ($1, $3, 'q2', 'Sarah has been putting in great effort, but revenue pace has slipped slightly. We need to focus on pipeline generation next month.', '{"wins": ["Great effort"], "blockers": ["Revenue pace slipping slightly"], "next_steps": ["Focus on pipeline generation next month"]}'),
        ($2, $3, 'q2', 'Cost reduction is stalling, we need to renegotiate vendor contracts. Great job on safety.', '{"wins": ["Great job on safety"], "blockers": ["Cost reduction is stalling"], "next_steps": ["Renegotiate vendor contracts"]}')
    `;
    await pool.query(commentQuery, [sarahSheetId, raviSheetId, michaelId]);

    // 11. Escalations
    await pool.query(`
      INSERT INTO escalations (target_user_id, escalation_type, triggered_at) VALUES
        ($1, 'approval_pending', CURRENT_TIMESTAMP - INTERVAL '1 day'),
        ($2, 'checkin_missed', CURRENT_TIMESTAMP - INTERVAL '3 days')
    `, [priyaId, sarahId]);

    // 12. Audit Logs
    await pool.query(`
      INSERT INTO audit_logs (goal_id, changed_by, change_type, old_value, new_value) VALUES
        ($1, $2, 'admin_unlock', 'approved', 'draft'),
        ($1, $3, 'manager_edit', 'Target: 80', 'Target: 85'),
        ($4, $3, 'manager_edit', 'Weight: 20', 'Weight: 30'),
        ($5, $2, 'admin_unlock', 'approved', 'draft'),
        ($6, $3, 'manager_edit', 'Target: 0', 'Target: 0')
    `, [getGoalId('costs'), adminId, michaelId, getGoalId('automation'), getGoalId('TAT'), getGoalId('safety incidents')]);

    console.log('\\n==============================================');
    console.log('✅ DATABASE SEEDING COMPLETE!');
    console.log('==============================================');
    console.log('Use the following credentials to login:');
    console.log('  Employee (Sarah) : employee@company.com  / password123');
    console.log('  Employee (Ravi)  : ravi@company.com      / password123');
    console.log('  Employee (Priya) : priya@company.com     / password123');
    console.log('  Manager (Michael): manager@company.com   / password123');
    console.log('  Admin (HR)       : admin@company.com     / password123');
    console.log('==============================================\\n');

    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
}

seed();
