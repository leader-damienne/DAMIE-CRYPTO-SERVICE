#!/usr/bin/env node
/**
 * Auto-test : le bouton #pi-login-btn sur signin-testnet appelle Pi.authenticate.
 * Usage: node scripts/test-signin-testnet-click.mjs
 */
import { spawn } from "child_process";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const port = 8791;
const chromePath =
  process.env.CHROME_PATH ||
  ["/usr/bin/google-chrome-stable", "/usr/bin/google-chrome"].find((p) =>
    fs.existsSync(p)
  );

if (!chromePath) {
  console.error("FAIL: Chrome introuvable");
  process.exit(2);
}

let WebSocket;
try {
  WebSocket = (await import("ws")).default;
} catch {
  console.error("FAIL: npm i ws (dev) requis pour ce test");
  process.exit(2);
}

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/signin-testnet.html";
  const fp = path.join(root, p.replace(/^\//, ""));
  if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404);
    res.end("missing " + p);
    return;
  }
  let body = fs.readFileSync(fp);
  const ext = path.extname(fp);
  if (ext === ".html") {
    let html = body.toString("utf8");
    html = html
      .replace(
        "https://sdk.minepi.com/pi-sdk.js",
        "/__pi_stub.js"
      )
      .replace(
        /https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/g,
        "/__empty_supabase.js"
      );
    body = Buffer.from(html);
  }
  const types = {
    ".html": "text/html",
    ".js": "application/javascript",
    ".css": "text/css",
    ".png": "image/png"
  };
  res.writeHead(200, { "Content-Type": types[ext] || "text/plain" });
  res.end(body);
});

/* routes stub injectées */
const origListeners = server.listeners("request");
server.removeAllListeners("request");
server.on("request", (req, res) => {
  if (req.url.startsWith("/__pi_stub.js")) {
    res.writeHead(200, { "Content-Type": "application/javascript" });
    res.end(`
window.__piCalls=[];
window.Pi={
  init(o){window.__piCalls.push({fn:'init',o});return Promise.resolve();},
  authenticate(s){window.__piCalls.push({fn:'authenticate',s});
    return Promise.resolve({accessToken:'t',user:{uid:'u',username:'x'}});},
  nativeFeaturesList(){return Promise.resolve([]);}
};`);
    return;
  }
  if (req.url.startsWith("/__empty_supabase.js")) {
    res.writeHead(200, { "Content-Type": "application/javascript" });
    res.end(
      `window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){return{data:{subscription:{unsubscribe(){}}}}}})}`
    );
    return;
  }
  origListeners[0](req, res);
});

await new Promise((r) => server.listen(port, "127.0.0.1", r));

const profile = "/tmp/dcs-signin-click-profile";
fs.mkdirSync(profile, { recursive: true });
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    `--user-data-dir=${profile}`,
    "--remote-debugging-port=9229",
    "about:blank"
  ],
  { stdio: ["ignore", "pipe", "pipe"] }
);
await new Promise((r) => setTimeout(r, 1500));

try {
  const list = await fetch("http://127.0.0.1:9229/json/list").then((r) =>
    r.json()
  );
  const page = list.find((t) => t.type === "page") || list[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.on("open", res);
    ws.on("error", rej);
  });
  let id = 0;
  const pending = new Map();
  ws.on("message", (d) => {
    const m = JSON.parse(d);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(m.error) : res(m.result);
    }
  });
  const send = (method, params) =>
    new Promise((res, rej) => {
      const i = ++id;
      pending.set(i, { res, rej });
      ws.send(JSON.stringify({ id: i, method, params: params || {} }));
    });

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.navigate", {
    url: `http://127.0.0.1:${port}/signin-testnet.html`
  });
  await new Promise((r) => setTimeout(r, 2500));

  const before = JSON.parse(
    (
      await send("Runtime.evaluate", {
        expression: `JSON.stringify({
        disabled: !!document.getElementById('pi-login-btn')?.disabled,
        bound: document.getElementById('pi-login-btn')?.dataset?.piLoginBound,
        ready: !!window.__dcsPiReady,
        hasAuth: !!(window.Pi && Pi.authenticate)
      })`,
        returnByValue: true
      })
    ).result.value
  );

  const after = JSON.parse(
    (
      await send("Runtime.evaluate", {
        expression: `(async () => {
        const btn = document.getElementById('pi-login-btn');
        btn.click();
        await new Promise(r => setTimeout(r, 600));
        const auth = (window.__piCalls || []).some(c => c.fn === 'authenticate');
        return JSON.stringify({
          disabled: btn.disabled,
          text: btn.textContent,
          authCalled: auth,
          piCalls: window.__piCalls
        });
      })()`,
        awaitPromise: true,
        returnByValue: true
      })
    ).result.value
  );

  ws.close();
  chrome.kill();
  server.close();

  const ok =
    before.bound === "1" &&
    before.disabled === false &&
    after.authCalled === true;

  if (!ok) {
    console.error("FAIL", { before, after });
    process.exit(1);
  }
  console.log("PASS signin-testnet click → Pi.authenticate", { before, after });
  process.exit(0);
} catch (e) {
  try {
    chrome.kill();
  } catch (_) {}
  try {
    server.close();
  } catch (_) {}
  console.error("FAIL", e);
  process.exit(1);
}
