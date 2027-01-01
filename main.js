const { app, BrowserWindow, ipcMain } = require("electron");
const base = "https://api.bybit.com/v5/market/";
ipcMain.handle("market", async (_, kind, s, t, key) => {
  let url = base + "tickers?category=linear",
    headers = {};
  if (kind === "coins") {
    url =
      "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&per_page=250&order=market_cap_desc";
    if (key) headers["x-cg-demo-api-key"] = key;
  } else if (kind === "bars") {
    if (
      !/^[A-Z0-9]{1,25}USDT$/.test(s) ||
      !["15", "60", "240", "D"].includes(t)
    )
      throw Error("Invalid");
    url = base + `kline?category=linear&symbol=${s}&interval=${t}&limit=401`;
  }
  const r = await fetch(url, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error("HTTP " + r.status);
  const j = await r.json();
  if (kind === "coins") return j;
  if (j.retCode !== 0) throw Error("Bybit " + j.retCode);
  if (Math.abs(Date.now() - j.time) > 120000) throw Error("Clock / stale data");
  return { rows: j.result.list, time: j.time };
});
function open() {
  const w = new BrowserWindow({
    width: 1330,
    height: 880,
    minWidth: 950,
    webPreferences: {
      preload: require("path").join(__dirname, "preload.js"),
      sandbox: true,
      contextIsolation: true,
    },
  });
  w.webContents.on("will-navigate", (e) => e.preventDefault());
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.loadFile("index.html");
}
app.whenReady().then(() => {
  open();
  app.on("activate", () => {
    if (!BrowserWindow.getAllWindows().length) open();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
