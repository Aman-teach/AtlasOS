async function updateState() {
  const state = await window.api.readState();
  
  const titleEl = document.getElementById('task-title');
  const timerEl = document.getElementById('timer');
  const iconEl = document.getElementById('status-icon');
  const controlsEl = document.querySelector('.controls');
  const pauseResumeBtn = document.getElementById('btn-pause-resume');

  if (!state) {
    titleEl.textContent = 'Atlas Idle';
    timerEl.textContent = '00:00';
    iconEl.className = 'icon idle';
    controlsEl.style.display = 'none';
    return;
  }

  const isBreak = state.type === 'break';
  const isPaused = Boolean(state.paused);
  
  const iconPause = pauseResumeBtn.querySelector('.icon-pause');
  const iconPlay = pauseResumeBtn.querySelector('.icon-play');
  
  if (isPaused) {
    titleEl.textContent = `[PAUSED] ${state.taskTitle || (isBreak ? 'Break' : 'Focus')}`;
    iconEl.className = 'icon paused';
    if (iconPause) iconPause.style.display = 'none';
    if (iconPlay) iconPlay.style.display = 'block';
    pauseResumeBtn.title = 'Resume';
    pauseResumeBtn.dataset.action = 'resume';
  } else {
    titleEl.textContent = state.taskTitle || (isBreak ? 'Break' : 'Focus');
    iconEl.className = `icon ${isBreak ? 'break' : 'focus'}`;
    if (iconPause) iconPause.style.display = 'block';
    if (iconPlay) iconPlay.style.display = 'none';
    pauseResumeBtn.title = 'Pause';
    pauseResumeBtn.dataset.action = 'pause';
  }
  
  let remainingSeconds = 0;
  if (isPaused) {
    remainingSeconds = Math.max(0, Math.ceil(state.remainingMs / 1000));
  } else {
    const endsAt = new Date(state.endsAt).getTime();
    const now = Date.now();
    remainingSeconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  }
  
  const m = Math.floor(remainingSeconds / 60).toString().padStart(2, '0');
  const s = (remainingSeconds % 60).toString().padStart(2, '0');
  timerEl.textContent = `${m}:${s}`;
  
  controlsEl.style.display = 'flex';
}

setInterval(updateState, 1000);
updateState();

document.getElementById('btn-close-app').addEventListener('click', () => {
  window.api.closeApp();
});

document.getElementById('btn-pause-resume').addEventListener('click', async (e) => {
  const action = e.currentTarget.dataset.action || 'pause';
  await window.api.runCommand(action);
  updateState();
});

document.getElementById('btn-cancel').addEventListener('click', async () => {
  await window.api.runCommand('cancel');
  updateState();
});

document.getElementById('btn-finish').addEventListener('click', async () => {
  await window.api.runCommand('finish');
  updateState();
});
