// Host-provided exports consumed by the extension (OMP 18.19).
// These declarations have no runtime implementation or package dependency.
declare module "@oh-my-pi/pi-coding-agent/config/registry" {
  export interface Setting {
    get(scope: object): unknown;
    provenance(scope: object): string;
    listen(scope: object, onChange: (value: unknown) => void): () => void;
    override(scope: object, value: unknown): void;
    clearOverride(scope: object): void;
  }
  export function lookup(id: string): Setting | undefined;
}

declare module "@oh-my-pi/pi-coding-agent/config/settings" {
  export interface ScopedSettings {
    overlayParent(): ScopedSettings | undefined;
    getPersistedGlobalSettings?(): Readonly<Record<string, unknown>> | undefined;
    overlayLayers(): { overrides: { edit?: { modelVariants?: unknown } } };
  }
  export function findScopedSettings(cwd?: string, agentDir?: string): ScopedSettings | undefined;
}

declare module "@oh-my-pi/pi-coding-agent/registry/agent-registry" {
  interface EditPresetRunner {
    getLoadedExtensions(): readonly { path: string; handlers: ReadonlyMap<string, readonly unknown[]> }[];
    isExtensionActive(path: string): boolean;
    onSuspensionChange(listener: () => void): () => void;
  }
  interface RegisteredSession {
    readonly instanceKey: string;
    readonly home?: string;
    settings: object;
    sessionManager: object;
    getToolByName(name: string): { readonly session?: { getAgentSession?(): object | undefined } } | undefined;
    extensionRunner?: EditPresetRunner;
    obfuscator?: { obfuscate(text: string): string };
    // Remote session handles expose no agent loop gate.
    agent?: { addBeforeModelCall?(gate: (context: { readonly messages: Record<string, unknown>[] }) =>
      { readonly stop: true; readonly reason: string } | undefined): () => void };
    addDisposer(dispose: () => void): void;
  }
  export const AgentRegistry: {
    global(): { get(id: string): {
      readonly parentId?: string;
      readonly parentSessionKey?: string;
      session: RegisteredSession | null;
    } | undefined };
  };
}

declare module "@oh-my-pi/pi-coding-agent/modes/runtime-init" {
  export function initializeExtensions(session: object, options: {
    reportSendError(action: string, error: Error): void;
    reportRuntimeError(error: unknown): void;
  }): Promise<void>;
}

declare module "@oh-my-pi/pi-coding-agent/session/magic-keywords" {
  export function containsMagicKeyword(text: string, word: string): boolean;
  export function magicKeywordRanges(text: string, words: readonly string[]): readonly { readonly from: number; readonly to: number }[];
}

declare module "@oh-my-pi/pi-coding-agent/internal-urls" {
  type SkillUrl = URL & { readonly rawHost: string };
  interface SkillContext {
    readonly skills?: readonly { name: string; filePath: string }[];
    readonly session?: { getAgentSession?(): { sessionManager: object } | undefined };
  }
  export class SkillProtocolHandler {
    locate(url: SkillUrl, context?: SkillContext, ...args: unknown[]): Promise<unknown>;
    resolve(url: SkillUrl, context?: SkillContext, ...args: unknown[]): Promise<unknown>;
    complete(): Promise<readonly { readonly value: string; readonly description?: string }[]>;
  }
}

declare module "@oh-my-pi/pi-tui/driver/input/decoder" {
  export function decodeInput(data: string, options?: { readonly kitty?: boolean }): readonly (
    { readonly type: "key"; readonly key: { readonly id: string; readonly kind: string } } |
    { readonly type: "paste" | "mouse" | "focus" | "resize" }
  )[];
}
