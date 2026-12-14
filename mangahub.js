// =====================================================================
//  MANGAHUB — manga extension for https://mangahub.io
//
//  Made from manga_template.js. Every "✏️ WRITE HERE" is filled in from
//  the real pages of the site (checked December 2026).
//
//  Lists, search, details and chapters are read from the HTML pages.
//  Chapter pages: the HTML only contains the first 6 images; the full list
//  comes from the site's API (mangahub.io/graphql), which needs the
//  "mhub_access" key the site gives to every visitor in a cookie.
// =====================================================================


var BASE = "https://mangahub.io";
var IMG_BASE = "https://imgx.mghcdn.com/";
var PER_PAGE = 30;   // popular / updates show 30 per page


function absolute(link) {
  if (!link) return null;
  link = link.replace(/&amp;/g, "&");
  if (link.indexOf("http") === 0) return link;
  if (link.indexOf("//") === 0) return "https:" + link;
  return BASE + (link.charAt(0) === "/" ? "" : "/") + link;
}

// Turns "https://mangahub.io/manga/x" into "/manga/x".
function relative(link) {
  return absolute(link).replace(/^https?:\/\/(www\.)?mangahub\.io/, "");
}

function clean(text) {
  return String(text || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&#x27;|&#0*39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, function (m, n) { return String.fromCharCode(parseInt(n, 16)); })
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

// Reads the cards of a list page (popular, updates, search). Each card:
//   <div class="media-manga media"><div class="media-left">
//     <a href="https://mangahub.io/manga/martial-peak">
//       <img src="https://thumb.mghcdn.com/rm/martial-peak.jpg" alt="Martial Peak" .../></a></div>
//   <div class="media-body"><h4 class="media-heading">...<a href="...">Martial Peak</a>
function parseCards(html, page, listPath) {
  var parts = html.split('class="media-manga media"');
  var mangas = [];
  var seen = {};
  for (var i = 1; i < parts.length; i++) {
    var card = parts[i];
    var url = firstMatch(card, /href="([^"]*\/manga\/[^"]+)"/);
    if (!url) continue;
    url = relative(url);
    if (seen[url]) continue;
    seen[url] = true;
    var title = firstMatch(card, /<h4 class="media-heading">[\s\S]*?<a href="[^"]*\/manga\/[^"]+">([^<]+)<\/a>/) ||
                firstMatch(card, /alt="([^"]+)"/);
    var img = firstMatch(card, /<img[^>]+src="([^"]+)"/);
    mangas.push({ url: url, title: clean(title), thumbnailUrl: absolute(img) });
  }
  var nextLink = listPath && html.indexOf(listPath + "/page/" + (page + 1)) >= 0;
  return {
    // the app expects the list under "animes" (same shape for manga)
    animes: mangas,
    hasNextPage: nextLink || mangas.length >= PER_PAGE
  };
}

// "/chapter/one-piece_142/chapter-12.5" -> { slug: "one-piece_142", number: 12.5 }
function chapterInfo(url) {
  var m = String(url).match(/\/chapter\/([^\/]+)\/chapter-([\d.]+)/);
  return m ? { slug: m[1], number: parseFloat(m[2]) } : null;
}

// Reads the "mhub_access" key from the Set-Cookie header of a response.
function accessKey(response) {
  var h = (response && response.headers) || {};
  var cookie = h["set-cookie"] || h["Set-Cookie"] || "";
  var m = String(cookie).match(/mhub_access=([^;,\s]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

// The images that are already written in the chapter HTML (first 6 only).
function htmlImages(html) {
  var seen = {}, out = [];
  allMatches(html, /<img[^>]+src="(https:\/\/imgx\.mghcdn\.com\/[^"]+)"/g).forEach(function (m) {
    var u = m[0].replace(/&amp;/g, "&");
    if (!seen[u]) { seen[u] = true; out.push(u); }
  });
  return out;
}

function withReferer(list) {
  return list.map(function (u) {
    return { imageUrl: u, headers: { Referer: BASE + "/" } };
  });
}


