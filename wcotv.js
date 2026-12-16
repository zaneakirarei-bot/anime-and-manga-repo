// =====================================================================
//  WATCH CARTOON ONLINE (wco.tv) — anime extension
//
//  Made from anime_template.js. Every part is filled in from the real
//  pages of the site (checked December 2026). Cartoons, dubbed and
//  subbed anime, movies, in English.
//
//  Videos take 3 downloads:
//    1. the episode page: the player's address is hidden in a list of
//       scrambled numbers that the page turns back into HTML;
//    2. the player page (embed.wcostream.com/inc/embed/video-js.php),
//       which names the video file;
//    3. getvidlink.php, which gives the keys for 1080p / 720p / SD.
// =====================================================================


var BASE = "https://www.wco.tv";
var EMBED = "https://embed.wcostream.com";


function absolute(link) {
  if (!link) return null;
  link = link.replace(/&amp;/g, "&");
  if (link.indexOf("http") === 0) return link;
  if (link.indexOf("//") === 0) return "https:" + link;
  return BASE + (link.charAt(0) === "/" ? "" : "/") + link;
}

// "https://www.wco.tv/anime/x?/season=all" -> "/anime/x"
function relative(link) {
  return absolute(link).replace(/^https?:\/\/(www\.)?wco\.tv/, "").replace(/\?.*$/, "");
}

function clean(text) {
  return String(text || "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&#x27;|&#0*39;/g, "'")
    .replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); })
    .replace(/&quot;/g, '"').replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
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

function isSeries(url) {
  return /^\/anime\//.test(url);
}

// Cards used on the home page and in search results:
//   <div class="img"><a href="https://www.wco.tv/anime/x">
//     <img class="hover-img1" alt="Title" src="//images.wcostream.com/catimg/1.jpg"></a></div>
// Home-page episode cards link to an episode instead of a series; their
// "alt" is still the series name, and the details step finds the series.
function parseCards(html) {
  var seenUrl = {}, seenTitle = {}, out = [];
  html.split('class="img"').slice(1).forEach(function (card) {
    var url = firstMatch(card, /<a href="([^"]+)"/);
    var title = clean(firstMatch(card, /alt="([^"]*)"/));
    if (!url || !title) return;
    url = relative(url);
    var key = title.toLowerCase();
    if (seenUrl[url] || seenTitle[key]) return;
    seenUrl[url] = seenTitle[key] = true;
    out.push({ url: url, title: title, thumbnailUrl: absolute(firstMatch(card, /<img[^>]+src="([^"]+)"/)) });
  });
  return out;
}

// The home page section that starts with the given title, e.g. "Recent Releases".
function section(html, title) {
  var m = new RegExp('class="recent-release">\\s*' + title).exec(html);
  if (!m) return "";
  var end = html.indexOf('class="recent-release-main"', m.index);
  return html.substring(m.index, end < 0 ? html.length : end);
}

// atob() is not always available in the app, so decode base64 by hand.
function base64(text) {
  var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var out = "", bits = 0, value = 0;
  text = String(text).replace(/[^A-Za-z0-9+\/]/g, "");
  for (var i = 0; i < text.length; i++) {
    value = (value << 6) | chars.indexOf(text.charAt(i));
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((value >> bits) & 255);
    }
  }
  return out;
}

// The episode page writes its player like this:
//   var BDY = ""; var LCx = ["c3NNMzY2NjgxMjZNbnk=", ...];
//   LCx.forEach(function (v) { BDY += String.fromCharCode(parseInt(atob(v).replace(/\D/g,'')) - 36668066); });
// The names and the number change, so they are matched loosely.
function hiddenHtml(html) {
  var m = html.match(/var\s+\w+\s*=\s*\[((?:\s*"[A-Za-z0-9+\/=]*"\s*,?)+)\s*\];\s*\w+\.forEach\([\s\S]*?\)\s*-\s*(\d+)\s*\)/);
  if (!m) return "";
  var offset = parseInt(m[2], 10);
  var out = "";
  allMatches(m[1], /"([^"]*)"/g).forEach(function (v) {
    var n = parseInt(base64(v[0]).replace(/\D/g, ""), 10);
    if (!isNaN(n)) out += String.fromCharCode(n - offset);
  });
  try { out = decodeURIComponent(escape(out)); } catch (e) { /* keep as is */ }
  return out;
}

