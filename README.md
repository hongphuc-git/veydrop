<!-- SPDX-License-Identifier: MIT -->
<img src="icons/128.png" alt="" width="64">

# Veydrop

<p align="left">
  <a href="https://github.com/hongphuc-git/veydrop/stargazers"><img src="https://img.shields.io/github/stars/hongphuc-git/veydrop?style=flat&color=6aa6f8" alt="GitHub Stars" /></a>
  <img src="https://img.shields.io/badge/Chrome-125%2B-4285F4?style=flat&logo=googlechrome&logoColor=white" alt="Chrome 125+" />
  <img src="https://img.shields.io/badge/License-MIT%20%2B%20Apache--2.0-0e75b6?style=flat" alt="License" />
</p>

> ⭐ If you find **Veydrop** useful, consider giving the repo a **Star** and following [@hongphuc-git](https://github.com/hongphuc-git)!

Independent Chrome extension fork based on [YouTube Downloader 2.9.3](https://github.com/avi12/youtube-downloader). This repository contains a **compiled distribution**, not the upstream TypeScript project or a reproducible source build. It is not an official release from Avi or YouTube.

> **Development snapshot, not a ready-to-install release.** The FFmpeg binary and an embedded API key are intentionally omitted. Conversion and some metadata requests may fail. No complete end-to-end test has been performed on this public snapshot.

## Local setup

Supply your own compatible and appropriately licensed FFmpeg core at `ffmpeg/ffmpeg-core.wasm` before testing. Keep that binary out of version control. The playlist view shows queue order, transfer progress and save status. Vietnamese episode titles use a generic series naming rule.

1. Clone this repository. Use Chrome 125 or newer. If you have a trusted local copy of the upstream 2.9.3 Chrome build, run the following with Node.js from the repository root:

   ```sh
   node setup-ffmpeg.mjs "/path/to/upstream/ffmpeg/ffmpeg-core.wasm"
   ```

   The helper checks the SHA-256 of the reference build, refuses to overwrite existing files and needs no account. It does not download software or grant redistribution rights. A native FFmpeg executable is not a substitute. See [FFmpeg licensing](https://ffmpeg.org/legal.html).
2. Let any current transfers finish. Disable other copies of the extension to avoid duplicate controls.
3. Open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Select the directory containing `manifest.json`.
4. Refresh your YouTube tab. Open the extension and select **Activity** for session diagnostics. Close with Escape or Close.

Use only with media you have permission to save and in accordance with applicable terms. Downloads and conversion can fail. Check the output duration and playback before relying on a file.

## Fork changes

- `popup.html`, `studio.css`, `studio.js` and the popup bundle: compact header, system light/dark themes, transfer cards, separate activity dialog and credits. The interface uses English with Vietnamese diagnostics.
- `manifest.json`: Veydrop name, custom icons and toolbar title. Upstream version retained for compatibility.
- Background, popup, offscreen and mux bundles: Local Fix 8 changes to the audio queue, transfer reporting, timing checks and MP3 conversion. End-to-end audio reliability is not certified.
- Distribution only: removed embedded GA measurement credentials, disabled the GA sender and uninstall reporting setup. Omitted stale source maps and Chrome-generated metadata. The upstream release checker still targets the upstream project, not this fork.

## Permissions and distribution

Review `manifest.json` and `rules/` before installation. This extension requests YouTube and Googlevideo host access, tabs, scripting, network request observation and modification, downloads, offscreen processing, storage, alarms and notifications. It uses extension storage for state and history; this archive does not include a browser profile. Do not publish personal screenshots or session logs.

Before redistributing binaries, verify the licensing and corresponding-source obligations of the separately supplied FFmpeg WebAssembly build and other dependencies. The upstream Apache license does not by itself establish the terms of every third-party binary.

## Licensing by file

- **MIT** — original Veydrop modules, documentation and replacement icons listed in [the file map](THIRD_PARTY_NOTICES.md). See [LICENSE-MIT](LICENSE-MIT).
- **Apache-2.0** — inherited YouTube Downloader code, including modified upstream files. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

These licenses cover different files. The whole extension is **not** offered under MIT alone. Third-party components retain their own terms.

## Attribution

YouTube Downloader
Copyright (c) 2021-2026 Avi (avi12) <avi6106@gmail.com>
https://github.com/avi12/youtube-downloader

This product includes software developed by Avi (avi12).

See [LICENSE](LICENSE) and [NOTICE](NOTICE). Keep these notices with copies and derivatives.

## Playlist MP3 → folder (experimental)

Reload the extension and refresh the YouTube playlist tab. In the popup, press **MP3**, choose a writable directory, inspect the scan and start the missing items. Keep both tabs open so direct folder writes stay authorized; if the batch tab is closed mid-queue, encoded MP3 files fall back to Chrome Downloads under `Veydrop/` instead of being discarded. Playlist metadata lookup falls back to the watch page when the player API omits `streamingData`, using smaller batches with one retry pass. Folder writes use a browser directory handle stored in extension IndexedDB per pending item. Successful saves remove that job; failed or interrupted jobs may leave handles until extension data is cleared. These files do not use Chrome download history. Name matching is not duration or integrity validation. Do not edit the destination during a transfer. A failed write may leave an empty file; inspect it before re-running. This fork modifies the YouTube content script, offscreen processor and popup for this feature.

<!-- star-callout -->
---

⭐ **Support this project:** If you find this repository helpful for your study or research, please consider giving it a **Star** on GitHub and following [@hongphuc-git](https://github.com/hongphuc-git). Completely optional — the repository remains open for everyone to explore and learn from.
