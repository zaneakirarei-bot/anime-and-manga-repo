// =====================================================================
//  MKISSA MANGA — manga extension for https://mkissa.to  (catalogue)
//
//  Made from manga_template.js. Uses the site's open data API
//  (api.mkissa.net), the same lists as https://mkissa.to/manga:
//  Popular = the site's Top ranking, Latest = newest, plus search, details and the chapter list.
//
//  Pages: MKissa protects its chapter pages on purpose, so they can't be
//  opened in the app's reader. Tap 🌐 (Open in WebView) on the series page
//  to read on MKissa itself.
// =====================================================================


var API = "https://api.mkissa.net/api";
var IMG = "https://aln.youtube-anime.com/";
var PER_PAGE = 26;

var LIST_HASH = "b276e1bd49b2f9718dc8429035fc2f0a979e6027c561c6dd6605cd751a904331";
var MANGA_HASH = "a015ad6b39d554548a68c658557761d880ed1907ceb5adfd93fc2ba9bb4b6370";

var TOP_HASH = "c947693e2a04dfa9074df5ec01c6c5209fc9f9556f3e5d420dbca97f9d1b6d98";
var TOP_SIZE = 20;

var SAFE = { allowAdult: false, allowUnknown: false, denyEcchi: false, lite: false };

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
  var s = { isManga: true, listProfile: "browse" };
  for (var k in SAFE) s[k] = SAFE[k];
  for (var j in search) s[j] = search[j];
  return api(LIST_HASH, { search: s, limit: PER_PAGE, page: page, translationType: "sub" });
}

function listParse(response) {
  var edges = (data(response).mangas || {}).edges || [];
  return {
    // the app expects the list under "animes" (same shape for manga)
    animes: edges.map(function (m) {
      return { url: "/manga/" + m._id, title: m.name || m.englishName, thumbnailUrl: image(m.thumbnail) };
    }),
    hasNextPage: edges.length >= PER_PAGE
  };
}

function mangaRequest(manga) {
  var id = String(manga.url).split("/")[2];
  var s = { forMe: false };
  for (var k in SAFE) s[k] = SAFE[k];
  return api(MANGA_HASH, { _id: id, search: s });
}

// The "Top" ranking shown on https://mkissa.to/manga (500 titles, 20 a page).
function topRequest(page) {
  return api(TOP_HASH, { type: "manga", size: TOP_SIZE, dateRange: 1, page: page, allowAdult: false, allowUnknown: false });
}

function topParse(response, page) {
  var top = data(response).queryPopular || {};
  var cards = (top.recommendations || []).map(function (r) { return r.anyCard; }).filter(Boolean);
  return {
    animes: cards.map(function (c) {
      return { url: "/manga/" + c._id, title: c.name || c.englishName, thumbnailUrl: image(c.thumbnail) };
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

  // 🌐 on the source opens https://mkissa.to/manga; on a series it opens
  // mkissa.to + its url ("/manga/ID"), inside the app.
  baseUrl: "https://mkissa.to/manga",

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
  detailsRequest: function (manga) { return mangaRequest(manga); },
  detailsParse: function (response, manga) {
    var m = data(response).manga;
    var genres = (m.genres || []).slice();
    if (m.magazine) genres.push(m.magazine);
    return {
      url: manga.url,
      title: m.name || m.englishName,
      thumbnailUrl: image(m.thumbnail) || manga.thumbnailUrl,
      description: cleanText(m.description),
      genres: genres,
      author: (m.authors || []).join(", ") || null,
      status: statusOf(m.status)
    };
  },

  // 5. CHAPTERS — newest first (the site already lists them that way).
  chaptersRequest: function (manga) { return mangaRequest(manga); },
  chaptersParse: function (response, manga) {
    var m = data(response).manga;
    var detail = m.availableChaptersDetail || {};
    return (detail.sub || []).map(function (ch) {
      return { url: manga.url + "/chapter-" + ch + "-sub", name: "Chapter " + ch, chapterNumber: parseFloat(ch) };
    });
  },

  // 6. PAGES — protected by MKissa, so not available in the app.
  pagesRequest: function (chapter) { return null; },
  pagesParse: function (response, chapter) {
    throw new Error("MKissa protects its chapter pages, so they can't open in the app. " +
      "Go back and tap 🌐 (Open in WebView) to read this chapter on MKissa.");
  }
};
