async function updateState() {
  const state = await window.api.readState();
  
  const titleEl = document.getElementById('task-title');
  const timerEl = document.getElementById('timer');
  const iconEl = document.getElementById('status-icon');
  const controlsEl = document.querySelector('.controls');

  if (!state) {
    titleEl.textContent = 'Atlas Idle';
    timerEl.textContent = '00:00';
    iconEl.className = 'icon idle';
    controlsEl.style.display = 'none';
    return;
  }

  const isBreak = state.type === 'break';
  titleEl.textContent = state.taskTitle || (isBreak ? 'Break' : 'Focus');
  
  const endsAt = new Date(state.endsAt).getTime();
  const now = Date.now();
  const remainingSeconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  
  const m = Math.floor(remainingSeconds / 60).toString().padStart(2, '0');
  const s = (remainingSeconds % 60).toString().padStart(2, '0');
  timerEl.textContent = `${m}:${s}`;
  
  iconEl.className = `icon ${isBreak ? 'break' : 'focus'}`;
  controlsEl.style.display = 'flex';
}

setInterval(updateState, 1000);
updateState();

document.getElementById('btn-close-app').addEventListener('click', () => {
  window.api.closeApp();
});

document.getElementById('btn-cancel').addEventListener('click', async () => {
  await window.api.runCommand('cancel');
  updateState();
});

document.getElementById('btn-finish').addEventListener('click', async () => {
  await window.api.runCommand('finish');
  updateState();
});
