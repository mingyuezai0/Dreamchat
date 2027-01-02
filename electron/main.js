/* 梦语 —— Electron 桌面版主进程
   加载 app/index.html（由 npm run copy 从仓库根目录 index.html 复制而来，保持单文件唯一来源）
   安全基线：contextIsolation + 无 node 集成 + 沙箱 */
const { app, BrowserWindow, Menu, shell, ipcMain, net } = require('electron');
const { pathToFileURL } = require('node:url');
const path = require('path');
const fs = require('fs');

let win = null;
const page = path.join(__dirname, 'app', 'index.html');

// Only the packaged top-level page can request searches or isolated, bounded public HTTPS reads.
function trustedPage(event) {
  return win && event.sender===win.webContents && event.senderFrame===event.sender.mainFrame &&
    event.senderFrame.url===pathToFileURL(page).href;
}
ipcMain.handle('read-web', (event,url) => {
  if (!trustedPage(event)) throw Error('Invalid source');
  return require('./public-page').read(url).catch(()=>'');
});
ipcMain.handle('search-web', async (event, engine, query) => {
  if (!trustedPage(event) ||
      typeof query !== 'string' || !query.trim() || query.length > 240) throw Error('Invalid search');
  const base = engine === 'bing' ? 'https://cn.bing.com/search?setlang=zh-hans&q=' :
               engine === 'rss' ? 'https://www.bing.com/search?format=rss&setlang=zh-hans&cc=cn&q=' :
               engine === 'duck' ? 'https://html.duckduckgo.com/html/?q=' : null;
  if (!base) throw Error('Invalid engine');
  const response = await net.fetch(base + encodeURIComponent(query), {
    credentials: 'omit', cache: 'no-store', redirect: 'error', headers:{'Accept-Language':'zh-CN,zh;q=0.9,en;q=0.6'}, signal: AbortSignal.timeout(6000)
  });
  if (!response.ok) throw Error('Search HTTP ' + response.status);
  const body = await response.text();
  if (body.length > 1500000) throw Error('Search response too large');
  return body;
});

function createWindow() {
  const iconPath = path.join(__dirname, 'build', 'icon.ico');
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    title: '梦语',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    show: false,   // 页面按已保存的主题画好首帧后再显示，避免先闪白屏
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  // 去掉默认菜单栏，桌面端直接用页面内的界面
  Menu.setApplicationMenu(null);

  // 「关于」面板里的 GitHub / 哔哩等链接交给系统默认浏览器打开，不占应用窗口
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (/^https?:/.test(url)) { e.preventDefault(); shell.openExternal(url); }
  });

  if (process.env.DREAMCHAT_SMOKE !== '1') {
    win.once('ready-to-show', () => win.show());
  }
  win.loadFile(page);

  // 冒烟测试钩子：DREAMCHAT_SMOKE=1 时加载完成后自检开屏页是否存在，然后退出
  if (process.env.DREAMCHAT_SMOKE === '1') {
    win.webContents.once('did-finish-load', async () => {
      try {
        const r = await win.webContents.executeJavaScript(
          "document.getElementById('splash') && document.querySelector('.splash-name') ? 'SPLASH_OK' : 'SPLASH_MISS'"
        );
        console.log('SMOKE_RESULT:' + r);
        app.exit(r === 'SPLASH_OK' ? 0 : 2);
      } catch (err) {
        console.log('SMOKE_RESULT:ERROR:' + err.message);
        app.exit(2);
      }
    });
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
