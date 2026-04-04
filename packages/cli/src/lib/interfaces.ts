export type ProviderId =
  | "amp"
  | "claude"
  | "codex"
  | "cursor"
  | "gemini"
  | "opencode"
  | "openclaw"
  | "pi";

export const providerIds: ProviderId[] = [
  "claude",
  "codex",
  "cursor",
  "opencode",
  "openclaw",
  "amp",
  "gemini",
  "pi",
];

export const defaultProviderIds: ProviderId[] = [
  "claude",
  "codex",
  "cursor",
  "opencode",
  "openclaw",
];

export const providerStatusLabel: Record<ProviderId, string> = {
  amp: "Amp",
  claude: "Claude code",
  codex: "Codex",
  cursor: "Cursor",
  gemini: "Gemini CLI",
  opencode: "Open Code",
  openclaw: "OpenClaw",
  pi: "Pi Coding Agent",
};
