# New Venture Retreat

A four-page static site deployed to Cloudflare Workers with Workers Builds.

## What's in here

```
wrangler.jsonc          Cloudflare config — name MUST stay "newventureretreat"
public/
  index.html            Home
  about.html            About
  schedule.html         Four-day schedule
  contact.html          Application form
  404.html              Not-found page
  styles.css            Shared stylesheet for every page
```

`wrangler.jsonc` points at `./public`, so **everything you want served must live inside `public/`**.
That was the cause of the earlier build failure: the config referenced `public/` but the folder
didn't exist in the repo yet.

## Deploy it

The Worker `newventureretreat` is already connected to the GitHub repo
`reedmontlodge/newventureretreat` on branch `main`. Any commit pushed to `main`
triggers a build and then `npx wrangler deploy`.

### Option A — Upload through GitHub (no git install)

1. Open `https://github.com/reedmontlodge/newventureretreat`
2. Click **Add file** → **Upload files**
3. Drag in `wrangler.jsonc` and the whole `public` folder
4. Commit to `main`

GitHub's uploader accepts folders, so `public/` arrives intact.

### Option B — Push from a terminal

```bash
git clone https://github.com/reedmontlodge/newventureretreat.git
cd newventureretreat
# copy wrangler.jsonc and public/ into this folder
git add -A
git commit -m "add site"
git push
```

### Option C — Deploy straight from your machine, skipping the build

```bash
npm install -D wrangler
npx wrangler deploy
```

## Editing the site

- **Text and copy** — edit the HTML files in `public/`.
- **Colours and type** — the CSS variables at the top of `public/styles.css` control the whole palette:
  `--forest`, `--sand`, `--cream`, `--accent`.
- **Adding a page** — create `public/whatever.html`, then add a link to the `<nav>` block in each
  page's header (the nav is duplicated per page, since this is plain static HTML).

## Known gap: the application form

`contact.html` posts to `/api/apply`, which doesn't exist — this is a static site with no
server code, so submitting the form will return a 404. Two ways to fix it:

1. **Form service** — change the `<form action="...">` to a Formspree/Basin endpoint.
2. **Add a Worker** — add a `main` entry point with a `fetch` handler that accepts the POST,
   and keep `assets` in `wrangler.jsonc` so the static pages still serve.

The `mailto:` link on the contact page works regardless.

## Local preview

```bash
npx wrangler dev
```

Then open the URL it prints (usually `http://localhost:8787`).
