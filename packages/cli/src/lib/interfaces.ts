export type ProviderId =
  | "amp"
  | "claude"
  | "codex"
  | "cursor"
  | "gemini"
  | "opencode"
  | "pi";

export const providerIds: ProviderId[] = [
  "claude",
  "codex",
  "cursor",
  "opencode",
  "amp",
  "gemini",
  "pi",
];

export const defaultProviderIds: ProviderId[] = [
  "claude",
  "codex",
  "cursor",
  "opencode",
];

export const providerStatusLabel: Record<ProviderId, string> = {
  amp: "Amp",
  claude: "Claude code",
  codex: "Codex",
  cursor: "Cursor",
  gemini: "Gemini CLI",
  opencode: "Open Code",
  pi: "Pi Coding Agent",
};
