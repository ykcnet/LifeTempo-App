# LifeTempo Android release tools

手機上最後由 patch 流程產出的 baseline 是 `LifeTempo-1.1.18-calendarfix.apk`（versionCode 29，versionName 1.1.18）。目前 repo checkout 的 Android 原始碼仍缺少 baseline 的原生語音與完整 widget 實作，因此不直接用 `android/` 全量重建；改由 baseline APK 替換網頁資產並保留其原生編碼。

## 重建 release APK（目前流程）

2026-12-25 起已確認 `android/` 原始碼與 baseline 1.1.18 原生 class/method 一致，release 由原始碼建置（可改 MainActivity / AndroidManifest）：

```powershell
. M:\dev\tools\env.ps1
.\android-apk-kit\Build-Apk.ps1 -Variant release
# 產出 android-apk-kit\output\LifeTempo-release.apk
```

以下 `Rebuild-Release.ps1` 為舊 baseline patch 流程，保留給緊急回退使用：

```powershell
. M:\dev\tools\env.ps1
.\release-tools\Rebuild-Release.ps1
```

- 預設 baseline：`android-apk-kit\output\LifeTempo-1.1.18-calendarfix.apk`
- 預設輸出：`android-apk-kit\output\LifeTempo-1.1.24-release.apk`（versionCode 35，versionName 1.1.24）
- 腳本會驗證 baseline 簽章指紋 `208672b8161fec806673848ec7136a2a39c2f95bb33a07528dc6faf8a37a5c25`，以 `bump-manifest-version.mjs` 修改 AndroidManifest.xml 版本（版本取自 `version.json`），用 `repack-apk.mjs` 以全 stored 重新打包並替換 baseline 內的網頁 assets（移除 `assets/ai-*`、補上 `assets/speech-session.js`），使用 `android-apk-kit\private\keys\lifetempo-release.keystore` 與 DPAPI secrets 重簽，最後執行簽章與 zipalign 驗證。注意 `resources.arsc` 必須 stored 且 4-byte 對齊，否則 Android 11+ 安裝會失敗。
- `Build-SyncFix.ps1` 與 `repack.js` 保留作為舊 baseline 的同步修正與重打包工具。
- 舊的 `Build-VoiceHotfix.ps1`、`patch-release.mjs`、`natural-title.js` 依賴已移除的 AI 規劃語音區塊，已刪除（可從 git 歷史 `e5705a8` 找回）。

## 簽章與祕密

- `android-apk-kit\private` 已被 gitignore，不可提交。`lifetempo-release-secrets.json` 是 Windows DPAPI 加密，只能在目前 Windows 使用者下解密；若搬機器需重新匯入原始 `signing-key-info.txt` 與 keystore。
- 同一把 release key 也用於 `C:\Users\user\App金鑰\signing.keystore`（證書指紋相同），可用於核對。

## 長期修復

目前仍是以 baseline patch 維持功能完整；長期應還原相符的 Android 原始碼、補齊原生語音與完整 todo widget，再改由 `android/` 全量建置。詳見 `HANDOFF.md`。
