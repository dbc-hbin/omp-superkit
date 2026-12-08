import type { PageRule } from "../../rule"
import { brokenImage } from "./broken-image"
import { repeatedContainerText } from "./repeated-container-text"
import { scriptError } from "./script-error"
import { skippedHeading } from "./skipped-heading"

export const COPY_RULES: readonly PageRule[] = [repeatedContainerText, skippedHeading, brokenImage, scriptError]
