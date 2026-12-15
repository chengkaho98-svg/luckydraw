/* Electron 主程式 — 載入 vite build 出嚟嘅 dist/index.html(免安裝 portable) */

const { app, BrowserWindow, Menu } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

/* 設定資料夾放喺 EXE 旁邊(portable:USB 手指都帶得走設定)
   注意:portable EXE 會解壓去 %TEMP% 行,app.getPath('exe') 指向 TEMP,
   一定要用 PORTABLE_EXECUTABLE_DIR 先搵到真正 EXE 嘅位置 */
const exeDir = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(app.getPath('exe'))
const userDataDir = path.join(exeDir, 'luckydraw-data')
try {
  fs.mkdirSync(userDataDir, { recursive: true })
  app.setPath('userData', userDataDir)
} catch {
  /* 唯讀媒體 fallback:用返預設 %APPDATA% */
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    autoHideMenuBar: true,
    backgroundColor: '#0e2a52',
    title: '🎡 Lucky Spin 抽獎',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  win.once('ready-to-show', () => win.show())
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null) /* 收起預設 menu bar */
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => app.quit())
