# LifeTempo-App HANDOFF

最後更新：2026-12-24

## 本次已完成（未提交，工作樹保留原本未提交修改）

備份位置：`M:\dev\backups\lifetempo-app-20261224`（修改前的腳本、文件與 `ai-browser.test.mjs`）。

- `ai-browser.test.mjs`：修正 CRLF/LF 比較、更新目前空回應訊息與重試次數（1 次）、以「不設固定 timeout＋可取消」取代已廢除的 60 秒 fallback timeout 測試、移除依賴已不存在 abort race 的卡死測試。
- `sync-config.ps1`（新增）：統一解析 AppDir、`<drive>:\dev\tools`、node、ngrok、port/host 與 ngrok URL；順序為環境變數 > `ngrok-url.txt` > 推導預設，不寫死 M:/C:。
- `ngrok-url.txt`（新增，gitignored）：目前固定網址。
- `start-sync.ps1`（新增）：手動同步啟動器；設定 `autostart.pause`、關閉舊 ngrok/4173 listener、開兩個可見視窗、等待 4173 ready 後開 ngrok。
- `啟動 LifeTempo（小秘書同步）.cmd`：改呼叫 `start-sync.ps1`，不寫死路徑。
- `啟動 LifeTempo（手機同步）.cmd`：改為同一個 `start-sync.ps1` 入口，不再使用 `C:\dev\tools`。
- `autostart.ps1`：改用 `sync-config.ps1`；新增 `autostart.pause` 與手動啟動協調、log 1 MB 輪替（`.1`–`.3`）、Mutex 處理 abandoned/single instance、URL 缺失時明確寫 log。
- `start-lifetempo.ps1`：node 路徑改用 `sync-config.ps1`（本機 AI 模式仍用 4174，與同步 4173 分開）。
- `restore-sync-backup.ps1`：移除 `C:\Users\surface\LifeTempo-App`，改由 `$PSScriptRoot` 與 `LIFETEMPO_PORT` 推導。
- `release-tools/Build-SyncFix.ps1`：新增 `-NgrokUrl`，預設讀 `LIFETEMPO_NGROK_URL` 或 `ngrok-url.txt`，不再寫死 ngrok URL。
- `.gitignore`：新增 `autostart.pause`、`autostart.log.*`。
- 文件：更新 `README.md`、`使用ngrok指南.md`、`手機安裝指南.md`、`啟動說明.txt`；新增 `AGENTS.md`、`HANDOFF.md`（本檔）。

備註：`data/owner-token.bak-20261224` 已依使用者同意刪除；`data/owner-token` 內容未讀出或外流。

## 測試

- 指令（在 repo 根目錄）：`M:\dev\tools\node\node.exe --test`（先 `. M:\dev\tools\env.ps1` 亦可直接用 `node --test`）。
- 結果：205 tests / 202 pass / 0 fail / 3 skipped，約 4.4 秒（Node v26.13.0）。
- 之前卡住/跑數分鐘原因：`ai-browser.test.mjs` 有多個過時測試對上 1.1.16（commit `5af37f2`）已移除的 timeout/abort race；其中「hung non-streaming fallback」測試等著永不 resolve 的 Promise，造成 runner 長時間不結束。另 2 個失敗：autocrlf 造成 generated bundle 的 CRLF/LF 不符、以及舊錯誤字串/重試次數期望。
- 單一檔案測試：`node --test ai-browser.test.mjs`；`node --test --test-isolation=none calendar.test.mjs localization.test.mjs`（README 舊指令仍可用）。
- `calendar-sync.test.mjs` 會自行 spawn `server.mjs` 使用暫存資料目錄，不會碰 `data/`。

## 架構總覽

