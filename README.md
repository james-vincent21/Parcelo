<div align="center">

<img src="apps/web/docs/parcelo-logo.png" alt="Parcelo UK" width="100%" />

**Delivering across the UK.**

Same-day parcel delivery that connects senders, businesses and local riders,
with every step visible from booking to the doorstep.

![Next.js](https://img.shields.io/badge/Next.js-16-0d1933?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-0d1933?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-0d1933?logo=typescript&logoColor=3178c6)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-0d1933?logo=tailwindcss&logoColor=38bdf8)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520.9-e31837?logo=nodedotjs&logoColor=white)

[Showcase](#-showcase) ·
[Quick start](#-quick-start) ·
[The platform](#-the-platform) ·
[How a delivery works](#-how-a-delivery-works) ·
[Architecture](#-architecture) ·
[Web app](#-the-web-app) ·
[Project structure](#-project-structure)

<br />

<img src="apps/web/docs/home.jpg" alt="Parcelo home page" width="100%" />

</div>

---

## ✨ Showcase

<table>
<tr><td>

#### 🛵 Your delivery, made simple

Standard, fast and on-demand delivery, each with its own Express, Standard or
On-Demand plan.

<img src="apps/web/docs/showcase-services.jpg" alt="Delivery services section" width="100%" />

</td></tr>
<tr><td>

#### 📍 Ship & Track

Book online, the nearest rider is assigned, and the parcel is followed from
collection to the doorstep, with the rider's details and in-app chat.

<img src="apps/web/docs/showcase-ship-track.jpg" alt="Ship and Track section" width="100%" />

</td></tr>
<tr><td>

#### 🏢 Parcelo for Business

Connect a Shopify, WooCommerce, WordPress, Magento or Wix store (or a custom app)
to book couriers automatically, show live rates at checkout and send tracking links.

<img src="apps/web/docs/showcase-business.jpg" alt="Parcelo for Business API section" width="100%" />

</td></tr>
<tr><td>

#### 📱 Mobile apps for Android & iOS

Animated iPhone and Pixel previews with live tracking, rider chat and
coming-soon App Store and Google Play badges.

<img src="apps/web/docs/showcase-mobile-apps.jpg" alt="Mobile apps section" width="100%" />

</td></tr>
<tr><td>

#### 🔐 Log in / Sign up

Continue with Google, Apple or email, beside live delivery updates.

<img src="apps/web/docs/showcase-login.jpg" alt="Log in page" width="100%" />

</td></tr>
<tr><td>

#### 🧭 Footer

Quick tracking and links to every part of the site, on every page.

<img src="apps/web/docs/showcase-footer.jpg" alt="Site footer" width="100%" />

</td></tr>
</table>

---

## ⚡ Quick start

You need **Node.js 22.12+**, **pnpm 10** (`corepack enable` installs the right
pnpm for you) and **Docker** (for Postgres, MongoDB, Redis and the local mail inbox).

```bash
pnpm install                                  # every app and package, from the repo root
cp apps/api/.env.example apps/api/.env        # then fill in MongoDB and the auth secret
cp apps/web/.env.example apps/web/.env.local
pnpm services:up                              # Postgres, MongoDB, Redis + Mailpit in Docker
pnpm --filter @parcelo/api db:deploy          # create the Postgres tables
pnpm --filter @parcelo/api db:seed            # optional: London test riders, customers, parcels
pnpm dev                                      # web → http://localhost:3000, API → :4000
```

Seeded accounts end in `@seed.parcelo.test` and share the password
`Parcelo-Seed-2026`. The seed refuses to run in production.

Emails sent in development (sign-up codes, password resets) land in the
Mailpit inbox at **http://localhost:8025**, not in real mailboxes.

| Command (repo root)               | What it does                                                               |
| --------------------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`                        | Web app and API together, with hot reload                                  |
| `pnpm dev:web`                    | Only the web app                                                           |
| `pnpm dev:api`                    | Only the API                                                               |
| `pnpm build`                      | Production build of every app                                              |
| `pnpm check`                      | Typecheck + lint + format check. **Run it before every commit**            |
| `pnpm format`                     | Format everything with Prettier                                            |
| `pnpm services:up`                | Start Postgres, MongoDB, Redis and Mailpit (`services:down` stops them)    |
| `pnpm --filter @parcelo/api test` | Concurrency and dispatch tests against a throwaway `parcelo_test` database |

### Environment

**API** (`apps/api/.env`, see [`.env.example`](apps/api/.env.example)):

| Variable                                   | Purpose                                          |
| ------------------------------------------ | ------------------------------------------------ |
| `BETTER_AUTH_SECRET`                       | Signs sessions. 32+ random characters            |
| `BETTER_AUTH_URL`                          | Public URL the browser uses for auth             |
| `MONGODB_URI`, `MONGODB_DB`                | Users, sessions, rider locations, chat, history  |
| `DATABASE_URL`                             | Postgres: parcels, riders, offers, prices        |
| `ADMIN_EMAILS`                             | Comma list of staff emails (get the admin panel) |
| `REDIS_URL`                                | OTP codes, cooldowns, rate limits, session cache |
| `SMTP_*`, `MAIL_FROM`                      | Where emails are sent from                       |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Turns on "Continue with Google" (optional)       |

**Web** (`apps/web/.env.local`):

| Variable                 | Purpose                                                   |
| ------------------------ | --------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`   | Public URL, used for SEO metadata                         |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.IO origin (the API in dev; the site in production) |
| `API_ORIGIN`             | Where the web server forwards `/api/*` (server-side only) |

> `NEXT_PUBLIC_*` values are shipped to the browser. Never put secrets in them.

---

## 📦 The platform

Parcelo is a complete delivery system for the UK, built around three people:
the **sender**, the **rider** and the **business** that ships every day.

<table>
<tr>
<td width="33%" valign="top">

### For senders

- Book a pickup in minutes
- Instant price from the rate calculator
- Follow every status change live
- See the rider's name and phone, then chat or call them
- Pay by **cash on delivery**

</td>
<td width="33%" valign="top">

### For riders

- The **nearest available rider** gets the job
- Pickup and drop-off details in one place
- Update the status at each step
- Chat with the customer
- Collect cash on delivery

</td>
<td width="33%" valign="top">

### For businesses

- **Parcelo API** to create deliveries from your own store
- Webhooks and tracking links for your customers
- Express, Standard and On-Demand plans
- Business account and bulk shipping

</td>
</tr>
</table>

**Built in-house, end to end.** Rider matching, tracking and messaging run on
Parcelo's own services, with no Google APIs, so there are no per-request
map fees and no third-party lock-in.

---

## 🚚 How a delivery works

```mermaid
flowchart LR
    A([📝 Booked]) --> B([🛵 Rider assigned])
    B --> C([📦 Picked up])
    C --> D([🚚 In transit])
    D --> E([✅ Delivered])

    style A fill:#f3f5f9,stroke:#102c5b,color:#102c5b
    style B fill:#f3f5f9,stroke:#102c5b,color:#102c5b
    style C fill:#f3f5f9,stroke:#102c5b,color:#102c5b
    style D fill:#fde2e6,stroke:#e31837,color:#102c5b
    style E fill:#102c5b,stroke:#102c5b,color:#ffffff
```

| Status             | What happens                                                                |
| ------------------ | --------------------------------------------------------------------------- |
| **Booked**         | The sender books a delivery and gets a tracking code (e.g. `PCL-7F3K92`).   |
| **Rider assigned** | The nearest available rider accepts the job. Their name and phone appear.   |
| **Picked up**      | The rider collects the parcel from the sender.                              |
| **In transit**     | The parcel is on its way. Sender and receiver can chat with the rider.      |
| **Delivered**      | The parcel is handed over, and cash on delivery is collected if it applies. |

Every change is pushed live to the sender's screen over a socket connection.
No refreshing needed.

---

## 🏗 Architecture

```mermaid
flowchart TB
    subgraph Clients
        W["🌐 Web app<br/><sub>Next.js · this repo</sub>"]
        M["📱 Mobile apps<br/><sub>iOS & Android</sub>"]
        R["🛵 Rider app"]
        B["🏪 Business systems<br/><sub>via Parcelo API</sub>"]
    end

    subgraph Parcelo services
        API["⚙️ Parcelo API<br/><sub>Node.js · Express</sub>"]
        RT["⚡ Realtime<br/><sub>Socket.IO: status & chat</sub>"]
        MATCH["📍 Rider matching<br/><sub>nearest available rider</sub>"]
    end

    subgraph Data
        SQL[("🗄 SQL<br/><sub>users · orders · payments</sub>")]
        MDB[("🍃 MongoDB<br/><sub>chat · tracking events</sub>")]
    end

    W & M & R & B --> API
    W & M & R <--> RT
    API --> MATCH
    API --> SQL
    RT --> MDB
```

| Layer    | Technology                                                       |
| -------- | ---------------------------------------------------------------- |
| Web app  | Next.js 16 (App Router, Cache Components), React 19, TypeScript  |
| Styling  | Tailwind CSS 4 with Parcelo design tokens                        |
| API      | Node.js, Express, REST (`/api/v1`)                               |
| Realtime | Socket.IO for live status and rider chat                         |
| Data     | SQL for transactional data, MongoDB for chat and tracking events |
| Mobile   | Native iOS and Android apps (coming soon)                        |

### Two databases, one judge

**Postgres decides; MongoDB proposes.** MongoDB finds the riders near a
pickup (a `2dsphere` index on their last location). Postgres decides who gets
the job, in one transaction, so two riders can never get the same parcel and
one rider never gets two.

| Postgres (`parcelo` schema, Prisma)         | MongoDB (native driver)                        |
| ------------------------------------------- | ---------------------------------------------- |
| parcels, their status, assignment           | users and sessions (Better Auth)               |
| riders' state (offline / available / busy)  | rider locations (live GPS or a fixed postcode) |
| job offers (30 s, or 2 min at a fixed spot) | status history, chat, support, sign-in log     |
| prices                                      |                                                |

Rules every change follows:

- **Every UPDATE names the state it moves from** (`where status = 'PENDING'`).
  If nothing matched, someone else got there first. Postgres also refuses an
  illegal status move with a trigger.
- **Lock order is always parcel → offer → rider.** Never the other way round,
  so two transactions can't deadlock.
- **Only newer locations win.** A late GPS reading never overwrites a newer one.
- **No one waits forever.** The search widens from 3 km to 5 km at 2 minutes and
  10 km at 5 minutes; at 10 minutes staff and the customer are told. Riders
  who have waited longer get a head start, so no rider starves either.

Riders are matched by **live GPS** by default: their dashboard sends their
location every 10 seconds and keeps the screen awake. If the GPS goes quiet
(phone locked, page closed) their last point still counts for 5 minutes, with
new jobs emailed and 2 minutes to accept. Riders who can't keep the page open
can wait at a postcode instead. They choose how long they're online; when the
time is up they go offline by themselves and get an email.

---

## 🌐 The web app

This repository holds the Parcelo web app: the public site, tracking and
account access.

<p align="center">
<img src="apps/web/docs/home-mobile.jpg" alt="Home page on a phone" width="300" />
<br />
<sub><b>Fully responsive</b>: phone to desktop</sub>
</p>

### Pages

| Route              | Page                                                                 | Status |
| ------------------ | -------------------------------------------------------------------- | :----: |
| `/`                | Home: hero with tracking, services, Ship & Track, business API, apps |   ✅   |
| `/ship-and-track`  | How sending and tracking work, status guide, FAQ                     |   ✅   |
| `/login`           | Log in with Google or email; lands on the account's own home         |   ✅   |
| `/register`        | Sign up as a Customer or Rider (`?as=rider`), Google or email        |   ✅   |
| `/verify-email`    | Enter the 6-character code sent after sign-up                        |   ✅   |
| `/forgot-password` | Reset a password with an emailed code                                |   ✅   |
| `/profile`         | Your account: photo, details, sign-in methods, parcels               |   ✅   |
| `/rider`           | Rider dashboard: approval status, go online, jobs (riders only)      |   ✅   |
| `/track?code=…`    | Tracking result for a parcel                                         |   🔜   |
| `/rates`           | Rate calculator                                                      |   🔜   |
| `/business`        | Logistics solutions for businesses                                   |   🔜   |
| `/contact`         | Contact and support                                                  |   🔜   |

✅ live in this repo · 🔜 page in place, content and API wiring next

### Highlights

- **Every page prerendered:** static HTML with long-lived caching, fast first paint.
- **Brand intro and motion:** splash screen, scroll reveals and looping demos,
  all in CSS. They switch off for users who prefer reduced motion.
- **Live tracking demo:** a tracking card that plays a parcel through every status.
- **Animated app previews:** SVG iPhone and Pixel mockups showing tracking and rider chat.
- **Accessible:** semantic landmarks, skip link, keyboard-friendly menu, labelled forms.
- **Type-safe links:** `typedRoutes` turns a broken `href` into a compile error.

---

## 🚀 Deploy (VPS)

Production runs on one Ubuntu VPS at **https://www.parcelo.uk**: nginx in front,
the web app on `127.0.0.1:3000` and the API + Socket.IO on `127.0.0.1:4000`
(pm2 keeps both running), Redis on the server, MongoDB Atlas and Supabase as
the databases.

```bash
deploy/push.sh     # copy this working copy to the server, build, restart
```

- The code goes over rsync; `.env` files never leave your computer. The server
  keeps its own secrets in `/var/www/parcelo/apps/api/.env` (`NODE_ENV=production`,
  `WEB_ORIGIN` and `BETTER_AUTH_URL` = `https://www.parcelo.uk`, local Redis).
- HTTPS is from Let's Encrypt. Until `parcelo.uk` and `www.parcelo.uk` point at
  the server, a timer retries every 10 minutes; then `http://` and `parcelo.uk`
  redirect to `https://www.parcelo.uk`.
- Google sign-in needs `https://www.parcelo.uk/api/auth/callback/google` as an
  authorised redirect URI in Google Cloud.
- On the server: `pm2 ls`, `pm2 logs parcelo-api`, `cat /root/parcelo-deploy.log`.

---

## 🗂 Project structure

A pnpm monorepo: two apps and the code they share.

```
parcelo/
├── apps/
│   ├── web/                   # Next.js site (this README's screenshots)
│   └── api/                   # Express API: auth, users, riders (parcels next)
├── packages/
│   └── shared/                # Rules and types both apps use (OTP format, roles, profile shape)
├── deploy/                    # VPS deploy: push.sh (from your computer), vps-deploy.sh (on the server), pm2 config
└── docker-compose.yml         # Redis + Mailpit for local development
```

### `apps/api`

```
assets/email/                  # Logo and animated hero GIFs sent inside emails
src/
├── server.ts                  # Start-up: connect MongoDB + Redis, listen, shut down cleanly
├── app.ts                     # Express app: security headers, CORS, logging, routes
├── config/env.ts              # Every setting, validated at start-up (zod)
├── lib/                       # logger, mongo, redis, mailer, email layout, HttpError
├── middleware/                # client IP, 404 and error handler
└── modules/
    ├── auth/                  # Better Auth: email + password, Google, OTP, rate limits
    ├── users/                 # GET /api/v1/users/me
    ├── riders/                # GET /api/v1/riders/me (riders only)
    └── health/                # GET /health
```

**Auth at a glance**

- **Passwords** are hashed with **argon2id** before anything is saved, and a
  pre-save check refuses any account write whose password isn't an argon2id hash.
- **Codes** (sign-up verification, password reset) are 6 characters from capital
  letters and digits without look-alikes, always mixing both (e.g. `A7K3P9`),
  valid for 10 minutes, 5 tries each. They live only in **Redis**, stored hashed.
- **Emails** use one branded layout (`apps/api/src/lib/email`): the Parcelo logo,
  an animated hero GIF, and a phone-friendly table layout. Codes come in their
  own email; a "welcome, account created" email (customer or rider version)
  follows email verification or a Google sign-up. Images travel inside the
  email (`apps/api/assets/email`), so nothing needs hosting; the server checks
  they're there when it starts.
- **Resend cooldown:** 60 seconds between codes to the same email, at most 5 an
  hour. **Rate limits** per IP on sign-in, sign-up and every code endpoint.
- **Sessions** are httpOnly cookies, kept in MongoDB and cached in Redis.
- **Roles:** sign-up asks Customer or Rider (email or Google; for Google the
  choice rides through the OAuth state). `role` can't be set by clients, so no
  one can sign up as an admin. New riders start as `pending` approval. Logging
  in asks nothing: the account's role sends riders to `/rider` and customers to
  `/profile`. API routes guard roles with `requireRole("rider")`.

### `apps/web`

```
apps/web/
├── docs/                      # Screenshots for this README
├── public/                    # Images and brand assets (public/brand/parcelo-mark.png)
└── src/
    ├── app/                   # Routes only: thin files that compose modules
    │   ├── (marketing)/       # Public site, shares header + footer
    │   ├── layout.tsx         # Root: font, metadata, skip link, toasts
    │   ├── globals.css        # Design tokens, keyframes, scroll-reveal rules
    │   └── icon.png           # Favicon (the Parcelo mark)
    ├── modules/               # One folder per feature
    │   ├── landing/           # Home page sections
    │   ├── ship-track/        # Ship & Track page and tracking preview
    │   ├── auth/              # Log in, sign up, verify email, reset password
    │   └── account/           # Profile page
    ├── components/
    │   ├── ui/                # Building blocks: Button, Container
    │   ├── layout/            # Header, footer, logo, mobile menu, account button
    │   └── shared/            # Reveal, brand logos, badge icons, avatar, toaster
    ├── config/                # site, env, routes, navigation
    └── lib/                   # auth client, server API helper, cn
```

Each module looks like this:

```
src/modules/<feature>/
├── components/     # Private to the module
├── data/           # Copy and static content
├── lib/            # Helpers (e.g. generated keyframes)
└── index.ts        # Public API: the only import path from outside
```

### Ground rules

1. **Routes stay thin.** `app/**/page.tsx` imports from a module and renders it.
2. **Modules have one door.** Import `@/modules/landing`, never a file inside it.
   ESLint enforces this.
3. **No hard-coded paths.** Use `routes` from `@/config/routes`.
4. **No raw colours.** Use the tokens in `globals.css` (`navy-*`, `brand-*`, `night`, `tier-*`).
5. **Server Components by default.** Add `"use client"` only to the smallest
   component that needs state or browser APIs.
6. **No `new Date()` in Server Components.** With Cache Components it breaks
   prerendering. Read time in a Client Component or a `"use cache"` function.

---

## 🎨 Brand

| Token                       | Colour    | Use                                   |
| --------------------------- | --------- | ------------------------------------- |
| `navy-900` / `navy`         | `#102c5b` | Headings, primary text, dark surfaces |
| `brand-600` / `british-red` | `#e31837` | Calls to action, highlights           |
| `night`                     | `#0d1933` | Dark sections and footer              |
| `cool-grey`                 | `#f3f5f9` | Light section backgrounds             |

Font: Plus Jakarta Sans (loaded with `next/font`).

---

<div align="center">
<sub>© Parcelo · Delivering across the UK</sub>
</div>
