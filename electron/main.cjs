const { app, BrowserWindow, Menu, Tray, globalShortcut, nativeImage } = require("electron");
const { spawn } = require("node:child_process");
const path = require("node:path");
const http = require("node:http");

const root = path.resolve(__dirname, "..");
const port = Number(process.env.PORT || 8787);
const appUrl = `http://localhost:${port}`;

let mainWindow = null;
let tray = null;
let serverProcess = null;
let quitting = false;

app.setName("薯条");

app.whenReady().then(async () => {
  startDesktopControlServer();
  const alreadyRunning = await isServerRunning();
  if (!alreadyRunning) startServer();
  await waitForServer();
  createWindow();
  createTray();
  registerShortcuts();
});

app.on("before-quit", () => {
  quitting = true;
  if (serverProcess) serverProcess.kill();
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});

app.on("window-all-closed", (event) => {
  event.preventDefault();
});

function startServer() {
  serverProcess = spawn(process.execPath, [path.join(root, "server.js")], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      ELECTRON_RUN_AS_NODE: "1",
    },
    stdio: "ignore",
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 390,
    height: 760,
    minWidth: 340,
    minHeight: 560,
    title: "薯条",
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    resizable: true,
    fullscreenable: false,
    skipTaskbar: false,
    vibrancy: "under-window",
    backgroundColor: "#fbf2e5",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.loadURL(appUrl);

  mainWindow.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("薯条 Hermes");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "显示薯条", click: showWindow },
    { label: "隐藏薯条", click: () => mainWindow?.hide() },
    { type: "separator" },
    {
      label: "退出",
      click: () => {
        quitting = true;
        app.quit();
      },
    },
  ]));
  tray.on("click", showWindow);
}

function registerShortcuts() {
  globalShortcut.register("CommandOrControl+Shift+H", () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) mainWindow.hide();
    else showWindow();
  });
}

function startDesktopControlServer() {
  const controlPort = Number(process.env.SHUTIAO_CONTROL_PORT || 8788);
  const server = http.createServer((req, res) => {
    if (req.method !== "POST") {
      res.writeHead(404);
      res.end();
      return;
    }
    if (req.url === "/desktop/hide") {
      mainWindow?.hide();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end('{"ok":true}');
      return;
    }
    if (req.url === "/desktop/quit") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end('{"ok":true}');
      quitting = true;
      setTimeout(() => app.quit(), 80);
      return;
    }
    res.writeHead(404);
    res.end();
  });
  server.on("error", () => {});
  server.listen(controlPort, "127.0.0.1");
}

function showWindow() {
  if (!mainWindow) return;
  mainWindow.show();
  mainWindow.focus();
}

function waitForServer(timeoutMs = 15000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get(`${appUrl}/api/health`, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - started > timeoutMs) {
          reject(new Error("Timed out waiting for local server"));
          return;
        }
        setTimeout(tick, 300);
      });
    };
    tick();
  });
}

function isServerRunning() {
  return new Promise((resolve) => {
    const req = http.get(`${appUrl}/api/health`, (res) => {
      res.resume();
      resolve(true);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(700, () => {
      req.destroy();
      resolve(false);
    });
  });
}
