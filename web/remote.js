const token = location.hash.slice(1);
const statusLabel = document.querySelector('#status');
const feedback = document.querySelector('#feedback');
const controls = [...document.querySelectorAll('[data-direction]')];
const pending = [];
let connected = false;
let sending = false;
let checking = false;
let revoked = false;
let feedbackTimer;

function updateStatus(text, ready) {
  connected = ready;
  statusLabel.textContent = text;
  statusLabel.dataset.state = ready ? 'ready' : 'idle';
  controls.forEach(button => { button.disabled = !ready; });
}

function report(text, temporary = false) {
  clearTimeout(feedbackTimer);
  feedback.textContent = text;
  if (temporary) feedbackTimer = setTimeout(() => { feedback.textContent = ''; }, 1200);
}

async function call(path, method) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(path, {
      method,
      headers: { Authorization: 'Bearer ' + token },
      signal: controller.signal,
    });
    if (response.ok) return { code: response.status };
    const details = await response.json().catch(() => ({}));
    return { code: response.status, message: details.message };
  } catch {
    return { code: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

function showResult({ code, message }) {
  switch (code) {
    case 204:
      if (!connected) report('');
      updateStatus('Connected', true);
      break;
    case 401:
      revoked = true;
      updateStatus('Pair again', false);
      report('Scan the current pairing code on your computer.');
      break;
    case 423:
      updateStatus('Paused', false);
      report('Resume the remote on your computer.');
      break;
    case 409:
    case 503:
      report(message || 'Couldn’t send the key. Try again.');
      break;
    default:
      updateStatus('Disconnected', false);
      report('Check that Clicker is running and both devices are on the same Wi-Fi.');
  }
}

async function checkConnection() {
  if (checking || sending || revoked || document.hidden) return;
  checking = true;
  try {
    const result = await call('/api/status', 'GET');
    if (!sending) showResult(result);
  } finally {
    checking = false;
  }
}

async function turn(direction) {
  if (document.hidden || !connected || !['next', 'previous'].includes(direction) || pending.length >= 3) return;
  pending.push(direction);
  if (sending) return;
  sending = true;

  try {
    while (!document.hidden && pending.length) {
      const nextDirection = pending.shift();
      const result = await call('/api/turn/' + nextDirection, 'POST');
      showResult(result);
      if (result.code !== 204) {
        pending.length = 0;
        break;
      }
      report(nextDirection === 'next' ? 'Next sent' : 'Previous sent', true);
    }
  } finally {
    sending = false;
  }
}

window.addEventListener('hashchange', () => location.reload());
for (const button of controls) {
  button.addEventListener('click', () => turn(button.dataset.direction));
}

if (/^[\w-]{22}$/.test(token)) {
  checkConnection();
  setInterval(checkConnection, 4000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pending.length = 0;
    else checkConnection();
  });
  window.addEventListener('online', checkConnection);
} else {
  updateStatus('Pair your phone', false);
  report('Scan the pairing code shown on your computer.');
}
