'use strict';

const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');

const htmlJs = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'html.js'), 'utf8');
const page = `<!DOCTYPE html>
<html>
<head>
  <meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
  <title>pending</title>
</head>
<body>
  <div id="root"></div>
  <script>${htmlJs}</script>
  <script>
    const root = document.getElementById('root');
    let blocked = false;
    try {
      root.innerHTML = '<p>blocked</p>';
    } catch (err) {
      blocked = String(err && err.message || err).indexOf('TrustedHTML') !== -1;
    }
    MorphYouHtml.setHtml(root, '<section class="my-home"><h1>MorphYou</h1><p>Search first</p></section>');
    const rendered = !!root.querySelector('.my-home h1') && root.textContent.indexOf('MorphYou') !== -1;
    document.title = blocked && rendered ? 'trusted-types-ok' : 'trusted-types-fail:' + blocked + ':' + rendered + ':' + root.innerHTML;
  </script>
</body>
</html>`;

app.whenReady().then(async function () {
  const server = http.createServer(function (_req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "require-trusted-types-for 'script'"
    });
    res.end(page);
  });
  await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  const win = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true }
  });
  await win.loadURL('http://127.0.0.1:' + port + '/');
  const title = await win.webContents.executeJavaScript('document.title');
  const html = await win.webContents.executeJavaScript('document.getElementById("root").innerHTML');
  server.close();
  if (title !== 'trusted-types-ok' || String(html).indexOf('my-home') === -1) {
    console.error('Trusted Types render failed:', title, html);
    app.exit(1);
    return;
  }
  console.log('trusted-types-ok');
  app.exit(0);
}).catch(function (err) {
  console.error(err);
  app.exit(1);
});
