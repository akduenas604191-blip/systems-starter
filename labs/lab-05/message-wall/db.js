// DATABASE layer: SQLite, using the SQLite built into Node.js (no extra install).
// The data lives in the file messages.db next to this file, so it survives restarts.
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'messages.db'));

// Create the table the first time the app runs.
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    content    TEXT    NOT NULL,
    created_at TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

// "?" placeholders keep user text as data, never as SQL (prevents SQL injection).
const insertStmt = db.prepare('INSERT INTO messages (content) VALUES (?)');
const selectOneStmt = db.prepare('SELECT id, content, created_at FROM messages WHERE id = ?');
const selectAllStmt = db.prepare(
  'SELECT id, content, created_at FROM messages ORDER BY created_at DESC, id DESC'
);

function addMessage(content) {
  const result = insertStmt.run(content);
  return selectOneStmt.get(result.lastInsertRowid);
}

function getAllMessages() {
  return selectAllStmt.all();
}

module.exports = { addMessage, getAllMessages };
