# Motobond Industries Inventory Management System

## Overview

Motobond Industries is a MERN-stack inventory management system for automotive adhesive tape rolls. It tracks each physical roll in metres and provides employee stock operations, administration, low-stock monitoring, enquiries, and permanent stock-history records.

## Technology

- React 18, Vite, Tailwind CSS
- React Router DOM, Axios, TanStack React Query, Socket.IO Client, React Helmet Async
- Recharts and Lucide React
- Node.js and Express
- MongoDB and Mongoose, Socket.IO
- Helmet, Compression, Morgan, CORS, dotenv, express-validator

## Folder Structure

```text
motobond-inventory/
├── client/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       │   ├── admin/
│       │   ├── employee/
│       │   └── landing/
│       ├── services/
│       │   ├── api.js
│       │   ├── productService.js
│       │   ├── vendorService.js
│       │   ├── inventoryService.js
│       │   ├── transactionService.js
│       │   ├── dashboardService.js
│       │   └── enquiryService.js
│       ├── utils/
│       ├── App.jsx
│       └── main.jsx
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── src/
│   ├── test/
│   ├── utils/
│   └── validators/
├── AI_USAGE.md
├── README.md
└── package.json
```

## Prerequisites

- Node.js 18 or later
- npm 9 or later
- MongoDB 6 or later, local or hosted

## Installation

```powershell
cd C:\Users\kavin\OneDrive\Desktop\motobond-inventory
npm install --prefix server
npm install --prefix client
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Configure `server/.env` and `client/.env`:

### Server (`server/.env`)

- `PORT`: API port (default `5000`)
- `MONGODB_URI`: MongoDB connection URI; use a development database ending in `_dev` for seeding
- `CLIENT_URL`: allowed frontend origin for CORS
- `NODE_ENV`: `development`, `test`, or `production`
- The Socket.IO server uses `CLIENT_URL` for its allowed browser origin.

### Client (`client/.env`)

- `VITE_API_URL`: API base URL, normally `http://localhost:5000/api`
- `VITE_SOCKET_URL`: optional Socket.IO origin; defaults to the origin derived from `VITE_API_URL`
- `VITE_SITE_URL`: canonical site origin
- `VITE_GA4_ID`: optional Google Analytics 4 measurement ID
- `VITE_GSC_VERIFICATION`: optional Search Console verification token

Do not put MongoDB URIs, credentials, or other server secrets in client environment variables. Vite variables are embedded in client-side code.

## Run

```powershell
npm --prefix server run dev
```

In a second terminal:

```powershell
npm --prefix client run dev
```

The application is available at `http://localhost:5173`.

- Landing page: `/`
- Employee portal: `/employee`
- Admin portal: `/admin`

No authentication system is included.

## MongoDB Seed

```powershell
npm run seed
```

The repeatable seed script rebuilds the collections in the database named by `MONGODB_URI`. To prevent accidental data loss, it runs only when `NODE_ENV=development` and the database name ends in `_dev`; otherwise it exits without connecting or deleting data. Each run clears and rebuilds all collections in that isolated development database, including enquiries, so never point it at production or at a database containing data you need to keep.

## Testing

```powershell
npm test
npm run build
```

Backend tests use an isolated in-memory MongoDB replica set and execute inventory service, enquiry, dashboard, and real-time event operations. The suite verifies inventory concurrency and rollback, enquiry field validation, unique reference allocation, active-product checks, enquiry status/notes updates, event and notification emission, CSV formula protection, production admin-route fail-closed behavior, database-backed product categories, sorting, and vendor summaries.

## Main API Routes

### Products

- `GET /api/products`
- `GET /api/products/categories`
- `GET /api/products/:id`
- `POST /api/products`
- `PUT /api/products/:id`
- `PATCH /api/products/:id/status`

### Vendors

- `GET /api/vendors`
- `GET /api/vendors/:id`
- `POST /api/vendors`
- `PUT /api/vendors/:id`
- `PATCH /api/vendors/:id/status`
- `GET /api/vendors/:id/purchases`

### Inventory

- `GET /api/inventory`
- `GET /api/inventory/product/:id`
- `POST /api/inventory/receipt`
- `POST /api/inventory/cut`
- `POST /api/inventory/damage`
- `POST /api/inventory/adjustment`

### Transactions and Dashboard

- `GET /api/transactions`
- `GET /api/transactions/:id`
- `GET /api/dashboard/summary`
- `GET /api/dashboard/low-stock`
- `GET /api/dashboard/stock-by-category`
- `GET /api/dashboard/movements`
- `GET /api/dashboard/vendor-summary`

### Enquiries

- `POST /api/enquiries`
- `GET /api/enquiries?page=1&limit=20&search=&status=&from=&to=&sort=newest`
- `GET /api/enquiries/stats`
- `GET /api/enquiries/:id`
- `PATCH /api/enquiries/:id/status`
- `PATCH /api/enquiries/:id/notes`
- `PATCH /api/enquiries/:id/follow-up`
- `GET /api/enquiries/export`

### Notifications

