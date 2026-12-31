export function normalizeDeskPath(rawPath) {
	if (!rawPath || typeof rawPath !== "string") return "";
	let clean = rawPath.split("#")[0].split("?")[0].trim();
	try {
		clean = decodeURIComponent(clean);
	} catch (e) {
		void e;
	}
	clean = clean.replace(/\/+$/, "");
	if (clean === "/desk" || clean === "/app") return "/app";
	if (clean.startsWith("/desk/")) {
		clean = "/app/" + clean.slice("/desk/".length);
	}
	return clean.toLowerCase();
}

export function getRouteMatchScore(itemRoute, currentPath) {
	if (!itemRoute || itemRoute.startsWith("http://") || itemRoute.startsWith("https://")) {
		return 0;
	}
	const target = normalizeDeskPath(itemRoute);
	const current = normalizeDeskPath(currentPath);
	if (!target || !current) return 0;

	if (target === "/app") {
		return current === "/app" || current === "/app/home" || current === "/app/desktop"
			? 10
			: 0;
	}

	const candidates = [current];
	const parts = current.split("/").filter(Boolean);
	if (parts[0] === "app" && parts.length >= 3) {
		candidates.push("/app/" + parts.slice(2).join("/"));
	}

	let best = 0;
	for (let i = 0; i < candidates.length; i++) {
		const cand = candidates[i];

		const exactBonus = i === 0 ? 6 : 5;

		if (cand === target) {
			best = Math.max(best, target.length * 10 + exactBonus);
			continue;
		}

		if (cand === target + "/view/list" || target === cand + "/view/list") {
			best = Math.max(best, target.length * 10 + 3);
			continue;
		}

		if (cand.startsWith(target + "/")) {
			best = Math.max(best, target.length * 10);
		}
	}

	return best;
}

export function findBestActiveNodeId(items, currentPath) {
	let bestId = null;
	let bestScore = 0;

	function walk(nodes) {
		for (const node of nodes || []) {
			if (node.route && !node.is_external) {
				const score = getRouteMatchScore(node.route, currentPath);
				if (score > bestScore) {
					bestScore = score;
					bestId = node.id;
				}
			}
			if (node.children && node.children.length) {
				walk(node.children);
			}
		}
	}

	walk(items);
	return bestId;
}

export function findAncestorIds(items, targetId) {
	const ancestors = new Set();

	function dfs(nodes, trail) {
		for (const node of nodes || []) {
			if (node.id === targetId) {
				trail.forEach((id) => ancestors.add(id));
				return true;
			}
			if (node.children && node.children.length) {
				if (dfs(node.children, [...trail, node.id])) {
					return true;
				}
			}
		}
		return false;
	}

	if (targetId) {
		dfs(items, []);
	}
	return ancestors;
}

export function navigateTo(route, { openInNewTab = false } = {}) {
	if (!route) return;

	if (openInNewTab) {
		window.open(route, "_blank", "noopener,noreferrer");
		return;
	}

	const isDeskPath = route.startsWith("/app") || route.startsWith("/desk");
	if (isDeskPath && window.frappe && typeof frappe.set_route === "function") {
		const [pathPart, queryPart] = route.split("?");
		if (queryPart) {
			frappe.route_options = Object.fromEntries(new URLSearchParams(queryPart));
		}

		frappe.set_route(pathPart);
		return;
	}

	window.location.href = route;
}

export function openGlobalSearch() {
	if (window.frappe?.app?.awesome_bar) {
		const awesomeBar = frappe.app.awesome_bar;
		if (typeof awesomeBar.is_open === "function" && awesomeBar.is_open()) {
			awesomeBar.close();
		} else if (typeof awesomeBar.open === "function") {
			awesomeBar.open();
		}
		return;
	}

	const searchInput = document.querySelector("#navbar-search");
	if (searchInput) {
		searchInput.focus();
		searchInput.select?.();
		return;
	}

	if (window.frappe?.searchdialog?.search?.search_dialog) {
		frappe.searchdialog.search.search_dialog.show();
	}
}

export function toggleNotifications() {
	if (window.frappe?.ui?.sidebar_panels?.toggle) {
		frappe.ui.sidebar_panels.toggle("notifications");
		return;
	}
	const candidates = document.querySelectorAll(
		"header .dropdown-notifications .nav-link, header .notifications-icon, .navbar .dropdown-notifications > a"
	);
	for (const el of candidates) {
		if (!el.closest("#custom-theme-sidebar-root")) {
			el.click();
			return;
		}
	}
}

export function getCurrentTheme() {
	const html = document.documentElement;
	const attr = (
		html.getAttribute("data-theme") ||
		html.getAttribute("data-theme-mode") ||
		""
	).toLowerCase();
	if (attr === "dark") return "dark";
	if (attr === "automatic") {
		return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light";
	}
	return "light";
}

export function toggleDeskTheme() {
	const next = getCurrentTheme() === "dark" ? "light" : "dark";
	const root = document.documentElement;
	root.setAttribute("data-theme-mode", next);
	root.setAttribute("data-theme", next);

	if (window.frappe?.ui?.set_theme) {
		try {
			frappe.ui.set_theme();
		} catch (e) {
			void e;
		}
	}

	if (window.frappe?.xcall && frappe.session?.user && frappe.session.user !== "Guest") {
		const themeName = next === "dark" ? "Dark" : "Light";
		frappe
			.xcall("frappe.core.doctype.user.user.switch_theme", { theme: themeName })
			.catch(() => {});
	}
	return next;
}

export function executeMenuAction(actionKey) {
	switch (actionKey) {
		case "my_profile":
			if (window.frappe?.session?.user) {
				navigateTo(`/app/user/${encodeURIComponent(frappe.session.user)}`);
			}
			break;
		case "my_settings":
			if (window.frappe?.ui?.open_user_settings) {
				frappe.ui.open_user_settings();
			} else if (window.frappe?.session?.user) {
				navigateTo(`/app/user/${encodeURIComponent(frappe.session.user)}`);
			}
			break;
		case "session_defaults":
			if (window.frappe?.ui?.toolbar?.setup_session_defaults) {
				frappe.ui.toolbar.setup_session_defaults();
			}
			break;
		case "toggle_theme":
			toggleDeskTheme();
			break;
		case "reload_cache":
			if (window.frappe?.ui?.toolbar?.clear_cache) {
				frappe.ui.toolbar.clear_cache();
			} else {
				window.location.reload();
			}
			break;
		case "keyboard_shortcuts":
			if (window.frappe?.ui?.keys?.show_keyboard_shortcut_dialog) {
				frappe.ui.keys.show_keyboard_shortcut_dialog();
			}
			break;
		case "about":
			if (window.frappe?.ui?.toolbar?.show_about) {
				frappe.ui.toolbar.show_about();
			}
			break;
		case "logout":
			if (window.frappe?.app?.logout) {
				frappe.app.logout();
			} else {
				window.location.href = "/?cmd=logout";
			}
			break;
		default:
			break;
	}
}
