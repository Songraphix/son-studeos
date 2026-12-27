# Son Studeos websites

One repo for everything on sonstudeos.com. Each site has its own folder, and Cloudflare Pages builds each folder as its own project.

| Folder | Address | What it is |
|---|---|---|
| `store/` | store.sonstudeos.com | The digital product store |
| `products/` | none | Product details and pictures. Any site can use them |

## Add another site

1. Make a folder named after its address, such as `www/` for sonstudeos.com or `blog/` for blog.sonstudeos.com.
2. In Cloudflare, go to Workers & Pages, make a new Pages project from this repo and set **Root directory** to that folder.
3. Add the address under the project's **Custom domains**, then add the CNAME record it shows you at Spaceship.
4. Add a row to the table above.

## Branches

- `main` is what visitors see. A push to `main` goes live.
- For bigger changes, use a short branch named `site/change`, such as `store/new-hero`. Cloudflare gives each branch its own preview link. Merge it into `main` when it is ready.

Sites live in folders, not in branches, so they can share things and never drift apart.

## The store

`store/` and `products/` are copied from Joseph's working files by `publish.mjs`. Edit them there, not here, or the next copy will replace your change.

```
cd store
node build.mjs
node check.mjs
```

It needs Node 22 or newer and nothing else.

Cloudflare Pages project `son-studeos`: root directory `store`, build command `npm run deploy-build`, output folder `dist`.

## Sign-ups for free books

`store/functions/` runs on Cloudflare. It needs a D1 database bound as `DB` and a secret named `SIGNUPS_KEY`. The table makes itself. Free books are the only full files in this repo.

## Never put these here

Paid product files, unreleased products, customer details, passwords or API keys.
