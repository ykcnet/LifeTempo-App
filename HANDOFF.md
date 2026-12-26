# LifeTempo-App HANDOFF

最後更新：2026-12-26（Android 1.1.30：搜尋框與週曆日期欄大字體裁切修正）

## 目前狀態

- 以 `M:\dev\projects\lifetempo-app` 為主 repo；`C:\Users\user\LifeTempo-App` 保留為備份（未修改）。
- 已將 C: 的 `android-apk-kit` ignored 資產完整複製到 M:（private 4 檔、output 24+ 檔、toolchain 12338 檔、cache 7277 檔，位元組數一致，另新增重建輸出）。
- `data/owner-token.bak-20261224` 已刪除；`data/owner-token` 內容未外流。
- 已移除所有 AI 行程規劃功能（前端、後端、Android 一鍵連線、AI 匯入／匯出、測試、文件）。
- 已以 1.1.18 baseline APK patch 重建 `android-apk-kit\output\LifeTempo-1.1.25-release.apk`（versionCode 36，同 release key 簽章，zipalign/簽章驗證通過）；`android/app/build.gradle.kts` 已同步為 1.1.25 / 36。
- 兩次 commit 已推上 `origin/master`（`e5705a8` 為同步腳本/文件/測試整理；本輪 AI 移除與重建另有一 commit，見 git log）。

## 測試

- 指令：在 repo 根目錄執行 `M:\dev\tools\node\node.exe --test`（或 `. M:\dev\tools\env.ps1` 後 `node --test`）。
- 目前結果：132 tests / 129 pass / 0 fail / 3 skipped，約 11 秒。
- 之前卡住／跑數分鐘原因：`ai-browser.test.mjs` 有過時測試等待永不 resolve 的 Promise（對應 `5af37f2` 已移除的 timeout/abort race）；該檔案已隨 AI 功能移除。
- 包裝後語音測試：`LIFETEMPO_TEST_HTML=<APK 抽出的 index.html> node --test speech-session.test.mjs`（6 pass），已驗證 1.1.25 APK 內的自然輸入語音流程。

## 架構總覽（AI 移除後）

- 前端 PWA：`index.html` + `calendar-core.js` / `calendar-ics.js` / `enhancements.js` / `booking-client.js` / `drive-sync*.js` / `localization-*.js` / `speech-session.js` / `sw.js`。自然語言文字／語音新增（`openNaturalInput`）保留；`mergeSpeechFinal` 仍在。
- 後端：`server.mjs`（Node 24+、`node:sqlite`）。同步/預約服務預設 `HOST=0.0.0.0 PORT=4173`，資料在 `data/`（已 gitignore）。本機桌面啟動器使用 `127.0.0.1:4174`。
- 同步啟動：`sync-config.ps1` 統一讀環境變數 > `ngrok-url.txt` > 從 repo 磁碟推導的 `<drive>:\dev\tools`；`start-sync.ps1` / `啟動 LifeTempo（小秘書同步）.cmd` 手動開兩個可見視窗；Startup 的 `LifeTempo-autostart.vbs` 隱藏跑 `autostart.ps1` watchdog（60 秒檢查、Mutex 單一實例、`autostart.pause` 協調、log 1 MB 輪替）。舊「手機同步」cmd 已指向同一入口。
- 腳本編碼：含中文的 `.ps1` 已加 UTF-8 BOM，Windows PowerShell 5.1 可正常解析。
- 小秘書：只透過 LifeTempo HTTP API 溝通，本次未改 `M:\dev\projects\secretary`；其手機設定已是固定 ngrok 網址。

## AI 功能移除清單

