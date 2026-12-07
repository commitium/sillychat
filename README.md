# sillychat

A goofy little Christmas-skeleton chat that runs as a static site. Two browsers in the same room talk **directly to each other**. There is no chat server, no account, and no API key.

![sillychat](public/logo.webp)

The flaming wordmark above is the logo. The skeleton in the Santa hat is the mascot, in the corner of the page.

Live site, once GitHub Pages is publishing this repo: **[https://commitium.github.io/sillychat/](https://commitium.github.io/sillychat/)**

## Use it

1. Open the site. You land in the `lobby`.
2. You get a random silly nickname. Edit it, or hit **new nickname**.
3. Type a room name and hit **enter**, or open a link that already has one, like `https://commitium.github.io/sillychat/#bone-yard`.
4. Send that link to someone else. When their browser is in the room at the same time, you can see each other and chat.
5. **pass the skull** copies the link.

Messages can use a little markdown and emoji:

- `**bold**`, `*italic*`, `` `code` ``
- `[label](https://example.com)` and bare `https://` links
- shortcodes like `:skull:` `:bones:` `:candy:` `:bell:` `:tree:` `:snow:` `:santa:` `:gift:` `:fire:` `:ghost:`
- the emoji buttons under the box

Spells:

| Say | What happens |
| --- | --- |
| `/spooky` | Skeleton emoji fall through the room |
| `/jingle` | A short Jingle Bells line, plus notes |
| `/roll` | Roll a d20. `/roll 6` or `/roll d6` picks other dice (2–1000 sides) |
| `/rattle` | Same as the **rattle bones** button: every open screen shakes |
| `/help` | The spell list, only on your screen |

**bury this browser's bones** deletes this browser's saved copy of the room. It does not affect anyone else, because nobody else has your copy.

## How the bones connect

sillychat uses [Trystero](https://github.com/dmotz/trystero) 0.27, the stock **Nostr** strategy (`trystero`, which is `@trystero-p2p/nostr`).

Each browser joins a room by talking to several public Nostr relays at once (six of Trystero's built-in relays). Those relays only introduce peers: they see a hashed room id and an encrypted WebRTC handshake, not the messages. After that, chat moves over a WebRTC data channel (DTLS) straight between browsers.

Nostr is the default because it needs no account and no API key, and using several relays means one dead relay does not block the room. Public BitTorrent trackers are built into Trystero too, but they have been flaky for WebRTC announces. Public MQTT brokers also need no key, but the client is much heavier and the free brokers drop sessions. A self-hosted relay would be steadier and is not an option for a Pages-only site.

Each tab is its own skeleton (`identity: 'none'`). A refresh mints a new one. The nickname is remembered in this browser.

## What it does not do

- **People who are not in the room right now never see your messages.** There is no server history. When you leave, or they leave, the live thread is gone.
- This browser keeps the last 80 messages per room in `localStorage`. That copy is only on this device. Reloading shows it under “earlier on this browser only.” It is not sent to people who join later.
- **There is no TURN server.** Trystero uses public STUN (Google and Cloudflare) so many home and phone networks can punch through. If both sides are behind a strict symmetric NAT or a firewall that blocks WebRTC, the page stays on “alone in the crypt” and those two browsers will not connect. Signaling relays cannot fix that.
- Anyone who knows the room name can join. The name is the only separation. Don't put secrets in the chat. Other people in the room can read everything you send, and a modified client is still just another peer.
- Relays can be down or rate-limit. If every relay fails, new people cannot find the room until one answers.

## Develop

Node 22 or newer.

```bash
npm install
npm test
npm run dev
npm run build
npm run preview
```

`npm run two-clients` opens two headless Chrome profiles against the preview server, sends messages both ways, and checks that HTML in a message is shown as text. It needs Chrome and working outbound WebSockets to public Nostr relays.

```bash
npm run build
npm run preview
# in another shell
npm run two-clients
```

The build uses relative asset URLs, so the same `dist/` works locally and at `https://commitium.github.io/sillychat/`.

## Deploy

`.github/workflows/pages.yml` builds `dist/` and deploys it with GitHub Actions on every push to `main`.

In the repo settings, **Pages → Build and deployment → Source** must be **GitHub Actions**. The workflow cannot flip that setting by itself. After it is set, the site is published at [https://commitium.github.io/sillychat/](https://commitium.github.io/sillychat/).
