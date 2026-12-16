<div align="center">

<img src="frontend/docs/parcelo-logo.png" alt="Parcelo UK" width="100%" />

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

<img src="frontend/docs/home.jpg" alt="Parcelo home page" width="100%" />

</div>

---

## ✨ Showcase

<table>
<tr><td>

#### 🛵 Your delivery, made simple

Standard, fast and on-demand delivery, each with its own Express, Standard or
On-Demand plan.

<img src="frontend/docs/showcase-services.jpg" alt="Delivery services section" width="100%" />

</td></tr>
<tr><td>

#### 📍 Ship & Track

Book online, the nearest rider is assigned, and the parcel is followed from
collection to the doorstep, with the rider's details and in-app chat.

<img src="frontend/docs/showcase-ship-track.jpg" alt="Ship and Track section" width="100%" />

</td></tr>
<tr><td>

#### 🏢 Parcelo for Business

Connect a Shopify, WooCommerce, WordPress, Magento or Wix store (or a custom app)
to book couriers automatically, show live rates at checkout and send tracking links.

<img src="frontend/docs/showcase-business.jpg" alt="Parcelo for Business API section" width="100%" />

</td></tr>
<tr><td>

#### 📱 Mobile apps for Android & iOS

Animated iPhone and Pixel previews with live tracking, rider chat and
coming-soon App Store and Google Play badges.

<img src="frontend/docs/showcase-mobile-apps.jpg" alt="Mobile apps section" width="100%" />

</td></tr>
<tr><td>

#### 🔐 Log in / Sign up

Continue with Google, Apple or email, beside live delivery updates.

<img src="frontend/docs/showcase-login.jpg" alt="Log in page" width="100%" />

</td></tr>
<tr><td>

#### 🧭 Footer

Quick tracking and links to every part of the site, on every page.

<img src="frontend/docs/showcase-footer.jpg" alt="Site footer" width="100%" />

</td></tr>
</table>

---

## ⚡ Quick start

You need **Node.js 20.9+** and **pnpm 10** (`corepack enable` installs the
right pnpm for you).

```bash
cd frontend
cp .env.example .env.local   # then fill in the values (see below)
pnpm install
pnpm dev                     # → http://localhost:3000
```

| Command         | What it does                                                    |
| --------------- | --------------------------------------------------------------- |
| `pnpm dev`      | Development server with hot reload (Turbopack)                  |
| `pnpm build`    | Production build: every marketing page is prerendered           |
| `pnpm start`    | Serve the production build                                      |
| `pnpm check`    | Typecheck + lint + format check. **Run it before every commit** |
| `pnpm format`   | Format the whole project with Prettier                          |
| `pnpm lint:fix` | Fix lint problems that can be fixed automatically               |

### Environment

| Variable                 | Example                        | Purpose                                  |
| ------------------------ | ------------------------------ | ---------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`   | `http://localhost:3000`        | Public URL, used for SEO metadata        |
| `NEXT_PUBLIC_API_URL`    | `http://localhost:4000/api/v1` | The Parcelo API (Node.js + Express)      |
| `NEXT_PUBLIC_SOCKET_URL` | `http://localhost:4000`        | Live status updates and chat (Socket.IO) |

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

---

## 🌐 The web app

This repository holds the Parcelo web app: the public site, tracking and
account access.

<p align="center">
<img src="frontend/docs/home-mobile.jpg" alt="Home page on a phone" width="300" />
<br />
<sub><b>Fully responsive</b>: phone to desktop</sub>
</p>

### Pages

| Route             | Page                                                                 | Status |
| ----------------- | -------------------------------------------------------------------- | :----: |
| `/`               | Home: hero with tracking, services, Ship & Track, business API, apps |   ✅   |
| `/ship-and-track` | How sending and tracking work, status guide, FAQ                     |   ✅   |
| `/login`          | Log in with Google, Apple or email                                   |   ✅   |
| `/register`       | Create an account                                                    |   ✅   |
| `/track?code=…`   | Tracking result for a parcel                                         |   🔜   |
| `/rates`          | Rate calculator                                                      |   🔜   |
| `/business`       | Logistics solutions for businesses                                   |   🔜   |
| `/contact`        | Contact and support                                                  |   🔜   |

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

## 🗂 Project structure

```
frontend/
├── docs/                      # Screenshots for this README
├── public/                    # Images and brand assets (public/brand/parcelo-mark.png)
└── src/
    ├── app/                   # Routes only: thin files that compose modules
    │   ├── (marketing)/       # Public site, shares header + footer
    │   ├── layout.tsx         # Root: font, metadata, skip link
    │   ├── globals.css        # Design tokens, keyframes, scroll-reveal rules
    │   └── icon.png           # Favicon (the Parcelo mark)
    ├── modules/               # One folder per feature
    │   ├── landing/           # Home page sections
    │   ├── ship-track/        # Ship & Track page and tracking preview
    │   └── auth/              # Log in / sign up
    ├── components/
    │   ├── ui/                # Building blocks: Button, Container
    │   ├── layout/            # Header, footer, logo, mobile menu
    │   └── shared/            # Reveal, brand logos, badge icons
    ├── config/                # site, env, routes, navigation
    └── lib/                   # Framework-free helpers (cn, API client)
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
