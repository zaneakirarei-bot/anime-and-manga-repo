// =====================================================================
//  ANIMEBLKOM — anime extension for https://animeblkom.net
//
//  Made from anime_template.js. Every "✏️ WRITE HERE" is filled in from
//  the real pages of the site (checked December 2026).
//
//  NOTE: the site is protected by Cloudflare ("Verify you are human").
//  If the app downloads pages without passing that check, every request
//  gets a 403 "Just a moment..." page and nothing will load.
// =====================================================================


var BASE = "https://animeblkom.net";
var PER_PAGE = 20;   // the anime list shows 20 per page (search shows 10)


function absolute(link) {
  if (!link) return null;
  link = link.replace(/&amp;/g, "&");
  if (link.indexOf("http") === 0) return link;
  if (link.indexOf("//") === 0) return "https:" + link;
  return BASE + (link.charAt(0) === "/" ? "" : "/") + link;
}

function clean(text) {
  return String(text || "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&#0*39;/g, "'").replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); })
    .replace(/&quot;/g, '"').replace(/&nbsp;/g, " ")
    .replace(/&rdquo;|&ldquo;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n")
    .trim();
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

// Reads the cards of a list page (anime list and search use the same layout):
//   <div class="content-inner">
//     <div class="poster"><a href="https://animeblkom.net/anime/one-piece">
//       <img class="lazy" data-original="/uploads/...jpg" alt="One Piece poster"></a></div>
//     <div class="info"><div class="name"><a href="...">One Piece</a></div> ...
// Links can be /anime/..., /movie/..., /ova/..., /ona/... or /special/...
function parseCards(html, perPage) {
  var parts = html.split('class="content-inner"');
  var animes = [];
  for (var i = 1; i < parts.length; i++) {
    var card = parts[i];
    var url = firstMatch(card, /<a href="([^"]+)"/);
    var img = firstMatch(card, /data-original="([^"]+)"/) ||
              firstMatch(card, /<img[^>]+src="([^"]+)"/);
    var title = firstMatch(card, /<div class="name">\s*<a[^>]*>([^<]+)<\/a>/) ||
                firstMatch(card, /alt="([^"]+?) poster"/);
    if (!url || !title) continue;
    animes.push({
      url: absolute(url).replace(BASE, ""),
      title: clean(title),
      thumbnailUrl: absolute(img)
    });
  }
  return {
    animes: animes,
    // the site shows a "next page" link while there are more pages
    hasNextPage: /rel="next"/.test(html) || animes.length >= perPage
  };
}


