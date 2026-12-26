# LifeTempo-App 專案規則

## 環境與路徑

- 可攜環境在 `<drive>:\dev`：工具 `<drive>:\dev\tools`（node、ngrok、git 等），專案 `<drive>:\dev\projects\lifetempo-app`。不要寫死 M: 或 C: 路徑；新腳本請透過 `sync-config.ps1` 或以 `$PSScriptRoot`/`%~dp0` 推導。
- 需要 Node/Git 時先 `. M:\dev\tools\env.ps1`，或直接用 `M:\dev\tools\node\node.exe`（Node 24+，目前 v26）。
- M 槽可能換代號；Startup 的 VBS 在 repo 外，換代號時要另外更新。

## 常用指令

- 全部測試：`node --test`（約 11 秒，應為 0 fail）。
- 版本來源：改版本時同步更新 `version.json`，再執行 `node build-app-version.mjs`，並確認 `android/app/build.gradle.kts` 一致（測試會檢查）。
- 重建 Pages 白名單：`node build-pages.mjs`（`pages.test.mjs` 也會跑）。
- 本機桌面（4174）：`啟動 LifeTempo.cmd` 或 `start-lifetempo.ps1`。
- Android release 重建（baseline patch）：`. M:\dev\tools\env.ps1; .\release-tools\Rebuild-Release.ps1`。
- 手機/小秘書同步（4173 + ngrok）：`啟動 LifeTempo（小秘書同步）.cmd` → `start-sync.ps1`；自動啟動由 Startup 的 `LifeTempo-autostart.vbs` → `autostart.ps1`。

## 設定與祕密

- ngrok 固定網址只放 repo 根的 `ngrok-url.txt`（gitignored）或 `LIFETEMPO_NGROK_URL`；不要在其他腳本寫死 URL。port/host 用 `LIFETEMPO_PORT`、`LIFETEMPO_HOST`。
- `data/`（SQLite、`owner-token`）、`ngrok-url.txt`、`*.log`、`autostart.pause`、`android-apk-kit/{private,toolchain,cache,output}` 都已 gitignore。絕不提交 owner token、keystore、密碼或 APK；不要讀出/貼出 token 內容。
- `M:\dev\projects\secretary` 是另一個專案；本 repo 的改動不要動小秘書程式，若需改其設定請先說明。

## Android 注意

- 手機目前已安裝 1.1.30（41）；最新重建產物是 `android-apk-kit/output/LifeTempo-1.1.30-release.apk`（同 release key 簽章）。2026-12-25 比對 dex 確認原始碼與 baseline 1.1.18 原生 class/method 一致，release 已改由 `android-apk-kit/Build-Apk.ps1 -Variant release` 以原始碼建置，可調整 MainActivity/Manifest（已加 `usesCleartextTraffic=true` 與 `MIXED_CONTENT_ALWAYS_ALLOW` 供本機 127.0.0.1 同步）。Android 15+（targetSdk 35）強制 edge-to-edge，MainActivity 以 root FrameLayout 包住 WebView 並在其上套用系統列／IME insets padding（WebView 自身的 setPadding 不會內縮網頁內容，勿改回去）。版本顯示來源為 `version.json` / `app-version.js`（`node build-app-version.mjs`）；首頁（手機 logo 旁、桌面 crumb）與設定頁都會顯示版本。詳見 `HANDOFF.md`。
- AI 行程規劃、AI 設定、`/api/ai/*` 與相關匯入匯出已移除（改由 SchedMyTour 取代），不要再加回來。
- 簽章金鑰在 `android-apk-kit/private`（目前需從 C 槽副本保存）；release key 只能用於 `com.ykcnet.lifetempo`。

## 開發與回覆

- 使用繁體中文（台灣用語）；註解寫「為什麼」。改動前先備份，破壞性操作（刪除/搬移/覆寫/推送）先問使用者。
- 保持工作樹現有未提交修改；交接與待決事項寫入 `HANDOFF.md`。
- 文件與程式不一致時先查 git 歷史與 README/HANDOFF，修正過時文件並記錄原因。
