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
    settings: object;
    sessionManager: object;
    extensionRunner?: EditPresetRunner;
    obfuscator?: { obfuscate(text: string): string };
    // Remote session handles expose no agent loop gate.
    agent?: { addBeforeModelCall?(gate: (context: { readonly messages: Record<string, unknown>[] }) =>
      { readonly stop: true; readonly reason: string } | undefined): () => void };
    addDisposer(dispose: () => void): void;
  }
  export const AgentRegistry: {
    global(): { get(id: string): { session: RegisteredSession | null } | undefined };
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

declare module "@oh-my-pi/pi-coding-agent/tools/path-utils" {
  export function expandPath(path: string): string;
  export function resolveReadPath(path: string, cwd: string): Promise<string>;
  export function splitPathAndSelPreferringLiteral(path: string, cwd: string): Promise<{ readonly path: string }>;
  export function splitMixedUrlPathList(path: string, cwd: string, isUrl: (part: string) => boolean): Promise<string[] | null>;
  export function splitDelimitedPathEntry(path: string, cwd: string, options?: {
    readonly routedUrlPredicate?: (part: string) => boolean;
  }): Promise<string[] | null>;
}

declare module "@oh-my-pi/pi-coding-agent/tools/hashline-header-path" {
  export function unwrapHashlineHeaderPath(targetPath: string): string;
}

declare module "@oh-my-pi/pi-coding-agent/internal-urls" {
  export class InternalUrlRouter {
    static instance(): InternalUrlRouter;
    normalize(path: string): string;
    canResolve(path: string): boolean;
    split(path: string): { readonly path: string };
  }
  export function parseInternalUrl(path: string): URL & { readonly rawHost: string };
  export class SkillProtocolHandler {
    complete(): Promise<readonly { readonly value: string; readonly description?: string }[]>;
  }
}

declare module "@oh-my-pi/pi-tui/driver/input/decoder" {
  export function decodeInput(data: string, options?: { readonly kitty?: boolean }): readonly (
    { readonly type: "key"; readonly key: { readonly id: string; readonly kind: string } } |
    { readonly type: "paste" | "mouse" | "focus" | "resize" }
  )[];
}
