# Is Whitman Rowing Today?

Static site for https://iswhitmanrowingtoday.com, hosted on Netlify. No build step: Netlify publishes this folder as-is.

| Path | What it is |
|---|---|
| `index.html` | Today/Tomorrow practice status, driven by the "Is Whitman Rowing Today Website" Google Sheet |
| `calendar/index.html` | Season calendar. Practices come from the same Sheet tabs as the home page; regattas, travel days, school days, milestones and spring break come from the Sheet's "Calendar" tab |
| `schedule.js` | Shared by both pages: Sheet settings, winter shift times, and the practice rules for a date |
| `nest-logger/index.html` | Separate unlisted, no-index page for the Nest temperature logger project |
| `_redirects` | Sends the old `/weather` and `/weather2-test` links to the weather site, https://dcrowingweather.netlify.app (repo `dpnoyes1/dcrowingweather`) |