// Series page: details and the episode list.
function seriesDetails(html, anime) {
  var genres = allMatches(html, /class="genre-buton"[^>]*>([^<]+)<\/a>/g).map(function (g) { return clean(g[0]); });
  return {
    url: anime.url,
    title: clean(firstMatch(html, /class="film-name[^"]*"[^>]*>([\s\S]*?)<\/span>/)) || anime.title,
    thumbnailUrl: absolute(firstMatch(html, /<img class="img5" src="([^"]+)"/)) || anime.thumbnailUrl,
    description: clean(firstMatch(html, /<img class="img5"[^>]*>[\s\S]*?<p>([\s\S]*?)<\/p>/)),
    genres: genres,
    status: 0
  };
}

//   <a href="/x-season-2-episode-26-title" class="dark-episode-item" data-season="s2-0" data-lang="cartoon">
//     <span>Season 2 Episode 26 - Title</span>
function seriesEpisodes(html) {
  var rows = allMatches(html, /<a href="([^"]+)" class="dark-episode-item"[^>]*data-lang="([^"]*)"[^>]*>\s*<span>([\s\S]*?)<\/span>/g);
  var langs = {};
  rows.forEach(function (r) { langs[r[1]] = true; });
  var several = Object.keys(langs).length > 1;
  var seen = {};
  var out = [];
  rows.forEach(function (r) {
    var url = relative(r[0]);
    if (seen[url]) return;
    seen[url] = true;
    var name = clean(r[2]);
    if (several && r[1]) name += " (" + r[1].charAt(0).toUpperCase() + r[1].substring(1) + ")";
    var n = parseFloat(firstMatch(name, /Episode\s+([\d.]+)/i) || firstMatch(url, /episode-(\d+)/) || "-1");
    out.push({ url: url, name: name, episodeNumber: n });
  });
  return out;
}

// From an episode page: the link to its series ("Category: ..."), if any.
function seriesLink(html) {
  return firstMatch(html, /href="((?:https:\/\/www\.wco\.tv)?\/anime\/[^"?]+)[^"]*"/);
}

// An episode/movie page that belongs to no series: show it on its own.
function singleDetails(html, anime) {
  return {
    url: anime.url,
    title: anime.title || clean(firstMatch(html, /<h1[^>]*>([\s\S]*?)<\/h1>/)),
    thumbnailUrl: anime.thumbnailUrl,
    description: clean(firstMatch(html, /<meta name="description" content="([^"]*)"/)),
    genres: [],
    status: 2
  };
}


