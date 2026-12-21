(() => {
  "use strict";

  const STORAGE_KEY = "trialalarm.trials.v1";
  const ALERTED_KEY = "trialalarm.alerted.v1";
  const DAY = 24 * 60 * 60 * 1000;
  const $ = (id) => document.getElementById(id);
  const form = $("trialForm");
  const nameInput = $("serviceName");
  const dateInput = $("endDate");
  const timeInput = $("reminderTime");
  const list = $("trialList");
  const empty = $("emptyState");
  const toastEl = $("toast");
  let trials = loadTrials();
  let toastTimer;
  let audioContext;

  dateInput.min = localDateString(new Date());

  function localDateString(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function loadTrials() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(value) ? value.filter(x => x && typeof x.id === "string" && typeof x.name === "string" && Number.isFinite(x.endAt)) : [];
    } catch { return []; }
  }
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trials));
  }
  function loadAlerted() {
    try { return new Set(JSON.parse(localStorage.getItem(ALERTED_KEY) || "[]")); }
    catch { return new Set(); }
  }
  let alerted = loadAlerted();
  function saveAlerted() { localStorage.setItem(ALERTED_KEY, JSON.stringify([...alerted])); }
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000);
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  }
  function formatDate(timestamp) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(timestamp));
  }
  function duration(ms) {
    if (ms <= 0) return "Expired";
    const totalSeconds = Math.floor(ms / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (days > 0) return `${days}d ${String(hours).padStart(2,"0")}h ${String(minutes).padStart(2,"0")}m`;
    return `${String(hours).padStart(2,"0")}:${String(minutes).padStart(2,"0")}:${String(seconds).padStart(2,"0")}`;
  }
  function statusFor(remaining) {
    if (remaining <= DAY) return { className: "status-red", label: "Under 24 hours" };
    if (remaining <= 3 * DAY) return { className: "status-orange", label: "Coming soon" };
    return { className: "status-green", label: "On track" };
  }
  function render() {
    const query = $("searchInput").value.trim().toLowerCase();
    const now = Date.now();
    const visible = [...trials].sort((a,b) => a.endAt - b.endAt).filter(t => t.name.toLowerCase().includes(query));
    $("activeCount").textContent = trials.filter(t => t.endAt > now).length;
    $("trialCount").textContent = trials.length;
    empty.hidden = visible.length !== 0;
    list.innerHTML = visible.map(t => {
      const remaining = t.endAt - now;
      const status = statusFor(remaining);
      return `<article class="trial-card ${status.className}" data-id="${escapeHtml(t.id)}">
        <div class="card-top"><div class="service-name">${escapeHtml(t.name)}</div><span class="status-label">${status.label}</span></div>
        <div class="countdown" data-countdown="${escapeHtml(t.id)}">${duration(remaining)}</div>
        <div class="count-caption">${remaining > 0 ? "time remaining" : "trial end time has passed"}</div>
        <div class="card-meta"><span>Ends</span><strong>${formatDate(t.endAt)}</strong></div>
        <div class="card-actions">
          <button class="text-btn calendar-btn" type="button" data-action="calendar" data-id="${escapeHtml(t.id)}">↓ Download .ics reminder</button>
          <button class="text-btn delete-btn" type="button" data-action="delete" data-id="${escapeHtml(t.id)}" aria-label="Delete ${escapeHtml(t.name)}">Delete</button>
        </div>
      </article>`;
    }).join("");
  }
  function updateCountdowns() {
    const now = Date.now();
    for (const t of trials) {
      const remaining = t.endAt - now;
      const node = document.querySelector(`[data-countdown="${CSS.escape(t.id)}"]`);
      if (node) {
        node.textContent = duration(remaining);
        const card = node.closest(".trial-card");
        const status = statusFor(remaining);
        card.classList.remove("status-green", "status-orange", "status-red");
        card.classList.add(status.className);
        card.querySelector(".status-label").textContent = status.label;
        card.querySelector(".count-caption").textContent = remaining > 0 ? "time remaining" : "trial end time has passed";
      }
      const alertAt = t.endAt - DAY;
      if (now >= alertAt && now < t.endAt && !alerted.has(t.id)) {
        alerted.add(t.id);
        saveAlerted();
        playAlarm();
        notify(`Trial ending soon: ${t.name}`, `${t.name} is due to end within 24 hours.`);
        showToast(`${t.name}: trial ends within 24 hours.`);
      }
    }
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    const date = dateInput.value;
    const time = timeInput.value;
    if (!name || !date || !time) return;
    const [year, month, day] = date.split("-").map(Number);
    const [hour, minute] = time.split(":").map(Number);
    const endAt = new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
    if (!Number.isFinite(endAt) || endAt <= Date.now()) {
      showToast("Choose an end date and time in the future.");
      return;
    }
    const trial = { id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`, name, endAt, createdAt: Date.now() };
    trials.push(trial);
    alerted.delete(trial.id);
    save();
    form.reset();
    timeInput.value = "09:00";
    dateInput.min = localDateString(new Date());
    render();
    showToast(`${name} added successfully.`);
  });
  $("searchInput").addEventListener("input", render);
  list.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const trial = trials.find(t => t.id === button.dataset.id);
    if (!trial) return;
    if (button.dataset.action === "delete") {
      if (!confirm(`Delete the ${trial.name} trial?`)) return;
      trials = trials.filter(t => t.id !== trial.id);
      alerted.delete(trial.id);
      save(); saveAlerted(); render(); showToast("Trial deleted.");
    } else if (button.dataset.action === "calendar") {
      downloadCalendar(trial);
    }
  });

  function toICSDate(date) {
    return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }
  function icsEscape(text) {
    return String(text).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  }
  function downloadCalendar(trial) {
    const alertDate = new Date(trial.endAt - DAY);
    const endDate = new Date(trial.endAt);
    const uid = `${trial.id}@trialalarm.local`;
    const stamp = toICSDate(new Date());
    const content = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TrialAlarm//Free Trial Reminder//EN",
      "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
      `UID:${uid}`, `DTSTAMP:${stamp}`, `DTSTART:${toICSDate(alertDate)}`,
      `DTEND:${toICSDate(new Date(alertDate.getTime() + 15 * 60000))}`,
      `SUMMARY:${icsEscape(`Free trial ending tomorrow: ${trial.name}`)}`,
      `DESCRIPTION:${icsEscape(`${trial.name} trial ends at ${formatDate(trial.endAt)}. Review or cancel the subscription if needed.`)}`,
      "BEGIN:VALARM", "TRIGGER:-PT0M", "ACTION:DISPLAY",
      `DESCRIPTION:${icsEscape(`${trial.name} trial ends in 24 hours.`)}`,
      "END:VALARM", "END:VEVENT", "END:VCALENDAR"
    ].join("\r\n");
    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${trial.name.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "trial"}-reminder.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Calendar reminder downloaded. Import it into your calendar.");
  }

  async function requestNotifications() {
    if (!("Notification" in window)) { showToast("This browser does not support notifications."); return; }
    try {
      const permission = await Notification.requestPermission();
      showToast(permission === "granted" ? "Notifications enabled for this browser." : "Notification permission was not granted.");
    } catch { showToast("Could not request notification permission."); }
  }
  function notify(title, body) {
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.controller) {
          navigator.serviceWorker.ready.then(reg => reg.showNotification(title, { body, icon: "icon.svg", badge: "icon.svg", tag: "trialalarm-" + Date.now() }));
        } else new Notification(title, { body, icon: "icon.svg" });
      } catch { /* Browser may block notifications outside a user gesture. */ }
    }
  }
  function playAlarm() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioContext ||= new AudioCtx();
      if (audioContext.state === "suspended") audioContext.resume();
      const start = audioContext.currentTime;
      [0, .22, .44, .66].forEach((offset, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = index % 2 ? 880 : 660;
        gain.gain.setValueAtTime(0.0001, start + offset);
        gain.gain.exponentialRampToValueAtTime(0.18, start + offset + .025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + .18);
        oscillator.connect(gain); gain.connect(audioContext.destination);
        oscillator.start(start + offset); oscillator.stop(start + offset + .2);
      });
    } catch { showToast("Audio could not play. Tap Test alarm to enable sound."); }
  }
  $("testAlarmBtn").addEventListener("click", () => { playAlarm(); showToast("Test alarm played."); });
  $("notifyBtn").addEventListener("click", requestNotifications);

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => showToast("Offline support could not be enabled.")));
  }
  render();
  updateCountdowns();
  setInterval(updateCountdowns, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) updateCountdowns(); });
})();
