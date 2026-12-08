import type { Rule } from "../../rule"
import { allCapsBody } from "./all-caps-body"
import { designSystemFont } from "./design-system-font"
import { designSystemFontSize } from "./design-system-font-size"
import { justifiedText } from "./justified-text"
import { lineLength } from "./line-length"
import { tightLeading } from "./tight-leading"
import { tinyText } from "./tiny-text"
import { undersizedUiText } from "./undersized-ui-text"
import { wideTracking } from "./wide-tracking"

export const TYPOGRAPHY_RULES: readonly Rule[] = [tinyText, undersizedUiText, allCapsBody, wideTracking, tightLeading, justifiedText, lineLength, designSystemFont, designSystemFontSize]
