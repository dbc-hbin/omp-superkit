// SPDX-License-Identifier: MIT

import { instructions as amazonErgo } from "./amazon-ergo";
import { instructions as claudeFable5 } from "./claude-fable-5";
import { instructions as claudeFable51 } from "./claude-fable-5-1";
import { instructions as claudeFable52 } from "./claude-fable-5-2";
import { instructions as claudeOpus56 } from "./claude-opus-5-6";
import { instructions as claudeOpus55 } from "./claude-opus-5-5";
import { instructions as claudeOpus5 } from "./claude-opus-5";
import { instructions as claudeSonnet56 } from "./claude-sonnet-5-6";
import { instructions as claudeSonnet55 } from "./claude-sonnet-5-5";
import { instructions as claudeHaiku55 } from "./claude-haiku-5-5";
import { instructions as deepseekV4Flash } from "./deepseek-v4-flash";
import { instructions as deepseekV4Flash0731 } from "./deepseek-v4-flash-0731";
import { instructions as deepseekV41Flash } from "./deepseek-v4-1-flash";
import { instructions as deepseekV4Pro } from "./deepseek-v4-pro";
import { instructions as gemini4Argon } from "./gemini-4-argon";
import { instructions as glm53 } from "./glm-5.3";
import { instructions as grok46 } from "./grok-4.6";
import { instructions as grok47 } from "./grok-4.7";
import { instructions as kimiK32Flash } from "./kimi-k3-2-flash";
import { instructions as kimiK31 } from "./kimi-k3-1";
import { instructions as kimiK3 } from "./kimi-k3";
import { instructions as kimiK28 } from "./kimi-k2-8";
import { instructions as kimiK27 } from "./kimi-k2-7";
import { instructions as gpt56 } from "./gpt-5.6";
import { instructions as gpt6Astra } from "./gpt-6-astra";
import { instructions as gpt62 } from "./gpt-6.2";
import { instructions as gpt63Astra } from "./gpt-6.3-astra";
import { resolvePresetName as resolveAlias } from "./model-routing.js";
export { GEMINI_ARGON_PRESET } from "./model-routing.js";

export interface PresetModel {
  readonly id: string;
  readonly name?: string;
  readonly provider?: string;
  readonly identity?: { readonly class?: string; readonly logicalId?: string };
}

export interface PresetContext {
  readonly surface: "terminal" | "app";
  readonly subagent: boolean;
  readonly toolNames: readonly string[];
  readonly hasAsk: boolean;
}

export interface PresetSections {
  readonly engineering: string;
  readonly general?: string;
  readonly exploration?: string;
  readonly before_editing?: string;
  readonly verify?: string;
  readonly delivery?: string;
}

export interface NativeEdits {
  readonly remove?: Partial<Readonly<Record<keyof PresetSections, readonly string[]>>>;
  readonly replace?: Partial<Readonly<Record<keyof PresetSections, readonly {
    readonly from: string;
    readonly to: string;
    /** Model-only guidance to append if this stock line isn't active. */
    readonly fallback?: string;
  }[]>>>;
}

export interface PresetPlan extends NativeEdits {
  readonly append: PresetSections;
}

type Instructions = (context: PresetContext) => PresetPlan;

const registry: Readonly<Record<string, Instructions>> = {
  "amazon-ergo": amazonErgo,
  "claude-fable-5": claudeFable5,
  "claude-fable-5-1": claudeFable51,
  "claude-fable-5-2": claudeFable52,
  "claude-opus-5-6": claudeOpus56,
  "claude-opus-5-5": claudeOpus55,
  "claude-opus-5": claudeOpus5,
  "claude-sonnet-5-6": claudeSonnet56,
  "claude-sonnet-5-5": claudeSonnet55,
  "claude-haiku-5-5": claudeHaiku55,
  "deepseek-v4-flash": deepseekV4Flash,
  "deepseek-v4-flash-0731": deepseekV4Flash0731,
  "deepseek-v4-1-flash": deepseekV41Flash,
  "deepseek-v4-pro": deepseekV4Pro,
  "gemini-4-argon": gemini4Argon,
  "glm-5.3": glm53,
  "grok-4.6": grok46,
  "grok-4.7": grok47,
  "kimi-k3-2-flash": kimiK32Flash,
  "kimi-k3-1": kimiK31,
  "kimi-k3": kimiK3,
  "kimi-k2-8": kimiK28,
  "kimi-k2-7": kimiK27,
  "gpt-5.6": gpt56,
  "gpt-6-astra": gpt6Astra,
  "gpt-6.2": gpt62,
  "gpt-6.3-astra": gpt63Astra,
};

export const presetNames: readonly string[] = Object.freeze(Object.keys(registry));
export const resolvePresetName: (model: PresetModel) => string | undefined = resolveAlias;

export function getPresetInstructions(name: string): Instructions | undefined {
  return Object.hasOwn(registry, name) ? registry[name] : undefined;
}