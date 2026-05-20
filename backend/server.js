const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const { query } = require('./db');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

// Ensure return_comment column exists
query('ALTER TABLE goal_sheets ADD COLUMN IF NOT EXISTS return_comment TEXT').catch(console.error);

const authMiddleware = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: 'No token, authorization denied' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Token is not valid' });
  }
};

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];

    if (!user) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const payload = {
      id: user.id,
      name: user.name,
      role: user.role,
      email: user.email
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

    res.json({ token, user: payload });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

app.get('/api/dashboard', authMiddleware, async (req, res) => {
  try {
    res.json({ 
      message: `Welcome, ${req.user.name} — Role: ${req.user.role}`,
      user: req.user 
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get thrust areas
app.get('/api/thrust-areas', authMiddleware, async (req, res) => {
  try {
    const result = await query('SELECT * FROM thrust_areas ORDER BY id');
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get active goal cycle
app.get('/api/goal-cycles/active', authMiddleware, async (req, res) => {
  try {
    const result = await query('SELECT * FROM goal_cycles WHERE is_active = true LIMIT 1');
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Submit goals
app.post('/api/goals/submit', authMiddleware, async (req, res) => {
  const { cycle_id, goals } = req.body;
  const employee_id = req.user.id;
  
  try {
    await query('BEGIN');
    
    const existingSheet = await query('SELECT * FROM goal_sheets WHERE employee_id = $1 AND cycle_id = $2', [employee_id, cycle_id]);
    
    let goal_sheet_id;
    
    if (existingSheet.rows.length > 0) {
      goal_sheet_id = existingSheet.rows[0].id;
      await query("UPDATE goal_sheets SET status = 'submitted', submitted_at = CURRENT_TIMESTAMP WHERE id = $1", [goal_sheet_id]);
      await query('DELETE FROM goals WHERE goal_sheet_id = $1', [goal_sheet_id]);
    } else {
      const newSheet = await query(
        "INSERT INTO goal_sheets (employee_id, cycle_id, status, submitted_at) VALUES ($1, $2, 'submitted', CURRENT_TIMESTAMP) RETURNING id",
        [employee_id, cycle_id]
      );
      goal_sheet_id = newSheet.rows[0].id;
    }
    
    for (const goal of goals) {
      await query(
        `INSERT INTO goals (goal_sheet_id, thrust_area_id, title, description, uom_type, target_value, weightage)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [goal_sheet_id, goal.thrust_area_id, goal.title, goal.description, goal.uom_type, goal.target_value, goal.weightage]
      );
    }
    
    await query('COMMIT');
    res.json({ message: 'Goals submitted successfully' });
  } catch (err) {
    await query('ROLLBACK');
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get employee goal sheet for dashboard
app.get('/api/employee/goal-sheet', authMiddleware, async (req, res) => {
  const employee_id = req.user.id;
  try {
    const cycleRes = await query('SELECT * FROM goal_cycles WHERE is_active = true LIMIT 1');
    if (cycleRes.rows.length === 0) {
      return res.json({ sheet: null, goals: [], cycle: null });
    }
    const cycle = cycleRes.rows[0];
    
    const sheetRes = await query('SELECT * FROM goal_sheets WHERE employee_id = $1 AND cycle_id = $2', [employee_id, cycle.id]);
    if (sheetRes.rows.length === 0) {
      return res.json({ sheet: null, goals: [], cycle });
    }
    const sheet = sheetRes.rows[0];
    
    const goalsRes = await query(`
      SELECT g.*, t.name as thrust_area_name, a.risk_level
      FROM goals g 
      JOIN thrust_areas t ON g.thrust_area_id = t.id 
      LEFT JOIN goal_achievements a ON g.id = a.goal_id AND a.quarter = $2
      WHERE g.goal_sheet_id = $1
      ORDER BY g.id ASC
    `, [sheet.id, cycle.phase]);
    
    res.json({ sheet, goals: goalsRes.rows, cycle });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// GET /api/manager/team
app.get('/api/manager/team', authMiddleware, async (req, res) => {
  if (req.user.role !== 'manager' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  try {
    const activeCycleRes = await query('SELECT * FROM goal_cycles WHERE is_active = true LIMIT 1');
    const activeCycleId = activeCycleRes.rows.length > 0 ? activeCycleRes.rows[0].id : null;

    const teamRes = await query(`
      SELECT u.id, u.name, u.email, 
             COALESCE(s.status, 'Not Started') as sheet_status,
             s.updated_at,
             s.id as sheet_id,
             (SELECT COUNT(*) FROM goals g WHERE g.goal_sheet_id = s.id) as goals_count
      FROM users u
      LEFT JOIN goal_sheets s ON u.id = s.employee_id AND s.cycle_id = $2
      WHERE u.manager_id = $1
    `, [req.user.id, activeCycleId]);

    res.json(teamRes.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// GET /api/manager/goalsheet/:employee_id
app.get('/api/manager/goalsheet/:employee_id', authMiddleware, async (req, res) => {
  const { employee_id } = req.params;
  try {
    const cycleRes = await query('SELECT * FROM goal_cycles WHERE is_active = true LIMIT 1');
    if (cycleRes.rows.length === 0) return res.status(404).json({ error: 'No active cycle' });
    const cycleId = cycleRes.rows[0].id;

    const sheetRes = await query('SELECT * FROM goal_sheets WHERE employee_id = $1 AND cycle_id = $2', [employee_id, cycleId]);
    if (sheetRes.rows.length === 0) return res.status(404).json({ error: 'Sheet not found' });
    const sheet = sheetRes.rows[0];

    const goalsRes = await query(`
      SELECT g.*, t.name as thrust_area_name 
      FROM goals g 
      JOIN thrust_areas t ON g.thrust_area_id = t.id 
      WHERE g.goal_sheet_id = $1
      ORDER BY g.id ASC
    `, [sheet.id]);

    const userRes = await query('SELECT name, email FROM users WHERE id = $1', [employee_id]);

    res.json({ sheet, goals: goalsRes.rows, employee: userRes.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// PUT /api/manager/approve/:sheet_id
app.put('/api/manager/approve/:sheet_id', authMiddleware, async (req, res) => {
  const { sheet_id } = req.params;
  const { goals } = req.body;
  try {
    await query('BEGIN');
    
    await query(`
      UPDATE goal_sheets 
      SET status = 'approved', approved_at = CURRENT_TIMESTAMP, approved_by = $1 
      WHERE id = $2
    `, [req.user.id, sheet_id]);

    if (goals && goals.length > 0) {
      for (const goal of goals) {
        await query(`
          UPDATE goals 
          SET target_value = $1, weightage = $2, updated_at = CURRENT_TIMESTAMP 
          WHERE id = $3 AND goal_sheet_id = $4
        `, [goal.target_value, goal.weightage, goal.id, sheet_id]);
      }
    }

    await query('COMMIT');
    res.json({ message: 'Goal sheet approved and locked successfully' });
  } catch (err) {
    await query('ROLLBACK');
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// PUT /api/manager/return/:sheet_id
app.put('/api/manager/return/:sheet_id', authMiddleware, async (req, res) => {
  const { sheet_id } = req.params;
  const { comment } = req.body;
  try {
    await query(`
      UPDATE goal_sheets 
      SET status = 'returned', return_comment = $1, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $2
    `, [comment, sheet_id]);

    res.json({ message: 'Goal sheet returned successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// POST /api/manager/shared-goals
app.post('/api/manager/shared-goals', authMiddleware, async (req, res) => {
  const { thrust_area_id, title, description, uom_type, target_value, weightage, employee_ids } = req.body;
  const manager_id = req.user.id;

  try {
    await query('BEGIN');
    
    const cycleRes = await query('SELECT * FROM goal_cycles WHERE is_active = true LIMIT 1');
    if (cycleRes.rows.length === 0) throw new Error('No active cycle');
    const cycleId = cycleRes.rows[0].id;

    // Get or create manager's goal sheet
    let managerSheetRes = await query('SELECT * FROM goal_sheets WHERE employee_id = $1 AND cycle_id = $2', [manager_id, cycleId]);
    let managerSheetId;
    if (managerSheetRes.rows.length === 0) {
      const newSheet = await query(
        "INSERT INTO goal_sheets (employee_id, cycle_id, status) VALUES ($1, $2, 'draft') RETURNING id",
        [manager_id, cycleId]
      );
      managerSheetId = newSheet.rows[0].id;
    } else {
      managerSheetId = managerSheetRes.rows[0].id;
    }

    // Create master goal
    const masterGoalRes = await query(
      `INSERT INTO goals (goal_sheet_id, thrust_area_id, title, description, uom_type, target_value, weightage, is_shared)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true) RETURNING id`,
      [managerSheetId, thrust_area_id, title, description, uom_type, target_value, weightage]
    );
    const masterGoalId = masterGoalRes.rows[0].id;

    // Distribute to employees
    for (const emp_id of employee_ids) {
      let empSheetRes = await query('SELECT * FROM goal_sheets WHERE employee_id = $1 AND cycle_id = $2', [emp_id, cycleId]);
      let empSheetId;
      if (empSheetRes.rows.length === 0) {
        const newEmpSheet = await query(
          "INSERT INTO goal_sheets (employee_id, cycle_id, status) VALUES ($1, $2, 'draft') RETURNING id",
          [emp_id, cycleId]
        );
        empSheetId = newEmpSheet.rows[0].id;
      } else {
        empSheetId = empSheetRes.rows[0].id;
      }

      await query(
        `INSERT INTO goals (goal_sheet_id, thrust_area_id, title, description, uom_type, target_value, weightage, is_shared, shared_from_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8)`,
        [empSheetId, thrust_area_id, title, description, uom_type, target_value, weightage, masterGoalId]
      );
    }

    await query('COMMIT');
    res.json({ message: 'Shared goal successfully pushed to employees.' });
  } catch (err) {
    await query('ROLLBACK');
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// POST /api/goals/:goal_id/achievement
app.post('/api/goals/:goal_id/achievement', authMiddleware, async (req, res) => {
  const { goal_id } = req.params;
  const { quarter, actual_value, status, progress_score } = req.body;
  
  try {
    await query('BEGIN');
    
    // Check if goal is a master shared goal
    const goalRes = await query('SELECT * FROM goals WHERE id = $1', [goal_id]);
    if (goalRes.rows.length === 0) throw new Error('Goal not found');
    const goal = goalRes.rows[0];

    // Upsert achievement for the master goal
    await query(`
      INSERT INTO goal_achievements (goal_id, quarter, planned_value, actual_value, status, progress_score)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (id) DO UPDATE SET actual_value = $4, status = $5, progress_score = $6, logged_at = CURRENT_TIMESTAMP
    `, [goal_id, quarter, goal.target_value, actual_value, status, progress_score]);

    // If it's a master goal, sync to all shared copies
    if (goal.is_shared && !goal.shared_from_id) {
      const childGoalsRes = await query('SELECT id FROM goals WHERE shared_from_id = $1', [goal_id]);
      for (const childGoal of childGoalsRes.rows) {
        await query(`
          INSERT INTO goal_achievements (goal_id, quarter, planned_value, actual_value, status, progress_score)
          VALUES ($1, $2, $3, $4, $5, $6)
          ON CONFLICT (id) DO UPDATE SET actual_value = $4, status = $5, progress_score = $6, logged_at = CURRENT_TIMESTAMP
        `, [childGoal.id, quarter, goal.target_value, actual_value, status, progress_score]);
      }
    }

    await query('COMMIT');
    res.json({ message: 'Achievement logged and synced successfully' });
  } catch (err) {
    await query('ROLLBACK');
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// --- CHECKIN ENDPOINTS ---
query('ALTER TABLE goal_achievements ADD COLUMN IF NOT EXISTS risk_level VARCHAR(20) DEFAULT \'green\'').catch(() => {});
query('ALTER TABLE goal_achievements ADD COLUMN IF NOT EXISTS risk_reason TEXT DEFAULT \'\'').catch(() => {});
query('ALTER TABLE checkin_comments ADD COLUMN IF NOT EXISTS ai_summary JSONB').catch(() => {});

app.post('/api/admin/toggle-phase', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const { phase } = req.body;
  try {
    await query('UPDATE goal_cycles SET phase = $1 WHERE is_active = true', [phase]);
    res.json({ message: `Phase updated to ${phase}` });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

app.get('/api/checkin/:sheet_id', authMiddleware, async (req, res) => {
  const { sheet_id } = req.params;
  const { quarter } = req.query;
  try {
    const goalsRes = await query(`
      SELECT g.*, a.actual_value, a.status as achievement_status, a.progress_score
      FROM goals g
      LEFT JOIN goal_achievements a ON g.id = a.goal_id AND a.quarter = $2
      WHERE g.goal_sheet_id = $1
      ORDER BY g.id ASC
    `, [sheet_id, quarter]);
    res.json(goalsRes.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

app.post('/api/checkin/save', authMiddleware, async (req, res) => {
  const { sheet_id, quarter, achievements } = req.body;
  
  const computeRisk = (goal, actual, status) => {
    let riskLevel = 'green';
    let reason = 'On track';
    
    if (goal.uom_type === 'zero') {
      if (Number(actual) > 0) return { level: 'red', reason: 'Zero-based goal has non-zero actual' };
      return { level: 'green', reason: 'On track' };
    }
    if (goal.uom_type === 'timeline') {
      const targetDate = new Date(goal.target_value);
      if (new Date() > targetDate && status !== 'completed') return { level: 'red', reason: 'Deadline passed and not completed' };
      return { level: 'green', reason: 'On track' };
    }

    const expectedPcts = { 'q1': 0.25, 'q2': 0.50, 'q3': 0.75, 'q4': 1.0 };
    const expectedPct = expectedPcts[quarter] || 1.0;
    const target = Number(goal.target_value);
    const act = Number(actual);
    let pace_ratio = 1.0;

    if (goal.uom_type === 'min') {
      const expectedActual = target * expectedPct;
      pace_ratio = expectedActual === 0 ? 1 : act / expectedActual;
    } else if (goal.uom_type === 'max') {
      const expectedActual = target * expectedPct;
      pace_ratio = act === 0 ? 1 : expectedActual / act;
    }

    if (pace_ratio < 0.5) { riskLevel = 'red'; reason = `Pace is critical (Ratio: ${pace_ratio.toFixed(2)})`; }
    else if (pace_ratio <= 0.8) { riskLevel = 'amber'; reason = `Pace is slow (Ratio: ${pace_ratio.toFixed(2)})`; }

    return { level: riskLevel, reason };
  };

  try {
    await query('BEGIN');
    for (const ach of achievements) {
      const { goal_id, planned_value, actual_value, status, progress_score } = ach;
      
      const goalRes = await query('SELECT * FROM goals WHERE id = $1', [goal_id]);
      if (goalRes.rows.length === 0) continue;
      const goal = goalRes.rows[0];
      
      const risk = computeRisk(goal, actual_value, status);

      await query('DELETE FROM goal_achievements WHERE goal_id = $1 AND quarter = $2', [goal_id, quarter]);
      await query(`
        INSERT INTO goal_achievements (goal_id, quarter, planned_value, actual_value, status, progress_score, risk_level, risk_reason)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [goal_id, quarter, planned_value, actual_value, status, progress_score, risk.level, risk.reason]);

      if (goal.is_shared && !goal.shared_from_id) {
         const childGoalsRes = await query('SELECT id FROM goals WHERE shared_from_id = $1', [goal_id]);
         for (const child of childGoalsRes.rows) {
           await query('DELETE FROM goal_achievements WHERE goal_id = $1 AND quarter = $2', [child.id, quarter]);
           await query(`
             INSERT INTO goal_achievements (goal_id, quarter, planned_value, actual_value, status, progress_score, risk_level, risk_reason)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           `, [child.id, quarter, planned_value, actual_value, status, progress_score, risk.level, risk.reason]);
         }
      }
    }
    await query('COMMIT');
    res.json({ message: 'Check-in saved successfully' });
  } catch(err) {
    await query('ROLLBACK');
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

app.get('/api/manager/checkin/:employee_id', authMiddleware, async (req, res) => {
  const { employee_id } = req.params;
  const { quarter } = req.query;
  try {
    const cycleRes = await query('SELECT * FROM goal_cycles WHERE is_active = true LIMIT 1');
    const cycleId = cycleRes.rows[0].id;

    const sheetRes = await query('SELECT * FROM goal_sheets WHERE employee_id = $1 AND cycle_id = $2', [employee_id, cycleId]);
    if (sheetRes.rows.length === 0) return res.status(404).json({ error: 'Sheet not found' });
    const sheet = sheetRes.rows[0];

    const goalsRes = await query(`
      SELECT g.*, a.actual_value, a.status as achievement_status, a.progress_score
      FROM goals g
      LEFT JOIN goal_achievements a ON g.id = a.goal_id AND a.quarter = $2
      WHERE g.goal_sheet_id = $1
      ORDER BY g.id ASC
    `, [sheet.id, quarter]);

    const commentRes = await query(`
      SELECT raw_comment, ai_summary FROM checkin_comments 
      WHERE goal_sheet_id = $1 AND quarter = $2
    `, [sheet.id, quarter]);
    
    const userRes = await query('SELECT name, email FROM users WHERE id = $1', [employee_id]);

    res.json({
      employee: userRes.rows[0],
      goals: goalsRes.rows,
      comment: commentRes.rows.length > 0 ? commentRes.rows[0].raw_comment : '',
      ai_summary: commentRes.rows.length > 0 ? commentRes.rows[0].ai_summary : null
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

app.post('/api/manager/checkin/comment', authMiddleware, async (req, res) => {
  const { employee_id, quarter, comment, ai_summary } = req.body;
  try {
    const cycleRes = await query('SELECT * FROM goal_cycles WHERE is_active = true LIMIT 1');
    const sheetRes = await query('SELECT id FROM goal_sheets WHERE employee_id = $1 AND cycle_id = $2', [employee_id, cycleRes.rows[0].id]);
    const sheetId = sheetRes.rows[0].id;

    await query('DELETE FROM checkin_comments WHERE goal_sheet_id = $1 AND quarter = $2', [sheetId, quarter]);
    await query(`
      INSERT INTO checkin_comments (goal_sheet_id, manager_id, quarter, raw_comment, ai_summary)
      VALUES ($1, $2, $3, $4, $5)
    `, [sheetId, req.user.id, quarter, comment, ai_summary ? JSON.stringify(ai_summary) : null]);

    res.json({ message: 'Comment saved' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

app.get('/api/manager/risks', authMiddleware, async (req, res) => {
  if (req.user.role !== 'manager' && req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const cycleRes = await query('SELECT phase FROM goal_cycles WHERE is_active = true LIMIT 1');
    const quarter = cycleRes.rows[0]?.phase;
    
    // Total tracks for summary
    const allRes = await query(`
      SELECT a.risk_level
      FROM goal_achievements a
      JOIN goals g ON a.goal_id = g.id
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users u ON s.employee_id = u.id
      WHERE u.manager_id = $1 AND a.quarter = $2
    `, [req.user.id, quarter]);
    
    const summary = { red: 0, amber: 0, green: 0 };
    allRes.rows.forEach(r => { if(summary[r.risk_level] !== undefined) summary[r.risk_level]++; });

    const risksRes = await query(`
      SELECT a.risk_level, a.risk_reason, a.quarter, a.actual_value, g.target_value, g.uom_type, g.title, u.name as employee_name, s.employee_id
      FROM goal_achievements a
      JOIN goals g ON a.goal_id = g.id
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users u ON s.employee_id = u.id
      WHERE u.manager_id = $1 AND a.risk_level IN ('red', 'amber') AND a.quarter = $2
      ORDER BY a.risk_level DESC
    `, [req.user.id, quarter]);

    res.json({ summary, risks: risksRes.rows });
  } catch(err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// --- ADMIN ENDPOINTS ---

query('ALTER TABLE goals ADD COLUMN IF NOT EXISTS is_unlocked_by_admin BOOLEAN DEFAULT false').catch(() => {});

app.get('/api/admin/summary', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const cycleRes = await query('SELECT id, phase FROM goal_cycles WHERE is_active = true LIMIT 1');
    const cycle = cycleRes.rows[0];
    
    const empRes = await query("SELECT COUNT(*) FROM users WHERE role = 'employee'");
    const submittedRes = await query("SELECT COUNT(*) FROM goal_sheets WHERE cycle_id = $1 AND status IN ('submitted', 'approved', 'returned')", [cycle.id]);
    const approvedRes = await query("SELECT COUNT(*) FROM goal_sheets WHERE cycle_id = $1 AND status = 'approved'", [cycle.id]);
    
    let checkins = 0;
    if (cycle && cycle.phase !== 'goal_setting') {
      const achRes = await query("SELECT COUNT(DISTINCT goal_id) FROM goal_achievements WHERE quarter = $1", [cycle.phase]);
      checkins = achRes.rows[0].count;
    }

    res.json({
      totalEmployees: parseInt(empRes.rows[0].count),
      goalsSubmitted: parseInt(submittedRes.rows[0].count),
      goalsApproved: parseInt(approvedRes.rows[0].count),
      checkinsCompleted: parseInt(checkins)
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.get('/api/admin/cycles', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const result = await query('SELECT * FROM goal_cycles ORDER BY start_date DESC');
  res.json(result.rows);
});

app.post('/api/admin/cycles', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const { name, phase, start_date, end_date } = req.body;
  try {
    await query(`INSERT INTO goal_cycles (name, phase, start_date, end_date, is_active) VALUES ($1, $2, $3, $4, false)`, [name, phase, start_date, end_date]);
    res.json({ message: 'Cycle created' });
  } catch (err) { res.status(500).send('Server Error'); }
});

app.put('/api/admin/cycles/:id/active', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const { id } = req.params;
  try {
    await query('BEGIN');
    await query('UPDATE goal_cycles SET is_active = false');
    await query('UPDATE goal_cycles SET is_active = true WHERE id = $1', [id]);
    await query('COMMIT');
    res.json({ message: 'Active cycle updated' });
  } catch (err) {
    await query('ROLLBACK');
    res.status(500).send('Server Error');
  }
});

app.get('/api/admin/users', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const result = await query(`
    SELECT u.*, m.name as manager_name 
    FROM users u LEFT JOIN users m ON u.manager_id = m.id
    ORDER BY u.id ASC
  `);
  res.json(result.rows);
});

app.post('/api/admin/users', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const { name, email, password, role, manager_id } = req.body;
  const bcrypt = require('bcryptjs');
  try {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);
    await query(`INSERT INTO users (name, email, password_hash, role, manager_id) VALUES ($1, $2, $3, $4, $5)`, [name, email, hash, role, manager_id || null]);
    res.json({ message: 'User added' });
  } catch (err) { res.status(500).send('Server Error'); }
});

app.put('/api/admin/users/:id', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const { role, manager_id } = req.body;
  try {
    await query(`UPDATE users SET role = $1, manager_id = $2 WHERE id = $3`, [role, manager_id || null, req.params.id]);
    res.json({ message: 'User updated' });
  } catch (err) { res.status(500).send('Server Error'); }
});

app.get('/api/admin/goals/search', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const { q } = req.query;
  try {
    const result = await query(`
      SELECT g.*, u.name as employee_name, s.status as sheet_status
      FROM goals g
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users u ON s.employee_id = u.id
      WHERE (u.name ILIKE $1 OR g.title ILIKE $1) AND s.status = 'approved'
      LIMIT 20
    `, [`%${q}%`]);
    res.json(result.rows);
  } catch (err) { res.status(500).send('Server Error'); }
});

app.post('/api/admin/goals/:id/unlock', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    await query('BEGIN');
    const goalRes = await query(`SELECT g.*, s.employee_id FROM goals g JOIN goal_sheets s ON g.goal_sheet_id = s.id WHERE g.id = $1`, [req.params.id]);
    if (goalRes.rows.length === 0) throw new Error('Not found');
    const goal = goalRes.rows[0];

    await query(`UPDATE goals SET is_unlocked_by_admin = true WHERE id = $1`, [goal.id]);
    await query(`INSERT INTO audit_logs (goal_sheet_id, goal_id, changed_by, change_type, old_value, new_value)
                 VALUES ($1, $2, $3, 'admin_unlock', 'locked', 'unlocked')`, 
                 [goal.goal_sheet_id, goal.id, req.user.id]);
    await query('COMMIT');
    res.json({ message: 'Goal unlocked' });
  } catch (err) {
    await query('ROLLBACK');
    res.status(500).send('Server Error');
  }
});

app.get('/api/admin/audit', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const { employee_name } = req.query;
  let q = `
    SELECT a.*, u.name as changed_by_name, e.name as employee_name, g.title as goal_title
    FROM audit_logs a
    LEFT JOIN users u ON a.changed_by = u.id
    LEFT JOIN goals g ON a.goal_id = g.id
    LEFT JOIN goal_sheets s ON a.goal_sheet_id = s.id
    LEFT JOIN users e ON s.employee_id = e.id
  `;
  const args = [];
  if (employee_name) {
    q += ` WHERE e.name ILIKE $1`;
    args.push(`%${employee_name}%`);
  }
  q += ` ORDER BY a.created_at DESC LIMIT 50`;
  try {
    const result = await query(q, args);
    res.json(result.rows);
  } catch (err) { res.status(500).send('Server Error'); }
});

app.get('/api/admin/export', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const q = `
      SELECT e.name as employee_name, e.email as employee_email, g.title, g.uom_type, g.target_value,
             (SELECT actual_value FROM goal_achievements WHERE goal_id = g.id AND quarter = 'q1') as q1_actual,
             (SELECT actual_value FROM goal_achievements WHERE goal_id = g.id AND quarter = 'q2') as q2_actual,
             (SELECT actual_value FROM goal_achievements WHERE goal_id = g.id AND quarter = 'q3') as q3_actual,
             (SELECT actual_value FROM goal_achievements WHERE goal_id = g.id AND quarter = 'q4') as q4_actual,
             (SELECT SUM(progress_score * weightage / 100) FROM goal_achievements WHERE goal_id = g.id) as final_score
      FROM goals g
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users e ON s.employee_id = e.id
      WHERE s.status = 'approved'
      ORDER BY e.name ASC
    `;
    const result = await query(q);
    res.json(result.rows);
  } catch (err) { res.status(500).send('Server Error'); }
});

app.get('/api/admin/export-summaries', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const q = `
      SELECT e.name as employee_name, m.name as manager_name, c.quarter, c.raw_comment, c.ai_summary
      FROM checkin_comments c
      JOIN goal_sheets s ON c.goal_sheet_id = s.id
      JOIN users e ON s.employee_id = e.id
      JOIN users m ON c.manager_id = m.id
      ORDER BY c.quarter DESC, e.name ASC
    `;
    const result = await query(q);
    res.json(result.rows);
  } catch (err) { res.status(500).send('Server Error'); }
});

// --- AI COACH ENDPOINT ---
const aiCache = new Map();

app.post('/api/ai/goal-coach', authMiddleware, async (req, res) => {
  const { title, description, uom_type, target } = req.body;
  if (!title || !description) return res.status(400).json({ error: 'Missing title or description' });

  const cacheKey = `${title}|${description}|${uom_type}|${target}`;
  if (aiCache.has(cacheKey)) {
    return res.json(aiCache.get(cacheKey));
  }

  try {
    const prompt = `You are a goal quality coach for a corporate performance management system. When given a goal title, description, UoM type, and target, you evaluate it against the SMART framework and return JSON only. Score each dimension 1-5. Identify specific issues. Write one improved version of the goal. Return ONLY valid JSON with keys: scores (object with specific, measurable, achievable, relevant, time_bound as integers 1-5), overall (integer 1-5), issues (array of strings), suggestion (string). No markdown, no explanation, just JSON.

Goal Title: ${title}
Goal Description: ${description}
UoM Type: ${uom_type || 'none'}
Target: ${target || 'none'}`;

    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not set');
    }

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { response_mime_type: "application/json" }
      })
    });

    if (!response.ok) throw new Error('AI API request failed');
    const data = await response.json();
    
    if (!data.candidates || data.candidates.length === 0) throw new Error('No AI response');
    const textRes = data.candidates[0].content.parts[0].text;
    const result = JSON.parse(textRes);
    
    aiCache.set(cacheKey, result);
    res.json(result);
  } catch (err) {
    console.error('AI Coach Error:', err.message);
    res.status(500).json({ error: 'AI coaching failed' });
  }
});

app.post('/api/ai/summarize-checkin', authMiddleware, async (req, res) => {
  const { comment } = req.body;
  if (!comment) return res.status(400).json({ error: 'Missing comment' });

  try {
    const prompt = `You are an HR assistant processing a manager's quarterly check-in note for an employee performance review system. Extract and structure the key information into three categories. Return ONLY valid JSON with exactly these keys: wins (array of short strings — positive achievements this quarter), blockers (array of short strings — problems or obstacles identified), next_steps (array of short strings — agreed actions going forward). If a category has nothing, return an empty array. No markdown, no explanation, just JSON.

Manager's Check-in Note:
${comment}`;

    if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set');

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { response_mime_type: "application/json" }
      })
    });

    if (!response.ok) throw new Error('AI API request failed');
    const data = await response.json();
    
    if (!data.candidates || data.candidates.length === 0) throw new Error('No AI response');
    const textRes = data.candidates[0].content.parts[0].text;
    res.json(JSON.parse(textRes));
  } catch (err) {
    console.error('AI Summarize Error:', err.message);
    res.status(500).json({ error: 'AI summarization failed' });
  }
});

// --- ESCALATIONS ENDPOINTS ---
query(`
  CREATE TABLE IF NOT EXISTS escalations (
    id SERIAL PRIMARY KEY,
    employee_id INT REFERENCES users(id),
    manager_id INT REFERENCES users(id),
    rule_triggered VARCHAR(255),
    triggered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notified_chain JSONB DEFAULT '[]',
    is_resolved BOOLEAN DEFAULT false
  )
`).catch(() => {});

app.post('/api/admin/run-escalations', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const cycleRes = await query('SELECT * FROM goal_cycles WHERE is_active = true LIMIT 1');
    if (cycleRes.rows.length === 0) return res.json({ message: 'No active cycle' });
    const cycle = cycleRes.rows[0];

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_FROM || 'test@example.com',
        pass: process.env.EMAIL_PASSWORD || 'password'
      }
    });

    const sendMail = async (to, subject, text) => {
      if (!process.env.EMAIL_FROM) {
        console.log(`[Mock Email] To: ${to} | Subject: ${subject}`);
        return;
      }
      try {
        await transporter.sendMail({
          from: `"Goal Portal" <${process.env.EMAIL_FROM}>`,
          to, subject, html: `<div style="font-family:sans-serif;padding:20px;"><h2>Goal Intelligence Portal</h2><p>${text}</p><br/><a href="http://localhost:3000" style="padding:10px 20px;background:#4f46e5;color:white;text-decoration:none;border-radius:5px;">Go to Portal</a></div>`
        });
      } catch (err) { console.error('Email failed to send', err); }
    };

    const recordEscalation = async (empId, mgrId, rule, notifyTarget) => {
      let esc = await query('SELECT * FROM escalations WHERE employee_id = $1 AND rule_triggered = $2 AND is_resolved = false', [empId, rule]);
      if (esc.rows.length === 0) {
        esc = await query('INSERT INTO escalations (employee_id, manager_id, rule_triggered, notified_chain) VALUES ($1, $2, $3, $4) RETURNING *', [empId, mgrId, rule, JSON.stringify([notifyTarget])]);
      } else {
        const chain = esc.rows[0].notified_chain || [];
        if (!chain.includes(notifyTarget)) {
          chain.push(notifyTarget);
          await query('UPDATE escalations SET notified_chain = $1 WHERE id = $2', [JSON.stringify(chain), esc.rows[0].id]);
        }
      }
    };

    const rule1Res = await query(`
      SELECT u.id as emp_id, u.email as emp_email, u.manager_id, m.email as mgr_email,
      EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - $2::timestamp))/86400 as days_since
      FROM users u LEFT JOIN users m ON u.manager_id = m.id
      WHERE u.role = 'employee' AND NOT EXISTS (
        SELECT 1 FROM goal_sheets s WHERE s.employee_id = u.id AND s.cycle_id = $1 AND s.status != 'draft'
      )
    `, [cycle.id, cycle.start_date]);
    
    for (const r of rule1Res.rows) {
      const days = r.days_since;
      if (days > 10) {
        await sendMail('admin@company.com', 'Escalation: Goal Not Submitted', `Employee ${r.emp_email} has not submitted goals for 10+ days.`);
        await recordEscalation(r.emp_id, r.manager_id, 'Rule 1: Goal Not Submitted', 'Admin');
      } else if (days > 8) {
        await sendMail(r.mgr_email, 'Action Required: Team Goal Not Submitted', `Your direct report ${r.emp_email} has not submitted goals.`);
        await recordEscalation(r.emp_id, r.manager_id, 'Rule 1: Goal Not Submitted', 'Manager');
      } else if (days > 5) {
        await sendMail(r.emp_email, 'Reminder: Submit Your Goals', `Please submit your goal sheet for ${cycle.name}.`);
        await recordEscalation(r.emp_id, r.manager_id, 'Rule 1: Goal Not Submitted', 'Employee');
      }
    }

    const rule2Res = await query(`
      SELECT s.id as sheet_id, u.id as emp_id, u.email as emp_email, u.manager_id, m.email as mgr_email,
      EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - s.submitted_at))/86400 as days_pending
      FROM goal_sheets s JOIN users u ON s.employee_id = u.id LEFT JOIN users m ON u.manager_id = m.id
      WHERE s.cycle_id = $1 AND s.status = 'submitted'
    `, [cycle.id]);

    for (const r of rule2Res.rows) {
      const days = r.days_pending;
      if (days > 5) {
        await sendMail('admin@company.com', 'Escalation: Approval Pending', `Manager ${r.mgr_email} has not approved ${r.emp_email}'s goals for 5+ days.`);
        await recordEscalation(r.emp_id, r.manager_id, 'Rule 2: Approval Pending', 'Admin');
      } else if (days > 3) {
        await sendMail(r.mgr_email, 'Reminder: Approve Goals', `You have pending goals to approve for ${r.emp_email}.`);
        await recordEscalation(r.emp_id, r.manager_id, 'Rule 2: Approval Pending', 'Manager');
      }
    }

    if (cycle.phase !== 'goal_setting') {
      const rule3Res = await query(`
        SELECT u.id as emp_id, u.email as emp_email, u.manager_id, m.email as mgr_email
        FROM users u LEFT JOIN users m ON u.manager_id = m.id
        WHERE u.role = 'employee' AND NOT EXISTS (
          SELECT 1 FROM goal_achievements a JOIN goals g ON a.goal_id = g.id JOIN goal_sheets s ON g.goal_sheet_id = s.id
          WHERE s.employee_id = u.id AND s.cycle_id = $1 AND a.quarter = $2
        )
      `, [cycle.id, cycle.phase]);
      
      for (const r of rule3Res.rows) {
        await sendMail(r.emp_email, 'Reminder: Quarterly Check-in Due', `Please complete your check-in for ${cycle.phase}.`);
        await sendMail(r.mgr_email, 'FYI: Missing Check-in', `Employee ${r.emp_email} has not completed their check-in.`);
        await recordEscalation(r.emp_id, r.manager_id, 'Rule 3: Check-in Missing', 'Employee & Manager');
      }
    }

    res.json({ message: 'Escalations processed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Escalation failed' });
  }
});

app.get('/api/admin/escalations', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const result = await query(`
      SELECT e.*, u.name as employee_name, m.name as manager_name 
      FROM escalations e
      JOIN users u ON e.employee_id = u.id
      LEFT JOIN users m ON e.manager_id = m.id
      ORDER BY e.triggered_at DESC
    `);
    res.json(result.rows);
  } catch (err) { res.status(500).send('Server Error'); }
});

