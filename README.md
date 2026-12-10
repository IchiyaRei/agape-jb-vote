# Fellowship @ JB – Agape CG JB Retreat voting

Two pages:

- Home (`#/`): "Welcome to Fellowship @ JB" and The Big Vote button
- Vote (`#/vote`): Vote 1 (morning), then Vote 2 (afternoon), then Vote 3 (lunch top 3), then a review screen with the person's name, then Submit

Here's how votes get saved:

```
Phone → Vercel (/api/vote) → Google Apps Script → Google Sheet
```

The secret that protects the sheet lives only in Vercel and Apps Script. It never reaches the browser.

## Lunch scoring

Everyone ranks 3 restaurants. A 1st choice gets 3 points, a 2nd gets 2 and a 3rd gets 1, and the restaurant with the most points wins. Because second and third choices count, the winner is the place most of the group is happy with, not just the favourite of the biggest group. A tie on top points is flagged as TIE for the organiser to decide, and the sheet shows each tied restaurant's 1st-choice count to help.

## 1. Google Sheet + Apps Script (about 5 min)

1. Create a new Google Sheet, for example "Agape JB Votes".
2. Go to Extensions > Apps Script. Delete the starter code, paste in `apps-script/Code.gs` and save.
3. Go to Project Settings (gear icon) > Script properties > Add script property:
   - `VOTE_SECRET` = a long random string (save it, Vercel needs it too)
   - `ALLOW_EDIT` = `false` (set it to `true` if you want people to re-vote using the same name)
   - `VOTING_OPEN` = `true` (set it to `false` to close voting)
4. Back in the editor, choose `setup` from the function dropdown and press Run. Approve the permission prompt. This creates the Votes and Results tabs.
5. Go to Deploy > New deployment > Select type: Web app.
   - Execute as: Me
   - Who has access: Anyone
6. Deploy, then copy the Web app URL (it ends in `/exec`).

If you edit `Code.gs` later, go to Deploy > Manage deployments > Edit (pencil icon) > Version: New version > Deploy. This keeps the same URL.

## 2. Vercel

1. Push this folder to a GitHub repo and import it in Vercel. The framework is detected as Vite.
2. Go to Settings > Environment Variables and add:
   - `APPS_SCRIPT_URL` = the `/exec` URL from step 1.6
   - `VOTE_SECRET` = the same value as the script property
3. Deploy, or redeploy if you added the variables after the first deploy.

## 3. Photos

Put the images in `public/images/`, named after the option id, as `.jpg`:

```
blue-ice.jpg  chroma-vr.jpg  aura-kasih.jpg  shopping.jpg
rusim-thai.jpg  manzanita.jpg  nasi-kukus.jpg  kinsahi.jpg
tokyo-japanese.jpg  sopoong.jpg  pepper-lunch.jpg
```

Activity photos look best in landscape (about 2:1). Restaurant photos are shown as small squares. Until a photo is added, the page shows an emoji tile instead.

## 4. Results (organiser view)

Open the Google Sheet:

- The Votes tab has one row per person: their name, both activity picks and their 3 lunch ranks.
- The Results tab rebuilds after every vote. It shows:
  - Vote 1 and Vote 2 counts, percentages and the names in each group, with a status of VALID (both groups have 3 or more people) or WARNING
  - Vote 3 points, 1st-choice counts and who picked each restaurant, with a result of WINNER or TIE
- Retreat votes > Refresh results (in the sheet menu) rebuilds the Results tab after you delete or edit rows by hand.
- To export, use File > Download > CSV.
- To reset, delete the data rows in the Votes tab, keeping the header row, then refresh results.

The app never books anything. It only collects votes.

## Running locally

```bash
npm install
echo "VITE_MOCK=true" > .env.local   # UI only, nothing is saved
npm run dev
```

To test the real Sheet locally, remove `VITE_MOCK` and run `vercel dev`. It serves `/api/vote` as well, and needs the two environment variables in Vercel or in `.env.local`.

## Changing options

Edit `shared/options.js` (names, blurbs and prices). If you add, remove or rename an option id, make the same change in the lists at the top of `apps-script/Code.gs` and redeploy both.
