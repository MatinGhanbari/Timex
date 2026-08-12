// Replace with your Telegram Bot Token or set it via Cloudflare Environment Variables (env.BOT_TOKEN)
const DEFAULT_BOT_TOKEN = "*************:**********************************";

export default {
async fetch(request, env) {
const url = new URL(request.url);
const path = url.pathname;
const botToken = env.BOT_TOKEN || DEFAULT_BOT_TOKEN;

const JALALI_MONTHS = ["Farvardin", "Ordibehesht", "Khordad", "Tir", "Mordad", "Shahrivar", "Mehr", "Aban", "Azar", "Dey", "Bahman", "Esfand"];
const GREGORIAN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Fix 1: Explicitly return string in replace callback
const faToEn = (s) => String(s).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

if (!env.WORKTIME_KV) {
return new Response(JSON.stringify({ error: "WORKTIME_KV binding is missing." }), {
status: 500,
headers: { 'Content-Type': 'application/json' }
});
}

async function getUserStore(userId) {
let store = await env.WORKTIME_KV.get("u:" + userId, "json");
if (!store) {
store = {
settings: { milestoneMinutes: 150, calendarType: 'jalali', cycleStartDay: 1, timeZone: 'Asia/Tehran' },
status: { active: false },
logs: {}
};
await env.WORKTIME_KV.put("u:" + userId, JSON.stringify(store));
}
return store;
}

async function saveUserStore(userId, store) {
await env.WORKTIME_KV.put("u:" + userId, JSON.stringify(store));
}

// Fix 2: Explicit Types in Intl Formatters
function getCycleInfo(date, calendarType, cycleStartDay, timeZone) {
const tz = timeZone || 'Asia/Tehran';
let year = 0;
let monthNum = 0;
let day = 0;

if (calendarType === 'gregorian') {
const parts = Object.fromEntries(
new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' })
.formatToParts(date)
.map((p) => [p.type, p.value])
);
year = parseInt(parts.year, 10);
monthNum = parseInt(parts.month, 10);
day = parseInt(parts.day, 10);
} else {
const formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' });
const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]));
year = parseInt(faToEn(parts.year), 10);
monthNum = parseInt(faToEn(parts.month), 10);
day = parseInt(faToEn(parts.day), 10);
}

let cycleYear = year;
let cycleMonthNum = monthNum;

if (day < cycleStartDay) {
cycleMonthNum -= 1;
if (cycleMonthNum < 1) {
cycleMonthNum = 12;
cycleYear -= 1;
}
}

const monthName = (calendarType === 'gregorian') ? GREGORIAN_MONTHS[cycleMonthNum - 1] : JALALI_MONTHS[cycleMonthNum - 1];
const monthKey = cycleYear + '-' + String(cycleMonthNum).padStart(2, '0');
const dateStr = day + ' ' + ((calendarType === 'gregorian') ? GREGORIAN_MONTHS[monthNum - 1] : JALALI_MONTHS[monthNum - 1]) + ' ' + year;

return { year: cycleYear, monthNum: cycleMonthNum, monthName: monthName, monthKey: monthKey, dateStr: dateStr };
}

