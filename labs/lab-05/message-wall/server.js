// BACKEND: the web server.
// It serves the frontend files and offers two API routes that read/write the database.
const express = require('express');
const path = require('path');
const { addMessage, getAllMessages } = require('./db');

const app = express();
const PORT = process.env.PORT || 3001;
const MAX_LENGTH = 280;

// Read JSON request bodies (the frontend sends { "content": "..." }).
app.use(express.json());

// Send anything in public/ (index.html, style.css, app.js) to the browser as-is.
app.use(express.static(path.join(__dirname, 'public')));

// GET /messages -> 200 OK with every message, newest first.
app.get('/messages', (req, res) => {
  res.status(200).json(getAllMessages());
});

// POST /messages -> 201 Created with the saved message,
// or 400 Bad Request if the message is missing, empty, or too long.
app.post('/messages', (req, res) => {
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

  if (!content) {
    return res.status(400).json({ error: 'Message content is required.' });
  }
  if (content.length > MAX_LENGTH) {
    return res.status(400).json({ error: `Message must be ${MAX_LENGTH} characters or fewer.` });
  }

  const saved = addMessage(content);
  res.status(201).json(saved);
});

// Anything that goes wrong on the server -> 500 Internal Server Error.
// (Bad JSON from the client is the client's fault, so that one is a 400.)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`Message Wall running at http://localhost:${PORT}`);
});