var source = {

  // ===================================================================
  // 1. POPULAR — everything on the home page (new series, latest
  //    episodes, dubbed, cartoons, subbed, movies). The site has no
  //    other "popular" list with pictures.
  // ===================================================================
  popularRequest: function (page) {
    return BASE + "/";
  },

  popularParse: function (response, page) {
    var html = response.body;
    var all = parseCards(section(html, "Series Recently Added") + html);
    return { animes: page <= 1 ? all : [], hasNextPage: false };
  },


  // ===================================================================
  // 2. LATEST — "Recent Releases" on the home page
  // ===================================================================
  latestRequest: function (page) {
    return BASE + "/";
  },

  latestParse: function (response, page) {
    var list = parseCards(section(response.body, "Recent Releases"));
    return { animes: page <= 1 ? list : [], hasNextPage: false };
  },


  // ===================================================================
  // 3. SEARCH — the site's search form (POST, one page of results)
  // ===================================================================
  searchRequest: function (query, page) {
    return {
      url: BASE + "/search",
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Referer": BASE + "/" },
      body: "catara=" + encodeURIComponent(query) + "&konuara=series"
    };
  },

  searchParse: function (response, query, page) {
    var list = parseCards(response.body);
    return { animes: page <= 1 ? list : [], hasNextPage: false };
  },


  // ===================================================================
  // 4. DETAILS — series page /anime/x. Cards from the home page may point
  //    to an episode: then its series is opened in a second step.
  // ===================================================================
  detailsRequest: function (anime) {
    return absolute(anime.url);
  },

  detailsParse: function (response, anime) {
    if (isSeries(anime.url)) return seriesDetails(response.body, anime);
    var link = seriesLink(response.body);
    if (!link) return singleDetails(response.body, anime);
    return { next: absolute(link), then: "detailsFromSeries", data: { anime: anime } };
  },

  detailsFromSeries: function (response, data) {
    return seriesDetails(response.body, data.anime);
  },


  // ===================================================================
  // 5. EPISODES — newest first (the site already lists them that way)
  // ===================================================================
  episodesRequest: function (anime) {
    return absolute(anime.url);
  },

  episodesParse: function (response, anime) {
    if (isSeries(anime.url)) return seriesEpisodes(response.body);
    var link = seriesLink(response.body);
    if (!link) return [{ url: anime.url, name: anime.title || "Movie", episodeNumber: 1 }];
    return { next: absolute(link), then: "episodesFromSeries", data: {} };
  },

  episodesFromSeries: function (response, data) {
    return seriesEpisodes(response.body);
  },


  // ===================================================================
  // 6. VIDEOS
  // ===================================================================
  videosRequest: function (episode) {
    return absolute(episode.url);
  },

  // Step 1: the episode page -> the player's address.
  videosParse: function (response, episode) {
    var player = hiddenHtml(response.body);
    var src = firstMatch(player, /<iframe[^>]+src="([^"]+)"/) ||
              firstMatch(response.body, /<iframe[^>]+src="(https:\/\/embed\.wcostream\.com[^"]+)"/);
    if (!src) throw new Error("No video player found on this page.");
    src = absolute(src).replace("/inc/embed/index.php", "/inc/embed/video-js.php");
    return {
      next: { url: src, headers: { Referer: absolute(episode.url) } },
      then: "videosFromPlayer",
      data: { player: src }
    };
  },

  // Step 2: the player page -> the address that gives the video keys.
  videosFromPlayer: function (response, data) {
    var link = firstMatch(response.body, /getJSON\("([^"]*getvidlink\.php[^"]*)"/);
    if (!link) throw new Error("The video player changed: no video link found.");
    if (link.charAt(0) === "/") link = EMBED + link;
    return {
      next: { url: link, headers: { Referer: data.player, "X-Requested-With": "XMLHttpRequest" } },
      then: "videosFromApi",
      data: data
    };
  },

  // Step 3: {"enc": SD key, "hd": 720p key, "fhd": 1080p key, "server": ..., "sub": subtitles key}
  videosFromApi: function (response, data) {
    var j = JSON.parse(response.body);
    var server = (j.server || j.cdn || "").replace(/\\\//g, "/");
    if (!server) throw new Error("No video server found.");
    var headers = { Referer: EMBED + "/" };
    var subtitles = j.sub ? [{ url: server + "/getvid?evid=" + j.sub, language: "en", label: "English" }] : [];
    var videos = [];
    if (j.fhd) videos.push({ url: server + "/getvid?evid=" + j.fhd, quality: "1080p", headers: headers, subtitles: subtitles });
    if (j.hd) videos.push({ url: server + "/getvid?evid=" + j.hd, quality: "720p", headers: headers, subtitles: subtitles });
    if (j.enc) videos.push({ url: server + "/getvid?evid=" + j.enc, quality: "SD", headers: headers, subtitles: subtitles });
    if (videos.length === 0) throw new Error("No videos found for this episode.");
    return videos;
  }
};
