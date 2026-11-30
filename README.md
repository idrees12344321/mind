# The Mind That Watches Itself — Online Book

A modular static website prototype. The HTML, CSS, JavaScript, and JSON content are separated so the book can be maintained and hosted on GitHub Pages.

## Project structure

```text
index.html
css/style.css
js/app.js
data/book.json
data/motivations.json
images/1.jpg ... images/34.jpg
```

## Images

Image paths are stored in `data/book.json`, using simple names such as `images/1.jpg`, `images/2.jpg`, and so on. The numbered JPEGs currently in `images/` are sample placeholders so the page and galleries can be tested immediately. Replace each file with your own image while keeping the same filename, or change the corresponding path in `data/book.json`.

Chapter cover images use the `image` property. Gallery images use `gallery[].src`. Alt text and descriptive placeholder captions are stored alongside the paths. Each caption explains what the future illustration should show. The complete numbered list is also available in `data/image-manifest.json`. Chapter 8 includes three planned gallery images from the original manuscript notes.

## Run locally

Because the site loads JSON with `fetch()`, open it through a local web server rather than double-clicking `index.html`.

For example, with Python installed:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser.

## Content editing

- Edit chapter text and image paths in `data/book.json`.
- Edit rotating footer messages in `data/motivations.json`.
- Edit styles in `css/style.css`.
- Edit reader behavior in `js/app.js`.

The JSON contains the current structured manuscript across the introduction, reading guide, ten main chapters, toolkit, vocabulary, glossary, and conclusion. Original chat material should remain the source of truth during further editorial recovery; do not treat this structured draft as a verbatim transcript of every discussion. Image captions describe the intended subject and are placeholders, not final illustrations.


## SEO chapter pages (static, crawlable)

The interactive reader still works as a single-page book. The project also includes a pre-rendering script that creates a separate, search-engine-friendly HTML page for every chapter from `data/book.json`. These pages contain real chapter text in the HTML source, their own page title and description, Open Graph metadata, Book/Chapter structured data, internal chapter links, and previous/next navigation.

### Build the SEO pages

1. Open `data/site-config.json`.
2. After publishing, set `siteUrl` to the exact public site root. For GitHub Pages project sites, this usually looks like `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY` (no trailing slash). For a custom domain, use that domain instead.
3. Run from the project folder:

   ```bash
   python3 build_seo.py
   ```

4. Upload the generated `chapters/` folders, `sitemap.xml`, and `robots.txt` along with the rest of the project. Re-run the script whenever chapter content or the public URL changes.

If `siteUrl` is blank, chapter pages are still generated, but the script deliberately does not create a sitemap or absolute canonical URLs. This prevents publishing invalid placeholder URLs.

### URL behavior

- The interactive reader uses shareable chapter hashes such as `/#chapter-1`.
- The static SEO page for a chapter has a path such as `/chapters/chapter-1/`.
- Sidebar and previous/next links remain usable without JavaScript; when JavaScript is enabled in the reader, they switch chapters without a full reload.
- A hash URL is useful for sharing and navigation, but it is not a substitute for separate crawlable chapter pages.

### Before public launch

Review the manuscript text and placeholder images, confirm each `seoDescription`, set the real `siteUrl`, rebuild, and submit `sitemap.xml` in Google Search Console. Search indexing is not guaranteed and can take time.
