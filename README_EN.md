# Ward-League — Department Operations Season Survival Metaphor Bed Scheduling Rhythm Dashboard

Frame clinical department bed turnover efficiency as a "season points + relegation zone early warning" system. Automatically calculate each department's "base score + turnover efficiency score + relegation risk score" weekly, outputting a printable "Department Operations Season Report" for department heads to present at departmental meetings. The season/relegation metaphor lets the data speak for itself—no "guilty until proven innocent" narrative.

## Core Features

- **M/M/c Queueing Theory Engine**: Calculate bed turnover efficiency for each department based on classical queueing theory
- **Season Points Engine**: Three-dimensional evaluation—base score + turnover efficiency score + relegation risk score
- **Relegation Zone Early Warning**: Real-time green/yellow/red three-tier risk level display
- **WeCom Push**: Automatic season report push to department heads
- **Printable Report**: HTML/PDF dual-format export, following Chinese B-end conventions
- **React Visualization Dashboard**: Points leaderboard, trend charts, department detail pages
- **CLI Client**: Command-line queries for season status and queueing situation ASCII graphs

## Tech Stack

- **Backend**: Node.js + TypeScript + Express
- **Frontend**: React 18 + TypeScript + Vite + Ant Design + Recharts
- **Engine**: Queueing theory (M/M/c) mathematical model
- **Storage**: JSON file persistence (no database dependency)
- **PDF**: pdfkit
- **CLI**: commander.js

## Directory Structure

```
ward-league/
├── src/
│   ├── server/          # Express API service
│   ├── client/          # React frontend
│   ├── engine/          # Queueing theory engine + season points engine
│   ├── cli/             # Command-line client
│   ├── push/            # WeCom push
│   ├── report/          # Report generator
│   ├── data/            # Data collection layer
│   ├── types/           # TypeScript type definitions
│   └── utils/           # Utility functions
├── data/
│   ├── sample-bed-data.csv      # Sample bed data
│   ├── sample-surgery-data.csv  # Sample surgery data
│   └── seasons/                 # Season data persistence
├── dist/                # TypeScript compilation output
├── package.json
├── tsconfig.json
└── README.md
```

## Quick Start

```bash
# Install dependencies
npm install

# Development mode (API server)
npm run dev

# CLI query examples
npm run cli -- status
npm run cli -- score 内分泌科
npm run cli -- queue-viz 内分泌科

# Production build
npm run build

# Run tests
npm test

# Lint
npm run lint
```

## Season Points Rules

| Score Dimension | Calculation | Weight |
|---------------|-------------|--------|
| Base Score | Bed utilization rate × 40 | 40% |
| Turnover Efficiency Score | M/M/c efficiency indicator × 40 | 40% |
| Relegation Risk Score | Over- or under-occupancy × 20 | 20% |

**Relegation Risk Levels**:
- 🟢 Safe (Green): Top 60% by composite score
- 🟡 Watch (Yellow): 40%–60% by composite score
- 🔴 Danger (Red): Bottom 40% by composite score (relegation zone)

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/beds | Bed data query |
| GET | /api/surgeries | Surgery turnover data |
| GET | /api/departments | Department list |
| GET | /api/season/score | Current season scores and rankings |
| GET | /api/season/report/:deptId | Single department season report |
| GET | /api/season/leaderboard | Hospital-wide season leaderboard |
| POST | /api/push | Trigger WeCom push |

## CLI Commands

```bash
ward-league status              # View season status (top 3 + relegation zone)
ward-league score <deptId>      # View specified department score details
ward-league report <deptId>     # Generate and print specified department season report
ward-league push                # Push this week's season report to WeCom
ward-league queue-viz <deptId>  # ASCII queueing situation chart
```

## Use Cases

- **Department Meetings**: Department head presents their department's season performance
- **Medical Affairs Office**: Hospital-wide bed scheduling rhythm monitoring
- **IT Department**: Bed management system data visualization
- **Hospital Accreditation**: Operational efficiency data ledger

## FAQ

**Q: What is the data source?**
A: Default uses `data/sample-bed-data.csv` and `data/sample-surgery-data.csv` sample data. To connect to a real HIS/surgery anesthesia system, modify the corresponding collector in `src/data/`.

**Q: How to configure the season period?**
A: Via the settings page at `src/client/pages/Settings.tsx` or edit `config/season-config.json` directly.

**Q: How is the relegation zone calculated?**
A: Departments ranking in the bottom 40% by composite score enter the relegation zone (danger zone), 40%–60% is the watch zone, and top 60% is the safe zone.

**Q: What configuration is needed for WeCom push?**
A: Configure `WECHAT_CORP_ID`, `WECHAT_CORP_SECRET`, `WECHAT_AGENT_ID` in the `.env` file (see `.env.example`). Automatically uses mock mode when not configured.

**Q: How is the PDF report generated?**
A: Call `GET /api/season/report/:deptId`, the server uses pdfkit to generate PDF. You can also click "Print" in the browser to export.

**Q: What is the M/M/c queueing model?**
A: A multi-channel queueing model suitable for multi-bed (e.g., c beds) hospital scenarios. The system assumes patient arrivals follow a Poisson process and service times follow an exponential distribution.

**Q: How to view each department's queueing situation?**
A: Use CLI command `npm run cli -- queue-viz <deptName>` to view the ASCII situation chart.

**Q: Can season points weights be customized?**
A: Yes. Adjust the weights for base score, turnover efficiency score, and relegation risk score in the season settings page or `config/season-config.json` (recommended sum is 100).

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
