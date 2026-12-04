// =====================================================================
//  ANIME EXTENSION TEMPLATE
//
//  Copy this file, rename it, then fill in every place marked
//  ✏️ WRITE HERE.  (Popular / Latest / Search / Details work exactly
//  like in manga_template.js — read that file's comments first.)
//
//  The anime part: episodes, then the video address of each episode.
// =====================================================================


// ✏️ WRITE HERE: the site's main address, without "/" at the end.
var BASE = "https://www.example.com";
var PER_PAGE = 20;   // ✏️ results per page on the site


function absolute(link) {
  if (!link) return null;
  if (link.indexOf("http") === 0) return link;
  if (link.indexOf("//") === 0) return "https:" + link;
  return BASE + (link.charAt(0) === "/" ? "" : "/") + link;
}

function clean(text) {
  return String(text || "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ").trim();
}

function allMatches(html, pattern) {
  var out = [], m;
  while ((m = pattern.exec(html)) !== null) out.push(m.slice(1));
  return out;
}

function firstMatch(html, pattern) {
  var m = html.match(pattern);
  return m ? m[1] : null;
}


var source = {

  // The site's address: the app's 🌐 "Open in WebView" button opens it.
  baseUrl: BASE,

  // ✏️ WRITE HERE: the site's logo, shown next to the extension in the app.
  // A direct address of the image ("https://.../logo.png"), or a path on
  // the site ("/logo.png"). Leave it like this to use the site's own icon.
  iconUrl: BASE + "/favicon.ico",

  // ===================================================================
  // 1. POPULAR
  // ===================================================================
  popularRequest: function (page) {
    return BASE + "/popular?page=" + page;           // ✏️ WRITE HERE
  },

  popularParse: function (response, page) {
    // ✏️ WRITE HERE: pattern for (link, image, title) of each card.
    var cards = allMatches(
      response.body,
      /<a class="card" href="([^"]+)"[^>]*>\s*<img src="([^"]+)"[^>]*>\s*<span class="title">([^<]+)<\/span>/g
    );
    return {
      animes: cards.map(function (c) {
        return { url: c[0], thumbnailUrl: absolute(c[1]), title: clean(c[2]) };
      }),
      hasNextPage: cards.length >= PER_PAGE
    };
  },


  // ===================================================================
  // 2. SEARCH
  // ===================================================================
  searchRequest: function (query, page) {
    // ✏️ WRITE HERE
    return BASE + "/search?q=" + encodeURIComponent(query) + "&page=" + page;
  },

  searchParse: function (response, query, page) {
    return source.popularParse(response, page);      // ✏️ if same layout
  },


  // ===================================================================
  // 3. DETAILS
  // ===================================================================
  detailsRequest: function (anime) {
    return absolute(anime.url);                      // ✏️ WRITE HERE
  },

  detailsParse: function (response, anime) {
    var html = response.body;
    return {
      url: anime.url,
      title: anime.title,
      thumbnailUrl: anime.thumbnailUrl,
      // ✏️ WRITE HERE: patterns for the description, studio and genres.
      description: clean(firstMatch(html, /<div class="summary">([\s\S]*?)<\/div>/)),
      author: clean(firstMatch(html, /Studio:\s*<a[^>]*>([^<]+)<\/a>/)) || null,
      genres: allMatches(html, /<a class="genre"[^>]*>([^<]+)<\/a>/g)
        .map(function (g) { return clean(g[0]); }),
      status: /Completed/i.test(html) ? 2 : (/Ongoing/i.test(html) ? 1 : 0)
    };
  },


  // ===================================================================
  // 4. EPISODES — NEWEST FIRST
  // ===================================================================
  episodesRequest: function (anime) {
    return absolute(anime.url);                      // ✏️ WRITE HERE
  },

  episodesParse: function (response, anime) {
    // ✏️ WRITE HERE: pattern for (link, name) of each episode.
    var rows = allMatches(
      response.body,
      /<a class="episode" href="([^"]+)"[^>]*>([^<]+)<\/a>/g
    );
    var episodes = rows.map(function (r) {
      var name = clean(r[1]);
      var number = parseFloat((name.match(/(\d+(\.\d+)?)/) || [])[1]);
      return {
        url: r[0],
        name: name,
        episodeNumber: isNaN(number) ? -1 : number
      };
    });
    // ✏️ If the site lists the OLDEST first, uncomment:
    // episodes.reverse();
    return episodes;
  },


  // ===================================================================
  // 5. VIDEOS — the playable streams of one episode
  //    "episode" = {url, name} from the list above.
  // ===================================================================
  videosRequest: function (episode) {
    return absolute(episode.url);                    // ✏️ WRITE HERE
  },

  videosParse: function (response, episode) {
    // The video address is often in the page as a .mp4 or .m3u8 link,
    // or inside an <iframe> pointing to a video player page.
    var html = response.body;

    // ✏️ WRITE HERE: a pattern for the video file address.
    var video = firstMatch(html, /(https?:\/\/[^"' ]+\.(?:m3u8|mp4)[^"' ]*)/);

    if (!video) {
      // The video is inside another page (an iframe)? Ask the app to
      // download that page too, and read it in "videosFromPlayer".
      var iframe = firstMatch(html, /<iframe[^>]+src="([^"]+)"/);
      if (iframe) {
        return {
          next: { url: absolute(iframe), headers: { Referer: BASE + "/" } },
          then: "videosFromPlayer",
          data: {}
        };
      }
      throw new Error("No video found for this episode.");
    }
    return [{
      url: video,
      quality: "Default",                            // ✏️ e.g. "1080p"
      headers: { Referer: BASE + "/" }               // many sites need this
      // subtitles: [{ url: "https://.../en.vtt", language: "en", label: "English" }]
    }];
  },

  // The second page (the player inside the iframe).
  videosFromPlayer: function (response, data) {
    // ✏️ WRITE HERE: the pattern for the video address in the player page.
    var video = firstMatch(response.body, /(https?:\/\/[^"' ]+\.(?:m3u8|mp4)[^"' ]*)/);
    if (!video) throw new Error("No video found in the player page.");
    return [{ url: video, quality: "Default", headers: { Referer: BASE + "/" } }];
  }
};
