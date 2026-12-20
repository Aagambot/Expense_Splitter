# Expense Splitter – Product Requirements Document

**Author:** Aagam Mehta  |  **Stack:** MongoDB, Express.js, React.js, Node.js  |  **Purpose:** Frigga Cloud Labs MERN assessment (72-hour build)

## 1. Overview

**Problem.** Friends and roommates share costs (rent, groceries, trips), and tracking who paid and who owes whom in chats or notes causes errors and disputes.

**Solution.** A web app where users create groups, record shared expenses, and see exactly who owes whom, with a minimal list of payments that settles everyone.

**Why this project.** It covers every assessment requirement (auth, CRUD, validation, error handling, relational data modeling in MongoDB, testing) and adds a real algorithm (debt settlement) that can be explained independently, which the rubric rewards.

## 2. Goals and Non-Goals

**Goals** (each is achievable in 72 hours and maps to the rubric)

- Secure registration and login, so each user sees only their own groups.
- Group and expense management with equal and exact-amount splits, which covers most real cases.
- Accurate balances and a simplified settlement plan, which is the core value.
- Recording of settlement payments, so balances reach zero.
- Tested API and clear documentation, which carries the testing and documentation scores.

**Non-Goals** (excluded to protect the deadline)

- Real payment gateways, since they add compliance and integration risk with no assessment value.
- Multi-currency and exchange rates, since they multiply edge cases.
- Email invites, push notifications and receipt uploads, since they are peripheral to the core workflow.
- Percentage and share-based splits, kept as a future extension.

## 3. Target Users

| Persona | Need | Reason it matters |
| --- | --- | --- |
| Roommate | Split rent, groceries and utilities monthly | Recurring, high-frequency use |
| Trip organizer | Track one person paying for many | Produces uneven balances that need settlement logic |
| Group member | See own balance quickly | Defines the dashboard’s primary view |

## 4. Core User Workflows

1. **Onboard:** register, log in, land on the dashboard (needed so data is tied to a user).
2. **Create group:** name the group and add members by the email of registered users (email lookup avoids building an invite system).
3. **Add expense:** choose payer, amount, description, participants and split type; the app computes each share.
4. **View balances:** see per-member net balance and the list of “who pays whom”.
5. **Settle up:** record a payment between two members; balances update.
6. **Maintain data:** edit or delete an expense (only by its creator) when mistakes happen.

## 5. Functional Requirements

Priority: **P0** = required for the submission, **P1** = add if time remains.

### 5.1 Authentication

| ID | Requirement | Priority | Reason |
| --- | --- | --- | --- |
| FR-1 | Register with name, email, password | P0 | Identifies users |
| FR-2 | Login returns a JWT; passwords hashed with bcrypt | P0 | Plain-text passwords are an unacceptable security defect |
| FR-3 | Protected routes reject missing or invalid tokens with 401 | P0 | Enforces data isolation |
| FR-4 | Logout clears the client token | P0 | Completes the session lifecycle |

### 5.2 Groups

| ID | Requirement | Priority | Reason |
| --- | --- | --- | --- |
| FR-5 | Create a group with a name | P0 | Container for all expenses |
| FR-6 | Add a member by registered email | P0 | Members must exist to be payers or participants |
| FR-7 | List only groups the user belongs to | P0 | Privacy |
| FR-8 | Only members can view or modify a group (403 otherwise) | P0 | Authorization, distinct from authentication |
| FR-9 | Delete a group (creator only) | P1 | Cleanup, not core to the workflow |

### 5.3 Expenses

| ID | Requirement | Priority | Reason |
| --- | --- | --- | --- |
| FR-10 | Create expense: description, amount, payer, participants, split type (equal or exact) | P0 | Core feature |
| FR-11 | Equal split divides the amount evenly among participants | P0 | Most common case |
| FR-12 | Exact split requires share amounts to sum to the total | P0 | Prevents inconsistent data that would corrupt balances |
| FR-13 | Payer and all participants must be group members | P0 | Prevents balances for outsiders |
| FR-14 | Edit and delete an expense (creator only) | P0 | Users make mistakes; CRUD completeness |
| FR-15 | List a group’s expenses, newest first | P0 | Audit trail users can verify |
| FR-16 | Filter expenses by payer | P1 | Convenience |

### 5.4 Balances and Settlement

