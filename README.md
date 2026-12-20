# Expense Splitter

A full-stack MERN web application for friends, roommates, and trip groups to track shared expenses, compute accurate integer-paise balances, and settle debts with a simplified payment plan.

> **Repository:** https://github.com/Aagambot/Expense_Splitter

---

## Features & Functionality

- **Authentication & Isolation**
  - Register (`POST /api/auth/register`) and log in (`POST /api/auth/login`) with bcrypt-hashed passwords and JWT Bearer tokens.
  - Protected routes reject missing/invalid tokens with `401`.
  - Logout clears the client token and redirects to `/login`.
- **Group Management**
  - Create groups and list only groups the authenticated user belongs to (`GET /api/groups`), including per-group net balance and overall **You owe / You are owed** dashboard summary.
  - Add existing registered users by email (`POST /api/groups/:id/members`), enforcing group membership (`403` for non-members, `404` if email not found, `409` if already a member).
- **Expense Tracking (Equal & Exact Splits)**
  - Record expenses with payer, integer-paise amount, participants, and `equal` or `exact` split types.
  - Payer and all participants must be group members; exact splits must be positive integers summing to the total (`400` otherwise).
  - Equal-split remainder (`amount % n`) is distributed as `+1 paisa` to the first `amount % n` participants so splits always sum exactly to the total.
  - List group expenses newest first, and edit/delete expenses (restricted to the expense creator, `403` otherwise).
- **Balances & Greedy Debt Simplification**
  - Computes each member's net balance (`totalPaid - totalOwed + settlementsPaid - settlementsReceived`), preserving the zero-sum invariant.
  - Generates a simplified list of payments (`O(n^2 log n)` greedy matching of largest debtor to largest creditor, at most `n - 1` transfers).
  - Records settlements (`POST /api/groups/:id/settlements`) restricted to the payer (`from`) or recipient (`to`), rejecting overpayments above `min(-net[from], net[to])` (`400`).
- **UI Polish (GSAP + Lenis)**
  - Smooth scroll via Lenis synced to GSAP's ticker and `ScrollTrigger`, entrance/stagger/scroll-reveal animations (`transform` and `opacity` only), `data-lenis-prevent` on modals, exact-ending balance count-ups, and `prefers-reduced-motion` support via `gsap.matchMedia()`.

---

## Technologies Used

- **Backend:** Node.js, Express.js, MongoDB, Mongoose, `bcryptjs`, `jsonwebtoken`, `express-validator`, `helmet`, `cors`, `dotenv`
- **Frontend:** React 18, Vite, React Router, Axios, Tailwind CSS, Lucide Icons, GSAP (`@gsap/react`), Lenis
- **Testing & Code Quality:** Jest, Supertest, `mongodb-memory-server`, ESLint, Prettier

---

## Architecture

```text
expense-splitter/
├── client/
│   └── src/
│       ├── components/   # Navbar, SmoothScroll, BalanceAmount, Modals, ProtectedRoute
│       ├── context/      # AuthContext, ToastContext
│       ├── pages/        # LoginPage, RegisterPage, DashboardPage, GroupDetailPage
│       ├── services/     # Axios instance with Bearer & 401 interceptors
│       └── utils/        # Integer paise/INR helpers, GSAP setup, modal animation hook
├── server/
│   ├── src/
│   │   ├── config/       # Env config and Mongoose DB connection
│   │   ├── controllers/  # Auth, Group, Expense, Settlement handlers
│   │   ├── middleware/   # JWT auth, express-validator mapper, central error handler
│   │   ├── models/       # User, Group, Expense, Settlement schemas & indexes
│   │   ├── routes/       # Express route definitions under /api
│   │   ├── services/     # Pure settlement & split logic (unit-testable without DB)
│   │   └── utils/        # AppError, asyncHandler
│   └── tests/
│       ├── unit/         # Pure settlement algorithm & split tests
│       └── integration/  # Supertest + mongodb-memory-server API tests
└── README.md
```

### API Endpoints (`/api`)

| Method | Endpoint | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Health check | `200` | — |
| `POST` | `/api/auth/register` | Create user account | `201` | `400`, `409` |
| `POST` | `/api/auth/login` | Authenticate & get JWT | `200` | `400`, `401` |
| `GET` | `/api/auth/me` | Get authenticated user | `200` | `401` |
| `POST` | `/api/groups` | Create a group | `201` | `400`, `401` |
| `GET` | `/api/groups` | List my groups & dashboard summary | `200` | `401` |
| `GET` | `/api/groups/:id` | Get group details | `200` | `400`, `403`, `404` |
| `POST` | `/api/groups/:id/members` | Add registered member by email | `200` | `400`, `403`, `404`, `409` |
| `POST` | `/api/groups/:id/expenses` | Add expense (`equal` or `exact`) | `201` | `400`, `403`, `404` |
| `GET` | `/api/groups/:id/expenses` | List group expenses (newest first) | `200` | `400`, `403`, `404` |
| `PUT` | `/api/expenses/:id` | Edit expense (creator only) | `200` | `400`, `403`, `404` |
| `DELETE` | `/api/expenses/:id` | Delete expense (creator only) | `204` | `400`, `403`, `404` |
| `GET` | `/api/groups/:id/balances` | Net balances, simplified plan & settlements | `200` | `400`, `403`, `404` |
| `POST` | `/api/groups/:id/settlements` | Record settlement (`from`/`to` only) | `201` | `400`, `403`, `404` |

---

## Setup & Installation

