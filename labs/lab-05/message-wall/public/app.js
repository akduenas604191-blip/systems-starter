// FRONTEND logic: runs in the browser.
// It talks to the backend with two HTTP requests:
//   GET  /messages  -> get every saved message
//   POST /messages  -> save a new message

const form = document.getElementById('message-form');
const input = document.getElementById('message-input');
const button = form.querySelector('button');
const list = document.getElementById('message-list');
const empty = document.getElementById('empty');
const statusEl = document.getElementById('status');

function showStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle('error', isError);
}

// Draw the list of messages on the page.
function render(messages) {
  list.innerHTML = '';
  empty.hidden = messages.length > 0;

  for (const msg of messages) {
    const li = document.createElement('li');
    li.className = 'note';

    const text = document.createElement('p');
    // textContent (not innerHTML) shows the message as plain text,
    // so nobody can sneak HTML or scripts onto the page.
    text.textContent = msg.content;

    const time = document.createElement('time');
    // SQLite stores times in UTC like "2026-11-30 23:40:05"; turn that into local time.
    const when = new Date(msg.created_at.replace(' ', 'T') + 'Z');
    time.dateTime = when.toISOString();
    time.textContent = when.toLocaleString();

    li.append(text, time);
    list.append(li);
  }
}

// GET: ask the server for all messages.
async function loadMessages() {
  try {
    const res = await fetch('/messages');
    if (!res.ok) throw new Error(`Server replied ${res.status}`);
    render(await res.json());
  } catch (err) {
    showStatus(`Could not load messages (${err.message}).`, true);
  }
}

// POST: send a new message to the server when the form is submitted.
form.addEventListener('submit', async (event) => {
  event.preventDefault(); // stop the browser from reloading the page

  const content = input.value.trim();
  if (!content) {
    showStatus('Please type a message first.', true);
    return;
  }

  button.disabled = true;
  showStatus('Posting…');
  try {
    const res = await fetch('/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Server replied ${res.status}`);

    input.value = '';
    showStatus('Posted!');
    await loadMessages(); // refresh the wall without reloading the page
  } catch (err) {
    showStatus(`Could not post: ${err.message}`, true);
  } finally {
    button.disabled = false;
    input.focus();
  }
});

loadMessages();