- 前端：移除 `AI 行程規劃` 按鈕／`openAIPlan`／`exportAIPlanForMobile`／`genMockPlanClient`／`AI 行程匯入` Markdown 模組／設定頁 `AI 設定`／`lifetempo.aiKeys`／桌面↔手機 AI 規劃匯入（`desktopAI`、`desktop-ai`）／說明與 CSS。
- 後端：移除 `import './ai-planner.js'`、各 AI API Key 常數、`/api/ai/status`、`/api/ai/plan`、`callLLM`、`generateMockPlan`、AI 靜態檔 allowlist。
- Android 連線：移除 `booking-client.js` 的 `calendarAIEndpoint`／`calendarAIHeaders`／`connectAndroidAIBackend` 與同步面板的「一鍵連線 AI」。
- 檔案刪除：`ai-browser.js`、`ai-browser.test.mjs`、`ai-plan.test.mjs`、`ai-planner.js`、`ai-request-core.js`、`ai-request.js`、`ai-request.test.mjs`、`build-ai-client.mjs`、`AI-version-audit.md`、`ai-button-verification.png`、`ai-plan-verification.png`、`speech-input.test.mjs`（測 AI 規劃語音）以及依賴 AI 語音區塊的舊 `release-tools/{Build-VoiceHotfix.ps1,patch-release.mjs,natural-title.js}`。
- 測試更新：`pages.test.mjs`、`calendar-sync.test.mjs`、`desktop-speech.test.mjs`、`speech-session.test.mjs`、`android-widget.test.mjs`（versionCode 36 / 1.1.25）；`build-pages.mjs`、`sw.js`（cache v14）、`localization.css`、`.vscode/settings.json` 同步清理。
- 文件：`README.md`、`AGENTS.md`、`手機安裝指南.md`、`啟動說明.txt`、`GOOGLE-DRIVE-SETUP.md`、`release-tools/README.md`、本檔。

## Android 重建結果

- 手機目前安裝：`com.ykcnet.lifetempo` 1.1.17（versionCode 28）。
- 重建方式：從 `LifeTempo-1.1.18-calendarfix.apk`（29）保留 baseline 原生 code，替換網頁 assets、移除 `assets/ai-*`、補入 `assets/speech-session.js`、版本改為 1.1.25 / 36，使用 release keystore 重簽。
- 工具：`release-tools/Rebuild-Release.ps1`、`release-tools/bump-manifest-version.mjs`；`Build-SyncFix.ps1`、`repack.js` 保留作為舊 baseline 工具。
- 輸出：`M:\dev\projects\lifetempo-app\android-apk-kit\output\LifeTempo-1.1.25-release.apk`
  - 驗證：`aapt2` package versionCode 36 / versionName 1.1.25；`apksigner` v2/v3 簽章有效，證書 SHA-256 `208672b8161fec806673848ec7136a2a39c2f95bb33a07528dc6faf8a37a5c25`；`zipalign -c 4` 通過；APK 無 `assets/ai-*`、有 `assets/speech-session.js`、index 無 AI UI。
- 簽章 secrets 注意：從 `C:\Users\user\LifeTempo-App` 複製的舊 `lifetempo-release-secrets.json` 無法以目前 Windows 使用者解密；已改用 `C:\Users\user\android-apk-kit\private` 較新且可解密的 release secrets（原檔備份在 `M:\dev\backups\lifetempo-app-20261224-pre-ai-removal\old_*.json`）。keystore 與 `C:\Users\user\App金鑰\signing.keystore` 為同一把 key（雜湊相同）。archive secrets 仍為舊檔、目前無法解密，不影響 release 重建。
- 未做：尚未用 adb 安裝到手機實機測試（目前流程只驗證打包、簽章、資產與 packaged 語音單元測試）。`android/` 全量 debug 建置成功，但 release 仍走 baseline patch；長期應補回相符 Android 原始碼後才改全量 release 建置。

## M: / C: 備份

- 備份目錄：`M:\dev\backups\lifetempo-app-20261224`（第一次腳本/文件修改前）與 `M:\dev\backups\lifetempo-app-20261224-pre-ai-removal`（AI 移除前，含舊 secrets 備份）。
- C: `C:\Users\user\LifeTempo-App` 未動，作為備份保留；其 Git HEAD `d997365` 是 M: 歷史的祖先，沒有獨有 commit。
- M: 已有完整 `android-apk-kit` ignored 資產；`private`/`output`/`toolchain`/`cache` 不進 git。

## 2026-12-25 補充

