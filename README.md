# Capstone Defense Scheduling System

A web-based Node.js and Express application for coordinating capstone defense schedules with PostgreSQL.

## Roles

- **Coordinator:** manages panelists, student groups, rooms, defense schedules, conflicts, and publishing.
- **Panelist:** submits and updates availability, reviews assigned published defenses, and prints a personal schedule.
- **Student Group:** views the published defense schedule assigned to its representative account.

## Prerequisites

- Node.js 18 or newer
- PostgreSQL 17 or compatible
- A modern browser

## Local Setup

1. Install backend dependencies:
   ```powershell
   cd backend
   npm install
   ```
2. Create the PostgreSQL database and schema:
   ```powershell
   createdb.exe -h localhost -U postgres capstone_scheduling
   psql.exe -h localhost -U postgres -d capstone_scheduling -f database.sql
   ```
3. Copy `.env.example` to `.env` and set the database and JWT values.
4. Start the frontend:
   ```powershell
   cd frontend
   python -m http.server 5500
   ```
5. Start the backend:
   ```powershell
   cd backend
   npm start
   ```

Open `http://localhost:5500/login.html`.

## Demo Accounts

- Coordinator: `coordinator@capstone.local` / `Coordinator123!`
- Panelist: `panelist@capstone.local` / `Panelist123!`
- Student group: `alex.santos@student.local` / `Student123!`

## Tests

```powershell
cd backend
npm test
```

## Deploy to Render

1. Push this repository to GitHub.
2. In Render, choose **New > Blueprint** and select the repository.
3. Render will create the web service and PostgreSQL database from `render.yaml`.
4. After deployment, open the generated `*.onrender.com` URL.

The web service initializes the database schema on startup and serves both the frontend and `/api` from the same URL. Demo account passwords are documented above.

## Deploy to Railway

1. Push this repository to GitHub.
2. In Railway, create a new project and choose **Deploy from GitHub repo**.
3. Add a **PostgreSQL** service to the project.
4. In the web service variables, add `DATABASE_URL=${{Postgres.DATABASE_URL}}`.
5. Add `JWT_SECRET` with a long random value and set `JWT_EXPIRES_IN=8h`.
6. Deploy the project and open the generated Railway domain.

Railway uses the root `Dockerfile` and `railway.json`. The container serves the frontend and API from the same domain, and the server initializes the database schema on startup.

## API Areas

- Authentication: `/api/auth`
- Panelists: `/api/panelists`
- Availability: `/api/availability`
- Student groups: `/api/groups`
- Rooms: `/api/rooms`
- Defense schedules: `/api/schedules`

All protected routes require `Authorization: Bearer <token>`. Coordinator endpoints are role-protected; panelists and student accounts are restricted to their own data.
