# Is Whitman Rowing Today?

Static site for https://iswhitmanrowingtoday.com, hosted on Netlify. No build step: Netlify publishes this folder as-is.

| Path | What it is |
|---|---|
| `index.html` | Practice status for today and the next 4 days (weekends share a card), driven by the "Is Whitman Rowing Today Website" Google Sheet |
| `calendar/index.html` | Season calendar. Practices come from the same Sheet tabs as the home page; regattas, travel days, school days, milestones and spring break come from the Sheet's "Calendar" tab |
| `schedule.js` | Shared by both pages: loads the Sheet and applies the practice rules for a date |
| `nav.css` | The This Week / Calendar tabs at the top of both pages |
| `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` | Site icon for browser tabs and phone home screens. The other two are made from the SVG |
| `nest-logger/index.html` | Separate unlisted, no-index page for the Nest temperature logger project |
| `_redirects` | Sends the old `/weather` and `/weather2-test` links to the weather site, https://dcrowingweather.netlify.app (repo `dpnoyes1/dcrowingweather`) |

## Updating the schedule

Everything on the schedule comes from the Google Sheet, so updates never need a code change.

| To change | Edit this tab |
|---|---|
| A single day's practice | Form Responses 1 (or submit the form). The lowest row for a date wins |
| Season dates and weekly pattern | Seasons |
| Regattas | Calendar. One row per regatta is enough: its race days show no practice, and the home page banner appears within a week of the race. A Form Responses 1 row for the same date wins over it |
| School days, milestones, spring break | Calendar |
| Travel days | Calendar, plus a NO row in Form Responses 1 |
| Shift times, which squad is early or late, the weekend note | Settings |

The home page stays on the 5-day view all year (`LAYOUT` in `index.html`).