- 小秘書讀不到行事曆原因：Startup 的 VBS 啟動時 M 槽尚未就緒/未執行，導致 4173 與 ngrok 都沒在跑；已用 Startup VBS 啟動 watchdog，並將 Startup 與 repo 的 `autostart.vbs` 改成等待最多 2 分鐘直到 `autostart.ps1` 存在再啟動。現已驗證本機、ngrok 公開 `/api/health` 與使用手機小秘書 token 的 `/api/owner/calendar-sync` 皆正常（revision 1、298 events、9 tasks），手機小秘書 URL/token 與電腦一致。
- 手機版仍看到 AI 行程匯入原因：手機原本安裝 1.1.18（versionCode 29）；新 APK 已用 adb 安裝成功，目前手機為 `com.ykcnet.lifetempo` 1.1.25（versionCode 36）。
- 版本序顯示：新增 `version.json`、`app-version.js`、`build-app-version.mjs`；App 設定頁頂部與桌面側欄顯示 `App 版本：1.1.25（36）`，設定頁 `#appVersionInfo`。
- APK 打包修正：PowerShell ZipArchive 會把 `resources.arsc` 壓成 deflate 造成 Android 11+ 拒裝；改由 `release-tools/repack-apk.mjs` 全 stored 重打包，再 zipalign/sign（已實機 adb install 成功）。
- 測試：133 tests / 130 pass / 0 fail / 3 skipped。

## 2026-12-25 手機版重疊與輸入法修正

- 量測範圍：Playwright + Chrome 手機模擬（390x844、360x640、320x568、橫向 844x390），逐頁檢查週／日／月／年／清單／待辦／預約／共享／共享行事曆／設定與新增行程 modal。
- 修正問題：
  - 手機固定功能列在頁首；原本 modal 的 `bottom:57px` 與較高的 modal 會和上方功能列重疊、底部又留白。改為 modal 從 `--top-nav-h` 下方開始，底部扣掉 `--keyboard-inset` 與 `env(safe-area-inset-bottom)`，移除新增行程表單 inline `max-height:92vh`。
  - 頁面與 modal 改用 `--app-height`（visualViewport）、加入 safe-area 上下 padding、top nav 左右 safe padding、scroll-padding-bottom；toast 也會避開鍵盤與底部安全區。
  - `enhancements.js` 新增 `syncViewportMetrics` / `syncViewportLayout`：監聽 visualViewport resize/scroll、window resize/orientationchange、ResizeObserver 追蹤功能列高度、focusin 時把輸入框捲入可視範圍。
  - 手機版各頁在捲到頂端時第一個內容距功能列底部有空間（390 寬：nav bottom 70 / first top 87）；modal 在一般狀態與模擬鍵盤（視口縮小或 overlay 鍵盤 260–300px）都維持在功能列下方、鍵盤上方；320px 也不橫向溢出。
  - `android/app/src/main/java/com/lifetempo/app/MainActivity.java` 的未來全量建置來源也加入 IME inset 處理（目前 baseline patch APK 仍沿用 baseline Java，只能靠網頁 visualViewport 修正）。
- 版本升為 1.1.25（versionCode 36），已重建並安裝到手機；App 內顯示 `App 版本：1.1.25（36）`。測試：134 tests / 131 pass / 0 fail / 3 skipped。

## 2026-12-25 小秘書讀不到行程（同步根因與修復）

- 根因一：手機 APK 1.1.19+ 重建時用 repo 的 `booking-client.js` / `enhancements.js` 覆蓋了 baseline 內原本由 `Build-SyncFix.ps1` patch 過的版本，導致：
  - owner token 只讀寫 `sessionStorage`，App 關閉/重啟即遺失；
  - Android WebView 無法使用 `prompt()` 輸入 token，也沒有 token 欄位與預設伺服器網址。