| ID | Requirement | Priority | Reason |
| --- | --- | --- | --- |
| FR-17 | Compute each member’s net balance (paid minus owed, adjusted by settlements) | P0 | Foundation of the whole product |
| FR-18 | Generate a simplified list of payments that clears all balances | P0 | Core value; fewer transfers means less friction |
| FR-19 | Record a settlement (from, to, amount) and reflect it in balances | P0 | Without it balances never return to zero |
| FR-20 | Reject settlement amounts above what is owed | P1 | Prevents accidental overpayment |

## 6. Settlement Algorithm

**Money representation.** Store all amounts as integers in paise (₹1 = 100 paise). Reason: floating-point arithmetic produces errors such as 0.1 + 0.2 ≠ 0.3, which would make balances fail to sum to zero.

**Equal split remainder.** If an amount does not divide evenly (e.g. 1000 paise among 3), each participant gets floor(amount / n) and the first (amount mod n) participants get one extra paisa. Reason: shares always sum exactly to the total.

**Net balance.** For each member: `net = total paid − total owed (+ settlements paid − settlements received)`. Positive means the member is owed money; negative means the member owes. The sum of all nets must equal 0, and this is asserted in tests.

**Simplification (greedy).**

1. Split members into creditors (net > 0) and debtors (net < 0).
2. Sort each list by absolute amount, descending.
3. Match the largest debtor with the largest creditor; transfer `min(debt, credit)`.
4. Reduce both; remove anyone at zero; repeat until empty.

Reason for greedy: it yields at most n−1 transfers and runs in O(n log n). The true minimum is NP-hard in general, and greedy is sufficient for group sizes this app targets.

**Worked example.** A pays 900 for A, B, C (300 each); B pays 300 for A, B, C (100 each). Nets: A = 900−400 = +500, B = 300−400 = −100... recomputed as B paid 300, owes 300+100 = 400 → −100; C paid 0, owes 400 → −400. Sum: +500 −100 −400 = 0. Result: C pays A 400, B pays A 100.

## 7. Data Model (MongoDB / Mongoose)

**User**

- `name` (String, required), `email` (String, required, unique, lowercase), `passwordHash` (String, required), `createdAt`.
- Reason for unique email index: login and member lookup depend on it.

**Group**

- `name` (String, required), `createdBy` (ref User), `members` (\[ref User\]), `createdAt`.
- Reason for members on the group: membership checks are done on every request.

**Expense**

- `group` (ref Group, indexed), `description` (String), `amount` (Number, integer paise, > 0), `paidBy` (ref User), `splitType` (`equal` | `exact`), `splits` (\[{ user, amount }\]), `createdBy` (ref User), `createdAt`.
- Reason for storing computed `splits`: balances stay reproducible even if split rules change later.
- Reason for indexing `group`: every list and balance query filters by it.

**Settlement**

- `group` (ref Group, indexed), `from` (ref User), `to` (ref User), `amount` (integer paise, > 0), `createdAt`.
- Reason for a separate collection: settlements are payments, not expenses, and keeping them distinct keeps the history clear.

## 8. API Specification

