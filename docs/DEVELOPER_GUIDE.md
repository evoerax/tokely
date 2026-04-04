# Tokely - Developer Guide

## Overview

Tokely is a CLI tool that scans local AI coding assistant usage data and generates contribution-style heatmap images for the rolling past year. It supports multiple providers and can export data as PNG, SVG, or JSON.

## Architecture

```
packages/cli/src/
├── cli.ts              # CLI entry point, argument parsing, orchestration
├── graph.ts            # SVG heatmap rendering with theme support
├── interfaces.ts       # Shared TypeScript interfaces (UsageSummary, DailyUsage, etc.)
├── output-path.ts      # Output filename generation logic
├── providers.ts        # Provider registry, availability checks, aggregation router
└── lib/
    ├── interfaces.ts   # ProviderId type, provider list, status labels
    ├── utils.ts        # Shared utilities: token aggregation, model normalization, streaks
    ├── amp.ts          # Amp data loader
    ├── claude-code.ts  # Claude Code data loader (JSONL streaming)
    ├── codex.ts        # Codex data loader (JSONL streaming)
    ├── cursor.ts       # Cursor data loader (SQLite + CSV export)
    ├── gemini.ts       # Gemini CLI data loader (JSON sessions)
    ├── open-code.ts    # Open Code data loader (SQLite + legacy JSON)
    ├── openclaw.ts     # OpenClaw data loader (JSONL transcripts)
    └── pi.ts           # Pi Coding Agent data loader (JSONL streaming)
```

## Monorepo Structure

```
tokely/
├── packages/
│   ├── cli/            # Main CLI package (published as "tokely" on npm)
│   └── registry/       # Component registry (shadcn-style)
├── tooling/
│   ├── eslint-config/  # Shared ESLint configuration
│   └── typescript-config/  # Shared TypeScript configurations
├── turbo.json          # Turborepo pipeline configuration
└── package.json        # Root workspace configuration
```

## Adding a New Provider

### 1. Register the Provider ID

Edit `packages/cli/src/lib/interfaces.ts`:

```typescript
export type ProviderId =
  | "amp"
  | "claude"
  | "codex"
  | "cursor"
  | "gemini"
  | "opencode"
  | "openclaw"
  | "pi"
  | "mynewprovider"; // <-- Add here

export const providerIds: ProviderId[] = [
  "claude",
  "codex",
  "cursor",
  "opencode",
  "openclaw",
  "amp",
  "gemini",
  "pi",
  "mynewprovider", // <-- Add here (position = fallback priority)
];

export const providerStatusLabel: Record<ProviderId, string> = {
  // ...existing
  mynewprovider: "My New Provider", // <-- Add here
};
```

To include it in the default rendering set, add to `defaultProviderIds`:

```typescript
export const defaultProviderIds: ProviderId[] = [
  "claude",
  "codex",
  "cursor",
  "opencode",
  "openclaw",
  "mynewprovider",
];
```

### 2. Create the Data Loader

Create `packages/cli/src/lib/mynewprovider.ts`:

```typescript
import type { UsageSummary } from "../interfaces";
import {
  addDailyTokenTotals,
  addModelTokenTotals,
  getProviderInsights,
  getRecentWindowStart,
  normalizeModelName,
  totalsToRows,
  type DailyTotalsByDate,
  type ModelTokenTotals,
} from "./utils";

// Scan for data files
function scanFiles(): string[] {
  // Return array of file paths to parse
  return [];
}

// Parse a single file, accumulating into the provided Maps
function parseFile(
  filePath: string,
  start: Date,
  end: Date,
  totals: DailyTotalsByDate,
  modelTotals: Map<string, ModelTokenTotals>,
  recentModelTotals: Map<string, ModelTokenTotals>,
) {
  const recentStart = getRecentWindowStart(end);

  // Read and parse file line by line (or row by row)
  // For each valid usage entry:
  //   - Normalize model name: normalizeModelName(rawModel)
  //   - Add to daily totals: addDailyTokenTotals(totals, timestamp, { input, output, cache: { input, output }, total }, modelName)
  //   - Add to model totals: addModelTokenTotals(modelTotals, modelName, { input, output, cache: { input, output }, total })
  //   - If timestamp >= recentStart, also add to recentModelTotals
}

export function isMyNewProviderAvailable(): boolean {
  return scanFiles().length > 0;
}

export async function loadMyNewProviderRows(
  start: Date,
  end: Date,
): Promise<UsageSummary> {
  const files = scanFiles();
  const totals: DailyTotalsByDate = new Map();
  const modelTotals = new Map<string, ModelTokenTotals>();
  const recentModelTotals = new Map<string, ModelTokenTotals>();

  for (const file of files) {
    try {
      parseFile(file, start, end, totals, modelTotals, recentModelTotals);
    } catch {
      // Skip files that fail to parse
    }
  }

  const daily = totalsToRows(totals);

  return {
    provider: "mynewprovider",
    daily,
    insights: getProviderInsights(modelTotals, recentModelTotals, daily, end),
  };
}
```

### 3. Register in Provider Router

Edit `packages/cli/src/providers.ts`:

