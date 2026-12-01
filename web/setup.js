const sessionStatus = document.querySelector('#session-status');
const feedback = document.querySelector('#setup-feedback');
const network = document.querySelector('#network');
const link = document.querySelector('#link');
const qr = document.querySelector('#qr');
const pause = document.querySelector('#pause');
const rotate = document.querySelector('#rotate');
const bindings = document.querySelector('#bindings');
let session;

function drawPairingLink() {
  const selected = session.links.find(entry => entry.address === network.value);
  if (!selected) return;

  link.value = selected.url;
  const margin = 4;
  const scale = 8;
  qr.width = qr.height = (selected.qr.length + margin * 2) * scale;
  const context = qr.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, qr.width, qr.height);
  context.fillStyle = '#111';
  selected.qr.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '1') context.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
    }
  });
}

function render(state) {
  const selected = network.value;
  session = state;
  const hasNetwork = state.links.length > 0;
  qr.hidden = !hasNetwork;
  document.querySelector('#no-network').hidden = hasNetwork;
  document.querySelector('#pair-options').hidden = !hasNetwork;
  document.querySelector('#network-choice').hidden = state.links.length < 2;
  sessionStatus.textContent = state.paused ? 'Paused' : hasNetwork ? 'Ready to pair' : 'No network';
  sessionStatus.dataset.state = !state.paused && hasNetwork ? 'ready' : 'idle';

  network.replaceChildren(...state.links.map(entry => {
    const option = document.createElement('option');
    option.value = entry.address;
    option.textContent = entry.name + ' · ' + entry.address;
    return option;
  }));
  if (state.links.some(entry => entry.address === selected)) network.value = selected;
  drawPairingLink();

  pause.textContent = state.paused ? 'Resume remote' : 'Pause remote';
  bindings.value = state.keyBinding;
  pause.disabled = rotate.disabled = bindings.disabled = false;
}

async function loadSession(change) {
  const options = change ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(change),
  } : {};
  pause.disabled = rotate.disabled = bindings.disabled = true;
  feedback.textContent = '';
  try {
    const response = await fetch('/setup/session', options);
    if (!response.ok) throw new Error();
    render(await response.json());
    if (change?.action === 'rotate') feedback.textContent = 'New link ready. Scan it to reconnect.';
  } catch {
    if (session) render(session);
    else {
      sessionStatus.textContent = 'Unavailable';
      sessionStatus.dataset.state = 'idle';
    }
    feedback.textContent = 'Can’t reach Clicker. Check that it’s running and reload this page.';
  }
}

network.addEventListener('change', drawPairingLink);
pause.addEventListener('click', () => loadSession({ action: session.paused ? 'resume' : 'pause' }));
rotate.addEventListener('click', () => loadSession({ action: 'rotate' }));
bindings.addEventListener('change', () => loadSession({ action: 'bindings', value: bindings.value }));
document.querySelector('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(link.value);
    feedback.textContent = 'Pairing link copied.';
  } catch {
    link.select();
    feedback.textContent = 'Copy the selected pairing link.';
  }
});
loadSession();
