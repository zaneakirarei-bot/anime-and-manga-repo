// =====================================================================
//  TEAM-X (fareeqx.com) — Arabic manga extension
//
//  Made from manga_template.js. Every part is filled in from the real
//  pages of the site (checked December 2026). Everything is plain HTML.
//
//  Chapters: the series page only shows 40 chapters per page, but every
//  chapter page has a drop-down with ALL chapters, so the extension opens
//  the newest chapter once and reads that list.
// =====================================================================


var BASE = "https://fareeqx.com";


function absolute(link) {
  if (!link) return null;
  link = link.replace(/&amp;/g, "&");
  if (link.indexOf("http") === 0) return link;
  if (link.indexOf("//") === 0) return "https:" + link;
  return BASE + (link.charAt(0) === "/" ? "" : "/") + link;
}

// "https://fareeqx.com/series/SMN" -> "/series/SMN"
function relative(link) {
  return absolute(link).replace(/^https?:\/\/(www\.)?fareeqx\.com/, "");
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

// Is there a link to the next page? (e.g. "?page=3" or "&amp;page=3")
function hasPage(html, page) {
  return new RegExp("[?&;]page=" + (page + 1) + '"').test(html);
}

// Removes duplicates (same url) and keeps the order.
function unique(list) {
  var seen = {}, out = [];
  list.forEach(function (m) {
    if (!m.url || seen[m.url]) return;
    seen[m.url] = true;
    out.push(m);
  });
  return out;
}

// Catalogue cards (/series):
//   <div class="bsx"><a href="https://fareeqx.com/series/fast-break" title="fast break">
//     ... <img src="https://cdn.fareeqx.com/images/manga/xxx.png" alt="fast break">
function parseCatalog(html) {
  return unique(html.split('class="bsx"').slice(1).map(function (card) {
    var url = firstMatch(card, /href="([^"]*\/series\/[^"\/]+)"/);
    return url && {
      url: relative(url),
      title: clean(firstMatch(card, /title="([^"]*)"/) || firstMatch(card, /alt="([^"]*)"/)),
      thumbnailUrl: absolute(firstMatch(card, /<img[^>]+src="([^"]+)"/))
    };
  }).filter(Boolean));
}

// Latest-chapters blocks on the home page:
//   <div class="uta"><div class="imgu"><a href=".../series/x"><img src="..." alt="Title">
function parseLatest(html) {
  return unique(html.split('class="uta"').slice(1).map(function (card) {
    var url = firstMatch(card, /href="([^"]*\/series\/[^"\/]+)"/);
    return url && {
      url: relative(url),
      title: clean(firstMatch(card, /<h3>([\s\S]*?)<\/h3>/) || firstMatch(card, /alt="([^"]*)"/)),
      thumbnailUrl: absolute(firstMatch(card, /<img[^>]+src="([^"]+)"/))
    };
  }).filter(Boolean));
}

// Search result cards:
//   <a href="https://fareeqx.com/series/SMN" class="tx-card"> ... <img src="..." alt="...">
//   ... <h3 class="tx-card-title">Solo Max-Level Newbie</h3>
function parseSearch(html) {
  return unique(html.split('class="tx-card"').map(function (card, i, parts) {
    if (i === parts.length - 1) return null;
    // the link is at the END of the previous piece, the rest of the card after it
    var url = firstMatch(card, /<a href="([^"]*\/series\/[^"\/]+)"\s*$/);
    var body = parts[i + 1];
    return url && {
      url: relative(url),
      title: clean(firstMatch(body, /class="tx-card-title">([\s\S]*?)<\/h3>/) || firstMatch(body, /alt="([^"]*)"/)),
      thumbnailUrl: absolute(firstMatch(body, /<img[^>]+src="([^"]+)"/))
    };
  }).filter(Boolean));
}

// "/series/SMN/12.5" -> 12.5
function numberOf(url) {
  var m = String(url).match(/\/series\/[^\/]+\/([\d.]+)\/?$/);
  return m ? parseFloat(m[1]) : -1;
}

// Chapter cards on the series page (first 40, with titles and dates):
//   <div class="chapter-card" data-date="1796968716" data-views="4190" data-number="289">
//     <a href="https://fareeqx.com/series/SMN/289" ...> ...
//     <div class="chapter-number">الفصل 289</div><div class="chapter-title">الصحوة</div>
function chapterCards(html) {
  return html.split('class="chapter-card"').slice(1).map(function (card) {
    var url = firstMatch(card, /href="([^"]*\/series\/[^"]+)"/);
    if (!url) return null;
    var number = clean(firstMatch(card, /class="chapter-number">([\s\S]*?)<\/div>/));
    var title = clean(firstMatch(card, /class="chapter-title">([\s\S]*?)<\/div>/));
    var date = parseInt(firstMatch(card, /^\s*data-date="(\d+)"/) || "0", 10);
    var c = {
      url: relative(url),
      name: number + (title ? " - " + title : ""),
      chapterNumber: numberOf(url)
    };
    if (date) c.dateUpload = date * 1000;
    return c;
  }).filter(Boolean);
}

function statusOf(text) {
  if (/مستمر/.test(text)) return 1;
  if (/مكتمل/.test(text)) return 2;
  if (/متروك/.test(text)) return 5;
  if (/متوقف/.test(text)) return 6;
  return 0;
}


var source = {

  // ===================================================================
  // 1. POPULAR — the full catalogue (/series), 138+ pages.
  //    (The site has no "most viewed" list longer than 10.)
  // ===================================================================
  popularRequest: function (page) {
    return BASE + "/series" + (page > 1 ? "?page=" + page : "");
  },

  popularParse: function (response, page) {
    return { animes: parseCatalog(response.body), hasNextPage: hasPage(response.body, page) };
  },


  // ===================================================================
  // 2. LATEST — "اخر الفصول" on the home page
  // ===================================================================
  latestRequest: function (page) {
    return BASE + (page > 1 ? "/?page=" + page : "/");
  },

  latestParse: function (response, page) {
    return { animes: parseLatest(response.body), hasNextPage: hasPage(response.body, page) };
  },


  // ===================================================================
  // 3. SEARCH — /search?keyword=...&page=N (24 per page)
  // ===================================================================
  searchRequest: function (query, page) {
    return BASE + "/search?keyword=" + encodeURIComponent(query) +
      (page > 1 ? "&page=" + page : "");
  },

  searchParse: function (response, query, page) {
    return { animes: parseSearch(response.body), hasNextPage: hasPage(response.body, page) };
  },


  // ===================================================================
  // 4. DETAILS — /series/SLUG
  // ===================================================================
  detailsRequest: function (manga) {
    return absolute(manga.url);
  },

  detailsParse: function (response, manga) {
    var html = response.body;

    // <div class="full-list-info"><small>الحالة:</small><small><a ...>مستمرة</a></small></div>
    function info(label) {
      var v = firstMatch(html, new RegExp(label + ":\\s*</small>\\s*<small>([\\s\\S]*?)</small>"));
      v = clean(v);
      return v && v !== "غير معروف" ? v : null;
    }

    var genres = allMatches(html, /href="[^"]*\/series\?genre=[^"]*" class="subtitle[^"]*">([\s\S]*?)<\/a>/g)
      .map(function (g) { return clean(g[0]); });
    var type = info("النوع");
    if (type) genres.push(type);

    var poster = firstMatch(html, /<meta property="og:image" content="([^"]+)"/);

    return {
      url: manga.url,
      title: clean(firstMatch(html, /author-info-title mb-3">\s*<h1>([\s\S]*?)<\/h1>/)) || manga.title,
      thumbnailUrl: manga.thumbnailUrl || absolute(poster),
      description: clean(firstMatch(html, /class="review-content">\s*<p[^>]*>([\s\S]*?)<\/p>/)),
      author: info("المؤلف"),
      artist: info("الرسام"),
      genres: genres,
      status: statusOf(info("الحالة") || "")
    };
  },


  // ===================================================================
  // 5. CHAPTERS — NEWEST FIRST
  //    Step 1: the series page. Gives the newest chapter link
  //            (<span class="epcur epcurlast">) and titles/dates of the
  //            first 40 chapters.
  //    Step 2: that chapter's page, whose <select id="select_chapter">
  //            lists every chapter, newest first.
  // ===================================================================
  chaptersRequest: function (manga) {
    return absolute(manga.url);
  },

  chaptersParse: function (response, manga) {
    var html = response.body;
    var cards = chapterCards(html);
    var newest = firstMatch(html, /<a href="([^"]+)">\s*<span>[^<]*<\/span>\s*<span class="epcur epcurlast">/) ||
                 (cards[0] && absolute(cards[0].url));
    if (!newest) return cards;
    return {
      next: { url: absolute(newest), headers: { Referer: absolute(manga.url) } },
      then: "chaptersFromSelect",
      data: { cards: cards }
    };
  },

  chaptersFromSelect: function (response, data) {
    var cards = (data && data.cards) || [];
    var known = {};
    cards.forEach(function (c) { known[c.url] = c; });

    var select = firstMatch(response.body, /id="select_chapter"([\s\S]*?)<\/select>/) || "";
    var chapters = allMatches(select, /<option value="([^"]+)"[^>]*>([\s\S]*?)<\/option>/g)
      .map(function (o) {
        var url = relative(o[0]);
        if (known[url]) return known[url];
        var n = numberOf(url);
        return { url: url, name: "الفصل " + (n >= 0 ? n : clean(o[1])), chapterNumber: n };
      });

    chapters = unique(chapters);
    return chapters.length >= cards.length ? chapters : cards;
  },


  // ===================================================================
  // 6. PAGES — <div class="image_list"> ... <img src="https://cdn.fareeqx.com/uploads/..."
  //            class="manga-chapter-img"> in reading order.
  // ===================================================================
  pagesRequest: function (chapter) {
    return absolute(chapter.url);
  },

  pagesParse: function (response, chapter) {
    var list = response.body.split('class="image_list"')[1] || response.body;
    var seen = {};
    var pages = [];
    allMatches(list, /<img[^>]+src="([^"]+)"[^>]*class="manga-chapter-img"/g).forEach(function (m) {
      var u = absolute(m[0]);
      if (seen[u]) return;
      seen[u] = true;
      pages.push({ imageUrl: u, headers: { Referer: BASE + "/" } });
    });
    if (pages.length === 0) {
      throw new Error("No pages found. This chapter may be locked (paid) — open it in WebView.");
    }
    return pages;
  }
};
