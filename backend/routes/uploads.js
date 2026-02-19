const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { authenticateToken } = require('../middleware/auth');

const dataDir = path.join(__dirname, '..', 'data');
const contentUploadsDir = path.join(dataDir, 'uploads', 'content');
if (!fs.existsSync(contentUploadsDir)) {
  fs.mkdirSync(contentUploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, contentUploadsDir),
  filename: (req, file, cb) => {
    const ext = (file.mimetype === 'image/png') ? '.png' : (file.mimetype === 'image/gif') ? '.gif' : (file.mimetype === 'image/webp') ? '.webp' : '.jpg';
    cb(null, `content-${Date.now()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only images (JPEG, PNG, GIF, WebP) are allowed'));
  }
});

// POST /api/uploads/content - upload image for entries/about me (admin only)
router.post('/content', authenticateToken, (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'File too large (max 5MB)' });
      return res.status(400).json({ error: err.message || 'Upload failed' });
    }
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const url = `/api/uploads/content/${req.file.filename}`;
    res.json({ url });
  });
});

module.exports = router;