// --- API Endpoints ---
if (path.startsWith('/api/')) {
const userId = request.headers.get('X-Telegram-User-Id') || 'demo_user';

if (path === '/api/init' && request.method === 'GET') {
const store = await getUserStore(userId);
const monthKey = url.searchParams.get('month');
const cycleInfo = getCycleInfo(new Date(), store.settings.calendarType, store.settings.cycleStartDay, store.settings.timeZone);
const targetMonth = monthKey || cycleInfo.monthKey;

return new Response(JSON.stringify({
settings: store.settings,
status: store.status,
logs: store.logs[targetMonth] || []
}), { headers: { 'Content-Type': 'application/json' } });
}

if (path === '/api/settings' && request.method === 'POST') {
const newSettings = await request.json();
const store = await getUserStore(userId);
store.settings = newSettings;
await saveUserStore(userId, store);
return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
}

if (path === '/api/clock-in' && request.method === 'POST') {
const store = await getUserStore(userId);
store.status = { active: true, startTime: new Date().toISOString() };
await saveUserStore(userId, store);
return new Response(JSON.stringify(store.status), { headers: { 'Content-Type': 'application/json' } });
}

if (path === '/api/clock-out' && request.method === 'POST') {
let body = {};
try { body = await request.json(); } catch(e) {}
const note = body.note || '';

const store = await getUserStore(userId);
if (!store.status || !store.status.active) {
return new Response(JSON.stringify({ error: 'Not clocked in' }), { status: 400 });
}

const endTime = new Date();
const startTime = new Date(store.status.startTime);

// Fix 3: Use .getTime() for Date arithmetic
const durationMinutes = Math.round((endTime.getTime() - startTime.getTime()) / (1000 * 60));
const cycleInfo = getCycleInfo(endTime, store.settings.calendarType, store.settings.cycleStartDay, store.settings.timeZone);

const hours = Math.floor(durationMinutes / 60);
const mins = durationMinutes % 60;
const tz = store.settings.timeZone || 'Asia/Tehran';

// Fix 4: Inline Option literals for toLocaleTimeString
const newLog = {
id: Date.now(),
date: cycleInfo.dateStr,
monthKey: cycleInfo.monthKey,
startTime: startTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: tz }),
endTime: endTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: tz }),
durationMinutes: durationMinutes,
durationFormatted: hours + 'h ' + mins + 'm',
note: note
};

if (!store.logs[cycleInfo.monthKey]) {
store.logs[cycleInfo.monthKey] = [];
}

store.logs[cycleInfo.monthKey].unshift(newLog);
store.status = { active: false };
await saveUserStore(userId, store);

return new Response(JSON.stringify({ success: true, log: newLog }), { headers: { 'Content-Type': 'application/json' } });
}

if (path === '/api/log/delete' && request.method === 'DELETE') {
const logId = parseInt(url.searchParams.get('id') || '0', 10);
const monthKey = url.searchParams.get('month') || '';
const store = await getUserStore(userId);

if (store.logs[monthKey]) {
store.logs[monthKey] = store.logs[monthKey].filter((l) => l.id !== logId);
await saveUserStore(userId, store);
}
return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
}

if (path === '/api/logs/clear' && request.method === 'DELETE') {
const monthKey = url.searchParams.get('month') || '';
const store = await getUserStore(userId);
store.logs[monthKey] = [];
await saveUserStore(userId, store);
return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
}

if (path === '/api/send-excel' && request.method === 'POST') {
try {
const formData = await request.formData();
const fileName = String(formData.get('filename') || 'WorkLog.xlsx');
const excelBlob = formData.get('document');

if (!excelBlob) {
return new Response(JSON.stringify({ error: 'No document file provided' }), { status: 400 });
}

const tgFormData = new FormData();
tgFormData.append('chat_id', userId);
tgFormData.append('caption', '📊 Your work log export for *' + fileName.replace('.xlsx', '') + '*');
tgFormData.append('parse_mode', 'Markdown');
tgFormData.append('document', excelBlob, fileName);

const tgRes = await fetch('https://api.telegram.org/bot' + botToken + '/sendDocument', {
method: 'POST',
body: tgFormData
});

const result = await tgRes.json();
return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
} catch(e) {
return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
}
}
}

