// =====================================================================
//  MKISSA — anime extension for https://mkissa.to  (catalogue)
//
//  Made from anime_template.js. Uses the site's open data API
//  (api.mkissa.net), the same lists as https://mkissa.to/anime?tr=sub:
//  Popular = the site's Top ranking, Latest = newest, plus search, details and the episode list.
//
//  Videos: MKissa protects its video links on purpose, so they can't be
//  played in the app's player. Tap 🌐 (Open in WebView) on the series page
//  to watch on MKissa itself.
// =====================================================================


var API = "https://api.mkissa.net/api";
var IMG = "https://aln.youtube-anime.com/";
var PER_PAGE = 26;

var LIST_HASH = "8b319a0fda488e4319f1b6d99093ba12802f3fc039572f39bcc02d5f9b9d9b02";
var SHOW_HASH = "c6c067496f962fba87c7aaf6c215a40a6d3933c69012bd15e4d8949e58f3c010";

var TOP_HASH = "c947693e2a04dfa9074df5ec01c6c5209fc9f9556f3e5d420dbca97f9d1b6d98";
var TOP_SIZE = 20;

var SAFE = { allowAdult: false, allowUnknown: false, denyEcchi: false, lite: false };

// The API takes "persisted queries": the query is named by its hash and
// only the variables are sent, in the address.
function api(hash, variables) {
  return {
    url: API + "?variables=" + encodeURIComponent(JSON.stringify(variables)) +
      "&extensions=" + encodeURIComponent(JSON.stringify({ persistedQuery: { version: 1, sha256Hash: hash } })),
    headers: { Origin: "https://mkissa.to", Referer: "https://mkissa.to/" }
  };
}

function data(response) {
  var json = JSON.parse(response.body);
  if (json.errors && json.errors.length) throw new Error("MKissa: " + (json.errors[0].message || "error"));
  return json.data;
}

function image(path) {
  if (!path) return null;
  return /^https?:/.test(path) ? path : IMG + path.replace(/^\//, "");
}

function listRequest(page, search) {
  var s = { listProfile: "browse" };
  for (var k in search) s[k] = search[k];
  return api(LIST_HASH, { search: s, limit: PER_PAGE, page: page, translationType: "sub" });
}

function listParse(response) {
  var edges = (data(response).shows || {}).edges || [];
  return {
    animes: edges.map(function (s) {
      return { url: "/anime/" + s._id, title: s.name || s.englishName, thumbnailUrl: image(s.thumbnail) };
    }),
    hasNextPage: edges.length >= PER_PAGE
  };
}

function showRequest(anime) {
  var id = String(anime.url).split("/")[2];
  var s = { forMe: false };
  for (var k in SAFE) s[k] = SAFE[k];
  return api(SHOW_HASH, { _id: id, search: s });
}

// The "Top" ranking shown on https://mkissa.to/anime?tr=sub (500 titles, 20 a page).
function topRequest(page) {
  return api(TOP_HASH, { type: "anime", size: TOP_SIZE, dateRange: 1, page: page, allowAdult: false, allowUnknown: false });
}

function topParse(response, page) {
  var top = data(response).queryPopular || {};
  var cards = (top.recommendations || []).map(function (r) { return r.anyCard; }).filter(Boolean);
  return {
    animes: cards.map(function (c) {
      return { url: "/anime/" + c._id, title: c.name || c.englishName, thumbnailUrl: image(c.thumbnail) };
    }),
    hasNextPage: page * TOP_SIZE < (top.total || 0)
  };
}

function cleanText(text) {
  return String(text || "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n").trim();
}

function statusOf(text) {
  return { Releasing: 1, Finished: 2, Cancelled: 5, Hiatus: 6 }[text] || 0;
}


var source = {

  // 🌐 on the source opens https://mkissa.to/anime?tr=sub; on a series it opens
  // mkissa.to + its url ("/anime/ID"), inside the app.
  baseUrl: "https://mkissa.to/anime?tr=sub",

  // 1. POPULAR — the site's Top ranking
  popularRequest: function (page) { return topRequest(page); },
  popularParse: function (response, page) { return topParse(response, page); },

  // 2. LATEST — newest, as on the page
  latestRequest: function (page) { return listRequest(page, {}); },
  latestParse: function (response, page) { return listParse(response); },

  // 3. SEARCH
  searchRequest: function (query, page) { return listRequest(page, { query: query }); },
  searchParse: function (response, query, page) { return listParse(response); },

  // 4. DETAILS
  detailsRequest: function (anime) { return showRequest(anime); },
  detailsParse: function (response, anime) {
    var s = data(response).show;
    return {
      url: anime.url,
      title: s.name || s.englishName,
      thumbnailUrl: image(s.thumbnail) || anime.thumbnailUrl,
      description: cleanText(s.description),
      genres: s.genres || [],
      author: (s.studios || []).join(", ") || null,
      status: statusOf(s.status)
    };
  },

  // 5. EPISODES — newest first: subbed, then dubbed if there are any.
  episodesRequest: function (anime) { return showRequest(anime); },
  episodesParse: function (response, anime) {
    var s = data(response).show;
    var detail = s.availableEpisodesDetail || {};
    var out = [];
    [["sub", "Sub"], ["dub", "Dub"]].forEach(function (t) {
      (detail[t[0]] || []).forEach(function (ep) {
        out.push({
          url: anime.url + "/p-" + ep + "-" + t[0],
          name: "Episode " + ep + (t[0] === "dub" ? " (Dub)" : ""),
          episodeNumber: parseFloat(ep)
        });
      });
    });
    return out;
  },

  // 6. VIDEOS — protected by MKissa, so not available in the app.
  videosRequest: function (episode) { return null; },
  videosParse: function (response, episode) {
    throw new Error("MKissa protects its videos, so they can't play in the app. " +
      "Go back and tap 🌐 (Open in WebView) to watch this episode on MKissa.");
  }
};