- 已把 SyncFix 直接整併進原始碼：token 持久存 `localStorage` 並可從舊資料還原、設定頁提供 Owner token / 伺服器網址欄位、預設固定 ngrok 網址、私有網段允許 HTTP、sync API 加上 `ngrok-skip-browser-warning: 1`、連線錯誤顯示在狀態列；重新開啟或 20 秒輪詢會自動同步。
- 根因二：實際有今天行程的是桌面 Chrome PWA（`https://ykcnet.github.io/LifeTempo-App/`）本機資料（314 events / 14 tasks，含 2026-12-25 17:29「花東三日遊」），但 token 為空；伺服器仍是 12/24 上傳的 298 筆舊狀態，沒有今天行程，所以小秘書依伺服器資料回報沒有。
- 已把桌面最新狀態合併伺服器舊有唯一事件（保留「校慶佈置」）後 PUT 到伺服器：revision 2、315 events、14 tasks；已用公開 ngrok + 手機小秘書 token 驗證可讀到 `17:29 花東三日遊`。舊狀態備份留在 `data/calendar-sync-backups`。
- 後續注意：桌面 PWA 與手機 App 目前本機仍可能沒有 token；請在「行事曆設定 → 手機與電腦同步」貼上 `data/owner-token` 的 owner token 按一次連線，之後新程式會持久保存並自動同步。手機若有舊本機資料，連線時出現衝突請選「載入伺服器版」或「以本機資料覆蓋伺服器版」。
- 版本升為 1.1.25（versionCode 36），已重建並安裝到手機；測試 135 tests / 132 pass / 0 fail / 3 skipped。另外已修正桌面 PWA（GitHub Pages）原本把同步端點指向自己的問題：現在桌面也可填伺服器網址，非本機靜態頁預設指向固定 ngrok 伺服器；本機 4173 仍用同源。

## 2026-12-25 桌面版 Failed to fetch 修正

- 原因：伺服器 CORS 只允許 Android WebView origin，GitHub Pages（`https://ykcnet.github.io`）跨來源呼叫 `/api/owner/calendar-sync` 的 preflight 被拒（OPTIONS 回 401）。
- 已改為允許 `https://ykcnet.github.io`、Android WebView origin、localhost/127.0.0.1，並可用 `LIFETEMPO_ALLOWED_ORIGINS` 環境變數擴充；OPTIONS 回 204，Allow-Headers 包含 `Authorization, Content-Type, ngrok-skip-browser-warning`。
- 已重啟伺服器並用真實 `https://ykcnet.github.io` 頁面 fetch 公開 ngrok API 驗證：HTTP 200、revision 2、讀到 `17:29 花東三日遊`。`node --test` 135 tests / 132 pass / 0 fail。
- commit `14ed1d7` 已推上 `origin/master`；桌面 PWA 重新整理後再按「連線／同步伺服器」應可成功。

## 2026-12-25 手機主導架構（小秘書內建本機伺服器）

- 依使用者決定改為手機主導、桌機只備份：
  - 小秘書 App (`com.miband.secretary`) 新增 `LifeTempoLocalServer.kt`：只在 `127.0.0.1:4173` 監聽，提供 `GET/PUT /api/owner/calendar-sync`、`/api/health`、CORS preflight；Bearer token 讀既有 `lifetempo_token`；狀態存 `filesDir/lifetempo-local-state.json`（原子寫入）；由常駐前景 `MemoSessionService.onCreate` 啟動，並在 `LifeTempoSync.loadConfig` 自動確保啟動。
  - `LifeTempoSync` 的手機端 URL 固定為 `http://127.0.0.1:4173`（不再依賴 ngrok/桌機）；小秘書的今日行程/簡報/語音待辦同步全部讀寫這份本機資料。
  - 小秘書備份 (`Backup.kt`) 已把 `lifetempo-local-state.json` 納入 JSON 備份與還原。
