# TrialAlarm

A static Progressive Web App for tracking free trials.

## Files
- `index.html` — app shell and interface
- `styles.css` — responsive styling
- `app.js` — trial management, countdowns, local storage, alarm, notifications and calendar export
- `manifest.json` — PWA metadata
- `sw.js` — offline app-shell cache and notification click handling
- `icon.svg` — app icon

## Run locally
Serve this folder over HTTPS or on `localhost` (service workers do not work from ordinary `file://` URLs). For example, from this folder run `python -m http.server 8000`, then visit `http://localhost:8000`.

## Important reminder limitation
Browser pages cannot guarantee exact alarms while the app/browser is closed or suspended. TrialAlarm checks the 24-hour reminder while the app is open; the downloaded `.ics` file creates a calendar event with a 24-hour-before reminder that your calendar app can deliver independently. Notifications require permission and browser/platform support.

## PWABuilder
Host the folder on an HTTPS domain, then enter that URL in PWABuilder. Confirm the generated Android package settings and test on a real device before publishing.
