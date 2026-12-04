// =====================================================================
//  MANGA EXTENSION TEMPLATE
//
//  Copy this file, rename it (e.g. "mysite.js"), then fill in every
//  place marked  ✏️ WRITE HERE.
//
//  How it works: for each job there are two functions.
//    ...Request()  -> return the web ADDRESS the app must download
//    ...Parse()    -> you get the downloaded page in response.body,
//                     you return the data in the shape shown below
//
//  How to find what to write:
//    1. Open the site in Chrome on your PC and press F12.
//    2. Go to the "Network" tab, tick "Fetch/XHR", and reload the page.
//    3. Click around the site (popular list, search, a series, a chapter)
//       and look at what appears: if you see addresses that answer with
//       JSON (text with { } and [ ]), use them — that's the easy way.
//    4. If there is no JSON, the information is inside the HTML of the
//       page: right-click → "View page source" and look for the titles,
//       links and image addresses you need.
// =====================================================================


// ✏️ WRITE HERE: the site's main address, without "/" at the end.
var BASE = "https://www.example.com";

// ✏️ WRITE HERE: how many results the site shows per page (for hasNextPage).
var PER_PAGE = 20;


// ---------------------------------------------------------------------
// Helpers (you can use them in every Parse function)
// ---------------------------------------------------------------------

// Makes a full address from a link found on the site ("/manga/1" -> BASE + "/manga/1").
function absolute(link) {
  if (!link) return null;
  if (link.indexOf("http") === 0) return link;
  if (link.indexOf("//") === 0) return "https:" + link;
  return BASE + (link.charAt(0) === "/" ? "" : "/") + link;
}