// --- HTML Frontend Render ---
const html = `<!DOCTYPE html>
<html lang="en" dir="ltr" class="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>WORKLOG PRO</title>
<script src="https://cdn.tailwindcss.com"></script>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<script src="https://cdn.jsdelivr.net/npm/xlsx/dist/xlsx.full.min.js"></script>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
<style>
body { font-family: 'Plus Jakarta Sans', sans-serif; }
.font-mono { font-family: 'JetBrains Mono', monospace; }
.glass-card {
background: rgba(15, 23, 42, 0.75);
backdrop-filter: blur(16px);
border: 1px solid rgba(255, 255, 255, 0.08);
box-shadow: 0 20px 50px rgba(0, 0, 0, 0.4);
}
.glow-emerald { box-shadow: 0 0 35px -5px rgba(16, 185, 129, 0.3); }
.glow-rose { box-shadow: 0 0 35px -5px rgba(244, 63, 94, 0.3); }
.active-tab { background: rgba(51, 65, 85, 0.8); color: #38bdf8; border-color: rgba(56, 189, 248, 0.3); }
</style>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen pb-20 flex flex-col justify-between selection:bg-cyan-500 selection:text-slate-950">
<div class="max-w-md mx-auto w-full p-4">

<!-- Top Header -->
<header class="flex justify-between items-center mb-4 pt-2">
<div>
<h1 class="text-xl font-extrabold tracking-wider bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent">
WORKLOG<span class="text-xs font-semibold ml-1 px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">PRO</span>
</h1>
<p class="text-xs text-slate-400 font-medium mt-0.5" id="current-date-display">Loading date...</p>
</div>
<div class="flex items-center gap-2">
<span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
<span class="text-xs font-mono font-medium text-emerald-400">ACTIVE</span>
</div>
</header>

<!-- Navigation Tabs -->
<div class="grid grid-cols-4 gap-1 p-1 bg-slate-900/80 rounded-2xl border border-slate-800 mb-5">
<button id="tab-btn-timer" onclick="switchTab('timer')" class="py-2 rounded-xl text-[11px] font-bold transition-all duration-300 flex flex-col items-center justify-center gap-1 active-tab border border-transparent">
<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
Tracker
</button>
<button id="tab-btn-history" onclick="switchTab('history')" class="py-2 rounded-xl text-[11px] font-bold transition-all duration-300 text-slate-400 flex flex-col items-center justify-center gap-1 border border-transparent hover:text-slate-200">
<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
Logs
</button>
<button id="tab-btn-settings" onclick="switchTab('settings')" class="py-2 rounded-xl text-[11px] font-bold transition-all duration-300 text-slate-400 flex flex-col items-center justify-center gap-1 border border-transparent hover:text-slate-200">
<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
Config
</button>
<button id="tab-btn-about" onclick="switchTab('about')" class="py-2 rounded-xl text-[11px] font-bold transition-all duration-300 text-slate-400 flex flex-col items-center justify-center gap-1 border border-transparent hover:text-slate-200">
<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
About
</button>
</div>

<!-- Alarm Banner -->
<div id="alarm-banner" class="hidden glass-card border-amber-500/50 bg-amber-500/10 rounded-2xl p-4 mb-5 animate-bounce flex items-center gap-3">
<div class="p-2.5 rounded-xl bg-amber-500/20 text-amber-400">
<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 01-6 0v-1m6 0H9"></path></svg>
</div>
<div>
<h4 class="text-xs font-bold text-amber-300">Milestone Reached!</h4>
<p class="text-[11px] text-amber-200/80" id="alarm-banner-text">Target time reached.</p>
</div>
</div>

<!-- TAB 1: TIMER DASHBOARD -->
<div id="tab-content-timer" class="space-y-5">
<div id="timer-card" class="glass-card glow-emerald rounded-3xl p-6 text-center relative overflow-hidden transition-all duration-500">
<div class="absolute -top-16 -right-16 w-36 h-36 bg-cyan-500/10 rounded-full blur-3xl"></div>
<div class="absolute -bottom-16 -left-16 w-36 h-36 bg-emerald-500/10 rounded-full blur-3xl"></div>

<p class="text-xs font-semibold tracking-wider text-slate-400 uppercase mb-2" id="status-title">Session Time</p>
<div class="text-5xl font-extrabold tracking-tight my-4 font-mono text-white" id="timer">00:00:00</div>

<div class="w-full bg-slate-800/80 rounded-full h-2 mb-4 overflow-hidden border border-slate-700/50">
<div id="target-progress" class="bg-gradient-to-r from-cyan-400 to-emerald-400 h-2 rounded-full transition-all duration-500" style="width: 0%"></div>
</div>

<p class="text-xs text-cyan-400 font-medium hidden mb-5" id="clock-in-time-label"></p>

<button id="main-btn" onclick="handleClockButtonClick()" class="w-full py-4 rounded-2xl font-bold text-sm tracking-wide transition-all duration-300 shadow-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-500 text-slate-950 hover:brightness-110 active:scale-[0.98]">
CLOCK IN
</button>
</div>

<div class="grid grid-cols-2 gap-3">
<div class="glass-card rounded-2xl p-4">
<p class="text-[11px] text-slate-400 uppercase tracking-wider font-semibold mb-1">Target Milestone</p>
<p class="text-base font-bold text-slate-200 font-mono" id="milestone-display-label">02:30:00</p>
</div>
<div class="glass-card rounded-2xl p-4">
<p class="text-[11px] text-slate-400 uppercase tracking-wider font-semibold mb-1">Current Cycle</p>
<p class="text-base font-bold text-cyan-400" id="current-month-name">...</p>
</div>
</div>
</div>

<!-- TAB 2: HISTORY & EXPORT -->
<div id="tab-content-history" class="space-y-4 hidden">
<div class="glass-card rounded-2xl p-4 space-y-3">
<div class="flex justify-between items-center gap-3">
<label class="text-xs text-slate-400 font-semibold uppercase tracking-wider">Select Cycle:</label>
<select id="month-select" onchange="loadLogsForSelectedMonth()" class="bg-slate-900 text-xs font-bold text-cyan-400 border border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-cyan-500">
</select>
</div>

<div class="pt-3 border-t border-slate-800 flex justify-between items-center">
<div>
<p class="text-[11px] text-slate-400">Total Work Hours</p>
<p class="text-lg font-extrabold text-emerald-400 font-mono" id="monthly-total-hours">0h 0m</p>
</div>
<button id="send-excel-btn" onclick="sendExcelToTelegramChat()" class="px-3.5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-lg transition-all active:scale-[0.98]">
<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
Send Excel to Chat
</button>
</div>
</div>

<div class="space-y-2.5">
<div class="flex justify-between items-center px-1">
<h3 class="text-xs font-bold text-slate-400 tracking-wider uppercase">Session Records</h3>
<button onclick="clearCurrentMonthLogs()" class="text-[11px] font-semibold text-rose-400 hover:text-rose-300 transition-colors">
Clear Month
</button>
</div>
<div id="logs-container" class="space-y-2">
<div class="text-center py-8 text-xs text-slate-500">Loading logs...</div>
</div>
</div>
</div>

<!-- TAB 3: CONFIGURATION / SETTINGS -->
<div id="tab-content-settings" class="space-y-4 hidden">
<div class="glass-card rounded-3xl p-5 space-y-4">
<h3 class="text-sm font-extrabold text-white tracking-wide border-b border-slate-800 pb-2">Preferences & Rules</h3>

<div class="space-y-1.5">
<label class="text-xs font-semibold text-slate-300">Milestone Alarm Target</label>
<div class="grid grid-cols-2 gap-2">
<div>
<span class="text-[10px] text-slate-400">Hours</span>
<input type="number" id="cfg-hours" min="0" max="23" value="2" class="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white outline-none focus:border-cyan-500 font-mono">
</div>
<div>
<span class="text-[10px] text-slate-400">Minutes</span>
<input type="number" id="cfg-minutes" min="0" max="59" value="30" class="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white outline-none focus:border-cyan-500 font-mono">
</div>
</div>
</div>

<div class="space-y-1.5">
<label class="text-xs font-semibold text-slate-300">Timezone</label>
<select id="cfg-timezone" class="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-cyan-300 outline-none focus:border-cyan-500 font-medium">
<option value="Asia/Tehran">Iran (Tehran Time GMT+3:30)</option>
<option value="UTC">UTC (Universal Coordinated Time)</option>
<option value="Asia/Dubai">Dubai (GMT+4)</option>
<option value="Europe/London">London (GMT+1)</option>
<option value="America/New_York">New York (EST)</option>
<option value="Europe/Berlin">Berlin (CEST)</option>
</select>
</div>

<div class="space-y-1.5">
<label class="text-xs font-semibold text-slate-300">Calendar System</label>
<select id="cfg-calendar" class="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-cyan-300 outline-none focus:border-cyan-500 font-medium">
<option value="jalali">Persian Jalali (Farvardin, Mordad...)</option>
<option value="gregorian">Gregorian (January, February...)</option>
</select>
</div>

<div class="space-y-1.5">
<label class="text-xs font-semibold text-slate-300">Monthly Cycle Start Day</label>
<div class="flex items-center gap-2">
<input type="number" id="cfg-startday" min="1" max="28" value="1" class="w-24 bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white outline-none focus:border-cyan-500 font-mono">
<span class="text-[11px] text-slate-400">of each month</span>
</div>
</div>

<button onclick="saveSettings()" class="w-full py-3 rounded-2xl font-bold text-xs bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 shadow-lg hover:brightness-110 active:scale-[0.98] transition-all">
Save Preferences
</button>
</div>
</div>

<!-- TAB 4: ABOUT -->
<div id="tab-content-about" class="space-y-4 hidden">
<div class="glass-card rounded-3xl p-6 text-center relative overflow-hidden space-y-4">
<div class="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500 to-emerald-400 mx-auto flex items-center justify-center text-slate-950 shadow-lg shadow-cyan-500/20">
<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
</div>

<div>
<h2 class="text-lg font-extrabold text-white tracking-wide">WORKLOG PRO</h2>
<p class="text-xs text-cyan-400 font-mono mt-0.5">v3.5 Strict Typed Edition</p>
</div>

<div class="text-xs text-slate-300 leading-relaxed text-left space-y-2 px-2 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
<p>✨ <b>Key Features:</b></p>
<ul class="list-disc list-inside space-y-1 text-slate-400">
<li>One-tap Live Work Timer</li>
<li>In-App Milestone Sound & Vibration Alarms</li>
<li>Jalali & Gregorian Calendar Support</li>
<li>Custom Monthly Billing Cycle Start Day</li>
<li>Timezone Adjustments (Tehran, UTC, etc.)</li>
<li>Direct Excel File Delivery to Telegram Chat</li>
<li>Session Notes & History Management</li>
</ul>
</div>

<div class="pt-4 border-t border-slate-800/80">
<p class="text-[11px] text-slate-400 uppercase tracking-widest font-semibold mb-2">Designed & Developed By</p>
<a href="https://t.me/Arefkp" target="_blank" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-900 border border-cyan-500/30 text-cyan-300 hover:text-white font-bold text-xs transition-all hover:border-cyan-400">
<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.56 8.16l-1.97 9.28c-.15.67-.55.83-1.12.51l-3.01-2.22-1.45 1.4c-.16.16-.3.3-.61.3l.21-3.05 5.56-5.02c.24-.22-.05-.34-.37-.13l-6.87 4.33-2.96-.92c-.64-.2-.65-.64.13-.95l11.57-4.46c.53-.19 1 .13.89.93z"/></svg>
@Arefkp
</a>
</div>
</div>
</div>

</div>

<!-- NOTE MODAL -->
<div id="note-modal" class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 hidden">
<div class="glass-card w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl border-cyan-500/20">
<div class="flex justify-between items-center">
<h3 class="text-sm font-bold text-white">Add Session Note</h3>
<span class="text-[10px] text-slate-400 uppercase font-mono">Optional</span>
</div>
<textarea id="note-input" rows="3" placeholder="What did you work on? (e.g. Fixed Auth Bug...)" class="w-full bg-slate-900/90 text-xs text-slate-100 rounded-xl p-3 border border-slate-700 outline-none focus:border-cyan-500 resize-none placeholder:text-slate-500"></textarea>

<div class="grid grid-cols-2 gap-2">
<button onclick="submitClockOut(false)" class="py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800/80 transition-colors">
Skip Note
</button>
<button onclick="submitClockOut(true)" class="py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-lg hover:brightness-110 transition-all">
Save & Clock Out
</button>
</div>
</div>
</div>

<script>
var tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg) tg.expand();

var userId = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) ? tg.initDataUnsafe.user.id : 'demo_user';
var JALALI_MONTHS = ["Farvardin", "Ordibehesht", "Khordad", "Tir", "Mordad", "Shahrivar", "Mehr", "Aban", "Azar", "Dey", "Bahman", "Esfand"];
var GREGORIAN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

var userSettings = { milestoneMinutes: 150, calendarType: 'jalali', cycleStartDay: 1, timeZone: 'Asia/Tehran' };
var activeStartTime = null;
var timerInterval = null;
var currentLogs = [];
var alarmTriggered = false;

function faToEn(s) {
return String(s).replace(/[۰-۹]/g, function(d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); });
}

function getCycleInfo(date) {
if (!date) date = new Date();
var year, monthNum, day;
var cal = userSettings.calendarType;
var startDay = parseInt(userSettings.cycleStartDay, 10) || 1;
var timeZone = userSettings.timeZone || 'Asia/Tehran';

if (cal === 'gregorian') {
var parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date).map(function(p) { return [p.type, p.value]; }));
year = parseInt(parts.year, 10);
monthNum = parseInt(parts.month, 10);
day = parseInt(parts.day, 10);
} else {
var formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: timeZone, year: 'numeric', month: 'numeric', day: 'numeric' });
var parts = Object.fromEntries(formatter.formatToParts(date).map(function(p) { return [p.type, p.value]; }));
year = parseInt(faToEn(parts.year), 10);
monthNum = parseInt(faToEn(parts.month), 10);
day = parseInt(faToEn(parts.day), 10);
}

var cycleYear = year;
var cycleMonthNum = monthNum;

if (day < startDay) {
cycleMonthNum -= 1;
if (cycleMonthNum < 1) {
cycleMonthNum = 12;
cycleYear -= 1;
}
}

var monthName = (cal === 'gregorian') ? GREGORIAN_MONTHS[cycleMonthNum - 1] : JALALI_MONTHS[cycleMonthNum - 1];
var monthKey = cycleYear + '-' + (cycleMonthNum < 10 ? '0' : '') + cycleMonthNum;
var dateStr = day + ' ' + ((cal === 'gregorian') ? GREGORIAN_MONTHS[monthNum - 1] : JALALI_MONTHS[monthNum - 1]) + ' ' + year;

return { year: cycleYear, monthNum: cycleMonthNum, monthName: monthName, monthKey: monthKey, dateStr: dateStr };
}

async function initData(selectedMonthKey) {
var fetchUrl = '/api/init' + (selectedMonthKey ? '?month=' + selectedMonthKey : '');
var res = await fetch(fetchUrl, {
headers: { 'X-Telegram-User-Id': userId }
});
var data = await res.json();

userSettings = data.settings || userSettings;
currentLogs = data.logs || [];

var totalM = userSettings.milestoneMinutes || 150;
document.getElementById('cfg-hours').value = Math.floor(totalM / 60);
document.getElementById('cfg-minutes').value = totalM % 60;
document.getElementById('cfg-calendar').value = userSettings.calendarType || 'jalali';
document.getElementById('cfg-startday').value = userSettings.cycleStartDay || 1;
document.getElementById('cfg-timezone').value = userSettings.timeZone || 'Asia/Tehran';

var h = String(Math.floor(totalM / 60)).padStart(2, '0');
var m = String(totalM % 60).padStart(2, '0');
document.getElementById('milestone-display-label').innerText = h + ':' + m + ':00';

var cycleInfo = getCycleInfo();
document.getElementById('current-date-display').innerText = cycleInfo.dateStr;
document.getElementById('current-month-name').innerText = cycleInfo.monthName;

initMonthSelector(selectedMonthKey);
renderLogs(currentLogs);

if (data.status && data.status.active) {
startTimerUI(data.status.startTime);
} else {
stopTimerUI();
}
}

async function saveSettings() {
var h = parseInt(document.getElementById('cfg-hours').value, 10) || 0;
var m = parseInt(document.getElementById('cfg-minutes').value, 10) || 0;
var calendarType = document.getElementById('cfg-calendar').value;
var cycleStartDay = parseInt(document.getElementById('cfg-startday').value, 10) || 1;
var timeZone = document.getElementById('cfg-timezone').value;

userSettings = { milestoneMinutes: (h * 60) + m, calendarType: calendarType, cycleStartDay: cycleStartDay, timeZone: timeZone };

await fetch('/api/settings', {
method: 'POST',
headers: { 'X-Telegram-User-Id': userId, 'Content-Type': 'application/json' },
body: JSON.stringify(userSettings)
});

alert('Settings saved!');
await initData();
switchTab('timer');
}

function initMonthSelector(selectedMonthKey) {
var select = document.getElementById('month-select');
select.innerHTML = '';
var cycleInfo = getCycleInfo();

for (var i = 5; i >= 0; i--) {
var mIdx = cycleInfo.monthNum - 1 - i;
var y = cycleInfo.year;
if (mIdx < 0) {
mIdx += 12;
y -= 1;
}
var mKey = y + '-' + ((mIdx + 1) < 10 ? '0' : '') + (mIdx + 1);
var mName = userSettings.calendarType === 'gregorian' ? GREGORIAN_MONTHS[mIdx] : JALALI_MONTHS[mIdx];
var option = document.createElement('option');
option.value = mKey;
option.dataset.name = mName + '_' + y;
option.innerText = mName + ' ' + y;
select.appendChild(option);
}

var keyToSelect = selectedMonthKey || cycleInfo.monthKey;
if (keyToSelect) {
select.value = keyToSelect;
if (!select.value && select.options.length > 0) {
select.value = select.options[select.options.length - 1].value;
}
}
}

function playAlarmSound() {
try {
var audioCtx = new (window.AudioContext || window.webkitAudioContext)();
var osc = audioCtx.createOscillator();
var gain = audioCtx.createGain();
osc.type = 'sine';
osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.2);
gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.8);
osc.connect(gain);
gain.connect(audioCtx.destination);
osc.start();
osc.stop(audioCtx.currentTime + 0.8);
} catch(e) {}
}

function switchTab(tab) {
['timer', 'history', 'settings', 'about'].forEach(function(t) {
document.getElementById('tab-btn-' + t).classList.toggle('active-tab', t === tab);
document.getElementById('tab-content-' + t).classList.toggle('hidden', t !== tab);
});

if (tab === 'history') {
loadLogsForSelectedMonth();
}
}

async function loadLogsForSelectedMonth() {
var monthKey = document.getElementById('month-select').value;
await initData(monthKey);
}

function startTimerUI(startTimeStr) {
activeStartTime = new Date(startTimeStr);
alarmTriggered = false;
document.getElementById('status-title').innerText = 'Active Work Session';
document.getElementById('clock-in-time-label').classList.remove('hidden');
document.getElementById('clock-in-time-label').innerText = 'Started at: ' + activeStartTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: userSettings.timeZone || 'Asia/Tehran' });

var btn = document.getElementById('main-btn');
btn.innerText = 'CLOCK OUT';
btn.className = "w-full py-4 rounded-2xl font-bold text-sm tracking-wide transition-all duration-300 shadow-xl bg-gradient-to-r from-rose-500 via-red-500 to-pink-600 text-white hover:brightness-110 active:scale-[0.98]";

document.getElementById('timer-card').className = "glass-card glow-rose rounded-3xl p-6 text-center relative overflow-hidden transition-all duration-500";

clearInterval(timerInterval);
timerInterval = setInterval(updateTimerDisplay, 1000);
updateTimerDisplay();
}

function stopTimerUI() {
activeStartTime = null;
alarmTriggered = false;
clearInterval(timerInterval);
document.getElementById('status-title').innerText = 'Ready to Start';
document.getElementById('timer').innerText = '00:00:00';
document.getElementById('clock-in-time-label').classList.add('hidden');
document.getElementById('alarm-banner').classList.add('hidden');
document.getElementById('target-progress').style.width = '0%';

var btn = document.getElementById('main-btn');
btn.innerText = 'CLOCK IN';
btn.className = "w-full py-4 rounded-2xl font-bold text-sm tracking-wide transition-all duration-300 shadow-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-500 text-slate-950 hover:brightness-110 active:scale-[0.98]";

document.getElementById('timer-card').className = "glass-card glow-emerald rounded-3xl p-6 text-center relative overflow-hidden transition-all duration-500";
}

function updateTimerDisplay() {
if (!activeStartTime) return;
var diffSec = Math.floor((new Date().getTime() - activeStartTime.getTime()) / 1000);
var h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
var m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
var s = String(diffSec % 60).padStart(2, '0');
document.getElementById('timer').innerText = h + ':' + m + ':' + s;

var targetSec = (userSettings.milestoneMinutes || 150) * 60;
var progressPct = Math.min(100, Math.round((diffSec / targetSec) * 100));
document.getElementById('target-progress').style.width = progressPct + '%';

if (diffSec >= targetSec && !alarmTriggered) {
alarmTriggered = true;
var targetH = Math.floor(userSettings.milestoneMinutes / 60);
var targetM = userSettings.milestoneMinutes % 60;
document.getElementById('alarm-banner-text').innerText = 'Target milestone of ' + targetH + 'h ' + targetM + 'm reached!';
document.getElementById('alarm-banner').classList.remove('hidden');
playAlarmSound();
if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('warning');
}
}

function handleClockButtonClick() {
if (activeStartTime) {
document.getElementById('note-input').value = '';
document.getElementById('note-modal').classList.remove('hidden');
} else {
fetch('/api/clock-in', {
method: 'POST',
headers: { 'X-Telegram-User-Id': userId }
}).then(function() { initData(); });
}
}

async function submitClockOut(withNote) {
document.getElementById('note-modal').classList.add('hidden');
var note = withNote ? document.getElementById('note-input').value.trim() : '';

await fetch('/api/clock-out', {
method: 'POST',
headers: { 'X-Telegram-User-Id': userId, 'Content-Type': 'application/json' },
body: JSON.stringify({ note: note })
});
await initData();
}

async function deleteLog(logId) {
if (!confirm('Are you sure you want to delete this record?')) return;
var monthKey = document.getElementById('month-select').value;
await fetch('/api/log/delete?id=' + logId + '&month=' + monthKey, {
method: 'DELETE',
headers: { 'X-Telegram-User-Id': userId }
});
await loadLogsForSelectedMonth();
}

async function clearCurrentMonthLogs() {
if (!confirm('Warning: Are you sure you want to delete ALL records for this month?')) return;
var monthKey = document.getElementById('month-select').value;
await fetch('/api/logs/clear?month=' + monthKey, {
method: 'DELETE',
headers: { 'X-Telegram-User-Id': userId }
});
await loadLogsForSelectedMonth();
}

function renderLogs(logs) {
var container = document.getElementById('logs-container');
var totalMinutes = 0;

if (!logs || logs.length === 0) {
container.innerHTML = '<div class="glass-card rounded-2xl p-6 text-center text-xs text-slate-500">No records found for this month.</div>';
document.getElementById('monthly-total-hours').innerText = '0h 0m';
return;
}

var htmlStr = '';
for (var i = 0; i < logs.length; i++) {
var log = logs[i];
totalMinutes += (log.durationMinutes || 0);
htmlStr += '<div class="glass-card rounded-2xl p-3.5 space-y-1.5 text-xs relative group">' +
'<div class="flex justify-between items-center">' +
'<div>' +
'<p class="font-bold text-slate-200">' + log.date + '</p>' +
'<p class="text-[11px] text-slate-400 font-mono mt-0.5">' + log.startTime + ' - ' + log.endTime + '</p>' +
'</div>' +
'<div class="flex items-center gap-2">' +
'<span class="px-2.5 py-1 rounded-xl bg-cyan-500/10 text-cyan-400 font-mono font-bold border border-cyan-500/20">' + log.durationFormatted + '</span>' +
'<button onclick="deleteLog(' + log.id + ')" class="p-1 text-slate-500 hover:text-rose-400 transition-colors">' +
'<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>' +
'</button>' +
'</div>' +
'</div>' +
(log.note ? '<div class="pt-1.5 border-t border-slate-800/60 text-[11px] text-slate-300 italic">📝 ' + log.note + '</div>' : '') +
'</div>';
}

container.innerHTML = htmlStr;
var totalH = Math.floor(totalMinutes / 60);
var totalM = totalMinutes % 60;
document.getElementById('monthly-total-hours').innerText = totalH + 'h ' + totalM + 'm';
}

async function sendExcelToTelegramChat() {
if (currentLogs.length === 0) {
alert('No data available to export.');
return;
}

var selectEl = document.getElementById('month-select');
var selectedOption = selectEl.options[selectEl.selectedIndex];
var customFileName = (selectedOption.dataset.name || 'WorkLog') + '.xlsx';

var excelData = currentLogs.map(function(l) {
return {
'Date': l.date,
'Start Time': l.startTime,
'End Time': l.endTime,
'Duration (Minutes)': l.durationMinutes,
'Duration (Formatted)': l.durationFormatted,
'Note': l.note || '-'
};
});

var worksheet = XLSX.utils.json_to_sheet(excelData);
var workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, worksheet, "Monthly Logs");

var wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
var blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

var btn = document.getElementById('send-excel-btn');
btn.innerText = 'Sending...';
btn.disabled = true;

var formData = new FormData();
formData.append('document', blob, customFileName);
formData.append('filename', customFileName);

var res = await fetch('/api/send-excel', {
method: 'POST',
headers: { 'X-Telegram-User-Id': userId },
body: formData
});

var data = await res.json();
btn.innerText = 'Send Excel to Chat';
btn.disabled = false;

if (data.ok) {
alert('✅ File ' + customFileName + ' sent successfully to your Telegram chat!');
} else {
alert('Failed to send file. Make sure BOT_TOKEN is set in Worker.');
}
}

initData();
</script>
</body>
</html>`;

return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
};