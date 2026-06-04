# Retail Insight Engine

## Overview

Retail Insight Engine is an AI-powered retail analytics platform designed to transform raw in-store activity into actionable business intelligence.

The platform ingests retail camera events, visitor movements, queue activity, and POS transactions to generate insights related to:

* Visitor analytics
* Conversion tracking
* Zone engagement
* Queue performance
* Customer behavior
* Store productivity
* Operational insights

The solution combines event processing, session generation, transaction correlation, and interactive dashboard visualization to provide a complete store intelligence platform.

---

## Key Features

### Visitor Analytics

* Visitor tracking
* Entry and exit monitoring
* Dwell time analysis
* Returning visitor detection
* Demographic analysis
* Session generation

### Zone Intelligence

* Zone-level visitor analytics
* Engagement measurement
* Heatmap generation
* Revenue zone identification
* Productivity scoring

### Queue Analytics

* Billing queue monitoring
* Queue abandonment tracking
* Wait time analysis
* Queue performance metrics

### Conversion Tracking

* POS transaction ingestion
* Visitor-to-purchase correlation
* Conversion rate calculation
* Revenue attribution

### Operational Monitoring

* Camera monitoring
* Pipeline execution tracking
* Event processing statistics
* Store performance metrics

### Interactive Dashboard

* Real-time analytics
* Funnel visualization
* Heatmaps
* Queue monitoring
* Visitor analytics
* Business insights

---

## Architecture

```text
Retail Cameras
       │
       ▼
Event Detection Pipeline
       │
       ▼
Event Processing Layer
       │
       ▼
PostgreSQL Database
       │
       ├─────────────► Session Generation
       │
       ├─────────────► POS Correlation
       │
       └─────────────► Analytics Engine
                              │
                              ▼
                       React Dashboard
```

---

## Tech Stack

### Frontend

* React
* TypeScript
* Vite
* Tailwind CSS

### Backend

* Node.js
* Express.js
* TypeScript

### Database

* PostgreSQL
* Drizzle ORM

### Analytics

* Event Processing
* Session Generation
* Visitor Analytics
* POS Correlation

---

## Repository Structure

```text
Retail-Insight-Engine
│
├── artifacts
│   ├── api-server
│   │   └── Backend API
│   │
│   ├── dashboard
│   │   └── Frontend Dashboard
│   │
│   └── mockup-sandbox
│
├── lib
│   ├── db
│   ├── api-zod
│   └── api-client-react
│
├── scripts
│
├── pipeline
│
└── attached_assets
```

---

## Prerequisites

Install:

* Node.js 20+
* pnpm
* PostgreSQL 15+

Verify installation:

```bash
node -v
pnpm -v
psql --version
```

---

## Installation

Clone repository:

```bash
git clone https://github.com/vikasgowda222/Retail-Insight-Engine.git

cd Retail-Insight-Engine
```

Install dependencies:

```bash
pnpm install
```

---

## Database Setup

Create database:

```sql
CREATE DATABASE retail_insight;
```

Configure database connection:

Create environment variables:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/retail_insight
```

Run migrations:

```bash
pnpm run db:push
```

---

## Backend Setup

Navigate:

```bash
cd artifacts/api-server
```

Build backend:

```bash
pnpm run build
```

Start backend:

### Windows

```powershell
$env:NODE_ENV="development"
pnpm run start
```

### Linux / Mac

```bash
NODE_ENV=development pnpm run start
```

Backend URL:

```text
http://localhost:3000
```

Health endpoint:

```text
http://localhost:3000/api/healthz
```

---

## Frontend Setup

Navigate:

```bash
cd artifacts/dashboard
```

### Windows

```powershell
$env:PORT="5173"
$env:BASE_PATH="/"

pnpm run dev
```

### Linux / Mac

```bash
PORT=5173 BASE_PATH=/ pnpm run dev
```

Frontend URL:

```text
http://localhost:5173
```

---

## Running Complete Application

### Terminal 1

Backend:

```bash
cd artifacts/api-server

pnpm run build
pnpm run start
```

### Terminal 2

Frontend:

```bash
cd artifacts/dashboard

pnpm run dev
```

---

## Data Processing Workflow

1. Event ingestion
2. Visitor detection
3. Session generation
4. Queue event processing
5. POS transaction ingestion
6. Visitor transaction correlation
7. Analytics generation
8. Dashboard visualization

---

## API Endpoints

### Stores

```text
GET /api/stores
```

### Metrics

```text
GET /api/stores/:storeId/metrics
```

### Visitors

```text
GET /api/stores/:storeId/visitors
```

### Zones

```text
GET /api/stores/:storeId/zones
```

### Queue Analytics

```text
GET /api/stores/:storeId/queue
```

### Funnel Analytics

```text
GET /api/stores/:storeId/funnel
```

### Insights

```text
GET /api/stores/:storeId/insights
```

### Pipeline Status

```text
GET /api/pipeline/status
```

---

## Sample Dataset

The repository includes:

* Sample retail events
* POS transactions
* Store layouts
* Video assets
* Analytics datasets

These assets allow complete local testing of the platform.

---

## Future Enhancements

* Real-time streaming analytics
* Advanced visitor segmentation
* AI-powered recommendations
* Multi-store benchmarking
* Predictive analytics
* Cloud deployment automation

---

## Author

Vikas Gowda S.

Software Developer

GitHub:
https://github.com/vikasgowda222

---

## License

This project was developed as part of a Retail Analytics Technology Challenge and is intended for evaluation and demonstration purposes.