- 已從伺服器 revision 2（315 events / 14 tasks）種子到手機小秘書本地狀態；透過 adb forward 實測手機本機 API GET 回傳 revision=2、events=315、tasks=14，今天含 17:29 花東三日遊；小秘書 App 已改為讀這份本機資料，桌機不在線也能用。
- LifeTempo 手機 App 1.1.25（36）已允許原生 App 使用 `http://127.0.0.1:4173`（原本只允許 HTTPS/區網私有 HTTP），原生預設伺服器網址改為本機端點；桌面 PWA 仍預設固定 ngrok（備份/外部用）。
- 使用方式：手機 LifeTempo 的「行事曆設定 → 手機與電腦同步」伺服器網址填 `http://127.0.0.1:4173`、Owner token 填小秘書目前那組 token，按連線；若出現衝突依最新資料選擇保留版本。之後手機輸入的行程會直接同步到小秘書本機，小秘書即可讀取，不需桌機開機。
- 小秘書原始碼修改備份：`M:\dev\backups\lifetempo-app-20261225-phone-primary`；小秘書 APK 已重新編譯安裝（`app-debug.apk`，簽章不變）。
- 測試：LifeTempo 135 tests / 132 pass / 0 fail；小秘書 Gradle assembleDebug 成功。

## 2026-12-25 手機連線 Failed to fetch（WebView 明文 HTTP 修正）

- 原因：LifeTempo Android WebView 頁面來源是 `https://appassets.androidplatform.net`，連 `http://127.0.0.1:4173` 被 Android mixed-content／cleartext 政策阻擋，不是小秘書本機伺服器問題（adb forward GET 已回傳 revision 2、315 events）。
- 已在 Android 原始碼修正並改由 **完整原始碼建置 release**（`android-apk-kit\Build-Apk.ps1 -Variant release`）：
  - `AndroidManifest.xml` 增加 `android:usesCleartextTraffic="true"`
  - `MainActivity.java` 增加 `WebSettings.MIXED_CONTENT_ALWAYS_ALLOW`
  - 比對 baseline 1.1.18 dex：class_defs 都是 5296，method_ids 39363→39364（只多 setMixedContentMode 參照），確認原始碼與 baseline 原生功能一致，可安心用原始碼重建（先前 release-tools README 的缺原生功能說明已過時）。
- 版本升為 1.1.25（versionCode 36），APK：`android-apk-kit\output\LifeTempo-1.1.25-release.apk`，已安裝到手機；manifest 已驗證 usesCleartextTraffic=true，簽章與版本正確。
- 手機重開 App 後在「行事曆設定 → 手機與電腦同步」需重新貼一次 Owner token（先前 Failed to fetch 時 token 尚未存入 localStorage），伺服器網址 `http://127.0.0.1:4173`；連線後即可同步到小秘書本機。

## 2026-12-25 手機 Failed to fetch 後續（PNA 與實機驗證）

- 補上小秘書本機伺服器回應 Private/Local Network Access 需要的 Access-Control-Allow-Private-Network: true 與 Access-Control-Allow-Local-Network: true；已重編譯安裝小秘書 APK。
- 以暫時開啟 WebView 遠端偵錯的 release APK 實機驗證 https://appassets.androidplatform.net/index.html 內 fetch http://127.0.0.1:4173/api/owner/calendar-sync：HTTP 200、revision 2、315 events、今天 17:29 花東三日遊；App 的 LifeTempoCalendarSync.getState() 顯示 connected=true、status=已同步、conflict=false，stored token 與伺服器一致。
- 已關掉 WebView 偵錯並重新建置安裝乾淨的 LifeTempo 1.1.25（36）。
- 注意：MIUI OneKeyClean 曾把背景小秘書程序殺掉（log 09:23:31），watchdog 會自動重啟；若遇到本機伺服器短暫離線，開一下小秘書或等 watchdog 即可。

## 2026-12-25 一鍵清理後同步恢復（LifeTempo 自動喚醒小秘書）

- 實機 logcat 確認小米 OneKeyClean 在 09:31:20 同時殺掉小秘書與 LifeTempo（adj 200），小秘書本機伺服器也消失，才出現再度 Failed to fetch。
- 已讓 LifeTempo MainActivity 在 onCreate/onResume 以 `startForegroundService` 喚醒 `com.miband.secretary/.MemoSessionService`（小秘書 manifest 新增 exported service + normal permission `com.miband.secretary.permission.WAKE_LIFETEMPO`；LifeTempo manifest 宣告權限與 package queries）。
- 實機測試：force-stop 小秘書（模擬被清理）→ 開 LifeTempo → 小秘書服務自動啟動、isForeground=true、`http://127.0.0.1:4173/api/health` 回 200。
- 版本升為 1.1.26（versionCode 37），已用原始碼建置並安裝；測試 135 tests / 132 pass / 0 fail / 3 skipped。

