// =====================================================================
//  ANILIST MANGA — manga catalogue extension for https://anilist.co
//
//  Made from manga_template.js. Uses AniList's free public API
//  (https://graphql.anilist.co), so there is no HTML to read.
//
//  AniList is only a catalogue: covers, summaries, genres, authors and
//  chapter counts. It has NO pages, so chapters can't be read.
// =====================================================================


var API = "https://graphql.anilist.co";
var PER_PAGE = 30;

var FIELDS =
  "id title { userPreferred english romaji } coverImage { large extraLarge } " +
  "description(asHtml: false) genres status chapters format countryOfOrigin " +
  "staff(perPage: 4, sort: RELEVANCE) { edges { role node { name { full } } } }";

function gql(query, variables) {
  return {
    url: API,
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify({ query: query, variables: variables })
  };
}

function data(response) {
  if (response.status === 429) throw new Error("AniList: too many requests, wait a minute.");
  var json = JSON.parse(response.body);
  if (json.errors && json.errors.length) {
    throw new Error("AniList: " + (json.errors[0].message || "error " + response.status));
  }
  return json.data;
}

function pageRequest(page, sort, search, status) {
  var vars = { page: page, perPage: PER_PAGE, sort: [sort] };
  if (search) vars.search = search;
  if (status) vars.status = status;
  return gql(
    "query ($page: Int, $perPage: Int, $sort: [MediaSort], $search: String, $status: MediaStatus) {" +
    " Page(page: $page, perPage: $perPage) { pageInfo { hasNextPage }" +
    " media(type: MANGA, isAdult: false, sort: $sort, search: $search, status: $status) { " + FIELDS + " } } }",
    vars
  );
}

function pageParse(response) {
  var p = data(response).Page;
  return { animes: p.media.map(toManga), hasNextPage: !!p.pageInfo.hasNextPage };
}

function mediaRequest(manga) {
  return gql(
    "query ($id: Int) { Media(id: $id, type: MANGA) { " + FIELDS + " } }",
    { id: parseInt(manga.url, 10) }
  );
}

function cleanText(text) {
  return String(text || "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n").trim();
}

// Staff roles look like "Story & Art", "Story", "Art".
function people(m, role) {
  var edges = (m.staff && m.staff.edges) || [];
  var names = edges.filter(function (e) { return role.test(e.role || ""); })
                   .map(function (e) { return e.node.name.full; });
  return names.length ? names.join(", ") : null;
}

function toManga(m) {
  var cover = m.coverImage || {};
  var genres = (m.genres || []).slice();
  var kind = { JP: "Manga", KR: "Manhwa", CN: "Manhua", TW: "Manhua" }[m.countryOfOrigin];
  if (m.format === "NOVEL") kind = "Light Novel";
  if (kind) genres.push(kind);
  return {
    url: String(m.id),
    title: m.title.english || m.title.userPreferred || m.title.romaji,
    thumbnailUrl: cover.extraLarge || cover.large || null,
    description: cleanText(m.description),
    genres: genres,
    author: people(m, /story|original/i),
    artist: people(m, /art/i),
    status: { RELEASING: 1, FINISHED: 2, CANCELLED: 5, HIATUS: 6 }[m.status] || 0
  };
}


var source = {

  // 1. POPULAR — most popular of all time
  popularRequest: function (page) { return pageRequest(page, "POPULARITY_DESC"); },
  popularParse: function (response, page) { return pageParse(response); },

  // 2. LATEST — trending series that are still coming out
  latestRequest: function (page) { return pageRequest(page, "TRENDING_DESC", null, "RELEASING"); },
  latestParse: function (response, page) { return pageParse(response); },

  // 3. SEARCH
  searchRequest: function (query, page) { return pageRequest(page, "SEARCH_MATCH", query); },
  searchParse: function (response, query, page) { return pageParse(response); },

  // 4. DETAILS
  detailsRequest: function (manga) { return mediaRequest(manga); },
  detailsParse: function (response, manga) { return toManga(data(response).Media); },

  // 5. CHAPTERS — newest first, from AniList's chapter count.
  //    Ongoing series have no count on AniList, so they show no chapters.
  chaptersRequest: function (manga) { return mediaRequest(manga); },
  chaptersParse: function (response, manga) {
    var count = data(response).Media.chapters || 0;
    var list = [];
    for (var n = count; n >= 1; n--) {
      list.push({ url: manga.url + "/" + n, name: "Chapter " + n, chapterNumber: n });
    }
    return list;
  },

  // 6. PAGES — AniList has none.
  pagesRequest: function (chapter) { return null; },
  pagesParse: function (response, chapter) {
    throw new Error("AniList is only a catalogue: it has no pages. " +
      "Search this manga in another source to read it.");
  }
};
