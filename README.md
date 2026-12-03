# Anime and manga repo

My extension repository for **Anime App** (JavaScript extensions — not the
Android .apk ones of Aniyomi, which can't run on iPhone).

## The link for the app

```
https://raw.githubusercontent.com/zaneakirarei-bot/anime-and-manga-repo/main/index.json
```

In the app: **Browse → Anime extensions** (or Manga extensions) →
**Add repository** → paste the link above. You add it only once.

## Add a new extension

1. Open `templates/` and copy `manga_template.js` or `anime_template.js`.
2. Fill every **✏️ WRITE HERE** and save it in the main folder with a new
   name, e.g. `mysite.js` (here on GitHub: **Add file → Create new file**,
   paste, **Commit changes**).
3. Edit `index.json` (pencil icon) and add one entry inside the `[ ]`:

```json
{
  "id": "mysite",
  "name": "My Site",
  "version": "1.0.0",
  "versionCode": 1,
  "lang": "en",
  "type": "manga",
  "file": "mysite.js"
}
```

   - `id`: lowercase, no spaces, unique, never change it later
   - `type`: `"manga"` or `"anime"`
   - put a comma `,` between two entries
4. **Commit changes**, wait 1–5 minutes, then in the app pull down on the
   extensions list to refresh: the new one shows **Install**.

## Fix an extension

Edit its `.js` file → **Commit**, then in `index.json` raise its
`versionCode` (1 → 2) and `version` ("1.0.0" → "1.0.1"). The app shows
**Update**.

Use extensions only for sites you're allowed to use.