var source = {

  // ===================================================================
  // 1. POPULAR — the anime list sorted by rating (highest first)
  // ===================================================================
  popularRequest: function (page) {
    return BASE + "/animes-list?sort_by=rate&sort_dir=desc&page=" + page;
  },

  popularParse: function (response, page) {
    return parseCards(response.body, PER_PAGE);
  },


  // ===================================================================
  // 1b. LATEST — optional: the anime list sorted by newest added.
  //     Delete these two functions if your app does not use Latest.
  // ===================================================================
  latestRequest: function (page) {
    return BASE + "/animes-list?sort_by=created_at&sort_dir=desc&page=" + page;
  },

  latestParse: function (response, page) {
    return parseCards(response.body, PER_PAGE);
  },


  // ===================================================================
  // 2. SEARCH — the site's search box sends "/search?query=..."
  // ===================================================================
  searchRequest: function (query, page) {
    return BASE + "/search?query=" + encodeURIComponent(query) + "&page=" + page;
  },

  searchParse: function (response, query, page) {
    return parseCards(response.body, 10);   // same layout, 10 per page
  },


  // ===================================================================
  // 3. DETAILS
  // ===================================================================
  detailsRequest: function (anime) {
    return absolute(anime.url);
  },

  detailsParse: function (response, anime) {
    var html = response.body;

    var genresBlock = firstMatch(html, /<p class="genres">([\s\S]*?)<\/p>/) || "";
    var statusText = clean(firstMatch(html, /حالة الأنمي<\/span>\s*<span[^>]*>([^<]*)<\/span>/));

    // "مستمر" = ongoing, "منتهي" / "مكتمل" = completed
    var status = 0;
    if (/مستمر|يعرض/.test(statusText)) status = 1;
    else if (/منته|مكتمل|انتهى/.test(statusText)) status = 2;

    return {
      url: anime.url,
      title: clean(firstMatch(html, /<h1>([^<]+)<small>/)) || anime.title,
      thumbnailUrl:
        absolute(firstMatch(html, /<div class="poster">\s*<img[^>]+data-original="([^"]+)"/)) ||
        anime.thumbnailUrl,
      description: clean(firstMatch(html, /<div class="story">([\s\S]*?)<\/div>/)),
      author: clean(firstMatch(html, /الاستديو<\/span>\s*<span[^>]*>\s*<a[^>]*>([^<]+)<\/a>/)) || null,
      genres: allMatches(genresBlock, /<a[^>]*>([^<]+)<\/a>/g)
        .map(function (g) { return clean(g[0]); }),
      status: status
    };
  },


  // ===================================================================
  // 4. EPISODES — NEWEST FIRST
  //    Each one on the series page looks like:
  //    <li class="episode-link "><a href="https://animeblkom.net/watch/one-piece/1">
  //      <span>الحلقة</span> <span class="separator">:</span> <span>1</span></a></li>
  // ===================================================================
  episodesRequest: function (anime) {
    return absolute(anime.url);
  },

  episodesParse: function (response, anime) {
    var rows = allMatches(
      response.body,
      /<li class="episode-link[^"]*">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g
    );

    // Movies / single episodes may have no list: use the first watch link.
    if (rows.length === 0) {
      var one = firstMatch(response.body, /href="([^"]*\/watch\/[^"]+)"/);
      if (one) rows = [[one, "الحلقة : 1"]];
    }

    var episodes = rows.map(function (r) {
      var name = clean(r[1]).replace(/\s+/g, " ");          // "الحلقة : 12"
      var nums = name.match(/\d+(\.\d+)?/g);
      var number = nums ? parseFloat(nums[nums.length - 1]) : NaN;
      return {
        url: absolute(r[0]).replace(BASE, ""),               // "/watch/one-piece/12"
        name: name,
        episodeNumber: isNaN(number) ? -1 : number
      };
    });
    // The site lists the OLDEST episode first, so flip it.
    episodes.reverse();
    return episodes;
  },


  // ===================================================================
  // 5. VIDEOS
  //    The watch page has the servers as:
  //    <span class="server active ..."><a data-src="https://bkvideo.site/embedvideo/ID?s=TOKEN">Blkom</a></span>
  //    (the <iframe> on the page is empty until you click a server).
  //    That address is the PLAYER page, read in "videosFromPlayer".
  // ===================================================================
  videosRequest: function (episode) {
    return absolute(episode.url);
  },

  videosParse: function (response, episode) {
    var html = response.body;

    var server = firstMatch(html, /<span class="server active[^"]*">\s*<a[^>]+data-src="([^"]+)"/) ||
                 firstMatch(html, /<span class="server[^"]*">\s*<a[^>]+data-src="([^"]+)"/) ||
                 firstMatch(html, /<iframe[^>]+src="(https?:[^"]+)"/);
    if (!server) throw new Error("No video server found for this episode.");

    return {
      next: { url: absolute(server), headers: { Referer: BASE + "/" } },
      then: "videosFromPlayer",
      data: {}
    };
  },

  // The player page (bkvideo.site) lists every quality as:
  //   <source src="https://videos.bkvideo.site/videos/.../720p.mp4?..." type="video/mp4" label="720p" res="720">
  // The links are signed and expire, so they are always read fresh here.
  videosFromPlayer: function (response, data) {
    var sources = allMatches(
      response.body,
      /<source[^>]+src="([^"]+)"[^>]*label="([^"]*)"/g
    );
    var videos = sources.map(function (s) {
      return {
        url: s[0].replace(/&amp;/g, "&"),
        quality: s[1] || "Default",                         // "1080p", "720p", ...
        headers: { Referer: "https://bkvideo.site/" }
      };
    });

    if (videos.length === 0) {
      var any = firstMatch(response.body, /(https?:\/\/[^"' ]+\.(?:m3u8|mp4)[^"' ]*)/);
      if (!any) throw new Error("No video found in the player page.");
      videos = [{ url: any.replace(/&amp;/g, "&"), quality: "Default",
                  headers: { Referer: "https://bkvideo.site/" } }];
    }

    videos.reverse();   // the page lists 360p first -> best quality first
    return videos;
  }
};
