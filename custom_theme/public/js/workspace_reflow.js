const HIDDEN_CLASS = "sf-ws-hidden-block";

function isWorkspaceEditMode(editorEl) {
	if (!editorEl) return true;

	if (window.frappe?.workspace && frappe.workspace.is_read_only === false) {
		return true;
	}

	if (editorEl.querySelector(".edit-mode, [contenteditable='true']")) {
		return true;
	}
	return false;
}

function classifyBlock(blockEl) {
	const content = blockEl.querySelector(":scope > .ce-block__content");
	if (!content) {
		return { kind: "widget", empty: true };
	}

	const firstChild = content.firstElementChild;
	if (!firstChild) {
		return { kind: "widget", empty: true };
	}

	if (
		firstChild.classList.contains("spacer") ||
		content.querySelector(":scope > .widget.spacer")
	) {
		return { kind: "spacer", empty: false };
	}

	const headerEl = firstChild.classList.contains("ce-header")
		? firstChild
		: content.querySelector(":scope > .ce-header");
	if (headerEl) {
		const text = (headerEl.textContent || "").replace(/\u00a0/g, "").trim();
		return { kind: "header", empty: !text };
	}

	const paraEl = firstChild.classList.contains("ce-paragraph")
		? firstChild
		: content.querySelector(":scope > .ce-paragraph");
	if (paraEl) {
		const text = (paraEl.textContent || "").replace(/\u00a0/g, "").trim();
		const hasMedia = Boolean(paraEl.querySelector("img, svg, iframe, video, a, button"));
		return { kind: "paragraph", empty: !text && !hasMedia };
	}

	const widgetEl = content.querySelector(".widget");
	if (!widgetEl) {
		const hasAnyContent =
			firstChild.children.length > 0 || (firstChild.textContent || "").trim().length > 0;
		return { kind: "widget", empty: !hasAnyContent };
	}

	if (widgetEl.style.display === "none" || blockEl.style.display === "none") {
		return { kind: "widget", empty: true };
	}

	if (widgetEl.classList.contains("links-widget-box")) {
		const links = widgetEl.querySelectorAll(".link-item");
		if (links.length === 0) {
			return { kind: "widget", empty: true };
		}
	}

	return { kind: "widget", empty: false };
}

function updateShortcutDividers(redactor) {
	const visibleBlocks = Array.from(redactor.children).filter(
		(el) =>
			el.classList.contains("ce-block") &&
			!el.classList.contains(HIDDEN_CLASS) &&
			el.style.display !== "none"
	);

	const visibleShortcuts = visibleBlocks.filter((el) =>
		el.querySelector(".shortcut-widget-box")
	);
	if (!visibleShortcuts.length) return;

	for (let i = 0; i < visibleShortcuts.length; i++) {
		const current = visibleShortcuts[i];
		const next = visibleShortcuts[i + 1];
		const divider = current.querySelector(".divider");
		if (!divider) continue;

		const isLastInRow = !next || Math.abs(next.offsetTop - current.offsetTop) > 10;
		divider.classList.toggle("hidden", isLastInRow);
	}
}

export function reflowWorkspaces() {
	const editors = document.querySelectorAll(".codex-editor");
	if (!editors.length) return;

	editors.forEach((editor) => {
		const redactor = editor.querySelector(".codex-editor__redactor");
		if (!redactor) return;

		const blocks = Array.from(redactor.children).filter((el) =>
			el.classList.contains("ce-block")
		);
		if (!blocks.length) return;

		if (isWorkspaceEditMode(editor)) {
			blocks.forEach((b) => b.classList.remove(HIDDEN_CLASS));
			return;
		}

		const items = blocks.map((el) => ({
			el,
			...classifyBlock(el),
			hide: false,
		}));

		for (const item of items) {
			if (item.empty) {
				item.hide = true;
			}
		}

		for (let i = 0; i < items.length; i++) {
			if (items[i].kind !== "header" || items[i].hide) continue;

			let hasVisibleContent = false;
			for (let j = i + 1; j < items.length; j++) {
				if (items[j].kind === "header") break;
				if (
					(items[j].kind === "widget" || items[j].kind === "paragraph") &&
					!items[j].hide
				) {
					hasVisibleContent = true;
					break;
				}
			}
			if (!hasVisibleContent) {
				items[i].hide = true;
			}
		}

		let seenVisibleNonSpacer = false;
		let prevWasVisibleSpacer = false;
		for (const item of items) {
			if (item.hide) continue;
			if (item.kind === "spacer") {
				if (!seenVisibleNonSpacer || prevWasVisibleSpacer) {
					item.hide = true;
				} else {
					prevWasVisibleSpacer = true;
				}
			} else {
				seenVisibleNonSpacer = true;
				prevWasVisibleSpacer = false;
			}
		}
		for (let i = items.length - 1; i >= 0; i--) {
			if (items[i].hide) continue;
			if (items[i].kind === "spacer") {
				items[i].hide = true;
			} else {
				break;
			}
		}

		for (const item of items) {
			const hasClass = item.el.classList.contains(HIDDEN_CLASS);
			if (item.hide && !hasClass) {
				item.el.classList.add(HIDDEN_CLASS);
			} else if (!item.hide && hasClass) {
				item.el.classList.remove(HIDDEN_CLASS);
			}
		}

		updateShortcutDividers(redactor);
	});
}

let initialized = false;
let rafId = null;

function scheduleReflow() {
	if (rafId !== null) return;
	rafId = requestAnimationFrame(() => {
		rafId = null;
		reflowWorkspaces();
	});
}

export function initWorkspaceReflow() {
	if (initialized) return;
	initialized = true;

	const targetRoot = document.getElementById("body") || document.body;
	if (targetRoot && typeof MutationObserver !== "undefined") {
		const observer = new MutationObserver((mutations) => {
			for (const m of mutations) {
				const node = m.target instanceof Element ? m.target : m.target?.parentElement;
				if (!node) continue;
				if (
					node.closest?.(".codex-editor") ||
					node.querySelector?.(".codex-editor") ||
					node.classList?.contains("codex-editor")
				) {
					scheduleReflow();
					break;
				}
			}
		});

		observer.observe(targetRoot, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["class", "style", "contenteditable"],
		});
	}

	if (window.frappe?.router?.on) {
		frappe.router.on("change", scheduleReflow);
	}
	if (window.jQuery) {
		window.jQuery(document).on("page-change.custom_theme-ws", scheduleReflow);
	}
	window.addEventListener("resize", scheduleReflow, { passive: true });

	scheduleReflow();
}