- 前端 PWA：`index.html` + `calendar-core.js` / `calendar-ics.js` / `enhancements.js` / `booking-client.js` / `drive-sync*.js` / `localization-*.js` / `speech-session.js` / `sw.js`。`ai-request.js` 由 `build-ai-client.mjs` 從 `ai-request-core.js`、`ai-planner.js`、`ai-browser.js` 產生；改來源後要重建。
- 後端：`server.mjs`（Node 24+、內建 `node:sqlite`）。同步/預約服務預設 `HOST=0.0.0.0 PORT=4173`，資料在 `data/`（`lifetempo.sqlite`、`owner-token`、`calendar-sync-backups/`；已 gitignore）。本機桌面啟動器 `start-lifetempo.ps1` 使用 4174（`127.0.0.1`），與手機同步伺服器分開。
- 同步啟動：`sync-config.ps1` → `start-sync.ps1` / `啟動 LifeTempo（小秘書同步）.cmd`（手動可見雙視窗）或 Startup 的 `LifeTempo-autostart.vbs` → `autostart.ps1`（隱藏 watchdog）。ngrok 執行檔在 `<drive>:\dev\tools\ngrok\ngrok.exe`，authtoken 在 `%LOCALAPPDATA%\ngrok\ngrok.yml`，固定網址在 `ngrok-url.txt`。
- Watchdog 與手動啟動互動：手動腳本先建 `autostart.pause` 再換 process，完成後移除；watchdog 看到 pause 就跳過該輪。手動視窗關閉後 watchdog 最多 60 秒會補開隱藏伺服器/ngrok。單一 watchdog 由 `Local\LifeTempoAutoStart` mutex 保證。
- 小秘書：只透過 LifeTempo HTTP API 溝通，本次未改 `M:\dev\projects\secretary`。手機小秘書的 `lifetempo_url` 已是固定 ngrok 網址，不需要改；若未來改網址才需更動手機設定與 APK fallback。
- 注意 Startup 的 `LifeTempo-autostart.vbs` 在 repo 外、內含目前 `M:\dev\projects\lifetempo-app\autostart.ps1` 絕對路徑；M 槽換代號或搬移 repo 時要同步更新該檔（或改回 repo 內 `autostart.vbs`）。

## M: 與 C: 副本盤點（重要更正）

背景原先說「兩邊歷史沒有共同祖先」與現況不符：

- `M:\dev\projects\lifetempo-app`：HEAD `c371c89`（`origin/master`，SSH remote），歷史已包含 `d997365`（release-1.1.17）。本地另有未提交修改：`calendar-core.js`、`calendar.test.mjs`、`enhancements.js`（時區顯示/編輯轉換）、`autostart.ps1`；新增未追蹤 `package-lock.json` 與小秘書 cmd。M: 是正式且最新的位置。
- `C:\Users\user\LifeTempo-App`：HEAD `d997365`（HTTPS remote），工作樹乾淨，是 M: 的祖先（落後 6+ commits，沒有獨有 commit）。C: 大小約 2 GB，主要來自 ignored 的 `android-apk-kit`（toolchain 約 801 MB、cache 約 943 MB、output 約 212 MB）。
- C: 獨有且不可直接刪除的 ignored 資料：
  - `android-apk-kit/private/keys/{lifetempo-release,lifetempo-archive}.keystore` 與 `private/lifetempo-*-secrets.json`（DPAPI 加密，僅目前 Windows 使用者可解；M: 完全沒有）。
  - `android-apk-kit/output/`：1.1.16、1.1.17、`LifeTempo-1.1.18-calendarfix.apk`（2026-12-23 建置，尚未寫入文件）等 APK/idsig。
  - `android-apk-kit/{Build-Apk.ps1,Import-LifeTempoKey.ps1,Install-Toolchain.ps1}`（M: 因 gitignore 未追蹤而缺少）。
  - `android-apk-kit/toolchain/`、`cache/`（可搬移或重建）；`android/.gradle`、`android/app/build`（可重建）；`.github/modernize`（舊工具 hook，可選擇封存）。
  - `C:\Users\user\LifeTempo-App\data`：SQLite 的 `calendar_sync` 是 0 筆，較舊；`M:\dev\projects\lifetempo-app\data` 的 `calendar_sync` 有 1 筆（目前同步狀態）且 token 已對齊手機，**不要用 C: 的 data 覆蓋 M:**。

### 使用者決定與目前狀態（2026-12-24）

