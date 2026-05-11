<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Shopify-OAuth-7AB55C?style=for-the-badge&logo=shopify&logoColor=white" alt="Shopify" />
  <img src="https://img.shields.io/badge/Solana-Phantom-9945FF?style=for-the-badge&logo=solana&logoColor=white" alt="Solana" />
  <img src="https://img.shields.io/badge/Vercel-Deployed-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
</p>

<h1 align="center">🔮 SOLYD VIP Portal</h1>

<p align="center">
  <strong>Customer-facing portal for managing Soulbound NFT collectibles</strong><br/>
  <em>Shopify OAuth login · Solana wallet connection · NFT claiming with real-time SSE · On-chain collectible gallery</em>
</p>

<p align="center">
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-authentication">Authentication</a> ·
  <a href="#-frontend">Frontend</a> ·
  <a href="#-backend-api-routes">Backend API Routes</a> ·
  <a href="#-deployment">Deployment</a>
</p>

---

## 📋 Table of Contents

<details>
<summary>Click to expand</summary>

- [Quick Start](#-quick-start)
- [Overview](#-overview)
- [Architecture](#-architecture)
  - [System Overview](#system-overview)
  - [Three Layers](#three-layers)
  - [Data Flow](#data-flow)
- [Authentication](#-authentication)
  - [Shopify Customer Account OAuth](#shopify-customer-account-oauth)
  - [Session Management](#session-management)
  - [PKCE Flow](#pkce-flow)
- [Frontend](#-frontend)
  - [Pages](#pages)
  - [VIP Dashboard](#vip-dashboard)
  - [Wallet Connection](#wallet-connection)
  - [NFT Grid and Claiming](#nft-grid-and-claiming)
  - [Mint Progress Tracker](#mint-progress-tracker)
- [Backend API Routes](#-backend-api-routes)
  - [Auth Routes](#auth-routes)
  - [SOLYD Proxy Routes](#solyd-proxy-routes)
  - [NFT Route](#nft-route)
  - [SSE Events Route](#sse-events-route)
- [Heroku Connection](#-heroku-connection)
  - [How the Proxy Works](#how-the-proxy-works)
  - [HMAC Security](#hmac-security)
- [Technology Stack](#-technology-stack)
- [Project Structure](#-project-structure)
- [Environment Variables](#-environment-variables)
- [Deployment](#-deployment)
- [Local Development](#-local-development)
- [Troubleshooting](#-troubleshooting)

</details>

---

## 🚀 Quick Start

```bash
# Clone & Install
git clone https://github.com/your-org/vip-portal.git
cd vip-portal && npm install

# Configure
cp .env.example .env.local  # Edit with your values

# Run
npm run dev

# Open
open http://localhost:3000
```

---

## 📖 Overview

### What This Portal Does

| Feature                  | Description                                                       |
| :----------------------- | :---------------------------------------------------------------- |
| 🔐 **Shopify Login**     | Customers sign in with their Shopify account via OAuth 2.0 + PKCE |
| 👛 **Wallet Connection** | Connect a Solana wallet (Phantom) to their Shopify profile        |
| 🎨 **NFT Gallery**       | 3-column grid showing on-chain NFTs and unclaimed collectibles    |
| ⚡ **Live Minting**      | Claim SBTs with real-time progress via Server-Sent Events         |
| 📦 **Order History**     | Browse past orders with per-item mint status                      |

### What This Portal Does NOT Do

This portal is a **frontend + proxy layer**. It does not hold any secrets for minting, does not talk to the Shopify Admin API directly, and does not sign Solana transactions. All sensitive operations go through the [SOLYD Heroku Server](https://github.com/your-org/solyd-server).

---

## 🏗 Architecture

### System Overview

```mermaid
flowchart TB
    subgraph Browser["👤 Customer Browser"]
        UI[VIP Dashboard<br/>React Client Component]
    end

    subgraph Vercel["☁️ Vercel (This Project)"]
        direction TB
        SC[Server Components<br/>vip/page.tsx]
        AUTH[Auth Routes<br/>/api/auth/shopify/*]
        PROXY[Proxy Routes<br/>/api/solyd/*]
        NFT[NFT Route<br/>/api/solyd/nfts]
        SSE[SSE Proxy<br/>/api/solyd/claim/events]
    end

    subgraph Shopify["🛒 Shopify"]
        OAUTH[Customer Account<br/>OAuth 2.0]
        CAPI[Customer Account<br/>GraphQL API]
    end

    subgraph Heroku["🔒 SOLYD Server (Heroku)"]
        API[Express API<br/>Wallet + Claims + SSE]
    end

    subgraph Solana["⛓️ Solana"]
        HELIUS[Helius<br/>DAS API]
    end

    UI -->|interacts| SC
    UI -->|fetch /api/solyd/*| PROXY
    UI -->|EventSource| SSE

    SC -->|reads session| AUTH
    SC -->|queries| CAPI

    AUTH -->|OAuth flow| OAUTH
    PROXY -->|HMAC signed| API
    SSE -->|pipes stream| API
    NFT -->|getAssetsByOwner| HELIUS

    style UI fill:#3498db,color:#fff
    style SC fill:#9b59b6,color:#fff
    style PROXY fill:#e67e22,color:#fff
    style API fill:#27ae60,color:#fff
    style HELIUS fill:#f39c12,color:#fff
```

### Three Layers

This project has three distinct layers. Understanding the boundary between them is critical.

```mermaid
flowchart LR
    subgraph Frontend["🎨 Frontend (Browser)"]
        direction TB
        F1[vip-client.tsx<br/>2000+ lines React]
        F2[PhantomConnect.tsx<br/>Wallet UI]
        F3[WalletUI.tsx<br/>Shared components]
    end

    subgraph Backend["⚙️ Backend (Vercel Serverless)"]
        direction TB
        B1[Auth Routes<br/>OAuth + Sessions]
        B2[Proxy Routes<br/>Signed forwarding]
        B3[NFT Route<br/>Helius DAS calls]
        B4[Server Components<br/>Data fetching]
    end

    subgraph External["🌐 External Services"]
        direction TB
        E1[Shopify OAuth]
        E2[Shopify Customer API]
        E3[SOLYD Heroku Server]
        E4[Helius RPC]
    end

    Frontend -->|fetch calls| Backend
    Backend -->|HMAC signed| External

    style Frontend fill:#3498db,color:#fff
    style Backend fill:#9b59b6,color:#fff
    style External fill:#27ae60,color:#fff
```

| Layer        | Runs on           | Has access to                              | Does NOT have access to                  |
| :----------- | :---------------- | :----------------------------------------- | :--------------------------------------- |
| **Frontend** | Browser           | Public UI, session cookie, Phantom SDK     | Any env vars, API secrets, tokens        |
| **Backend**  | Vercel serverless | Env vars, Shopify tokens, SOLYD API secret | Solana private keys, Shopify Admin API   |
| **Heroku**   | Heroku dyno       | Admin API, minting keypair, Redis          | Customer sessions (Vercel handles those) |

### Data Flow: Claiming a Collectible

```mermaid
sequenceDiagram
    autonumber
    participant C as 👤 Customer
    participant UI as 🎨 vip-client.tsx
    participant V as ⚙️ Vercel API Route
    participant H as 🔒 Heroku Server
    participant SOL as ⛓️ Solana

    C->>UI: Click "Claim Selected"

    UI->>V: POST /api/solyd/claim/start
    V->>H: POST /api/claim/start<br/>(HMAC signed)
    H-->>V: 202 {claimId}
    V-->>UI: 202 {claimId}

    UI->>V: EventSource /api/solyd/claim/events
    V->>H: GET /api/events/claim (SSE pipe)

    Note over H,SOL: Heroku mints cNFT + sets soulbound

    H-->>V: SSE: mint_progress
    V-->>UI: SSE: mint_progress
    UI-->>C: Progress bar animates

    H-->>V: SSE: mint_complete
    V-->>UI: SSE: mint_complete
    UI-->>C: "1/1 minted!" + card updates

    UI->>V: POST /api/solyd/nfts
    V->>SOL: getAssetsByOwner (Helius)
    SOL-->>V: NFT data
    V-->>UI: NFT images + metadata
    UI-->>C: Gallery refreshes with on-chain art
```

---

## 🔐 Authentication

### Shopify Customer Account OAuth

Customers log in with their Shopify account. This uses Shopify's Customer Account API OAuth 2.0 with PKCE (Proof Key for Code Exchange).

```mermaid
sequenceDiagram
    autonumber
    participant C as 👤 Customer
    participant V as ☁️ Vercel
    participant S as 🛒 Shopify

    C->>V: Click "Sign in with Shopify"
    V->>V: Generate state, nonce, PKCE verifier
    V->>V: Store in encrypted cookie
    V->>S: Redirect to Shopify authorize URL

    S->>C: Shopify login screen
    C->>S: Enter credentials
    S->>V: Redirect to /api/auth/shopify/callback?code=xxx

    V->>V: Verify state matches cookie
    V->>S: Exchange code for tokens (with PKCE verifier)
    S-->>V: {access_token, id_token}

    V->>V: Verify id_token via JWKS
    V->>V: Check nonce matches
    V->>V: Seal access_token in encrypted session cookie

    V->>C: Redirect to /vip
```

### Session Management

Sessions are stored as encrypted JWE cookies. No database, no Redis on the Vercel side.

| Component          | File       | Purpose                                                     |
| :----------------- | :--------- | :---------------------------------------------------------- |
| `sealed-cookie.ts` | `src/lib/` | Encrypts/decrypts session data using AES-256-GCM via `jose` |
| `cookies.ts`       | `src/lib/` | Thin wrapper around Next.js `cookies()` API                 |
| `pkcs.ts`          | `src/lib/` | Generates PKCE code verifier, challenge, state, and nonce   |

Cookie configuration:

| Attribute        | Value      | Why                                |
| :--------------- | :--------- | :--------------------------------- |
| `httpOnly`       | `true`     | JavaScript cannot read the session |
| `secure`         | `true`     | HTTPS only                         |
| `sameSite`       | `lax`      | Required for OAuth redirects       |
| `__Host-` prefix | Yes        | Prevents subdomain attacks         |
| TTL              | 1 hour max | Matches Shopify token expiry       |

### PKCE Flow

The PKCE flow prevents authorization code interception. Here is what each piece does:

| Value       | Generated in | Stored in        | Verified in      | Purpose               |
| :---------- | :----------- | :--------------- | :--------------- | :-------------------- |
| `state`     | `/start`     | Encrypted cookie | `/callback`      | Prevents CSRF         |
| `nonce`     | `/start`     | Encrypted cookie | `/callback`      | Prevents token replay |
| `verifier`  | `/start`     | Encrypted cookie | Sent to Shopify  | PKCE code verifier    |
| `challenge` | `/start`     | Sent to Shopify  | Shopify verifies | SHA-256 of verifier   |

---

## 🎨 Frontend

### Pages

| Route              | File                       | Type   | Description                                          |
| :----------------- | :------------------------- | :----- | :--------------------------------------------------- |
| `/`                | `page.tsx`                 | Server | Landing page with "Sign in with Shopify" link        |
| `/vip`             | `vip/page.tsx`             | Server | Fetches customer data, renders VIP dashboard         |
| `/vip`             | `vip/vip-client.tsx`       | Client | The main dashboard (2000+ lines, all interactive UI) |
| `/wallet`          | `wallet/page.tsx`          | Client | Phantom wallet connection screen                     |
| `/wallet/callback` | `wallet/callback/page.tsx` | Client | Handles wallet OAuth redirect                        |

### VIP Dashboard

`vip-client.tsx` is the heart of the frontend. It renders three tabs:

```mermaid
flowchart TB
    subgraph VIP["VIP Dashboard (vip-client.tsx)"]
        direction LR
        T1["🎨 Collectibles Tab"]
        T2["📦 Orders Tab"]
        T3["⚙️ Account Tab"]
    end

    subgraph Collectibles["Collectibles Tab"]
        G[3-Column NFT Grid]
        P[Mint Progress Tracker]
        F[Filter: All / On Chain / Available / Minting]
        S[Select + Batch Claim]
    end

    subgraph Orders["Orders Tab"]
        OL[Order List]
        OD[Expandable Line Items]
        OS[Per-Item Mint Status]
    end

    subgraph Account["Account Tab"]
        W[Wallet Display + Change]
        C[Contact Info]
    end

    T1 --> Collectibles
    T2 --> Orders
    T3 --> Account
```

### How Data Loads on the VIP Page

```mermaid
flowchart TB
    subgraph Server["Server Component (vip/page.tsx)"]
        S1[Read session cookie]
        S2[If expired: redirect to /api/auth/shopify/start]
        S3[Query Shopify Customer Account API]
        S4[Get customer + orders + wallet metafield]
        S5["Pass to VipClient as props"]
    end

    subgraph Client["Client Component (vip-client.tsx)"]
        C1["On mount: loadSbtStatuses()"]
        C2["On mount: loadChainNfts()"]
        C3[Merge: orders + metafield status + chain NFTs]
        C4[Render grid]
    end

    Server --> Client

    C1 -->|POST /api/solyd/claim/status per order| Heroku
    C2 -->|POST /api/solyd/nfts| Helius

    style Server fill:#9b59b6,color:#fff
    style Client fill:#3498db,color:#fff
```

The server component fetches the customer data (orders, profile, wallet metafield) via Shopify's Customer Account API. It passes this as props to the client component. The client then enriches the data with two additional calls: SBT mint statuses from Heroku (to know which line items are minted/in-progress/failed) and on-chain NFT data from Helius (to get actual NFT images and metadata).

### Wallet Connection

```mermaid
sequenceDiagram
    autonumber
    participant C as 👤 Customer
    participant W as 👛 /wallet page
    participant P as 🟣 Phantom SDK
    participant V as ⚙️ Vercel API
    participant H as 🔒 Heroku

    C->>W: Navigate to /wallet
    W->>P: Initialize Phantom provider
    C->>P: Click "Connect Phantom"
    P-->>W: Wallet address returned

    W->>V: POST /api/solyd/wallet/save
    V->>H: POST /api/wallet/save (HMAC signed)
    H->>H: Save to Shopify customer metafield
    H-->>V: Success
    V-->>W: Success

    W->>C: Redirect to /vip
```

### NFT Grid and Claiming

Each line item from every order gets a card in the grid. The card state depends on the merged data:

| Card State    | Source                                                           | Display                                                              |
| :------------ | :--------------------------------------------------------------- | :------------------------------------------------------------------- |
| **Minted**    | Metafield `mint_status=minted` + chain NFT matched by `asset_id` | NFT image from chain, green checkmark, "Details" + "Solscan" buttons |
| **Unclaimed** | Metafield missing or `mint_status=unclaimed`                     | Product image with "Not Claimed" overlay, selectable checkbox        |
| **Minting**   | Metafield `mint_status=in_progress`                              | Product image with spinner overlay                                   |
| **Failed**    | Metafield `mint_status=failed`                                   | Red overlay, "Retry" button                                          |

### Mint Progress Tracker

When a claim is in progress, a live progress tracker appears above the tabs:

```
┌──────────────────────────────────────────────────────────┐
│ Minting in progress...                        2/4 minted │
│ [████████████░░░░░░░░░░░░]                               │
│ "Convincing the validators you're legit..."              │
│                                                          │
│ ✓  SOLYD Genesis Case                    Minted          │
│ ●  SOLYD Pudgy Case                      Minting...      │
│ 3  SOLYD King Bonk Case                  Queued          │
│ 4  SOLYD Monke Case                      Queued          │
└──────────────────────────────────────────────────────────┘
```

Features:

- Progress bar creeps forward slowly between real completions (fake progress for perceived speed)
- Rotating funny status messages every 4 seconds with fade transitions
- Per-item status with animated checkmarks on completion
- Supports page reload recovery (detects in-progress items and starts polling fallback)

---

## 📡 Backend API Routes

All backend routes run as Vercel serverless functions. They fall into three categories.

### Auth Routes

These handle Shopify OAuth. They talk directly to Shopify, no Heroku involvement.

| Route                        | Method | Purpose                                                  |
| :--------------------------- | :----- | :------------------------------------------------------- |
| `/api/auth/shopify/start`    | GET    | Generates PKCE values, redirects to Shopify login        |
| `/api/auth/shopify/callback` | GET    | Exchanges code for tokens, verifies JWT, creates session |
| `/api/auth/shopify/logout`   | POST   | Clears session cookie, redirects to home                 |

### SOLYD Proxy Routes

These forward requests to the Heroku server with HMAC authentication. The browser never talks to Heroku directly.

```mermaid
flowchart LR
    B[Browser] -->|fetch| V["/api/solyd/*<br/>Vercel Route"]
    V -->|"x-api-secret<br/>x-request-timestamp<br/>x-request-signature"| H[Heroku API]

    style V fill:#e67e22,color:#fff
    style H fill:#27ae60,color:#fff
```

| Vercel Route                   | Proxies to Heroku        | Purpose             |
| :----------------------------- | :----------------------- | :------------------ |
| `POST /api/solyd/claim/start`  | `POST /api/claim/start`  | Start minting claim |
| `POST /api/solyd/claim/status` | `POST /api/claim/status` | Check mint status   |
| `POST /api/solyd/claim/retry`  | `POST /api/claim/retry`  | Retry failed mint   |
| `POST /api/solyd/wallet/save`  | `POST /api/wallet/save`  | Save wallet address |
| `POST /api/solyd/wallet/get`   | `POST /api/wallet/get`   | Get wallet address  |
| `GET /api/solyd/health`        | `GET /api/health/status` | Server health check |

### NFT Route

| Route                  | Method | Talks to       | Purpose                           |
| :--------------------- | :----- | :------------- | :-------------------------------- |
| `POST /api/solyd/nfts` | POST   | Helius DAS API | Fetch all cNFTs owned by a wallet |

This route does NOT go through Heroku. It calls Helius directly from Vercel using `HELIUS_RPC_URL`. It is a simple read-only RPC call (`getAssetsByOwner`) with no sensitive secrets involved beyond the Helius API key.

### SSE Events Route

| Route                                     | Method | Purpose                                   |
| :---------------------------------------- | :----- | :---------------------------------------- |
| `GET /api/solyd/claim/events?claimId=xxx` | GET    | Proxies SSE stream from Heroku to browser |

This route opens a long-lived connection to Heroku's `/api/events/claim` endpoint and pipes the Server-Sent Events stream through to the browser. The browser uses `EventSource` to listen for real-time mint updates.

```mermaid
flowchart LR
    ES[EventSource<br/>Browser] -.->|SSE| VP["/api/solyd/claim/events<br/>Vercel Proxy"]
    VP -.->|SSE pipe| HE["/api/events/claim<br/>Heroku SSE"]
    HE -.->|mint_update events| VP
    VP -.->|mint_update events| ES

    style VP fill:#e67e22,color:#fff
    style HE fill:#27ae60,color:#fff
```

---

## 🔒 Heroku Connection

### How the Proxy Works

Every request to Heroku goes through `src/lib/solyd-api.ts`. This file:

1. Takes the endpoint (e.g. `/api/claim/start`) and request body
2. Computes the Express-relative path (`/start`) for HMAC signing
3. Generates a timestamp and HMAC-SHA256 signature
4. Sends `x-api-secret`, `x-request-timestamp`, and `x-request-signature` headers
5. Forwards to `SOLYD_SERVER_URL`

### HMAC Security

```mermaid
flowchart TB
    subgraph Sign["Vercel (solyd-api.ts)"]
        S1[timestamp = Date.now]
        S2["payload = timestamp:METHOD:path:body"]
        S3["signature = HMAC-SHA256(payload, secret)"]
    end

    subgraph Verify["Heroku (auth.ts)"]
        V1[Check x-api-secret]
        V2[Check timestamp within 5 min]
        V3["Recompute HMAC, compare signatures"]
        V4{Match?}
        V4 -->|Yes| V5[Allow request]
        V4 -->|No| V6[401 Unauthorized]
    end

    Sign -->|3 headers| Verify
```

The HMAC prevents replay attacks. Even if someone intercepts a request, they cannot reuse it after 5 minutes. They also cannot modify the body, method, or path without invalidating the signature.

---

## 🛠 Technology Stack

| Technology         | Version | Purpose                                  |
| :----------------- | :------ | :--------------------------------------- |
| Next.js            | 16.x    | React framework with App Router          |
| React              | 19.x    | UI rendering                             |
| TypeScript         | 5.x     | Type safety                              |
| Tailwind CSS       | 4.x     | Utility-first styling                    |
| jose               | 6.x     | JWT encryption/verification for sessions |
| @phantom/react-sdk | 1.x     | Phantom wallet integration               |
| Vercel             | -       | Hosting (serverless functions + edge)    |

---

## 📁 Project Structure

```
vip-portal/
│
├── 📄 package.json
├── 📄 next.config.ts
├── 📄 tsconfig.json
├── 📄 postcss.config.mjs
│
├── 📂 public/
│   └── 📂 img/
│       └── 📄 sbt.png              # Placeholder image for unclaimed NFTs
│
└── 📂 src/
    │
    ├── 📂 app/
    │   ├── 📄 layout.tsx            # Root layout (fonts, global CSS)
    │   ├── 📄 page.tsx              # Landing page (sign in link)
    │   ├── 📄 globals.css           # Global styles
    │   │
    │   ├── 📂 vip/
    │   │   ├── 📄 page.tsx          # Server component: session check + Shopify data fetch
    │   │   └── 📄 vip-client.tsx    # Client component: full VIP dashboard (NFT grid, claiming, progress)
    │   │
    │   ├── 📂 wallet/
    │   │   ├── 📄 page.tsx          # Phantom wallet connection screen
    │   │   └── 📂 callback/
    │   │       └── 📄 page.tsx      # Wallet OAuth callback handler
    │   │
    │   └── 📂 api/
    │       ├── 📂 auth/shopify/
    │       │   ├── 📂 start/
    │       │   │   └── 📄 route.ts  # OAuth: generate PKCE, redirect to Shopify
    │       │   ├── 📂 callback/
    │       │   │   └── 📄 route.ts  # OAuth: exchange code, verify JWT, create session
    │       │   └── 📂 logout/
    │       │       └── 📄 route.ts  # Clear session cookie
    │       │
    │       └── 📂 solyd/
    │           ├── 📂 claim/
    │           │   ├── 📂 start/
    │           │   │   └── 📄 route.ts   # Proxy: start minting claim
    │           │   ├── 📂 status/
    │           │   │   └── 📄 route.ts   # Proxy: check claim status
    │           │   ├── 📂 retry/
    │           │   │   └── 📄 route.ts   # Proxy: retry failed claim
    │           │   └── 📂 events/
    │           │       └── 📄 route.ts   # SSE proxy: real-time mint events
    │           ├── 📂 wallet/
    │           │   ├── 📂 save/
    │           │   │   └── 📄 route.ts   # Proxy: save wallet to Shopify
    │           │   └── 📂 get/
    │           │       └── 📄 route.ts   # Proxy: get saved wallet
    │           ├── 📂 nfts/
    │           │   └── 📄 route.ts       # Direct: fetch NFTs from Helius
    │           └── 📂 health/
    │               └── 📄 route.ts       # Proxy: Heroku health check
    │
    ├── 📂 components/
    │   └── 📂 wallet/
    │       ├── 📄 PhantomConnect.tsx     # Phantom connect button + logic
    │       ├── 📄 PhantomProvider.tsx    # Phantom SDK provider wrapper
    │       └── 📄 WalletUI.tsx          # Shared wallet page layout + components
    │
    ├── 📂 lib/
    │   ├── 📄 solyd-api.ts              # HMAC-signed HTTP client for Heroku
    │   ├── 📄 customer-api.ts           # Shopify Customer Account GraphQL client
    │   ├── 📄 shopify-discovery.ts      # Shopify .well-known endpoint discovery
    │   ├── 📄 cookies.ts               # Cookie helpers (set, get, clear)
    │   ├── 📄 sealed-cookie.ts          # JWE encrypt/decrypt for session data
    │   ├── 📄 pkcs.ts                   # PKCE helpers (state, nonce, verifier, challenge)
    │   └── 📄 wallet-config.ts          # Wallet route constants + session helpers
    │
    └── 📂 types/
        └── 📄 vip.ts                    # Shared TypeScript interfaces
```

### Layer Map

```mermaid
flowchart TB
    subgraph Pages["📄 Pages (Server + Client)"]
        P1["page.tsx (landing)"]
        P2["vip/page.tsx (server)"]
        P3["vip/vip-client.tsx (client)"]
        P4["wallet/page.tsx (client)"]
    end

    subgraph API["📡 API Routes (Serverless)"]
        A1[auth/shopify/*]
        A2[solyd/claim/*]
        A3[solyd/wallet/*]
        A4[solyd/nfts]
    end

    subgraph Lib["📚 Libraries"]
        L1[solyd-api.ts]
        L2[customer-api.ts]
        L3[cookies.ts + sealed-cookie.ts]
        L4[pkcs.ts]
    end

    subgraph External["🌐 External"]
        E1[(Shopify)]
        E2[(Heroku)]
        E3[(Helius)]
    end

    P2 --> L2 --> E1
    P2 --> L3
    A1 --> L3 & L4 --> E1
    A2 & A3 --> L1 --> E2
    A4 --> E3
    P3 -->|fetch| A2 & A3 & A4

    style Pages fill:#3498db,color:#fff
    style API fill:#e67e22,color:#fff
    style Lib fill:#9b59b6,color:#fff
    style External fill:#27ae60,color:#fff
```

---

## ⚙️ Environment Variables

```env
# ═══════════════════════════════════════════════════════════
# 🌐 APP
# ═══════════════════════════════════════════════════════════
APP_URL=https://your-portal.vercel.app

# ═══════════════════════════════════════════════════════════
# 🛒 SHOPIFY CUSTOMER ACCOUNT OAuth
# ═══════════════════════════════════════════════════════════
SHOPIFY_CUSTOMER_CLIENT_ID=shp_xxxxxxxxxxxxxxxx
SHOPIFY_CUSTOMER_CLIENT_SECRET=xxxxxxxxxxxxxxxx
SHOP_DOMAIN=your-store.myshopify.com

# ═══════════════════════════════════════════════════════════
# 🔑 SESSION ENCRYPTION
# ═══════════════════════════════════════════════════════════
SESSION_COOKIE_SECRET=at-least-32-characters-random-string

# ═══════════════════════════════════════════════════════════
# 🔒 SOLYD SERVER (Heroku)
# ═══════════════════════════════════════════════════════════
SOLYD_SERVER_URL=https://your-heroku-app.herokuapp.com
SOLYD_API_SECRET=same-secret-as-heroku-32-chars-min

# ═══════════════════════════════════════════════════════════
# ⛓️  HELIUS (Solana RPC)
# ═══════════════════════════════════════════════════════════
HELIUS_RPC_URL=https://devnet.helius-rpc.com/?api-key=your-key
```

| Variable                         | Where it's used                | Sensitivity               |
| :------------------------------- | :----------------------------- | :------------------------ |
| `APP_URL`                        | OAuth redirects, cookie domain | Public                    |
| `SHOPIFY_CUSTOMER_CLIENT_ID`     | OAuth start + callback         | Semi-private              |
| `SHOPIFY_CUSTOMER_CLIENT_SECRET` | Token exchange in callback     | Secret                    |
| `SHOP_DOMAIN`                    | Customer API discovery         | Public                    |
| `SESSION_COOKIE_SECRET`          | JWE encryption key derivation  | Secret                    |
| `SOLYD_SERVER_URL`               | All proxy routes               | Semi-private              |
| `SOLYD_API_SECRET`               | HMAC signing for Heroku calls  | Secret                    |
| `HELIUS_RPC_URL`                 | NFT fetching via DAS           | Secret (contains API key) |

---

## 🚀 Deployment

### Vercel Setup

```bash
# 1. Connect repo
vercel link

# 2. Set environment variables
vercel env add APP_URL production
vercel env add SHOPIFY_CUSTOMER_CLIENT_ID production
vercel env add SHOPIFY_CUSTOMER_CLIENT_SECRET production
vercel env add SHOP_DOMAIN production
vercel env add SESSION_COOKIE_SECRET production
vercel env add SOLYD_SERVER_URL production
vercel env add SOLYD_API_SECRET production
vercel env add HELIUS_RPC_URL production

# 3. Deploy
vercel --prod
```

### Deployment Flow

```mermaid
flowchart LR
    A[git push] --> B[Vercel detects]
    B --> C[next build]
    C -->|❌ Error| D[Build fails]
    C -->|✅ Success| E[Serverless functions deployed]
    E --> F[🟢 Live!]

    style D fill:#e74c3c,color:#fff
    style F fill:#27ae60,color:#fff
```

### Shopify Configuration

For the Customer Account OAuth to work, you must configure your app in the Shopify Partner Dashboard:

1. Go to **Apps** > Your App > **Customer account API**
2. Set **Callback URL** to: `https://your-portal.vercel.app/api/auth/shopify/callback`
3. Set **JavaScript origin** to: `https://your-portal.vercel.app`
4. Enable **Customer Account API** access scope

---

## 💻 Local Development

```bash
# 1. Clone
git clone https://github.com/your-org/vip-portal.git
cd vip-portal

# 2. Install
npm install

# 3. Configure
cp .env.example .env.local
# Fill in all values (see Environment Variables section)

# 4. Run
npm run dev

# 5. Tunnel (needed for Shopify OAuth callback)
# Use ngrok or Cloudflare tunnel to expose localhost
ngrok http 3000
# Update APP_URL in .env.local with the ngrok URL
# Update Shopify app callback URL with the ngrok URL
```

> **Important**: Shopify OAuth requires HTTPS. Local development needs a tunnel (ngrok, Cloudflare Tunnel) or you can use Vercel preview deployments for testing.

---

## 🔧 Troubleshooting

| Issue                     | Cause                               | Solution                                                                      |
| :------------------------ | :---------------------------------- | :---------------------------------------------------------------------------- |
| Redirect loop on `/vip`   | Session expired or cookie not set   | Check `SESSION_COOKIE_SECRET` is set, check HTTPS                             |
| `bad_oauth_state` error   | PKCE cookie expired or missing      | Ensure `sameSite: lax`, check cookie is being set                             |
| `token_exchange_failed`   | Wrong client secret or callback URL | Verify `SHOPIFY_CUSTOMER_CLIENT_SECRET` and callback URL in Shopify dashboard |
| 502 on `/api/solyd/*`     | Heroku server unreachable           | Check `SOLYD_SERVER_URL`, verify Heroku is running                            |
| 401 on Heroku calls       | HMAC mismatch                       | Ensure `SOLYD_API_SECRET` matches on both Vercel and Heroku                   |
| SSE connection drops      | Vercel function timeout             | Upgrade to Vercel Pro (Hobby = 10s timeout)                                   |
| No NFTs showing           | Wrong wallet or no NFTs minted      | Check wallet address, verify on Solscan devnet                                |
| Phantom not connecting    | Missing SDK or wrong network        | Check `@phantom/react-sdk` installed, wallet on devnet                        |
| `Customer API error: 401` | Token expired                       | Session auto-redirects to re-auth, check TTL                                  |

### Debugging Commands

```bash
# Check Vercel function logs
vercel logs --follow

# Test Heroku connectivity from local
curl -X POST https://your-heroku.herokuapp.com/api/health/status \
  -H "x-api-secret: your-secret"

# Check if NFTs exist for a wallet
curl -X POST https://devnet.helius-rpc.com/?api-key=YOUR_KEY \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"getAssetsByOwner","params":{"ownerAddress":"YOUR_WALLET"}}'
```

---

<p align="center">
  <strong>SOLYD</strong> © 2026<br/>
  <em>Building the future of physical + digital ownership</em>
</p>
