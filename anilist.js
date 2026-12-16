// =====================================================================
//  ANILIST — anime catalogue extension for https://anilist.co
//
//  Made from anime_template.js. Uses AniList's free public API
//  (https://graphql.anilist.co), so there is no HTML to read.
//
//  AniList is only a catalogue: covers, summaries, genres, studios and
//  episode lists. It has NO videos, so episodes can't be played.
// =====================================================================


var API = "https://graphql.anilist.co";
var PER_PAGE = 30;

var FIELDS =
  "id title { userPreferred english romaji } coverImage { large extraLarge } " +
  "description(asHtml: false) genres status episodes nextAiringEpisode { episode } " +
  "studios(isMain: true) { nodes { name } } " +
  "staff(perPage: 1, sort: RELEVANCE) { nodes { name { full } } }";

// Builds the POST request for one GraphQL query.
function gql(query, variables) {
  return {
    url: API,
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify({ query: query, variables: variables })
  };
}

// Reads the answer, with clear messages for the usual problems.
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
    " media(type: ANIME, isAdult: false, sort: $sort, search: $search, status: $status) { " + FIELDS + " } } }",
    vars
  );
}

function pageParse(response) {
  var p = data(response).Page;
  return { animes: p.media.map(toAnime), hasNextPage: !!p.pageInfo.hasNextPage };
}

function mediaRequest(anime) {
  return gql(
    "query ($id: Int) { Media(id: $id, type: ANIME) { " + FIELDS +
    " streamingEpisodes { title url site } } }",
    { id: parseInt(anime.url, 10) }
  );
}

// AniList summaries can still contain <br>, <i> and HTML entities.
function cleanText(text) {
  return String(text || "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n").trim();
}

function toAnime(m) {
  var studios = ((m.studios && m.studios.nodes) || []).map(function (s) { return s.name; }).join(", ");
  var staff = ((m.staff && m.staff.nodes) || []).map(function (s) { return s.name.full; }).join(", ");
  var cover = m.coverImage || {};
  return {
    url: String(m.id),
    title: m.title.english || m.title.userPreferred || m.title.romaji,
    thumbnailUrl: cover.extraLarge || cover.large || null,
    description: cleanText(m.description),
    genres: m.genres || [],
    author: studios || null,
    artist: staff || null,
    status: { RELEASING: 1, FINISHED: 2, CANCELLED: 5, HIATUS: 6 }[m.status] || 0
  };
}


var source = {

  // 1. POPULAR — most popular of all time
  popularRequest: function (page) { return pageRequest(page, "POPULARITY_DESC"); },
  popularParse: function (response, page) { return pageParse(response); },

  // 2. LATEST — trending shows that are airing now
  latestRequest: function (page) { return pageRequest(page, "TRENDING_DESC", null, "RELEASING"); },
  latestParse: function (response, page) { return pageParse(response); },

  // 3. SEARCH
  searchRequest: function (query, page) { return pageRequest(page, "SEARCH_MATCH", query); },
  searchParse: function (response, query, page) { return pageParse(response); },

  // 4. DETAILS
  detailsRequest: function (anime) { return mediaRequest(anime); },
  detailsParse: function (response, anime) { return toAnime(data(response).Media); },

  // 5. EPISODES — newest first. For airing shows: every episode before the
  //    next one to air. Official titles are used when AniList has them.
  episodesRequest: function (anime) { return mediaRequest(anime); },
  episodesParse: function (response, anime) {
    var m = data(response).Media;
    var titled = {};
    var maxTitled = 0;
    (m.streamingEpisodes || []).forEach(function (e) {
      var n = parseInt(((e.title || "").match(/Episode\s+(\d+)/) || [])[1], 10);
      if (n) { titled[n] = e.title; if (n > maxTitled) maxTitled = n; }
    });
    var count = m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : (m.episodes || 0);
    if (maxTitled > count) count = maxTitled;
    var list = [];
    for (var n = count; n >= 1; n--) {
      list.push({ url: anime.url + "/" + n, name: titled[n] || "Episode " + n, episodeNumber: n });
    }
    return list;
  },

  // 6. VIDEOS — AniList has none.
  videosRequest: function (episode) { return null; },
  videosParse: function (response, episode) {
    throw new Error("AniList is only a catalogue: it has no videos. " +
      "Search this anime in another source to watch it.");
  }
};