- `GET /api/notifications?page=1&limit=40`
- `GET /api/notifications/unread-count`
- `PATCH /api/notifications/:id/read`
- `PATCH /api/notifications/read-all`

## Real-time updates

The Express HTTP server hosts Socket.IO at the same origin. Successful inventory, product, and vendor writes emit their typed events only after database work succeeds; inventory mutations also emit transaction, dashboard, and low-stock invalidation events. Notifications are persisted in MongoDB, deduplicated by event ID, and broadcast as `notification:new`. Read state is persisted and synchronized across connected clients. The portal displays connection state and automatically reconnects; REST operations remain available during Socket.IO outages.

The client uses TanStack React Query for cached server state. Socket events invalidate the relevant inventory, product, vendor, transaction, dashboard, and low-stock query families; the UI refetches only those active queries. The local MongoDB helper starts a one-member replica set so replica-set features can be tested. Application-level events remain the primary source of real-time updates; Change Streams are intentionally not enabled because this app has no external database writers and application writes already emit events. If independent writers are introduced, deploy MongoDB as a replica set and add a change-stream bridge with duplicate-event suppression.

The client API is centralized in an Axios instance and separated into domain services. Inventory and transaction CSV exports use the active filters and page through backend results. Dashboard date filters apply to the backend movement aggregation; category and vendor summaries are database-backed. Seed-generated movement timestamps are capped at the seed run time to avoid future-dated dashboard activity.

The landing page uses locally stored photographs so images remain available without a third-party runtime dependency. Automotive assembly, warehouse operations, and manufacturing inspection images are resized Unsplash photographs sourced from [automotive assembly](https://images.unsplash.com/photo-1567789884554-0b844b597180), [warehouse operations](https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d), and [quality engineering](https://images.unsplash.com/photo-1581091226825-a6a2a5aee158). The hero tape-roll photograph is “Rolls of adhesive tape.jpg” by MediaPhoto.Org, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Rolls_of_adhesive_tape.jpg).

Product-category photographs on the landing page are representative only and are not presented as Motobond catalogue photography. Local resized copies are credited to their sources: “Двухсторонний скотч f001.jpg” by Ural-66, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) ([source](https://commons.wikimedia.org/wiki/File:%D0%94%D0%B2%D1%83%D1%85%D1%81%D1%82%D0%BE%D1%80%D0%BE%D0%BD%D0%BD%D0%B8%D0%B9_%D1%81%D0%BA%D0%BE%D1%82%D1%87_f001.jpg)); “Ryomentape.jpg” by 投稿者, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) ([source](https://commons.wikimedia.org/wiki/File:Ryomentape.jpg)); “DCM Masking Tape.jpg” by 運動会プロテイン, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) ([source](https://commons.wikimedia.org/wiki/File:DCM_Masking_Tape.jpg)); “Adhesive tapes clear.JPG” by BarberJP, public domain ([source](https://commons.wikimedia.org/wiki/File:Adhesive_tapes_clear.JPG)); “Electrical-tape black.jpg” by Jonas Bergsten, public domain ([source](https://commons.wikimedia.org/wiki/File:Electrical-tape_black.jpg)); and “Reflective tape on a parking lot gate.jpg” by Ser Amantio di Nicolao, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) ([source](https://commons.wikimedia.org/wiki/File:Reflective_tape_on_a_parking_lot_gate.jpg)). The existing local SVG remains available for the inventory UI.

The public enquiry form loads active products from MongoDB and stores validated submissions with a unique yearly `MB-ENQ-YYYY-NNNN` reference. Admin enquiry APIs support search, status/date filters, pagination, status counts, notes, follow-up scheduling, details, and spreadsheet-safe CSV export. After a successful save, Socket.IO emits `enquiry:new` and persists a deduplicated notification; status, notes, and follow-up changes emit enquiry updates. Event payloads omit customer contact details, and React Query refetches enquiry lists and counts on updates or reconnection. Enquiries are retained and closed by status rather than deleted.

Admin enquiry read/export/update endpoints are open only in development/test. In production, `requireAdmin` fails closed unless upstream authentication middleware sets `req.user` with role `admin`. This repository currently has no authentication provider; connect and verify one before enabling production admin workflows. Public `POST /api/enquiries` remains available.

## Inventory Rules

- Available inventory is limited to `AVAILABLE` rolls with a remaining length greater than zero.
- Cuts reject lengths greater than the roll's remaining length.
- Empty rolls become `EMPTY`.
- Fully damaged rolls become `DAMAGED`.
- Adjustments require a reason and cannot exceed the original roll length.
- Transactions are never deleted.
- Products and vendors are deactivated instead of deleted.
- The same business operations are available through employee and admin interfaces.

## Deployment

1. Set production environment variables for the API and client.
2. Restrict CORS to the production client URL.
3. Configure MongoDB backups and network access.
4. Run MongoDB as a replica set when using Change Streams or multi-document transactions. The built-in application event transport itself works with a standalone MongoDB deployment.
5. Run `npm run seed` only for development environments.
6. Run `npm --prefix client run build` and serve the `client/dist` output.
7. Run `npm --prefix server start` behind a production process manager or platform that supports WebSocket connections.
