import { ancestors, childrenOf, descendants, isRendered, parentOf, styleOf } from "../../../core/page"
import type { ElementSnapshot, PageSnapshot } from "../../../types"

const skippedTags = new Set(["html", "body", "main", "header", "footer", "nav", "aside", "section", "article", "form", "dialog", "li", "tr", "td", "th", "tbody", "thead", "table", "details", "summary"])
const textTags = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p", "a", "button", "label", "summary", "legend", "caption", "figcaption", "blockquote", "q"])
const skippedParts = new Set([
	"clone", "clones", "cloned", "copy", "duplicate", "dup", "carousel", "embla", "flicking", "glide", "keen", "slick", "slide", "slider", "slides", "splide", "swiper", "marquee", "ticker",
	"menu", "submenu", "dropdown", "popup", "popover", "modal", "drawer", "dialog", "tooltip", "toast", "offcanvas", "overlay", "nav", "navbar", "navigation", "panel", "tab", "tabpanel",
	"accordion", "collapse", "collapsible", "intro", "splash", "loader", "preloader", "loading", "banner", "cookie", "cookies", "consent", "sidebar", "sidenav", "toc",
])
const hidden = (el: ElementSnapshot): boolean => el.attributes["inert"] !== undefined || el.attributes["aria-hidden"]?.trim().toLowerCase() === "true"
const squash = (text: string): string => text.replace(/\s/g, "")
const dialog = (el: ElementSnapshot): boolean => el.attributes["aria-modal"] === "true" || /^(?:alert)?dialog$/.test(el.attributes["role"] ?? "")
	|| (el.tag === "dialog" && el.attributes["open"] !== undefined)
const exactHidden = (e: ElementSnapshot): boolean => e.attributes["inert"] !== undefined || e.attributes["aria-hidden"] === "true"
const classes = (e: ElementSnapshot): readonly string[] => (e.attributes["class"] ?? "").split(/\s+/).filter(Boolean)
const shown = (s: PageSnapshot, e: ElementSnapshot): boolean => [e, ...ancestors(s, e)].every(n => styleOf(n, "display") !== "none") &&
	styleOf(e, "visibility") !== "hidden" && e.rect.width > 0 && e.rect.height > 0
const source = (e: ElementSnapshot): boolean => ["script", "style", "noscript", "template"].includes(e.tag)

