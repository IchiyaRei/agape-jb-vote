# Fellowship @ JB – Agape CG JB Retreat voting

Pages:

- `#/` is the home page, with "Welcome to Fellowship @ JB" and The Big Vote button.
- `#/` also shows the full day itinerary and a Paradigm Mall level guide.
- `#/vote` has 4 votes, then a review screen with the voter's name, then Submit:
  1. Morning, 10:00–11:45 AM: Blue Ice Skating or Chroma VR. Two groups, each with at least 3 people.
  2. 1:30–2:15 PM: Stars Archery or Aurora Games Arcade.
  3. 3:20–4:50 PM: Bangkok Thai Massage, Singcube KTV or Independent Shopping.
  4. Lunch, 12:00–1:15 PM: rank your top 3 of 6 restaurants (Manzanita has been removed).
- `#/dashboard` is the organiser dashboard. Its password is `Agape`, and it isn't linked anywhere on the participant pages.

How a vote is saved:

```
Phone → Vercel /api/vote → Google Apps Script (GET ?payload=…) → Google Sheet
```

## Updating an existing setup (you already have the Sheet + Vercel)

1. Apps Script: replace all the code with `apps-script/Code.gs`, then Save. Go to Deploy > Manage deployments, click the pencil, set Version to New version and click Deploy. The URL stays the same.
2. Vercel: replace your project files with this folder and push. You don't need to change any environment variables.
3. Open `https://<your-site>.vercel.app/api/health`. You should see `"allGood": true, "sheet": "connected"`. If you don't, the `fix` line tells you what to do.

## Environment variables (Vercel)

| Name | Needed? | Value |
|---|---|---|
| `VOTE_SECRET` | yes | Same as the `VOTE_SECRET` script property in Apps Script |
| `DASHBOARD_PASSWORD` | optional | Defaults to `Agape` (case-sensitive) |
| `APPS_SCRIPT_URL_OVERRIDE` | optional | Only if you make a new Apps Script deployment with a new URL |

The Apps Script URL is built into `api/_sheet.js`, so the site no longer depends on a URL setting in Vercel. If an old `APPS_SCRIPT_URL` variable is still there, it's ignored. The URL isn't secret, because nothing can be read or written without `VOTE_SECRET`.

## First-time setup (new Sheet)

1. Create a Google Sheet, then go to Extensions > Apps Script and paste in `apps-script/Code.gs`.
2. In Project Settings > Script properties, add `VOTE_SECRET` (a long random string). You can also add `ALLOW_EDIT` = `true`/`false` and `VOTING_OPEN` = `true`/`false`.
3. Run `setup` once from the editor and approve the permissions.
4. Go to Deploy > New deployment > Web app, with Execute as: Me and Who has access: Anyone. Copy the `/exec` URL into `DEFAULT_URL` in `api/_sheet.js`.
5. In Vercel, set `VOTE_SECRET`, deploy, and check `/api/health`.

## 4-vote update: what happens to old votes

The first time the new Apps Script runs, it renames the old Votes tab (and the old Removed tab) to "Votes (old <date>)", then starts fresh tabs with the 4-vote columns. Nothing is deleted. Old test votes simply stop counting.

## Lunch scoring

Everyone ranks 3 restaurants: 1st choice gets 3 points, 2nd gets 2 and 3rd gets 1, and the most points wins. A tie is flagged as TIE for the organiser to decide, with the 1st-choice counts shown to help.

## Dashboard

Open `https://<your-site>.vercel.app/#/dashboard` and enter `Agape`. The dashboard shows:

- the voter count, with VALID or "Below 3" status for each activity group
- Vote 1 and Vote 2 counts, percentages and the names in each group
- Vote 4 (lunch) points, a 1st/2nd/3rd breakdown, and the winner or a tie
- the full voter list and a CSV export

It refreshes every 30 seconds. The Google Sheet's Results tab shows the same summary, and the sheet menu has Retreat votes > Refresh results.

### Removing bad or test votes

On the dashboard, click Remove next to the voter, then confirm. The vote:

- moves to the Removed tab in the Sheet, so nothing is lost
- stops counting straight away, and the groups, lunch points and Results tab update
- can be brought back with Restore in the "Removed votes" card. If that person has voted again since, remove the new vote first.

Deleting rows by hand in the Sheet also works, but then run Retreat votes > Refresh results.

To reset everything, delete the data rows in the Votes tab (keep the header row), then use Refresh results.

## Photos

The photos live in `public/images/<option-id>.jpg`. All 13 option photos are included. If one is missing, an emoji tile shows instead.

## Changing options

Edit `shared/options.js`. If you add, remove or rename an id, make the same change in the lists at the top of `apps-script/Code.gs`, then redeploy both.

## Local testing

```bash
npm install
echo "VITE_MOCK=true" > .env.local   # UI only, nothing is saved; dashboard password Agape
npm run dev
```
