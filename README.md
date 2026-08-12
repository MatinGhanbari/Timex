# ⏱️ WORKLOG PRO — Telegram Mini App Time Tracker

> A lightweight, feature-rich, and **100% Serverless** Work Log & Time Tracking Telegram Mini App powered by **Cloudflare Workers** and **Cloudflare KV Storage**.

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)
![Telegram Mini App](https://img.shields.io/badge/Telegram_Mini_App-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

---

## 🌟 Why WORKLOG PRO?

Most time-tracking tools require paid subscriptions, server maintenance, or complex databases. **WORKLOG PRO** runs completely **FREE** on Cloudflare’s Edge network!

- 💸 **0$ Server Cost:** Runs 100% on Cloudflare Workers & KV free tier (No VPS or dedicated server needed).
- 📱 **Native Telegram Mini App UI:** Fits seamlessly inside Telegram with Haptic Feedback support.
- ⚡ **Ultra-Fast & Serverless:** Single-file architecture deployed globally on Cloudflare’s edge network.

---

## ✨ Key Features

- ⏱️ **Live Session Timer:** One-tap Clock-In and Clock-Out with active time visualization.
- 🎯 **Milestone Alarms:** Visual progress bar, in-app audio chime, and haptic feedback on target completion.
- 📆 **Dual Calendar Support:** Full support for both **Jalali (Persian)** and **Gregorian** calendar systems.
- ⚙️ **Custom Cycles & Timezones:** Set custom billing cycle start days (e.g., 1st of every month) and timezones (`Asia/Tehran`, `UTC`, `Europe/Berlin`, `America/New_York`, etc.).
- 📊 **Direct Excel (.xlsx) Delivery:** Generate monthly work log spreadsheets with SheetJS and receive them directly in your Telegram chat via Telegram Bot API.
- 📝 **Session Notes:** Attach optional work descriptions or task notes to any clocked session.
- 🗑️ **Log Management:** Review monthly total work hours, delete individual entries, or clear entire monthly cycles.

---

## 🛠️ Architecture & Tech Stack

- **Runtime:** Cloudflare Workers (JavaScript / ES Modules)
- **Database:** Cloudflare KV (Key-Value Storage for user settings & session logs)
- **Frontend:** Single-Page Application (SPA) built with Tailwind CSS, SheetJS (XLSX export), and Telegram Web App JS SDK.
- **Bot API:** Telegram Bot API (`sendDocument` endpoint for Excel file delivery).

---

## 🚀 Quick Deployment Guide

### Prerequisites
1. A **Cloudflare Account** (Free plan is completely sufficient).
2. **Node.js** installed locally (for `wrangler` CLI).
3. A Telegram Bot token from [@BotFather](https://t.me/BotFather).

### Step 1: Clone the Repository
```bash
git clone https://github.com/YOUR_USERNAME/worklog-pro.git
cd worklog-pro
```

### Step 2: Install Wrangler CLI & Login
```bash
npm install -g wrangler
wrangler login
```

### Step 3: Create Cloudflare KV Namespace
Create a KV binding for storing user sessions and settings:
```bash
npx wrangler kv:namespace create WORKTIME_KV
```
Copy the generated `id` from the terminal output.

### Step 4: Configure `wrangler.toml`
Create a `wrangler.toml` file in the project root directory:

```toml
name = "worklog-pro"
main = "index.js"
compatibility_date = "2024-01-01"

[[kv_namespaces]]
binding = "WORKTIME_KV"
id = "YOUR_KV_NAMESPACE_ID_HERE"

[vars]
BOT_TOKEN = "YOUR_TELEGRAM_BOT_TOKEN_HERE"
```

### Step 5: Deploy to Cloudflare Workers
```bash
npx wrangler deploy
```

Once deployed, Cloudflare will provide a public URL (e.g., `https://worklog-pro.YOUR_SUBDOMAIN.workers.dev`).

---

## 🤖 Connecting to Telegram

1. Open Telegram and search for [@BotFather](https://t.me/BotFather).
2. Use `/newapp` or `/setmenubutton` to link your bot to your deployed Worker URL:
   - **Menu Button URL:** `https://worklog-pro.YOUR_SUBDOMAIN.workers.dev`
3. Launch your bot on Telegram and open the Mini App!

---

## 👤 Developer & Credits

Designed & Developed by **[@Arefkp](https://t.me/Arefkp)**.

---

## 📄 License
This project is open-source and available under the [MIT License](LICENSE).