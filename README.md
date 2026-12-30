# Alive

One social app: an expressive media feed and an interactive map of subjects.

- **Home** – drum or flat scrolling feed, notes, photographs, videos, sketches and multi-item carousels. Browse opens the existing media discovery grid.
- **Explore** – the original CONNECT/Alive Atlas with map and list, topics, conversations, ideas, sources, linked work, and nearby communication. Native components mount into the same page; no external Alive site, iframe, or second primary dock.
- **New post** – a post can be standalone or optionally attached to an existing Atlas topic. When linked, the post's viewer opens that topic, and the topic Library can open the original post.
- **Activity and Profile** – retain the existing account and social features.

Accounts, media, existing posts, topics and profiles share the same existing Supabase project and a single browser session/client. No database migration is needed for this change: the optional topic key is stored in the existing `posts.tags` array alongside an explicit `atlas:<key>` marker, and the existing `alive_topic` RPC retrieves relevant posts by topic key. Migrations 0007 and 0008 are retained verbatim for database provenance and fresh installations; do not reapply to a live project that already has them.

The Atlas is vendored from `anticalvin/connect@b96d2726e23dba0475cb7ece3ae7103c40981efe`. Its React views, sync, local storage, data model and PBR-free canvas map are reused, with the standalone router/frame replaced by the shared Alive navigation. `atlas-source` is editable; `atlas/entry.js` and `sw.js` are generated and checked in so the existing GitHub Pages project can serve a static site.

```
npm ci
npm run build
npx playwright install chromium
npm test
```

Tests cover phone, compact phone and desktop navigation, the actual account UI against a disposable simulated cloud, publishing standalone and linked notes, work-to-topic and topic-to-post navigation, and the existing SQL topic library query in disposable Postgres. No real user accounts, emails or public posts are created by these tests.

Offline shell loading uses a same-origin service worker and existing local Atlas data; the worker never caches API/auth/private responses. A local offline media post is explicitly marked saved on this device, not published. For launch, verify email redirects for the existing GitHub Pages origin and custom SMTP; physical device and real-account smoke testing remain necessary.

Live origin: https://anticalvin.github.io/FRENZY/
