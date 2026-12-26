# Nashwa

A shop for handmade things from Bangladesh, with courses and gatherings, in English and Bangla.

React and Vite in front, Express behind, SQLite or PostgreSQL below.

![The shop](docs/shop.png)

## Try it

Needs Node.js 22.13 or newer.

```bash
npm install
npm run demo
```

Open <http://localhost:5000>. The demo has a sample catalogue and two accounts, `demo@nashwa.test` and `admin@nashwa.test`, both with the password `nashwa-demo`.

To work on it, use `npm run dev` and open <http://localhost:5173>.

## What it does

**For customers**

- Search, categories, workshops, saved pieces, addresses that can be shared
- Order with or without an account. A guest finds the order again with its number and mobile number
- Cash on delivery, bKash and Nagad with a transaction ID, cards through SSLCommerz
- Follow, cancel and print an order
- Reviews only by people who received the piece
- Seats in courses and gatherings, with a waiting list and a calendar file
- Account with address, points, password change, sign-out of other devices, and deletion

**For the shop team** (`/?page=admin`)

- What has to be done today, sales of the last 30 days, best sellers, low stock
- Orders step by step: check the payment, confirm, pack, send, deliver, cancel, pay back
- Products with picture upload, workshops, courses, gatherings, discount codes
- Questions, reviews, bookings, and lists as CSV

## Make somebody an admin

The person makes an account on the page first. Then:

```bash
npm run admin -- somebody@example.com            # add
npm run admin -- somebody@example.com --remove   # take away
```

## Put it online

All settings are explained in [`.env.example`](.env.example).

- **Own server:** `npm install`, `npm run build`, `NODE_ENV=production npm start` behind a proxy with https. Set `TRUST_PROXY=1` and `SITE_URL`.
- **Vercel:** set `DATABASE_URL` to a PostgreSQL database first. Without it the server does not start, because Vercel keeps no files.

The tables are made at the start.

### Coming from version 1

Make a backup of the database, then set `DATABASE_URL` and start the server. Tables, orders and accounts stay. Prices change from dollars to taka (120 for one), and every product that was in stock gets 10 pieces: please correct them in the admin pages. Old reviews are hidden, because nobody knows who wrote them.

Replace the Supabase keys that version 1 used, before the new version goes online. The new version needs only the public one.

## How it is kept safe

- Prices, discounts, delivery and stock are worked out on the server, in one transaction for each order
- An order opens only for its account or with its secret key
- A payment counts only after SSLCommerz, or somebody from the team, has confirmed it
- Row level security is on for all tables and there are no policies, so the public Supabase key reads nothing
- Session cookies cannot be read by scripts, passwords are stored with bcrypt, tries are limited

The limits for tries are kept in memory. With several servers, each one counts for itself.

## Tests

```bash
npm test        # SQLite
npm run lint

docker run -d --rm --name nashwa_test -e POSTGRES_PASSWORD=test -p 127.0.0.1:55433:5432 postgres:16-alpine
TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:55433/postgres node --test --test-concurrency=1 tests/*.test.js
```

The second run empties the database it is given, and also tests the upgrade from version 1.
