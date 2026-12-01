# Digital Message Wall

A small web app where anyone can post a short message and see everyone's messages.
Messages are saved in a database, so they are still there after a page refresh.

## The three layers

| Layer    | What it is                         | Where it lives            |
|----------|------------------------------------|---------------------------|
| Frontend | The page in the browser            | `public/`                 |
| Backend  | Node.js + Express web server       | `server.js`               |
| Database | SQLite, table `messages`           | `db.js` → `messages.db`   |

## Run it

Needs Node.js 22.13 or newer (it uses Node's built-in SQLite).

```bash
npm install
npm start
```

Then open http://localhost:3001.

## API

| Method | Path        | Body                      | Success              | Errors |
|--------|-------------|---------------------------|----------------------|--------|
| GET    | `/messages` | none                      | `200` list of messages, newest first | `500` |
| POST   | `/messages` | `{ "content": "text" }`   | `201` the saved message | `400` empty, over 280 chars, or bad JSON; `500` |

## Database

```sql
CREATE TABLE messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  content    TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

The database file `messages.db` is created on first run and is not committed to Git.
