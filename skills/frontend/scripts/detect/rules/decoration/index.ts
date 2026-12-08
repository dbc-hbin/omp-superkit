import type { Rule } from "../../rule"
import { buriedRaster } from "./buried-raster"
import { designSystemRadius } from "./design-system-radius"

export const DECORATION_RULES: readonly Rule[] = [buriedRaster, designSystemRadius]