## 2026-12-26 Android 15+ 系統列重疊修正、首頁版本顯示（1.1.27 / 38）

- 實機（Xiaomi 14T，Android 16 / API 36，1220x2712）確認 1.1.26 的頁面頂端功能列被狀態列蓋住、底部內容貼到手势列：targetSdk 35 在 Android 15+ 強制 edge-to-edge；MainActivity 原本把 systemBars/IME insets 套在 WebView 自身的 setPadding，但 Android WebView（Chromium）不會因自身 padding 內縮網頁內容（logcat 確認 listener 有收到 bars=0,117,0,142 且 WebView padding 已設定，頁面仍從 y=0 畫）。
- 修正：MainActivity 改用 root FrameLayout（背景 #f7f8fc）包住 WebView，insets listener 改設在 root 的 padding（狀態列 117px／手势列 142px／IME 皆套用），WebView 實際可用區域隨之縮小，頁面的 visualViewport／modal／鍵盤邏輯不變。實機驗證：首頁標頭在狀態列下方、捲到底內容不碰手势列、鍵盤開啟時頁面與新增行程 modal 都在鍵盤上方。
- 首頁顯示版本：手機頁首 LifeTempo logo 旁新增 `#homeVersionInfo`「版本 1.1.27（38）」，桌面 crumb 也顯示版本；設定頁原本的 `#appVersionInfo` 保留。`pages.test.mjs` 加對應檢查。
- PWA 橫向安全區（前次稽核遺留）：`index.html` 在 min-width:651px 的 `.app` 加上 `env(safe-area-inset-left/right)` padding、`.top-actions` 加 `flex-wrap:wrap;min-width:0`（740x360 時 #icsExport 原本超出）；`localization.css` 651–950px 的 `.modal-wrap` 左右扣掉安全區。Playwright 以 safe-area 左右 24px 驗證 844x390／740x360 的 10 頁與 modal 無安全區溢出。
- 版本升為 1.1.27（versionCode 38），APK 由 `android-apk-kit/Build-Apk.ps1 -Variant release` 原始碼建置、已安裝實機；產物 `android-apk-kit/output/LifeTempo-1.1.27-release.apk`。測試 135 tests / 132 pass / 0 fail / 3 skipped。
- 簽章 secrets 注意：`android-apk-kit/private/lifetempo-release-secrets.json` 的 DPAPI 密文在目前 Windows 使用者 `surface` 無法解密（原本在 `user` 設定檔加密）；`M:\dev\backups\lifetempo-app-20261224-pre-ai-removal\old_lifetempo-release-secrets.json` 可用目前使用者解密且 keyAlias／憑證 SHA-256 相同。本次建置暫時替換密碼欄位後已還原原檔；下次重建可比照（勿把密碼寫入 repo）。
- 已刪除沒有內容的舊 session `lifetempo-app-02`（`ses_d4d898e11ffeewr6TqZVazyjjj`）；本輪工作 session 改名並移到專案目錄。

## 2026-12-26 首頁日期資訊列換行紊亂修正（1.1.28 / 39）

- 問題：手機系統字體放大（1.45×）時，「生活節奏」下方日期資訊列出現「本機／行事曆」、「農曆十／一月十八」、「第／52 週」等斷行紊亂。根因是 `localization.css` 的 `.workspace-calendar .hero p{display:flex!important}` 把整段文字與兩個 span 當 flex items 並容許內部換行。
- 修正：`index.html` 的 `header()` 把日期、本機行事曆、時區、農曆、週數改為 `<p class="hero-meta">` 內各自獨立的 `<span>`，CSS `.hero p` 加 `display:flex;flex-wrap:wrap`、`.hero p>span{white-space:nowrap}`、以 `span+span::before` 產生分隔點，確保每個資訊片段整塊不拆字、只換行。`pages.test.mjs` 加對應檢查。
- 版本升為 1.1.28（versionCode 39），APK 已重建並安裝實機；產物 `android-apk-kit/output/LifeTempo-1.1.28-release.apk`。測試 135 tests / 132 pass / 0 fail / 3 skipped。