app.put('/api/admin/escalations/:id/resolve', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    await query('UPDATE escalations SET is_resolved = true WHERE id = $1', [req.params.id]);
    res.json({ message: 'Resolved' });
  } catch (err) { res.status(500).send('Server Error'); }
});

// --- ANALYTICS MODULE ---
app.get('/api/analytics', authMiddleware, async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const managerId = req.user.id;
  const isManager = req.user.role === 'manager';
  
  if (!isAdmin && !isManager) return res.status(403).json({ error: 'Unauthorized' });

  await query("ALTER TABLE users ADD COLUMN IF NOT EXISTS department VARCHAR(100) DEFAULT 'General'").catch(()=>{});

  try {
    const cycleRes = await query('SELECT * FROM goal_cycles WHERE is_active = true LIMIT 1');
    if (cycleRes.rows.length === 0) return res.json({ error: 'No active cycle' });
    const cycle = cycleRes.rows[0];

    const userFilter = isAdmin ? "1=1" : `u.manager_id = $1`;
    const params = isAdmin ? [] : [managerId];

    const qOverview = `
      SELECT 
        COUNT(DISTINCT g.id) as total_goals,
        AVG(COALESCE(a.progress_score, 0)) as avg_score,
        SUM(CASE WHEN a.risk_level IN ('red', 'amber') THEN 1 ELSE 0 END) as goals_at_risk
      FROM goals g
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users u ON s.employee_id = u.id
      LEFT JOIN goal_achievements a ON g.id = a.goal_id
      WHERE s.cycle_id = ${cycle.id} AND s.status = 'approved' AND ${userFilter}
    `;

    const activeQuarter = cycle.phase;
    const qCheckins = `
      SELECT COUNT(DISTINCT g.id) as total_goals,
             COUNT(DISTINCT a.id) as completed_checkins
      FROM goals g
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users u ON s.employee_id = u.id
      LEFT JOIN goal_achievements a ON g.id = a.goal_id AND a.quarter = '${activeQuarter}'
      WHERE s.cycle_id = ${cycle.id} AND s.status = 'approved' AND ${userFilter}
    `;
    
    const dimensionCol = isAdmin ? "u.department" : "u.name";
    const qHeatmap = `
      SELECT ${dimensionCol} as dimension,
             a.quarter,
             AVG(COALESCE(a.progress_score, 0)) as avg_score
      FROM goals g
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users u ON s.employee_id = u.id
      LEFT JOIN goal_achievements a ON g.id = a.goal_id
      WHERE s.cycle_id = ${cycle.id} AND s.status = 'approved' AND a.quarter IS NOT NULL AND ${userFilter}
      GROUP BY ${dimensionCol}, a.quarter
    `;

    const qThrust = `
      SELECT t.name as label, COUNT(g.id) as value
      FROM goals g
      JOIN thrust_areas t ON g.thrust_area_id = t.id
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users u ON s.employee_id = u.id
      WHERE s.cycle_id = ${cycle.id} AND s.status = 'approved' AND ${userFilter}
      GROUP BY t.name
    `;

    const qUom = `
      SELECT g.uom_type as label, COUNT(g.id) as value
      FROM goals g
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users u ON s.employee_id = u.id
      WHERE s.cycle_id = ${cycle.id} AND s.status = 'approved' AND ${userFilter}
      GROUP BY g.uom_type
    `;

    let mgrEffectiveness = [];
    if (isAdmin) {
      const qMgr = `
        SELECT m.name as manager_name,
               COUNT(DISTINCT u.id) as team_size,
               AVG(EXTRACT(EPOCH FROM (s.approved_at - s.submitted_at))/86400) as avg_approval_days,
               AVG(COALESCE(a.progress_score, 0)) as avg_team_score
        FROM users m
        JOIN users u ON u.manager_id = m.id
        LEFT JOIN goal_sheets s ON s.employee_id = u.id AND s.cycle_id = ${cycle.id}
        LEFT JOIN goals g ON g.goal_sheet_id = s.id
        LEFT JOIN goal_achievements a ON g.id = a.goal_id
        WHERE m.role IN ('manager', 'admin')
        GROUP BY m.id, m.name
        ORDER BY avg_team_score DESC
      `;
      mgrEffectiveness = (await query(qMgr)).rows;
    }

    let empProgress = [];
    if (isManager) {
      const qEmp = `
        SELECT u.name as employee_name,
               (SELECT AVG(COALESCE(progress_score,0)) FROM goal_achievements a2 JOIN goals g2 ON a2.goal_id=g2.id JOIN goal_sheets s2 ON g2.goal_sheet_id=s2.id WHERE s2.employee_id=u.id AND a2.quarter='q1') as q1_score,
               (SELECT AVG(COALESCE(progress_score,0)) FROM goal_achievements a2 JOIN goals g2 ON a2.goal_id=g2.id JOIN goal_sheets s2 ON g2.goal_sheet_id=s2.id WHERE s2.employee_id=u.id AND a2.quarter='q2') as q2_score,
               (SELECT AVG(COALESCE(progress_score,0)) FROM goal_achievements a2 JOIN goals g2 ON a2.goal_id=g2.id JOIN goal_sheets s2 ON g2.goal_sheet_id=s2.id WHERE s2.employee_id=u.id AND a2.quarter='q3') as q3_score,
               (SELECT AVG(COALESCE(progress_score,0)) FROM goal_achievements a2 JOIN goals g2 ON a2.goal_id=g2.id JOIN goal_sheets s2 ON g2.goal_sheet_id=s2.id WHERE s2.employee_id=u.id AND a2.quarter='q4') as q4_score
        FROM users u
        WHERE u.manager_id = $1
      `;
      empProgress = (await query(qEmp, [managerId])).rows;
    }

    const [overRes, chkRes, heatRes, thrustRes, uomRes] = await Promise.all([
      query(qOverview, params),
      query(qCheckins, params),
      query(qHeatmap, params),
      query(qThrust, params),
      query(qUom, params)
    ]);

    const overview = overRes.rows[0] || {};
    const checkinStats = chkRes.rows[0] || {};
    const completionPct = checkinStats.total_goals > 0 ? (checkinStats.completed_checkins / checkinStats.total_goals) * 100 : 0;

    res.json({
      overview: {
        totalGoals: overview.total_goals || 0,
        avgScore: (overview.avg_score || 0) * 100,
        goalsAtRisk: overview.goals_at_risk || 0,
        checkinPct: completionPct
      },
      heatmap: heatRes.rows,
      goalDistribution: {
        thrust: thrustRes.rows,
        uom: uomRes.rows
      },
      managerEffectiveness: mgrEffectiveness,
      employeeProgress: empProgress,
      dimension: isAdmin ? 'Department' : 'Employee'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load analytics' });
  }
});

// --- COMPLETION DASHBOARD & EXPORTS ---
const sendCsv = (res, filename, data) => {
  if (data.length === 0) return res.status(404).send('No data available to export');
  const headers = Object.keys(data[0]);
  const rows = data.map(row => 
    headers.map(h => {
      const val = row[h];
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    }).join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
};

app.get('/api/admin/completion-status', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  const quarter = req.query.quarter || 'q1';
  try {
    const cycleRes = await query('SELECT id FROM goal_cycles WHERE is_active = true LIMIT 1');
    if (cycleRes.rows.length === 0) return res.json([]);
    const cycleId = cycleRes.rows[0].id;

    const result = await query(`
      SELECT u.id as employee_id, u.name as employee_name, u.department, 
             m.name as manager_name,
             (SELECT COUNT(*) FROM goals g JOIN goal_sheets s ON g.goal_sheet_id=s.id WHERE s.employee_id=u.id AND s.cycle_id=$1 AND s.status='approved') as goals_submitted,
             (SELECT COUNT(*) FROM goal_achievements a JOIN goals g ON a.goal_id=g.id JOIN goal_sheets s ON g.goal_sheet_id=s.id WHERE s.employee_id=u.id AND s.cycle_id=$1 AND s.status='approved' AND a.quarter=$2) as checkins_completed,
             (SELECT MAX(a.updated_at) FROM goal_achievements a JOIN goals g ON a.goal_id=g.id JOIN goal_sheets s ON g.goal_sheet_id=s.id WHERE s.employee_id=u.id AND s.cycle_id=$1 AND s.status='approved' AND a.quarter=$2) as last_activity
      FROM users u
      LEFT JOIN users m ON u.manager_id = m.id
      WHERE u.role = 'employee'
    `, [cycleId, quarter]);
    
    const data = result.rows.map(r => {
      let status = 'Not Started';
      if (Number(r.goals_submitted) === 0) status = 'No Goals';
      else if (Number(r.checkins_completed) === 0) status = 'Not Started';
      else if (Number(r.checkins_completed) >= Number(r.goals_submitted)) status = 'Completed';
      else status = 'Pending';
      return { ...r, status };
    });
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch completion status' });
  }
});

app.get('/api/admin/exports/achievements', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const cycleRes = await query('SELECT id FROM goal_cycles WHERE is_active = true LIMIT 1');
    if (cycleRes.rows.length === 0) return res.status(404).send('No active cycle');
    const cycleId = cycleRes.rows[0].id;

    const result = await query(`
      SELECT 
        u.id as "Employee ID", u.name as "Employee Name", u.department as "Department", m.name as "Manager",
        g.title as "Goal Title", t.name as "Thrust Area", g.uom_type as "UoM Type", g.target_value as "Annual Target",
        (g.target_value * 0.25) as "Q1 Planned", q1.actual_value as "Q1 Actual", q1.progress_score as "Q1 Score",
        (g.target_value * 0.50) as "Q2 Planned", q2.actual_value as "Q2 Actual", q2.progress_score as "Q2 Score",
        (g.target_value * 0.75) as "Q3 Planned", q3.actual_value as "Q3 Actual", q3.progress_score as "Q3 Score",
        g.target_value as "Q4 Planned", q4.actual_value as "Q4 Actual", q4.progress_score as "Q4 Score",
        COALESCE(q4.progress_score, q3.progress_score, q2.progress_score, q1.progress_score, 0) as "Final Score"
      FROM goals g
      JOIN goal_sheets s ON g.goal_sheet_id = s.id
      JOIN users u ON s.employee_id = u.id
      LEFT JOIN users m ON u.manager_id = m.id
      LEFT JOIN thrust_areas t ON g.thrust_area_id = t.id
      LEFT JOIN goal_achievements q1 ON g.id = q1.goal_id AND q1.quarter = 'q1'
      LEFT JOIN goal_achievements q2 ON g.id = q2.goal_id AND q2.quarter = 'q2'
      LEFT JOIN goal_achievements q3 ON g.id = q3.goal_id AND q3.quarter = 'q3'
      LEFT JOIN goal_achievements q4 ON g.id = q4.goal_id AND q4.quarter = 'q4'
      WHERE s.cycle_id = $1 AND s.status = 'approved'
    `, [cycleId]);
    sendCsv(res, 'achievement_report.csv', result.rows);
  } catch (err) { res.status(500).send('Error generating export'); }
});

