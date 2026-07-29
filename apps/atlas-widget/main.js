const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

// Suppress noisy GPU cache errors on Windows
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');

const STATE_FILE = path.join(__dirname, '..', 'atlas-cli', '.atlas-pomodoro.json');
const CLI_CWD = path.join(__dirname, '..', 'atlas-cli');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 280,
    height: 140,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('index.html');
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('close-app', () => {
  app.quit();
});

// IPC handlers for reading state and executing commands
ipcMain.handle('read-state', () => {
  if (fs.existsSync(STATE_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch (e) {
      return null;
    }
  }
  return null;
});

ipcMain.handle('run-command', (event, cmd) => {
  return new Promise((resolve, reject) => {
    // Run 'atlas <cmd>' via node since they might not have global atlas in this exact path
    exec(`node src/index.js ${cmd}`, { cwd: CLI_CWD }, (error, stdout, stderr) => {
      if (error) {
        console.error(`Execution error: ${error}`);
        resolve({ error: error.message });
      } else {
        resolve({ output: stdout });
      }
    });
  });
});
