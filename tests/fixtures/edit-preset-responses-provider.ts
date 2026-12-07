export const provider = "omp-edit-preset-responses-probe";
export const model = "gpt-6.1-sol";

interface ProbeApi {
  registerProvider(name: string, config: unknown): void;
}

export default function editPresetResponsesProvider(api: ProbeApi): void {
  const base = process.env.OMP_EDIT_PRESET_RESPONSES_BASE;
  if (!base) throw new Error("Edit preset Responses probe requires its loopback provider");
  const url = new URL(base);
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port ||
    url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Edit preset Responses probe refuses a non-loopback provider");
  }
  api.registerProvider(provider, {
    baseUrl: `${url.origin}/v1`, apiKey: "local-test-only", api: "openai-responses",
    // Advertise the native grammar capability without replacing OMP's Responses adapter.
    rules: { "apply-patch-tool-type": "freeform" },
    models: [{
      id: model, name: model, reasoning: false, input: ["text"], contextWindow: 131072, maxTokens: 256,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    }],
  });
}