### Prerequisites

- Node.js (v18+ recommended; verified on v24.22.0)
- MongoDB Community Server running locally on port `27017` (or a MongoDB Atlas connection string)

### 1. Configure & Install Server

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env` with your MongoDB URI and JWT secret:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/expense-splitter
JWT_SECRET=replace-with-a-strong-secret-key
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
```

### 2. Configure & Install Client

```bash
cd ../client
npm install
cp .env.example .env
```

---

## Run Instructions

### Start the Backend API

```bash
cd server
npm run dev
```

The API listens on `http://localhost:5000` (health check at `http://localhost:5000/api/health`).

### Start the Frontend Client

```bash
cd client
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:5000`.

### Run Automated Tests & Linting

```bash
# Server unit + Supertest integration tests (uses mongodb-memory-server)
cd server
npm test
npm run lint

# Client lint + production build
cd ../client
npm run lint
npm run build
```

---

## Screenshots / Demo

> `[TODO: Add 2–3 screenshots (Dashboard, Group Detail Expenses/Balances, Settle Up modal) or a short demo video link before submission]`

---

## AI Development Experience (Code0)

Using Code0 alongside this build made navigating and planning the codebase noticeably faster:

- **Schema & field-type clarity:** Code0 helped map out the exact MongoDB/Mongoose schemas (`User`, `Group`, `Expense`, `Settlement`) and verify field types and constraints early—especially keeping amounts as integer paise and storing computed `splits` directly on `Expense`.
- **Tracing read/write API access:** Inspecting endpoints through Code0 clarified which routes perform read-only queries (`GET /groups`, `GET /groups/:id/balances`) versus state mutations (`POST`/`PUT`/`DELETE`), making it straightforward to enforce group-membership (`403`) and creator-only authorization boundaries.
- **Graph & Functions modes for API integration:** Exploring the repository in Code0's **Graph** and **Functions** views let me trace how request flows connect from Express routes through controllers, `settlementService`, and Mongoose models.
- **Planning authentication without hunting through files:** When wiring JWT authentication into the API, checking `server/src/app.js` in the **Functions** dependency graph immediately showed every router module mounted on it (`authRoutes`, `groupRoutes`, `expenseRoutes`, `settlementRoutes`). That gave me a clear map of where `authenticate` belonged without needing to scroll through every file one by one.

### Documented AI-Assisted Tasks (5)

1. **Scaffold Express API & Mongoose Models**
   - *Task:* Generate the layered `server/src/` layout (`User`, `Group`, `Expense`, `Settlement` schemas and indexes).
   - *Independent Verification:* Checked schema field types, unique lowercase `email` index on `User`, compound `{ group, createdAt: -1 }` indexes, and integer-paise validators against PRD Section 7.
   - *Outcome:* Clean separation between routes, controllers, models, and pure services.
2. **Validation Middleware & Central Error Handler**
   - *Task:* Build `express-validator` request validation and centralized error mapping (`{ message, errors? }`).
   - *Independent Verification:* Exercised invalid ObjectIds (`400`), bad credentials (`401`), unauthorized group/expense access (`403`), missing users/groups (`404`), and duplicate emails (`409`) via Supertest.
   - *Outcome:* Consistent API error responses handled uniformly by the React Axios layer.
3. **Pure Settlement & Split Service (`settlementService.js`)**
   - *Task:* Implement integer-paise equal/exact splitting, net balance calculation, greedy debt simplification, and FR-20 overpayment validation.
   - *Independent Verification:* Hand-computed the PRD Section 6 worked example (`A` pays `900`, `B` pays `300` -> `C` pays `A` `400`, `B` pays `A` `100`) and verified `1000 / 3 -> 334, 333, 333` and zero-sum invariants in Jest unit tests.
   - *Outcome:* 100% deterministic, floating-point-free arithmetic tested without database overhead.
4. **Supertest + `mongodb-memory-server` Integration Suite**
   - *Task:* Write end-to-end API tests covering auth, group isolation, creator-only edit/delete, split validation, and full settlement to zero.
   - *Independent Verification:* Verified assertions fail on tampered splits/permissions and pass cleanly (`2` suites, `12` tests) against in-memory MongoDB.
   - *Outcome:* Reliable regression safety net before UI work and P1 animation polish.
5. **GSAP + Lenis Smooth Scroll & Motion Accessibility**
   - *Task:* Integrate Lenis smooth scroll with GSAP `ScrollTrigger` on a shared ticker, modal open/close transitions, and balance count-up animations.
   - *Independent Verification:* Verified `gsap.ticker.lagSmoothing(0)` with unmount cleanup, `data-lenis-prevent` on modals, `ScrollTrigger.refresh()` after API renders, and exact final paise values in `BalanceAmount` with `gsap.matchMedia()` for reduced motion.
   - *Outcome:* Smooth visual polish layered cleanly without altering P0 API or arithmetic behavior.

---

## Known Limitations

- Members can only be added if already registered (no email invitations).
- Supports only `equal` and `exact` splits (no percentage or share-based splits).
- Single currency (`INR`, stored as integer paise).
- JWT is stored client-side in `localStorage`, which is simpler than `httpOnly` cookies but exposed to XSS.
- Greedy settlement produces at most `n - 1` transfers but is not guaranteed to find the NP-hard absolute minimum number of transfers.
- No pagination on expense lists, and no password reset flow.
- Group deletion (FR-9) and payer filtering (FR-16) were kept out of the initial milestone per scope prioritization.
