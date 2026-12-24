# Is Whitman Rowing Today?

Static site for https://iswhitmanrowingtoday.com, hosted on Netlify. No build step: Netlify publishes this folder as-is.

| Path | What it is |
|---|---|
| `index.html` | Today/Tomorrow practice status, driven by the "Is Whitman Rowing Today Website" Google Sheet |
| `calendar/index.html` | Season calendar. Practices come from the same Sheet tabs as the home page; regattas, travel days, school days, milestones and spring break come from the Sheet's "Calendar" tab |
| `schedule.js` | Shared by both pages: loads the Sheet and applies the practice rules for a date |
| `nest-logger/index.html` | Separate unlisted, no-index page for the Nest temperature logger project |
| `_redirects` | Sends the old `/weather` and `/weather2-test` links to the weather site, https://dcrowingweather.netlify.app (repo `dpnoyes1/dcrowingweather`) |

## Updating the schedule

Everything on the schedule comes from the Google Sheet, so updates never need a code change.

| To change | Edit this tab |
|---|---|
| A single day's practice | Form Responses 1 (or submit the form). The lowest row for a date wins |
| Season dates and weekly pattern | Seasons |
| Regattas, travel days, school days, milestones, spring break | Calendar |
| Shift times, which squad is early or late, the weekend note | Settings |

The home page layout (5-day or Today/Tomorrow) is the `LAYOUT` switch in `index.html`.
