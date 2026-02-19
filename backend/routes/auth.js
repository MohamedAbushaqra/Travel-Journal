const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');

const isProduction = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (isProduction ? null : 'dev-jwt-secret');
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';
const DUMMY_PASSWORD_HASH = '$2b$10$C6UzMDM.H6dfI/f/IKcEe.6u4mA6fN9Wf9eKJeNEqXWiwxupCSvJm'; // constant-time fallback
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required in production');
}

router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Invalid credentials' });
  }
  if (username.length > 128 || password.length > 256) {
    return res.status(400).json({ error: 'Invalid credentials' });
  }

  db.get('SELECT * FROM admin WHERE username = ?', [username], (err, admin) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    const hashToCompare = admin?.password || DUMMY_PASSWORD_HASH;
    bcrypt.compare(password, hashToCompare, (err, isMatch) => {
      if (err || !isMatch) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      if (!admin) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, {
        expiresIn: JWT_EXPIRES_IN
      });

      res.json({ token, username: admin.username });
    });
  });
});

// Check user count and signup availability (max 1 user)
router.get('/check-users', (req, res) => {
  db.get('SELECT COUNT(*) as count FROM admin', (err, row) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    const userCount = row.count || 0;
    const maxUsers = 1;
    res.json({ 
      hasUsers: userCount > 0,
      userCount: userCount,
      maxUsers: maxUsers,
      canSignup: userCount < maxUsers
    });
  });
});

// Signup (allowed up to 1 user)
router.post('/signup', (req, res) => {
  const { username, password } = req.body;
  const MAX_USERS = 1;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Invalid credentials' });
  }
  if (username.length > 128 || password.length > 256) {
    return res.status(400).json({ error: 'Invalid credentials' });
  }
  if (username.length < 3) {
    return res.status(400).json({ error: 'Username must be at least 3 characters' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  // Check current user count
  db.get('SELECT COUNT(*) as count FROM admin', (err, row) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    const userCount = row.count || 0;
    
    if (userCount >= MAX_USERS) {
      return res.status(403).json({ error: `Maximum number of users (${MAX_USERS}) reached. Signup is no longer available.` });
    }

    // Check if username already exists
    db.get('SELECT * FROM admin WHERE username = ?', [username], (err, existing) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      if (existing) {
        return res.status(400).json({ error: 'Username already exists' });
      }

      // Create new user
      const hashedPassword = bcrypt.hashSync(password, 10);
      db.run('INSERT INTO admin (username, password) VALUES (?, ?)', [username, hashedPassword], function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Username already exists' });
          }
          return res.status(500).json({ error: 'Database error' });
        }

        const token = jwt.sign({ id: this.lastID, username }, JWT_SECRET, {
          expiresIn: JWT_EXPIRES_IN
        });

        res.status(201).json({ token, username });
      });
    });
  });
});

// Validate token (admin only)
router.get('/validate', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ valid: false, error: 'No token provided' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(401).json({ valid: false, error: 'Invalid or expired token' });
    }
    res.json({ valid: true, username: decoded.username });
  });
});

module.exports = router;