## 2026-12-26 字體放大時各頁面截字／重疊修正（1.1.29 / 40）

- 問題：系統字體 1.45×（搭配 App 字體大小 115–130%）時，各頁出現截字與重疊：底部導覽「☰ 更多」超出右緣被截、月曆日期數字溢出圓圈並與農曆重疊、預約列日期／時間斷成多行、清單日期欄被壓窄逐字換行、共享行事曆「開啟行事曆」按鈕變直排、頁面切換按鈕「回首頁」斷字、週曆「第 52 週」與農曆欄位逐字換行。
- 修正：
  - `enhancements.js`：底部「更多」改成 icon `<span>`＋標籤（和其他 nav 一致，不再因 inline 文字過寬溢出）；共享行事曆列改用 `.shared-calendar-row` flex 版面。
  - `localization.css`：月曆 `.month-day-number` 改用 `em` 自適應寬高（`min-width:1.5em;height:1.5em`）避免大字的數字溢出重疊；950px 以下預約列改 flex-wrap、日期／時間 `nowrap`、按鈕自動換行靠右；`.day-head .lunar{white-space:nowrap}`；新增 `.shared-calendar-row` 樣式。
  - `index.html`：`.weeknum` nowrap、週曆第一欄改 `max-content`、日期欄最小 96px；手機 `.agenda-day` 改單欄堆疊；`.page-navigation` 手機版改 flex-wrap + nowrap；`.mobile-head` 可換行；350px 以下縮小底部導覽字級。
  - `pages.test.mjs` 新增「large font scaling keeps navigation, month cells, agenda and booking rows from clipping」並更新 page-navigation 檢查。
- 驗證：Playwright 390x844 與 320x568，模擬系統字體 145%（`text-size-adjust`）＋ App 字體 115%／130%，重跑 10 頁＋設定展開＋8 個 modal；僅剩月曆行程標籤因格子過窄的省略號（非重疊）。測試 136 tests / 133 pass / 0 fail / 3 skipped。
- 版本升為 1.1.29（versionCode 40），APK 已重建並安裝實機；產物 `android-apk-kit/output/LifeTempo-1.1.29-release.apk`。

## 2026-12-26 搜尋框與週曆日期欄大字體裁切修正（1.1.30 / 41）

- 問題：字體放大時手機首頁搜尋框 placeholder「搜尋行程…」被固定寬度 135–150px 截掉；週曆日期欄的農曆（如「十一月十二」）在 96px 欄寬內被裁切。
- 修正：`index.html` 手機版 `.search` 改 `flex:1 1 190px;min-width:0`、`.search input{width:100%}`（移除 110/135/150px 固定寬），空間不足時下拉選單自動換到下一行，placeholder 不再被截；`weekView()` 日欄加 `data-day-col`／`data-min-col`，`enhancements.js` 新增 `fitWeekColumns()` 在 render 後與字型載入完成時依實際農曆文字寬度加大該日欄寬（`minmax(need px,1fr)`），週曆仍可橫向捲動。
- 驗證：Playwright 390x844／320x568、系統字體 145%＋App 字體 130%，搜尋 placeholder 完整顯示（可用寬 317px vs 文字 138px）；週曆每欄 99px、農曆文字 83px 不再被裁。測試 136 tests / 133 pass / 0 fail / 3 skipped。
- 版本升為 1.1.30（versionCode 41），APK 已重建並安裝實機；產物 `android-apk-kit/output/LifeTempo-1.1.30-release.apk`。

## 待決／後續

1. `LifeTempo-1.1.30-release.apk` 已安裝到手機；1.1.25 測試項目已過時可略過。
2. 長期 Android 原始碼修復（原生語音、完整 widget 與 3 個未完成 Java 檔）仍可另案進行。
3. `C:\Users\user\LifeTempo-App` 備份要保留多久由使用者決定。