// Removes HTML tags and extra spaces from a piece of text.
function clean(text) {
  return String(text || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

// Finds ALL matches of a pattern in an HTML page.
// Example: allMatches(html, /<a href="([^"]+)">([^<]+)<\/a>/g)
//          -> [["/manga/1", "Title 1"], ["/manga/2", "Title 2"], ...]
function allMatches(html, pattern) {
  var out = [], m;
  while ((m = pattern.exec(html)) !== null) out.push(m.slice(1));
  return out;
}

// Finds the FIRST match (or null).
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
  // 1. POPULAR — the grid you see when you open the source
  // ===================================================================
  popularRequest: function (page) {
    // ✏️ WRITE HERE: the address of the popular / most viewed list.
    // Use "page" for the page number.
    return BASE + "/popular?page=" + page;
  },

  popularParse: function (response, page) {
    // ---- Way A: the site answers with JSON --------------------------
    // var data = JSON.parse(response.body);
    // ✏️ WRITE HERE: where the list is inside the JSON (e.g. data.results)
    // var list = data.results;
    // return {
    //   animes: list.map(function (item) {
    //     return {
    //       url: "/manga/" + item.id,              // ✏️ the series' address or id
    //       title: item.title,                      // ✏️ the title field
    //       thumbnailUrl: absolute(item.cover)      // ✏️ the cover image field
    //     };
    //   }),
    //   hasNextPage: list.length >= PER_PAGE
    // };

    // ---- Way B: the site answers with HTML --------------------------
    // ✏️ WRITE HERE: a pattern that captures (link, image, title) of each
    // card in the list. Copy one card from "View page source" and turn the
    // changing parts into ([^"]+) or ([^<]+).
    var cards = allMatches(
      response.body,
      /<a class="card" href="([^"]+)"[^>]*>\s*<img src="([^"]+)"[^>]*>\s*<span class="title">([^<]+)<\/span>/g
    );
    return {
      animes: cards.map(function (c) {
        return {
          url: c[0],                         // link of the series
          thumbnailUrl: absolute(c[1]),      // cover image
          title: clean(c[2])                 // title
        };
      }),
      hasNextPage: cards.length >= PER_PAGE
    };
  },


  // ===================================================================
  // 2. LATEST — optional. Delete these two functions if the site has
  //    no "latest updates" list (the app then hides the Latest button).
  // ===================================================================
  latestRequest: function (page) {
    // ✏️ WRITE HERE: the address of the latest updates list.
    return BASE + "/latest?page=" + page;
  },

  latestParse: function (response, page) {
    // Usually the same page layout as Popular, so reuse it:
    return source.popularParse(response, page);
  },


  // ===================================================================
  // 3. SEARCH
  // ===================================================================
  searchRequest: function (query, page) {
    // ✏️ WRITE HERE: the search address. encodeURIComponent makes the
    // words safe to put in an address ("one piece" -> "one%20piece").
    return BASE + "/search?q=" + encodeURIComponent(query) + "&page=" + page;
  },

  searchParse: function (response, query, page) {
    // ✏️ If the search results look like the Popular list, keep this line.
    // Otherwise write a Parse like in Popular.
    return source.popularParse(response, page);
  },


  // ===================================================================
  // 4. DETAILS — description, author, genres, status
  //    "manga" = {url, title, thumbnailUrl} from the list above.
  // ===================================================================
  detailsRequest: function (manga) {
    // ✏️ WRITE HERE: the address of the series page.
    return absolute(manga.url);
  },

  detailsParse: function (response, manga) {
    var html = response.body;
    return {
      url: manga.url,
      title: manga.title,
      // ✏️ WRITE HERE: patterns for each piece of information.
      thumbnailUrl:
        absolute(firstMatch(html, /<img class="cover" src="([^"]+)"/)) ||
        manga.thumbnailUrl,
      description: clean(firstMatch(html, /<div class="summary">([\s\S]*?)<\/div>/)),
      author: clean(firstMatch(html, /Author:\s*<a[^>]*>([^<]+)<\/a>/)) || null,
      genres: allMatches(html, /<a class="genre"[^>]*>([^<]+)<\/a>/g)
        .map(function (g) { return clean(g[0]); }),
      // ✏️ 0 unknown, 1 ongoing, 2 completed, 5 cancelled, 6 on hiatus
      status: /Completed/i.test(html) ? 2 : (/Ongoing/i.test(html) ? 1 : 0)
    };
  },


  // ===================================================================
  // 5. CHAPTERS — the list on the series page, NEWEST FIRST
  // ===================================================================
  chaptersRequest: function (manga) {
    // ✏️ WRITE HERE: usually the same series page (or an API address).
    return absolute(manga.url);
  },

  chaptersParse: function (response, manga) {
    // ✏️ WRITE HERE: a pattern that captures (link, name) of each chapter.
    var rows = allMatches(
      response.body,
      /<a class="chapter" href="([^"]+)"[^>]*>([^<]+)<\/a>/g
    );
    var chapters = rows.map(function (r) {
      var name = clean(r[1]);
      var number = parseFloat((name.match(/(\d+(\.\d+)?)/) || [])[1]);
      return {
        url: r[0],                                  // link of the chapter
        name: name,                                 // "Chapter 12"
        chapterNumber: isNaN(number) ? -1 : number  // 12
        // dateUpload: 1700000000000,   // optional: milliseconds since 1970
        // scanlator: "Group name",     // optional
      };
    });
    // ✏️ If the site lists the OLDEST first, uncomment the next line:
    // chapters.reverse();
    return chapters;
  },


  // ===================================================================
  // 6. PAGES — the images of one chapter, in reading order
  //    "chapter" = {url, name} from the list above.
  // ===================================================================
  pagesRequest: function (chapter) {
    // ✏️ WRITE HERE: the address of the chapter's reading page.
    return absolute(chapter.url);
  },

  pagesParse: function (response, chapter) {
    // ✏️ WRITE HERE: a pattern that captures the address of each image.
    var images = allMatches(
      response.body,
      /<img class="page" src="([^"]+)"/g
    );
    if (images.length === 0) throw new Error("No pages found in this chapter.");
    return images.map(function (img) {
      // If the site refuses images without a "Referer", use this instead:
      // return { imageUrl: absolute(img[0]), headers: { Referer: BASE + "/" } };
      return absolute(img[0]);
    });
  }
};
