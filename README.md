# Teia event galleries

Static websites for Teia community events, served at `<folder>.teia.art`.

The web server pulls this repository every minute, so whatever is on `main`
is live about a minute after it is pushed.

## How a folder becomes a site

- Each top-level folder is one site: `26pov-gallery/` is served at
  `https://26pov-gallery.teia.art/`, with `index.html` as its home page.
- Extra hostnames are symlinks to a folder: `byob -> byob-mexico-gallery`
  serves the same site at `byob.teia.art`.
- Folder names are lowercase letters, digits and dashes only. Anything else
  (`_scripts/`, `README.md`) is never served.

## Updating a site

Replace the folder's files with the new version, check the diff, and push to
`main`. Don't delete `collectors.html` and `volume.html` (see below) when you
replace a folder with a fresh export.

## Adding a site

1. Add the folder, named after the hostname you want (`<name>-gallery` by
   convention).
2. Ask a Teia admin to create the DNS record for `<name>.teia.art`.

No server configuration is needed.

## Collector pages

Most galleries have two unlinked pages for tiered airdrops:

- `collectors.html`: every wallet holding at least one of the gallery's works.
- `volume.html`: what each wallet spent on those works, primary and secondary.

They select the same works as the gallery itself. If a gallery's selection
changes (tags, mint dates), update its pages to match. For a gallery that
selects Teia works by hashtag:

```sh
python3 _scripts/collector-pages.py teiateatime-gallery \
    --title '#TeiaTeatime26' --tags TeiaTeatime26 --since 2026-11-01
```

## On the server

The served folder is a plain checkout of `main`, updated with
`git pull --ff-only`. Don't edit files there: a local change stops the
updates until it is undone. Make every change through this repository.
