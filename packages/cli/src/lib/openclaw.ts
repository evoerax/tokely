import { existsSync, readFileSync, statSync } from "node:fs";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import type { UsageSummary } from "../interfaces";
import type { DailyTotalsByDate, ModelTokenTotals } from "./utils";
import {
  addDailyTokenTotals,
  addModelTokenTotals,
  getProviderInsights,
  getRecentWindowStart,
  normalizeModelName,
  totalsToRows,
} from "./utils";

function scanOpenClawJsonlFiles(): string[] {
  const dirs = [
    join(homedir(), ".openclaw", "agents"),
    join(homedir(), ".clawdbot", "agents"),
    join(homedir(), ".moltbot", "agents"),
    join(homedir(), ".moldbot", "agents"),
  ];

  const files: string[] = [];

  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    scanDirRecursive(dir, files);
  }

  return files;
}

function scanDirRecursive(dir: string, files: string[]) {
  try {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        scanDirRecursive(fullPath, files);
      } else if (entry.name.endsWith(".jsonl")) {
        files.push(fullPath);
      }
    }
  } catch {
    // ignore permission errors
  }
}

function parseTranscript(
  filePath: string,
  start: Date,
  end: Date,
  totals: DailyTotalsByDate,
  modelTotals: Map<string, ModelTokenTotals>,
  recentModelTotals: Map<string, ModelTokenTotals>,
) {
  const content = readFileSync(filePath, "utf-8");
  const lines = content.split("\n").filter((l) => l.trim());

  let currentModel: string | null = null;
  let currentProvider: string | null = null;
  const fileMtime = statSync(filePath).mtimeMs;
  const recentStart = getRecentWindowStart(end);

  for (const line of lines) {
    let entry: Record<string, unknown>;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }

    const type = entry.type as string;

    if (type === "model_change") {
      currentModel = (entry.modelId as string) ?? currentModel;
      currentProvider = (entry.provider as string) ?? currentProvider;
      continue;
    }

    if (type === "custom" && entry.customType === "model-snapshot") {
      const data = entry.data as Record<string, unknown> | undefined;
      if (data) {
        currentModel = (data.modelId as string) ?? currentModel;
        currentProvider = (data.provider as string) ?? currentProvider;
      }
      continue;
    }

    if (type === "message") {
      const msg = entry.message as Record<string, unknown> | undefined;
      if (!msg || msg.role !== "assistant") continue;

      const model = (msg.model as string) ?? currentModel;
      if (!model) continue;

      const usage = msg.usage as Record<string, unknown> | undefined;
      if (!usage) continue;

      const input = Math.max((usage.input as number) ?? 0, 0);
      const output = Math.max((usage.output as number) ?? 0, 0);
      const cacheRead = Math.max((usage.cacheRead as number) ?? 0, 0);
      const cacheWrite = Math.max((usage.cacheWrite as number) ?? 0, 0);
      const total = Math.max((usage.totalTokens as number) ?? 0, 0);

      if (total <= 0 && input <= 0 && output <= 0) continue;

      const ts = (msg.timestamp as number) ?? fileMtime;
      const timestamp = new Date(ts);

      if (timestamp < start || timestamp > end) continue;

      const normalizedModel = normalizeModelName(model);

      addDailyTokenTotals(
        totals,
        timestamp,
        {
          input,
          output,
          cache: { input: cacheRead, output: cacheWrite },
          total,
        },
        normalizedModel,
      );

      addModelTokenTotals(modelTotals, normalizedModel, {
        input,
        output,
        cache: { input: cacheRead, output: cacheWrite },
        total,
      });

      if (timestamp >= recentStart) {
        addModelTokenTotals(recentModelTotals, normalizedModel, {
          input,
          output,
          cache: { input: cacheRead, output: cacheWrite },
          total,
        });
      }
    }
  }
}

export function isOpenClawAvailable(): boolean {
  return scanOpenClawJsonlFiles().length > 0;
}

export async function loadOpenClawRows(
  start: Date,
  end: Date,
): Promise<UsageSummary> {
  const files = scanOpenClawJsonlFiles();
  const totals: DailyTotalsByDate = new Map();
  const modelTotals = new Map<string, ModelTokenTotals>();
  const recentModelTotals = new Map<string, ModelTokenTotals>();

  for (const file of files) {
    try {
      parseTranscript(file, start, end, totals, modelTotals, recentModelTotals);
    } catch {
      // skip files that fail to parse
    }
  }

  const daily = totalsToRows(totals);

  return {
    provider: "openclaw" as const,
    daily,
    insights: getProviderInsights(modelTotals, recentModelTotals, daily, end),
  };
}
