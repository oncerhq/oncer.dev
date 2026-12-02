# oncer.dev

Landing page for [Oncer](https://github.com/oncerhq/oncer). Static HTML and CSS, no build step, served by GitHub Pages at https://oncer.dev.

```
index.html          the page
styles.css          all styles (light and dark via prefers-color-scheme)
main.js             launch CONFIG, demo tabs, copy button, access modal, story loop
favicon.svg         "o" mark, adapts to dark mode
assets/fonts/       Geist and Geist Mono (SIL OFL, see OFL.txt), self-hosted
assets/og.png       1200x630 Open Graph image
tools/              source for og.png and apple-touch-icon.png
CNAME               oncer.dev
.nojekyll           serve files as-is
```

No analytics, cookies or third-party requests.

## Run locally

```sh
python3 -m http.server 8787
# open http://127.0.0.1:8787
```

Use a server rather than opening the file directly: the page uses root-relative paths (`/styles.css`).

## Regenerate the OG image

Edit `tools/og.html`, then:

```sh
cd tools && npm i playwright-core && cd ..
node tools/render.mjs   # uses your installed Google Chrome
```

## Deploy (GitHub Pages)

1. Make the repo public (Pages on a private repo needs a paid GitHub plan).
2. Push `main`.
3. Repo **Settings → Pages**: Source **Deploy from a branch**, branch **main**, folder **/ (root)**. Save.
   Or from the CLI:
   ```sh
   gh api -X POST repos/oncerhq/oncer.dev/pages -f "source[branch]=main" -f "source[path]=/"
   ```
4. **Custom domain** should read `oncer.dev` (picked up from `CNAME`). If not, enter it and save.
5. Add the DNS records below. Once GitHub shows the DNS check as passed and the certificate is issued (can take up to an hour or so), tick **Enforce HTTPS**.

## Cloudflare DNS records

In Cloudflare, **oncer.dev → DNS → Records**. Set every record below to **DNS only (grey cloud)** until GitHub has issued the HTTPS certificate. With the orange cloud (proxied) on, GitHub can't verify the domain or issue the certificate.

| Type  | Name  | Content               | Proxy status | TTL  |
|-------|-------|-----------------------|--------------|------|
| A     | `@`   | `185.199.108.153`     | DNS only     | Auto |
| A     | `@`   | `185.199.109.153`     | DNS only     | Auto |
| A     | `@`   | `185.199.110.153`     | DNS only     | Auto |
| A     | `@`   | `185.199.111.153`     | DNS only     | Auto |
| CNAME | `www` | `oncerhq.github.io`   | DNS only     | Auto |

Optional, for IPv6:

| Type | Name | Content                |
|------|------|------------------------|
| AAAA | `@`  | `2606:50c0:8000::153`  |
| AAAA | `@`  | `2606:50c0:8001::153`  |
| AAAA | `@`  | `2606:50c0:8002::153`  |
| AAAA | `@`  | `2606:50c0:8003::153`  |

Notes:

- **Leave the Zoho mail records alone**: the `MX` records, the `TXT` SPF record (`v=spf1 include:zoho...`), the DKIM `TXT` record (e.g. `zmail._domainkey`) and the `_dmarc` `TXT` record. Don't delete or edit them. Only remove an existing `A`, `AAAA` or `CNAME` on `@` or `www` if it conflicts with the records above.
- `www.oncer.dev` redirects to `oncer.dev` automatically once both resolve to GitHub.
- After HTTPS is enforced you may switch the records to **Proxied** (orange cloud). If you do, set Cloudflare **SSL/TLS → Overview** to **Full (strict)** to avoid redirect loops. Staying on DNS only is simpler and works fine.
- Recommended: verify the domain for the `oncerhq` org (**Org settings → Pages → Add a domain**). GitHub gives you a `TXT` record named `_github-pages-challenge-oncerhq`. Add it in Cloudflare so nobody else can claim the domain on GitHub Pages.

Check DNS from a terminal:

```sh
dig +short oncer.dev A        # the four 185.199.x.153 addresses
dig +short www.oncer.dev      # oncerhq.github.io. then the same addresses
dig +short oncer.dev MX       # your Zoho MX records, unchanged
```

## Pre-launch mode and the launch switch

The top of `main.js` has one `CONFIG` object:

```js
const CONFIG = {
  TALLY_FORM_URL: "",   // e.g. "https://tally.so/r/abc123"
  LAUNCHED: false,      // true: show GitHub links (nav, footer) and `pip install oncer`
  GITHUB_URL: "https://github.com/oncerhq/oncer",
  INSTALL_COMMAND: "pip install oncer",
};
```

- While `LAUNCHED` is `false`, the page contains no links to GitHub or PyPI.
- Before flipping it: `oncerhq/oncer` must be public and `oncer` must be on PyPI.
- When launched, also consider making "View on GitHub" a hero button again and updating the footer line in `index.html` (it reads "Open source (Apache-2.0) at launch"; with `LAUNCHED` the script replaces it).

## Early access form (Tally)

"Request access" opens a modal with your Tally form. Until `TALLY_FORM_URL` is set it simply opens `mailto:jay@oncer.dev`.

Set up the form in Tally:

1. Fields: **Email** (required), **What does your agent write into?** (short answer, optional).
2. Settings → After submission → custom thank-you message: `Thanks — I'll be in touch. — Jay`. The page also swaps in this text itself when Tally reports the submission, but set it in Tally too.
3. Publish, copy the share link (`https://tally.so/r/...`) into `TALLY_FORM_URL`.

The Tally iframe and Tally's small embed script (`tally.so/widgets/embed.js`, which sizes the iframe to the form) are only loaded when someone opens the modal, so visitors who don't open it make no requests to Tally. The modal is light in both themes so the form stays readable.
