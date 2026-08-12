# ⏱️ WORKLOG PRO — Telegram Mini App Time Tracker

> A lightweight, feature-rich, and **100% Serverless** Work Log & Time Tracking Telegram Mini App powered by **Cloudflare Workers** and **Cloudflare KV Storage**.

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)
![Telegram Mini App](https://img.shields.io/badge/Telegram_Mini_App-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

---

## 🌟 Why WORKLOG PRO?

Most time-tracking tools require paid subscriptions, ongoing server maintenance, or complex relational databases. **WORKLOG PRO** runs completely **FREE** on Cloudflare’s global Edge network!

- 💸 **0$ Infrastructure Cost:** Runs 100% on Cloudflare Workers & KV free tiers (No VPS or dedicated server needed).
- 📱 **Native Telegram Mini App UI:** Fits seamlessly inside Telegram with Haptic Feedback & Audio Alarms.
- ⚡ **Ultra-Fast & Serverless:** Single-file architecture (HTML/CSS/JS + REST API) deployed globally on Cloudflare’s edge.

---

## ✨ Key Features

- ⏱️ **Live Work Timer:** One-tap Clock-In and Clock-Out with real-time active duration visualization.
- 🔔 **Milestone Alarms:** Visual progress bar, in-app Web Audio chime, and native Telegram Haptic Feedback upon reaching target goals.
- 📆 **Dual Calendar Support:** Full native support for both **Jalali (Persian)** and **Gregorian** calendar systems.
- ⚙️ **Custom Cycles & Timezones:** Set custom monthly cycle start days (e.g., 1st of every month) and timezones (`Asia/Tehran`, `UTC`, `Asia/Dubai`, `Europe/London`, `America/New_York`, `Europe/Berlin`).
- 📊 **Direct Excel (.xlsx) Delivery:** Generate monthly work log spreadsheets in-browser using SheetJS and receive them directly in your Telegram chat via Telegram Bot API (`sendDocument`).
- 📝 **Session Notes:** Attach optional work descriptions or task notes to any completed session.
- 🗑️ **Log Management:** Review monthly total work hours, delete individual entries, or clear entire monthly cycles with ease.

---

## 🛠️ Architecture & Tech Stack

- **Runtime:** Cloudflare Workers (JavaScript / ES Modules)
- **Database:** Cloudflare KV (Key-Value Storage for user settings & session logs)
- **Frontend:** Single-Page Application (SPA) built with Tailwind CSS, SheetJS (XLSX export), and Telegram Web App JS SDK.
- **Bot Integration:** Telegram Bot API (`sendDocument` endpoint).

---

## 🚀 Quick Deployment Guide

### Prerequisites
1. A **Cloudflare Account** (Free plan is completely sufficient).
2. **Node.js** installed locally (for `wrangler` CLI).
3. A Telegram Bot token from [@BotFather](https://t.me/BotFather).

---

### Step 1: Clone the Repository
```bash
git clone [https://github.com/Akanaanpoor/Timex.git]
cd worklog-pro
```

### Step 2: Install Wrangler CLI & Authenticate
```bash
npm install -g wrangler
wrangler login
```

### Step 3: Create Cloudflare KV Namespace
Create a KV binding for storing user sessions and settings:
```bash
npx wrangler kv:namespace create WORKTIME_KV
```
> 📌 **Note:** Copy the generated `id` from the terminal output.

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

Once deployed, Cloudflare will provide a public Worker URL (e.g., `https://worklog-pro.YOUR_SUBDOMAIN.workers.dev`).

---

## 🤖 Connecting to Telegram

1. Open Telegram and search for [@BotFather](https://t.me/BotFather).
2. Send `/newapp` or select `/setmenubutton` to configure your bot.
3. Set the Web App URL to your deployed Cloudflare Worker URL:
   `https://worklog-pro.YOUR_SUBDOMAIN.workers.dev`
4. Launch your bot on Telegram and start tracking your time!

---

## 👤 Developer & Credits

Designed & Developed by **[@Arefkp](https://t.me/Arefkp)**.

---

## 📄 License
This project is open-source and available under the [MIT License](LICENSE).