# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Keep route components responsible for rendering only. Use the shared API client for `/api` requests and show accessible loading, empty, and error states without moving business or persistence logic into the UI.
- Frontend implementation plan: Extend the shared capability card to load route data through the API client and render accessible loading, empty, error, and result states; keep endpoint and item presentation in each route component.
- Logic tier decision: Keep HTTP handling in Express routes and validation/business rules in the backend service layer. Return deliberate 4xx responses for invalid or unknown resources; do not expose database cast errors as 500 responses.
- Data tier decision: Enforce required fields, references, and useful defaults in the Mongoose models. Keep seed data repeatable and non-destructive so existing unrelated records are preserved.
- Activity tracking approach: Validate the request shape, ObjectId syntax, and existence of the referenced user and team before creating an activity. Compute points on the server, set the occurrence time there, and persist the user, team, type, minutes, points, and timestamp together.
- Team management approach: Require a non-empty name, preserve the submitted name and mascot, and default members to an empty array. Validate member references before saving a team.
- Leaderboard approach: Aggregate activity points by team, sort by total points descending, and return each team's name, total, and 1-based rank.
- Workout suggestions approach: Find the requested user by email, use their fitness goal and recent activity to prioritize matching workouts, and include a reason for the recommendation. Return a deliberate 4xx response when no user matches.

## Test plan

Run the focused checks in tier order, then run both builds:

- Data-tier tests: `npm run test:data --prefix octofit-tracker/backend` — checks model validation and repeatable, non-destructive seeding. Failures point to missing schema constraints/defaults or seed behavior.
- API tests: `npm run test:api --prefix octofit-tracker/backend` — checks request validation, response status and shape, activity persistence, leaderboard totals/order/ranks, and user-specific suggestions. Failures indicate a route/service contract or data-handling defect.
- Frontend tests: `npm test --prefix octofit-tracker/frontend` — checks API-driven content, the user-specific suggestions request, and accessible loading, empty, and error states. Failures indicate a presentation or API-client integration defect.
- Backend build: `npm run build --prefix octofit-tracker/backend` — checks TypeScript compilation. Failures indicate backend type or compile errors not necessarily exercised by the tests.
- Frontend build: `npm run build --prefix octofit-tracker/frontend` — checks TypeScript compilation and the Vite production bundle. Failures indicate frontend type, compile, or bundling errors.
