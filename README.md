# Daily

Tom's personal iPhone app: a daily inspiring phrase, things to remember, healthy rituals and sport progress.

It is a web app (PWA). It runs from GitHub Pages, you add it to the iPhone home screen, and it then opens full screen and works offline. All data is stored only on the phone (Safari local storage). Nothing is sent anywhere.

## Sections

- **Today**: the phrase of the day, tonight's rituals, a pinned reminder, your active sport program. The gear button opens Backup.
- **Remember**: quick notes with categories, optional dates, pinning (pinned items show on Today), done and clear.
- **Phrases**: add your phrases. One is picked each morning at random; none repeats until all were shown; favourites come up twice as often. Tap a phrase to edit, delete, or show it today.
- **Rituals**: tick each ritual at night. Streaks, a 7-day grid (tap a day to fix a missed check-in) and a weekly score. Until 04:00, check-ins count for the night before.
- **Sport**: Exercises (reps, time, distance or weight), Programs built from them (choose your active one), Goals (manual, from your best result in an exercise, or workouts per week), and Log a workout, which shows new personal bests.

## Put it online with GitHub Pages

1. Create an empty repository on GitHub, for example `daily` (it can be private only with a paid plan; Pages on a free account needs a public repo. Your data is not in the repo, only the app code).
2. In this folder:
   ```
   git remote add origin https://github.com/<you>/daily.git
   git push -u origin main
   ```
3. On GitHub: Settings → Pages → Source: "Deploy from a branch", Branch: `main`, folder `/ (root)`. Save.
4. After a minute the app is at `https://<you>.github.io/daily/`.

## Install on the iPhone

1. Open the address in **Safari**.
2. Tap Share → **Add to Home Screen** → Add.
3. Open it from the home screen icon (not from Safari, they keep separate data).

## Backups

Your data lives only on the phone. Use Today → gear → **Export backup** now and then and save the file to Files / iCloud Drive. **Import a backup** restores it.

## Updating the app

Edit the files, bump `VERSION` in `sw.js`, commit and push. The phone picks up the new version the next time it opens the app online (sometimes it needs a second open).

## Try it on the computer

```
python3 -m http.server 8000
```
Then open http://localhost:8000.