- 以 M 槽為主、C 槽保留為備份（不刪 C 槽）。已把 C: 的 `android-apk-kit` ignored 資產完整**複製**到 M:（private 4 檔、output 24 檔、toolchain 12338 檔、cache 7277 檔，位元組數一致），C: 未修改。
- `data/owner-token.bak-20261224` 已刪除。
- 後續待辦：依使用者決定刪除 AI 行程規劃功能、重建 Android APK。詳細範圍待確認後更新本節。

### 原本的建議合併方案（已依「M 主、C 備份」採複製方式）

1. 先備份 C: 的 `android-apk-kit/private` 與 `private` 金鑰到安全離線位置（同機搬移 DPAPI 可用；跨電腦需重新匯入原始簽署資料）。
2. 將 C: 的 `android-apk-kit/{private,output,Build-Apk.ps1,Import-LifeTempoKey.ps1,Install-Toolchain.ps1}` 搬到 M: 相同路徑（建議先 copy + 驗證 hash 再移除 C: 原檔）；`toolchain`、`cache` 可一併搬（M: 尚有約 856 GB 空間）或之後重裝。C: 的 `data` 僅封存，不合併。
3. 驗證 M: 的 Android 工具與簽章可讀（不重建、不安裝），確認後再決定 C: 副本改名為 `LifeTempo-App-archive-20261224` 或刪除；在使用者明確同意前保留 C: 原樣。
4. M: 維持 SSH remote（`env.ps1` 會設 portable SSH key）；之後 push/pull 先 `. M:\dev\tools\env.ps1`。

## Android 原始碼與手機版本不一致

- 手機安裝：`com.ykcnet.lifetempo` 1.1.17（versionCode 28）。
- repo `android/app/build.gradle.kts`：`versionName = "1.1.5"`、`versionCode = 16`，`applicationId` 同為 `com.ykcnet.lifetempo`。
- `release-tools/README.md`：目前 APK 以 baseline 1.1.13（versionCode 24）為底，保留其 compiled native code，變更 manifest 版本、注入 speech session 與同步修正後以既有 release key 重簽；此 checkout 缺原生語音整合與完整 todo widget，且有 3 個未完成 Java 檔引用不存在的方法，不能直接以此 checkout 全量重建。
- 現有產物：C: kit `output` 有 1.1.16、1.1.17、1.1.18-calendarfix；簽章指紋驗證值 `208672b8161fec806673848ec7136a2a39c2f95bb33a07528dc6faf8a37a5c25`（Build-SyncFix 內檢查），`/.well-known/assetlinks.json` 需一致。

### 長期修復方案（本次不硬做重建）

1. 取回或還原與 1.1.13+ baseline 相符的 Android 原始碼（先查其他備份/舊機器；若無，再評估以 APK decompile 僅作對照由人工補回原生語音與 todo widget 的 Java/資源，不直接覆蓋 baseline 編譯產物）。
2. 修正目前 checkout 的 3 個未完成 Java 檔、補齊原生語音橋接與完整 widget 實作，讓 `./gradlew assembleRelease` 能產出功能等價 APK。
3. 版本單一來源：build.gradle.kts（或 version.properties）與 release patch 腳本共用 versionCode/versionName；加入 CI/測試檢查 APK manifest 版本與 asset 內容。
4. 用既有 release keystore（private keys 搬到 M: 後）簽章，驗證簽章指紋與 `assetlinks.json`，先在測試機以 `adb install -r` 驗證語音/widget/同步，再更新手機。
5. 保留 `release-tools` patch 流程作為過渡與回滾方案，直到全量重建通過。

## 待使用者決定

1. C: 合併方案是否同意（搬移 kit 資產到 M:、是否搬 toolchain/cache、C: 要保留/改名/刪除）？破壞性動作需明確同意。
2. 是否刪除 `M:\dev\projects\lifetempo-app\data\owner-token.bak-20261224`（確認手機/小秘書目前 token 正常後）。
3. `package-lock.json`（未追蹤、92 bytes 空殼）與目前未提交修改是否要提交/整理成 commit。
4. M: 現有未提交時區修改是否為使用者有意保留的最新工作（目前保留不動）。