Base path `/api`. All routes except register and login require `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | Create account | 201 | 400 validation, 409 duplicate email |
| POST | `/auth/login` | Get JWT | 200 | 400, 401 bad credentials |
| GET | `/auth/me` | Current user | 200 | 401 |
| POST | `/groups` | Create group | 201 | 400, 401 |
| GET | `/groups` | List my groups | 200 | 401 |
| GET | `/groups/:id` | Group details | 200 | 403, 404 |
| POST | `/groups/:id/members` | Add member by email | 200 | 400, 403, 404 user not found, 409 already member |
| POST | `/groups/:id/expenses` | Add expense | 201 | 400, 403 |
| GET | `/groups/:id/expenses` | List expenses | 200 | 403, 404 |
| PUT | `/expenses/:id` | Edit expense | 200 | 400, 403, 404 |
| DELETE | `/expenses/:id` | Delete expense | 204 | 403, 404 |
| GET | `/groups/:id/balances` | Net balances and simplified payments | 200 | 403, 404 |
| POST | `/groups/:id/settlements` | Record settlement | 201 | 400, 403 |

**Response conventions.** Success returns JSON data; errors return `{ "message": string, "errors"?: [] }` with the matching status code. Reason: one consistent shape lets the frontend handle all failures in one place.

## 9. Validation and Error Handling

- Validate inputs with `express-validator` or Joi at the route layer. Reason: bad data is rejected before it reaches the database.
- Rules: valid email format; password at least 8 characters; amount a positive integer; non-empty participants; exact splits sum to total; valid ObjectIds.
- Central error-handling middleware maps errors to status codes (validation 400, auth 401, permission 403, missing 404, duplicate 409, other 500). Reason: avoids repeated try/catch logic and prevents stack traces leaking to clients.
- Frontend shows field-level messages for 400 and a generic toast for 500. Reason: users need to know what to fix.

## 10. Frontend Requirements

| Page | Contents | Reason |
| --- | --- | --- |
| Login / Register | Forms with inline validation | Entry point |
| Dashboard | Group list, create-group button, overall “you owe / you are owed” summary | Fast orientation |
| Group Detail | Tabs: Expenses, Balances, Members | Keeps all group actions in one place |
| Add/Edit Expense modal | Payer, amount, participants, split type, live share preview | Preview prevents entry mistakes |
| Settle Up modal | Pre-filled from the suggested payments | Reduces typing and errors |

**Technical choices**

- React with Vite, React Router, Axios with an interceptor attaching the token and redirecting to login on 401.
- Auth state in React Context. Reason: sufficient for this size, avoids adding Redux.
- Loading, empty and error states on every data view. Reason: the app must be “easy to use” per the brief.
- Convert paise to rupees only at the display layer. Reason: keeps arithmetic integer-only.
- **Animation and smooth scroll (P1, built only after all P0 features are tested):** GSAP with the `useGSAP` hook from `@gsap/react` for animation, and Lenis for smooth scroll. Reason: they add polish without touching the API or data layer, and the order protects the scored items (functionality and testing, code quality).
- Lenis and GSAP ScrollTrigger share GSAP’s ticker (`lenis.on('scroll', ScrollTrigger.update)`, `gsap.ticker.add`, `gsap.ticker.lagSmoothing(0)`), set up once in a `SmoothScroll` wrapper with cleanup. Reason: one animation loop keeps scroll-triggered animations aligned with the smoothed scroll, and cleanup stops duplicate loops during hot reload and StrictMode.
- Animations: entrance on the login and register cards, staggered group cards on the dashboard, scroll reveal of expense and payment lists, modal open and close, and a balance count-up that ends exactly on the stored amount. Reason: each gives feedback on a real action, and the count-up must never show a wrong final figure.
- Add `data-lenis-prevent` to modals and inner scrollable lists. Reason: otherwise Lenis captures the wheel and the inner content cannot scroll.
- Call `ScrollTrigger.refresh()` after API data renders. Reason: list height changes after loading, and earlier trigger positions would be wrong.
- Animate only `transform` and `opacity`, and wrap animations in `gsap.matchMedia()` for `prefers-reduced-motion: no-preference` (Lenis honors reduced motion by default). Reason: smooth performance and accessibility.

## 11. Architecture and Project Structure

```
expense-splitter/
├── client/
│   └── src/ (pages, components, context, services, utils)
├── server/
│   ├── src/
│   │   ├── config/        # db connection, env
│   │   ├── models/        # User, Group, Expense, Settlement
│   │   ├── routes/        # route definitions
│   │   ├── controllers/   # request handling
│   │   ├── services/      # balance and settlement logic
│   │   ├── middleware/    # auth, validation, error handler
│   │   └── app.js
│   └── tests/
└── README.md
```

Reason for a `services/` layer: the settlement algorithm is pure logic, so isolating it makes it unit-testable without a database and easy to explain.

**Security basics.** bcrypt hashing, JWT with expiry, secrets in `.env` (with `.env.example` committed), CORS restricted to the client origin, and `helmet` for headers. Reason: expected professional baseline.

## 12. Testing Plan

| Level | What | Tool | Reason |
| --- | --- | --- | --- |
| Unit | Equal-split remainder, net balance sum = 0, greedy settlement | Jest | The algorithm is the highest-risk logic |
| API integration | Register/login, protected routes, group and expense CRUD, validation failures, balances | Jest + Supertest + in-memory MongoDB | Validates responses and database operations as required |
| Manual | Full flow in the browser, including error paths | Browser, Postman | Catches UI issues automated tests miss |

**Key test cases**

- Exact split not summing to total returns 400.
- Non-member accessing a group returns 403.
- Duplicate email registration returns 409.
- After a full settlement, all balances are 0.
- 1000 paise split among 3 gives 334 + 333 + 333.

## 13. Code0 Usage Plan

The brief requires documenting 3–5 uses. Planned activities, each logged with prompt, what was verified independently, and outcome:

1. **Scaffold the Express API and Mongoose models.** Verify schema fields and indexes against this PRD.
2. **Generate validation middleware and the central error handler.** Verify by sending invalid payloads and checking status codes.
3. **Implement the settlement service.** Verify by hand-computing the worked example in section 6 and matching test output.
4. **Write Supertest integration tests.** Verify that tests fail when logic is deliberately broken.
5. **Debug and refactor** a real defect (for example a rounding or authorization bug). Verify the fix with a regression test.
6. **Integrate GSAP and Lenis** (P1, done last). Verify scroll and ScrollTrigger positions after data loads, modal and inner-list scrolling with `data-lenis-prevent`, and reduced-motion behavior. The brief allows 3–5 documented uses, so document the five strongest in the README.

Reason for logging as work happens: the evaluation scores AI tool usage (15%) and independent understanding (5%), and contemporaneous notes are accurate.

## 14. Non-Functional Requirements

| Area | Requirement | Reason |
| --- | --- | --- |
| Performance | API responses under 500 ms for groups of up to 20 members and 500 expenses | Keeps the UI responsive |
| Security | Hashed passwords, JWT expiry, per-group authorization | Protects user data |
| Maintainability | Layered structure, consistent naming, ESLint and Prettier | 20% of rubric is code quality |
| Usability | Responsive layout, clear errors | “Easy to use” requirement |
| Reproducibility | One-command setup per package, `.env.example` | Reviewers must be able to run it |

## 15. Known Limitations (to document in README)

- Members can only be added if already registered (no email invites).
- Only equal and exact splits; no percentage or share splits.
- Single currency (INR).
- Token stored client-side, which is simpler than httpOnly cookies but exposed to XSS.
- Greedy settlement is not guaranteed to be the absolute minimum number of transfers.
- No pagination on expense lists, and no password reset.

Reason for listing them: the brief explicitly asks for known limitations.

## 16. 72-Hour Delivery Plan

| Window | Deliverable | Reason for ordering |
| --- | --- | --- |
| Hours 0–8 | Repo, project setup, models, auth with tests | Everything else depends on auth |
| Hours 8–24 | Groups and expense APIs with validation | Core data flow |
| Hours 24–36 | Balance and settlement service with unit tests | Highest-risk logic, done while time is plentiful |
| Hours 36–56 | React pages, API integration, states | Needs stable APIs |
| Hours 56–66 | Integration tests, bug fixing, manual testing | Reserved buffer for defects |
| Hours 66–72 | README, screenshots or demo video, final check, submit | Documentation is 10% of score and often rushed |

## 17. Submission Checklist (maps to the README requirements)

- [ ] Project name and description
- [ ] Features and functionality
- [ ] Technologies used
- [ ] Architecture diagram or description
- [ ] Setup and installation steps
- [ ] Run instructions (client and server)
- [ ] Screenshots or short demo
- [ ] AI development experience with Code0
- [ ] 3–5 specific Code0 tasks with verification and outcome
- [ ] Known limitations
- [ ] Public GitHub link emailed within 72 hours

## 18. Risks and Mitigations

| Risk | Mitigation | Reason |
| --- | --- | --- |
| Rounding errors in splits | Integer paise and remainder distribution | Prevents balances that do not sum to zero |
| Scope creep | Only P0 items until all are complete | Deadline is fixed |
| Unexplainable AI-generated code | Read and test every generated block before committing | Brief states unexplained code will not count |
| Late documentation | Log Code0 usage and take screenshots during development | Avoids inaccurate reconstruction |

## 19. Acceptance Criteria

The project is complete when:

1. A new user can register, create a group, add a member, add expenses and see correct balances.
2. Recording the suggested settlements brings every balance to zero.
3. All validation and authorization failures return the documented status codes.
4. Automated tests pass, covering the cases in section 12.
5. The README contains every item in section 17 and the repository is public.
