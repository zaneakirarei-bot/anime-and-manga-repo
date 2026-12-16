<img src="app/icon.png" width="96" alt="Aniumi icon">

# Aniumi for iPhone

An app to watch anime and read manga on iPhone, with extensions, a library,
downloads and AniList / MyAnimeList tracking.

Made by **zanekira**.

## 1. Download the app

Download the newest version:
**[Aniumi-16.12.6.ipa](https://github.com/zaneakirarei-bot/zanaki_animanga/raw/main/app/Aniumi-16.12.6.ipa)**

All versions are in the [app folder](app/). Versions are named by date: day.month.year (16.12.6 = 16 December 2026).

## 2. Install it on your iPhone

You need a computer (Windows or Mac), the iPhone cable and a free Apple ID.

1. Install **[Sideloadly](https://sideloadly.io)** on the computer.
2. Connect the iPhone with the cable and open Sideloadly.
3. Drag the `.ipa` file into Sideloadly, write your Apple ID and press **Start**.
4. On the iPhone, open **Settings → General → VPN & Device Management**, tap
   your Apple ID and tap **Trust**.
5. On iOS 16 or newer, turn on **Settings → Privacy & Security → Developer Mode**
   (the iPhone restarts).

With a free Apple ID the app works for **7 days**. After that, install it again
with Sideloadly; your library stays.

## 3. Add the extensions

In the app open **Browse**, tap **⋮** at the top right → **Repositories** → **Add**, and paste this link:

```
https://raw.githubusercontent.com/zaneakirarei-bot/zanaki_animanga/main/index.json
```

Then tap **Install** next to the extensions you want.

---

## For extension makers

1. Copy `templates/manga_template.js` or `templates/anime_template.js`.
2. Fill every **✏️ WRITE HERE** and save it in the main folder with a new
   name, e.g. `mysite.js`.
3. Add an entry to `index.json` (put a comma `,` between two entries):

```json
{
  "id": "mysite",
  "name": "My Site",
  "version": "1.0.0",
  "versionCode": 1,
  "lang": "en",
  "type": "manga",
  "file": "mysite.js",
  "iconUrl": "icons/mysite.png"
}
```

- `id`: lowercase, no spaces, never change it later.
- `type`: `"manga"` or `"anime"`.
- `iconUrl` (optional): a logo image in the `icons` folder or a full address.
  Without it the app uses the site's own icon.

**To update an extension:** edit its `.js` file, then in `index.json` raise
`versionCode` (1 → 2) and `version` ("1.0.0" → "1.0.1"). The app shows **Update**.

Use extensions only for sites you're allowed to use.
