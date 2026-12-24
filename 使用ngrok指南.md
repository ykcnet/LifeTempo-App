# LifeTempo 使用 ngrok 固定網址（目前環境）

本機使用 M 槽可攜環境，ngrok 與設定位置如下：

- 執行檔：`M:\dev\tools\ngrok\ngrok.exe`（實際代號由 repo 位置推導，不寫死 M:）
- authtoken：`%LOCALAPPDATA%\ngrok\ngrok.yml`（已設定，勿提交到版本庫）
- 固定網址：`https://bulldozer-gathering-spectator.ngrok-free.dev`
- 本機伺服器：`http://127.0.0.1:4173`（`HOST=0.0.0.0` 供區網與通道使用）

## 統一設定來源

網址只放在 repo 根目錄的 `ngrok-url.txt`（已 gitignore），或環境變數 `LIFETEMPO_NGROK_URL`。
`sync-config.ps1` 會依序讀取環境變數、`ngrok-url.txt`，並自動從 repo 位置推導
`<drive>:\dev\tools\node\node.exe` 與 `<drive>:\dev\tools\ngrok\ngrok.exe`，所以 M 槽換代號仍可運作。
其他可覆寫變數：`LIFETEMPO_PORT`、`LIFETEMPO_HOST`、`LIFETEMPO_NODE`、`LIFETEMPO_NGROK`。

## 啟動方式

1. 自動（登入後隱藏）：Startup 的 `LifeTempo-autostart.vbs` 會啟動 `autostart.ps1`，監看 4173 與 ngrok，每 60 秒檢查一次；同時間只允許一個 watchdog（具名 mutex）；`autostart.log` 超過 1 MB 會輪替為 `.1`–`.3`。
2. 手動（兩個可見視窗）：雙擊 `啟動 LifeTempo（小秘書同步）.cmd`（舊的「手機同步」cmd 已改成同一個入口）。腳本會先設定 `autostart.pause` 避免 watchdog 搶啟動，關閉舊 ngrok 與 4173 process，再開啟伺服器與 ngrok 視窗。
3. 關掉手動視窗後，watchdog 最多 60 秒會補開隱藏版；若不想自動補開，請停用 Startup 的 `LifeTempo-autostart.vbs`。

## 手機連線

手機 LifeTempo App 或小秘書的伺服器網址填固定網址：
`https://bulldozer-gathering-spectator.ngrok-free.dev`
第一次使用請先在手機 LifeTempo 按一次「同步」。電腦需保持開機並登入。

## 常見問題

- 免費 ngrok 層對瀏覽器請求會插入警告頁；App 請求已加 `ngrok-skip-browser-warning: 1`，伺服器 CORS 也已允許。
- 固定網域由 ngrok 帳號保留；若網域變更，只改 `ngrok-url.txt`（APK 內的預設 fallback 需重跑 `release-tools/Build-SyncFix.ps1` 重建）。
- 不要提交 `data/owner-token`、`ngrok-url.txt`、`%LOCALAPPDATA%\ngrok\ngrok.yml` 或 `android-apk-kit/private`。
