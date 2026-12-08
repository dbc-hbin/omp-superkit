import type { PageRule } from "../../rule"
import { designSystemColor } from "./design-system-color"
import { lowContrast } from "./low-contrast"

export const COLOR_RULES: readonly PageRule[] = [lowContrast, designSystemColor]
