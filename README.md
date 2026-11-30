# Back End Institute

REST API for managing an educational institute: users and roles, students, parents, teachers, secretaries, class sections, invoices and payments, plus an archive of removed records.

> **Status:** work in progress. See the [Roadmap](#roadmap).

## Tech stack

- Node.js (ES modules) + Express 5
- MongoDB + Mongoose
- JWT authentication, bcryptjs for password hashing
- Layered structure: routers -> controllers -> services -> models

## Roles and permissions

| Role | Access |
|------|--------|
| **admin** | Dashboard stats, users, secretaries, teachers, archive, read-only access to sections |
| **secretary** | Students, parents, invoices, payments, class sections (read + write) |
| teacher / student / parent | Defined in the data model, no dedicated endpoints yet |

## Getting started

```bash
git clone <repo-url>
cd <repo-folder>
npm install
cp .env.example .env     # then fill in your own values
npm run seed             # optional: creates the first admin (see seedAdmin.js)
npm run dev              # development (nodemon)
npm start                # production
```

### Environment variables

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default 3000) |
| `DB_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random secret used to sign tokens |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |

## API overview

| Prefix | Description | Allowed roles |
|--------|-------------|---------------|
| `POST /auth/login` | Login | public |
| `GET /auth/me`, `PATCH /auth/change-password` | Current user | any logged-in user |
| `/users` | List users | admin |
| `/admin/stats` | Dashboard statistics | admin |
| `/secretaries`, `/teachers` | CRUD + terminate | admin |
| `/archive` | Archived records | admin |
| `/students`, `/parents` | CRUD + soft delete | secretary |
| `/invoices`, `/payments` | Create/list + soft delete | secretary |
| `/sections` | Class sections, add/remove students and teachers | admin (read), secretary (read/write) |

Send the token as `Authorization: Bearer <token>`.

## Project structure

```
config/        database connection
controllers/   request handling
services/      business logic
models/        Mongoose schemas
routers/       route definitions
middlewares/   auth, roles, error handling
seedAdmin.js   creates the first admin user
```

## Roadmap

- [x] Authentication and role-based authorization
- [x] Students, parents, teachers, secretaries management
- [x] Class sections (students and teachers assignment)
- [x] Invoices and payments with soft delete
- [x] Archive of removed records
- [x] Centralized error handling
- [ ] Evaluations (model exists, no endpoints yet)
- [ ] Endpoints for teacher, student and parent roles
- [ ] Payments: get-by-id and update
- [ ] Input validation layer
- [ ] API documentation (Swagger / Postman collection)
- [ ] Tests

## License

ISC