```typescript
import { isMyNewProviderAvailable, loadMyNewProviderRows } from "./lib/mynewprovider";

// Add to availability check
export async function isProviderAvailable(provider: ProviderId): Promise<boolean> {
  switch (provider) {
    // ...existing cases
    case "mynewprovider":
      return isMyNewProviderAvailable();
    // ...
  }
}

// Add to availability object
function createEmptyProviderAvailability(): ProviderAvailability {
  return {
    // ...existing
    mynewprovider: false,
  };
}

// Add to aggregation switch
export async function aggregateUsage({ ... }): Promise<AggregateUsageResult> {
  const rowsByProvider: Record<ProviderId, UsageSummary | null> = {
    // ...existing
    mynewprovider: null,
  };

  for (const provider of providersToLoad) {
    switch (provider) {
      // ...existing cases
      case "mynewprovider":
        summary = await loadMyNewProviderRows(start, end);
        break;
      // ...
    }
  }
}
```

### 4. Add CLI Flag

Edit `packages/cli/src/cli.ts`:

```typescript
// Add to CliArgValues interface
interface CliArgValues {
  // ...existing
  mynewprovider: boolean;
}

// Add to HELP_TEXT
const HELP_TEXT = `...
  --mynewprovider             Render My New Provider graph
...`;

// Add to validateArgs shape
ow(
  values,
  ow.object.exactShape({
    // ...existing
    mynewprovider: ow.boolean,
  }),
);

// Add to parseArgs options
const parsed = parseArgs({
  options: {
    // ...existing
    mynewprovider: { type: "boolean", default: false },
  },
});
```

### 5. Add Heatmap Theme

Edit `packages/cli/src/graph.ts`:

```typescript
export const heatmapThemes: Record<HeatmapThemeId, HeatmapTheme> = {
  // ...existing themes
  mynewprovider: {
    title: "My New Provider",
    colors: {
      light: [
        "#fef2f2", // level 0 (lightest)
        "#fecaca", // level 1
        "#fca5a5", // level 2
        "#ef4444", // level 3
        "#991b1b", // level 4 (darkest)
      ],
      dark: [
        "#450a0a", // level 0 (darkest)
        "#991b1b", // level 1
        "#dc2626", // level 2
        "#fca5a5", // level 3
        "#fecaca", // level 4 (lightest)
      ],
    },
  },
};
```

### 6. Update Documentation

- Update root `README.md` with new provider info
- Update `packages/cli/README.md` with new provider info
- Update `--all` theme title in `graph.ts` if needed

## Key Utility Functions

### `lib/utils.ts`

| Function                                                          | Purpose                                                                                  |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `normalizeModelName(model)`                                       | Strips trailing date suffixes (e.g., `claude-3-5-sonnet-20241022` → `claude-3-5-sonnet`) |
| `addDailyTokenTotals(totals, date, tokenTotals, modelName?)`      | Accumulates tokens into a `Map<date, TokenTotals>`                                       |
| `addModelTokenTotals(modelTotals, modelName, tokenTotals)`        | Accumulates tokens per model                                                             |
| `totalsToRows(totals)`                                            | Converts daily totals Map to `DailyUsage[]` array                                        |
| `getProviderInsights(modelTotals, recentModelTotals, daily, end)` | Computes most used model, recent model, and streaks                                      |
| `computeLongestStreak(daily)`                                     | Calculates longest consecutive usage streak                                              |
| `computeCurrentStreak(daily, end)`                                | Calculates current streak ending at `end` date                                           |
| `getRecentWindowStart(end, days)`                                 | Returns the start date for the "last N days" window                                      |

### Token Totals Shape

```typescript
interface DailyTokenTotals {
  input: number;
  output: number;
  cache: { input: number; output: number };
  total: number;
}
```

## Data Flow

```
1. CLI parses arguments → determines which providers to load
2. Checks provider availability (file/directory existence)
3. For each provider:
   a. Scans local data directories for relevant files
   b. Parses files, extracts token usage per message
   c. Aggregates into daily totals and per-model breakdowns
4. Selects up to 5 providers to render (or all if --all)
5. Renders SVG heatmap(s) using graph.ts themes
6. Outputs PNG (via sharp), SVG, or JSON
```

## Environment Variables

| Variable                          | Default            | Description                                        |
| --------------------------------- | ------------------ | -------------------------------------------------- |
| `TOKELY_FILE_PROCESS_CONCURRENCY` | `16`               | Max concurrent file processing for JSONL providers |
| `TOKELY_MAX_JSONL_RECORD_BYTES`   | `67108864` (64 MB) | Max size for a single JSONL record                 |

## Build & Development

```bash
# Install dependencies
bun install

# Build CLI
bun run build

# Run in dev mode
bun run --cwd packages/cli dev

# Run tests
bun run --cwd packages/cli test

# Type check
bun run --cwd packages/cli typecheck
```

## Publishing

```bash
# From packages/cli directory
npm version patch    # or minor / major
npm publish --access public --registry https://registry.npmjs.org/
```

Note: The npm registry must be set to the official registry for publishing. The `prepublishOnly` script in `package.json` automatically runs `bun run build`.

## Default Provider Priority

When no provider flags are specified, tokely renders the top 5 available providers in this order:

1. Claude Code
2. Codex
3. Cursor
4. Open Code
5. OpenClaw
6. Amp (fallback)
7. Gemini CLI (fallback)
8. Pi Coding Agent (fallback)