// Contrast normalizes ARIA values and splits punctuation; typography matches literal roles and class tokens.
type Pass = "contrast" | "typography"
function structural(el: ElementSnapshot, pass: Pass): boolean {
	if (el.rect.width < 120 || el.rect.height < 80) return false
	if (skippedTags.has(el.tag) || el.attributes["aria-modal"] !== undefined || el.attributes["data-aria-hidden"] !== undefined
		|| ["fixed", "sticky"].includes(styleOf(el, "position"))) return false
	const rawRole = el.attributes["role"] ?? ""
	const roles = (pass === "contrast" ? rawRole.toLowerCase() : rawRole).split(/\s+/).filter(Boolean)
	if (!roles.every((role) => ["presentation", "none", "img", "figure", "group"].includes(role))) return false
	const parts = [el.attributes["class"], el.attributes["id"]].join(" ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()
	return !parts.split(pass === "contrast" ? /[^a-z0-9]+/ : /[\s_-]+/).some(part => skippedParts.has(part))
}

function hasPeer(snapshot: PageSnapshot, el: ElementSnapshot, pass: Pass): boolean {
	const text = squash(el.text)
	if (text && [...ancestors(snapshot, el)].some((node) => squash(node.attributes["aria-label"] ?? "").includes(text))) return true
	const parent = parentOf(snapshot, el)
	if (!parent) return false
	const own = classes(el)
	return childrenOf(snapshot, parent).some(peer => {
		if (pass === "contrast" ? peer === el : peer.index === el.index) return false
		if (text && squash(peer.text) === text) return true
		const visible = pass === "contrast" ? !hidden(peer) && isRendered(snapshot, peer) : !exactHidden(peer) && shown(snapshot, peer)
		if (!visible) return false
		const theirs = classes(peer)
		if (el.tag === peer.tag && own.every(c => theirs.includes(c)) && (own.length === 0) === (theirs.length === 0)) return true
		if (pass === "typography" && source(peer)) return false
		const picture = /\b(?:demo|demonstration|illustrat\w*|interface|screen ?shots?|mock-?ups?|graphic|animation|animated|preview|image|video|visual|diagram|depict\w*|shows|showing|displayed)\b/i.test(peer.text)
		return !picture && peer.text.trim() !== "" && (peer.rect.width <= 1 || peer.rect.height <= 1 ||
			pass === "typography" && /sr-only|visually-?hidden/.test(theirs.join(" ")))
	})
}

export function mockupRoots(snapshot: PageSnapshot): ReadonlyMap<number, "declared" | "labelled"> {
	const roots = new Map<number, "declared" | "labelled">()
	const pageChars = snapshot.elements.filter((el) => isRendered(snapshot, el)).reduce((sum, el) => sum + squash(el.ownText).length, 0)
	const modals = snapshot.elements.filter((el) => dialog(el) && !hidden(el) && isRendered(snapshot, el))
	for (const el of snapshot.elements) {
		if (!structural(el, "contrast")) continue
		if (/\b(?:screen ?shots?|screen ?captures?|screencaps?|illustrations?|mock-?ups?)\b|\bpreview of\b/i.test(el.attributes["aria-label"] ?? "")) {
			roots.set(el.index, "labelled")
		}
		if (!hidden(el) || ancestors(snapshot, el).some((node) => textTags.has(node.tag))) continue
		const nodes = [el, ...descendants(snapshot, el)]
		if (nodes.length > 3000 || nodes.some((node) => node.tag === "h1")) continue
		const fields = nodes.filter((node) => ["input", "select", "textarea"].includes(node.tag) && node.attributes["type"] !== "hidden").length
		const runs = nodes.filter((node) => isRendered(snapshot, node) && node.ownText.trim() !== "")
		const links = runs.filter((node) => [node, ...ancestors(snapshot, node)].some((host) => nodes.includes(host) && host.tag === "a" && (host.attributes["href"] ?? "").trim() !== "")).length
		if (runs.length < 3 || fields >= 2 || (fields >= 1 && nodes.some((node) => node.tag === "label")) || links * 2 >= runs.length || hasPeer(snapshot, el, "contrast")) continue
		if (modals.some((modal) => !nodes.includes(modal) && ![...ancestors(snapshot, el)].includes(modal))) continue
		const chars = runs.reduce((sum, node) => sum + squash(node.ownText).length, 0)
		if (pageChars > 0 && chars * 2 < pageChars) roots.set(el.index, "declared")
	}
	return roots
}

export function declaredMockup(s: PageSnapshot, e: ElementSnapshot): boolean {
	const readable = (n: ElementSnapshot) => !source(n) && styleOf(n, "visibility") !== "hidden" &&
		[n, ...ancestors(s, n)].every(a => styleOf(a, "display") !== "none")
	return [e, ...ancestors(s, e)].some(root => {
		if (!exactHidden(root) || !structural(root, "typography") || [...ancestors(s, root)].some(n => textTags.has(n.tag))) return false
		const nodes = [root, ...descendants(s, root)]
		if (nodes.length > 3000 || nodes.some(n => n.tag === "h1")) return false
		const runs = nodes.filter(n => readable(n) && n.ownText.trim() !== "")
		if (runs.length < 3) return false
		const fields = nodes.filter(n => ["input", "select", "textarea"].includes(n.tag) && (n.tag !== "input" || n.attributes["type"] !== "hidden"))
		const links = runs.filter(n => [n, ...ancestors(s, n)].some(a => a.tag === "a" && (a.attributes["href"] ?? "").trim() !== ""))
		if (fields.length >= 2 || (fields.length >= 1 && nodes.some(n => n.tag === "label")) || links.length * 2 >= runs.length) return false
		if (hasPeer(s, root, "typography")) return false
		if (s.elements.some(n => dialog(n) && !exactHidden(n) && shown(s, n) &&
			![n, ...ancestors(s, n)].some(a => a.index === root.index) &&
			![root, ...ancestors(s, root)].some(a => a.index === n.index))) return false
		const pageChars = s.elements.filter(readable).reduce((count, n) => count + squash(n.ownText).length, 0)
		const ownChars = runs.reduce((count, n) => count + squash(n.ownText).length, 0)
		return pageChars > 0 && ownChars * 2 < pageChars
	})
}
