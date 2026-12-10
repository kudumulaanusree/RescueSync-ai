# RescueSync AI — Autonomous Disaster Response Platform

RescueSync AI is a full-stack emergency response and supply chain coordination dashboard powered by five specialized coordination agents, interactive Leaflet + OpenStreetMap tactical mapping, Chart.js analytics, and a persistent Node.js + Express backend.

## Features

- **Command Centre Dashboard**: Live KPIs for active disasters, relief vehicles, warehouse stock, pending requests, completed deliveries, operational activity feed, and Chart.js analytics.
- **Disaster Monitoring**: Interactive Leaflet map supporting Floods, Earthquakes, Cyclones, and Wildfires with severity radius overlays, weather conditions, blocked roads, search/filtering, and hazard registration.
- **AI Agent Swarm**: Five specialized agents (Disaster Intelligence, Supply Management, Route Optimisation, Fleet Coordination, Emergency Coordination) running transparent rule-based simulation (with optional Gemini synthesis when `GEMINI_API_KEY` is configured).
- **Supply Chain Management**: Warehouse inventory tracking for Food Packets, Drinking Water, Medical Kits, Emergency Medicines, and Rescue Equipment with live stock adjustments and shortage alerts.
- **Vehicle Tracking**: Live fleet map, delivery progress bars, manual request assignment, and simulated progress advancement.
- **Emergency Requests & Intelligent Response Planner**: Create/manage relief requests and generate multi-agent dispatch plans combining severity, stock availability, vehicle proximity, and safe route corridors.
- **1-Click Hackathon Flood Demo**: Simulates a major Krishna River Basin flash flood end-to-end across all five agents in one click.

## Setup & Run Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Environment variables** (optional for Gemini-assisted narrative synthesis):
   Copy `.env.example` to `.env` if running locally and optionally set `GEMINI_API_KEY`. The platform runs completely without external keys via deterministic rule-based multi-agent simulation.

3. **Start the development server** (Express API + Vite frontend on port 3000):
   ```bash
   npm run dev
   ```

4. **Build for production**:
   ```bash
   npm run build
   ```
