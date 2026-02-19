# Travel Journal Server based on Node.js - Quick User Guide

This is a self-hosted Travel Journal app.

## Screenshots

Admin Login page:

![Login page](docs/images/AdminLogin.png)

Main Page:

![Trip map](docs/images/MainPage.png)

Admin Panel to add and modify trips:

![Admin panel](docs/images/AdminPage.png)

## Important Notes

- This project is made for fun / personal use.
- It is built on open-source technologies (for example: Node.js, Express, React, Leaflet, SQLite, Nginx, Certbot).
- Map data/tiles come from external providers (OpenStreetMap/CARTO) and are subject to their own usage/attribution terms.
- There is **no warranty** and **no liability** from the project owner/maintainer for data loss, downtime, security issues, misconfiguration, legal compliance, or any other damages.
- You are fully responsible for deployment, backups, security hardening, and production usage decisions.

You can:
- Create one user account (first time only)
- Log in to the admin panel
- Create trips
- Add stops to trips
- Reorder stops by drag-and-drop

---

## 1) Requirements

- Docker + Docker Compose installed
- Ports available:
  - `2289` (HTTP)
  - `2443` (HTTPS, production mode)

---

## 2) Start the Project

From the project folder:

### Local mode (recommended for testing)
```bash
./start.sh --local
```

This starts the app without SSL setup.

Open:
- `http://localhost:2289`

### Production mode (with SSL flow)
```bash
./start.sh --production
```

This starts containers and then runs SSL setup (`setup-ssl.sh`) automatically.

Before production mode, make sure `.env` has correct:
- `JWT_SECRET`
- `DOMAIN`
- `EMAIL`

---

## 3) First Login

1. Open the app URL.
2. On first access, create your account (signup page appears automatically).
3. After that, log in with your username/password.

---

## 4) Basic Usage

- Go to **Admin Panel**
- Create a **Trip**
- Add **Stops** using:
  - City/place search, or
  - Map pin picker
- Reorder stops by dragging stop rows in the admin trip list
- Open public trip view at:
  - `/trips`

---

## 5) Stop the Project

If started with local compose:
```bash
docker compose -f docker-compose.local.yml down
```

If started with production compose:
```bash
docker compose down
```

---

## 6) Useful Commands

View logs (local):
```bash
docker compose -f docker-compose.local.yml logs -f
```

View logs (production):
```bash
docker compose logs -f
```

---

## 7) Liability Disclaimer

By using this project, you agree that:
- it is provided **"as is"** with no guarantees;
- the owner/maintainer has no responsibility for any direct or indirect issues;
- you use it at your own risk.