var source = {

  // ===================================================================
  // 1. POPULAR
  // ===================================================================
  popularRequest: function (page) {
    return page <= 1 ? BASE + "/popular" : BASE + "/popular/page/" + page;
  },

  popularParse: function (response, page) {
    return parseCards(response.body, page, "/popular");
  },


  // ===================================================================
  // 2. LATEST — the "Updates" list
  // ===================================================================
  latestRequest: function (page) {
    return page <= 1 ? BASE + "/updates" : BASE + "/updates/page/" + page;
  },

  latestParse: function (response, page) {
    return parseCards(response.body, page, "/updates");
  },


  // ===================================================================
  // 3. SEARCH
  // ===================================================================
  searchRequest: function (query, page) {
    var q = "?q=" + encodeURIComponent(query);
    return page <= 1 ? BASE + "/search" + q : BASE + "/search/page/" + page + q;
  },

  searchParse: function (response, query, page) {
    return parseCards(response.body, page, "/search");
  },


  // ===================================================================
  // 4. DETAILS
  // ===================================================================
  detailsRequest: function (manga) {
    return absolute(manga.url);
  },

  detailsParse: function (response, manga) {
    var html = response.body;

    // <h1 class="...">Eleceed<a ...>Hot</a><small>other names</small></h1>
    var title = clean(firstMatch(html, /<h1[^>]*>([^<]+)/)) || manga.title;

    // Description: the story paragraph, or the page's meta description.
    var desc = firstMatch(html, /<p class="ZyMp7">([\s\S]*?)<\/p>/);
    if (!desc) {
      desc = firstMatch(html, /<meta name="description" content="([^"]*)"/) || "";
      desc = desc.replace(/^[\s\S]*?Manga:\s*/, "");
    }

    var statusText = clean(firstMatch(html, />Status<\/span><span>([^<]*)<\/span>/));
    var status = 0;
    if (/ongoing/i.test(statusText)) status = 1;
    else if (/completed/i.test(statusText)) status = 2;

    return {
      url: manga.url,
      title: title,
      thumbnailUrl:
        absolute(firstMatch(html, /<img src="([^"]+)" class="img-responsive manga-thumb"/)) ||
        manga.thumbnailUrl,
      description: clean(desc),
      author: clean(firstMatch(html, />Author<\/span><span>([^<]*)<\/span>/)) || null,
      artist: clean(firstMatch(html, />Artist<\/span><span>([^<]*)<\/span>/)) || null,
      genres: allMatches(html, /class="label genre-label">([^<]+)<\/a>/g)
        .map(function (g) { return clean(g[0]); }),
      status: status
    };
  },


  // ===================================================================
  // 5. CHAPTERS — NEWEST FIRST (the site already lists them that way)
  //    <li class="... list-group-item"><span><a href="https://mangahub.io/chapter/eleceed/chapter-430" ...>
  //      <span>#430</span><span> - Chapter 430</span><small>5 days ago</small></a></span></li>
  // ===================================================================
  chaptersRequest: function (manga) {
    return absolute(manga.url);
  },

  chaptersParse: function (response, manga) {
    var rows = allMatches(
      response.body,
      /<li class="[^"]*list-group-item"><span><a href="([^"]*\/chapter\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g
    );
    var seen = {};
    var chapters = [];
    rows.forEach(function (r) {
      var url = relative(r[0]);
      if (seen[url]) return;
      seen[url] = true;
      var info = chapterInfo(url);
      var name = clean(r[1].replace(/<small[\s\S]*?<\/small>/g, ""))
        .replace(/^#[\d.]+\s*-\s*/, "")      // "#430 - Chapter 430" -> "Chapter 430"
        .replace(/\s+/g, " ");
      chapters.push({
        url: url,
        name: name || ("Chapter " + (info ? info.number : "")),
        chapterNumber: info ? info.number : -1
      });
    });
    return chapters;
  },


  // ===================================================================
  // 6. PAGES
  //    Step 1: download the chapter page. It holds the first 6 images and
  //            gives us the "mhub_access" key in its Set-Cookie header.
  //    Step 2: ask the API for the full list of pages with that key.
  //            The answer looks like:
  //            {"data":{"chapter":{"pages":"{\"p\":\"one-piece/2/\",\"i\":[\"1.jpg\",...]}"}}}
  //            -> image = https://imgx.mghcdn.com/ + p + each i
  //    If the API refuses, the first 6 images from step 1 are used.
  // ===================================================================
  pagesRequest: function (chapter) {
    return absolute(chapter.url);
  },

  pagesParse: function (response, chapter) {
    var first = htmlImages(response.body);
    var info = chapterInfo(response.url || chapter.url) || chapterInfo(chapter.url);
    var key = accessKey(response);

    if (!info || !key) {
      if (first.length === 0) throw new Error("No pages found in this chapter.");
      return withReferer(first);
    }

    var query = '{chapter(x:m01,slug:"' + info.slug + '",number:' + info.number +
                '){pages}}';
    return {
      next: {
        url: BASE + "/graphql",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-mhub-access": key,
          "Referer": absolute(chapter.url),
          "Origin": BASE
        },
        body: JSON.stringify({ query: query })
      },
      then: "pagesFromApi",
      data: { first: first }
    };
  },

  pagesFromApi: function (response, data) {
    var images = [];
    try {
      var json = JSON.parse(response.body);
      var pages = json && json.data && json.data.chapter && json.data.chapter.pages;
      if (typeof pages === "string") pages = JSON.parse(pages);
      if (pages && pages.i && pages.i.length) {
        images = pages.i.map(function (file) { return IMG_BASE + pages.p + file; });
      }
    } catch (e) {
      images = [];
    }
    if (images.length === 0) images = (data && data.first) || [];
    if (images.length === 0) throw new Error("No pages found in this chapter.");
    return withReferer(images);
  }
};