app.get('/api/admin/exports/checkin-summaries', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const cycleRes = await query('SELECT id FROM goal_cycles WHERE is_active = true LIMIT 1');
    if (cycleRes.rows.length === 0) return res.status(404).send('No active cycle');
    const cycleId = cycleRes.rows[0].id;

    const result = await query(`
      SELECT 
        u.name as "Employee Name", m.name as "Manager", c.quarter as "Quarter",
        (SELECT COUNT(*) FROM goals g JOIN goal_sheets s ON g.goal_sheet_id=s.id WHERE s.employee_id=u.id AND s.cycle_id=$1 AND s.status='approved') as "Goal Count",
        'Yes' as "Check-in Completed", 
        SUBSTRING(c.comment, 1, 100) as "Manager Comment",
        COALESCE((c.ai_summary->>'wins'), '') as "AI Wins Summary",
        COALESCE((c.ai_summary->>'blockers'), '') as "AI Blockers Summary"
      FROM checkin_comments c
      JOIN users u ON c.employee_id = u.id
      LEFT JOIN users m ON u.manager_id = m.id
      WHERE (SELECT COUNT(*) FROM goal_sheets s WHERE s.employee_id=u.id AND s.cycle_id=$1) > 0
    `, [cycleId]);
    const rows = result.rows.map(r => ({
      ...r,
      "AI Wins Summary": String(r["AI Wins Summary"]).replace(/[\[\]"]/g, ''),
      "AI Blockers Summary": String(r["AI Blockers Summary"]).replace(/[\[\]"]/g, '')
    }));
    sendCsv(res, 'checkin_summaries.csv', rows);
  } catch (err) { res.status(500).send('Error generating export'); }
});

app.get('/api/admin/exports/audit', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Unauthorized' });
  try {
    const result = await query(`
      SELECT 
        a.created_at as "Timestamp",
        cb.name as "Changed By",
        u.name as "Employee Affected",
        g.title as "Goal Title",
        a.change_type as "Change Type",
        a.old_value as "Old Value",
        a.new_value as "New Value"
      FROM audit_logs a
      LEFT JOIN users cb ON a.changed_by = cb.id
      LEFT JOIN goal_sheets s ON a.goal_sheet_id = s.id
      LEFT JOIN users u ON s.employee_id = u.id
      LEFT JOIN goals g ON a.goal_id = g.id
      ORDER BY a.created_at DESC
    `);
    sendCsv(res, 'audit_trail.csv', result.rows);
  } catch (err) { res.status(500).send('Error generating export'); }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
