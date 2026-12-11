#!/usr/bin/env python3
"""Generate the hidden collectors.html and volume.html for a tag-based gallery.

Copies the 26pov-gallery pair and swaps in the gallery's title, tags and
optional mint date, so the pages count the same works the gallery shows.
Only for galleries that select Teia works by hashtag with the standard
moderation rules; galleries with their own selection need hand-made pages.

    python3 _scripts/collector-pages.py teiateatime-gallery \
        --title '#TeiaTeatime26' --tags TeiaTeatime26 --since 2026-11-01
"""
import argparse
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / '26pov-gallery'
STD_WHERE = "display_uri: { _is_null: false } }"


def variants(bases):
    """Same spellings as TeiaTags.variants in tag-review.js."""
    out = []
    for base in bases:
        base = base.strip().lstrip('#')
        for v in (base, base.lower()):
            for tag in (v, '#' + v):
                if tag not in out:
                    out.append(tag)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('site', help='gallery folder, e.g. teiateatime-gallery')
    ap.add_argument('--title', required=True, help='page title, e.g. "#TeiaTeatime26"')
    ap.add_argument('--tags', required=True, help='comma-separated hashtags without #, e.g. clubUM,Vibeology')
    ap.add_argument('--since', help='only works minted on or after this date (YYYY-MM-DD)')
    ap.add_argument('--until', help='only works minted before this date (YYYY-MM-DD)')
    args = ap.parse_args()

    site = ROOT / args.site
    if not site.is_dir():
        ap.error(f'{site} is not a folder')
    bases = [t for t in args.tags.split(',') if t.strip()]
    span = ' or '.join('#' + b.strip().lstrip('#') for b in bases)
    slug = args.site.removesuffix('-gallery')

    # The gallery's own query filters on display_uri unless it filters on mint date.
    where = STD_WHERE
    if args.since or args.until:
        minted = []
        if args.since:
            minted.append(f"_gte: '{args.since}T00:00:00Z'")
        if args.until:
            minted.append(f"_lt: '{args.until}T00:00:00Z'")
        where = 'minted_at: { ' + ', '.join(minted) + ' } }'

    for page in ('collectors.html', 'volume.html'):
        text = (TEMPLATE / page).read_text()

        def rep(old, new, count):
            nonlocal text
            found = text.count(old)
            if found != count:
                raise SystemExit(f'{page}: expected {count}x {old!r}, found {found}; template changed?')
            text = text.replace(old, new)

        rep('<span>#26POV</span>', f'<span>{span}</span>', 1)
        rep('#26POV ·', f'{args.title} ·', 2)
        rep("const SLUG = '26pov';", f"const SLUG = '{slug}';", 1)
        rep("const TAGS = ['26POV', '#26POV', '26pov', '#26pov'];",
            'const TAGS = [' + ', '.join(f"'{t}'" for t in variants(bases)) + '];', 1)
        rep(STD_WHERE + ", 'editions", where + ", 'editions", 1)
        (site / page).write_text(text)
        print(f'wrote {args.site}/{page}')


if __name__ == '__main__':
    main()
