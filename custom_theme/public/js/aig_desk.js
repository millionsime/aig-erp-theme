// AIG theme: swap default ERP desktop icons with the themed black/yellow copies.
// No core code is touched - we only rewrite asset URLs at runtime.

const AIG_ICON_BASE = "/assets/custom_theme/icons/desktop_icons";
const AIG_LOGO = "/assets/custom_theme/images/aig_logo.png";

// Matches icon URLs from frappe, erpnext or hrms, in any variant (solid, subtle, ...)
const CORE_ICON_RE =
	/\/assets\/(frappe|erpnext|hrms)\/icons\/desktop_icons\/([^/]+)\/([^/]+\.svg)/;

// App brand logos rendered on the desk (Framework, Frappe HR tiles)
const CORE_LOGO_RE = /\/assets\/(frappe|erpnext|hrms)\/images\/([^/]+\.svg)/;

function remap_icon(img) {
	const src = img.getAttribute("src") || "";
	let themed = null;
	const icon_match = src.match(CORE_ICON_RE);
	if (icon_match) {
		themed = `${AIG_ICON_BASE}/${icon_match[2]}/${icon_match[3]}`;
	} else {
		const logo_match = src.match(CORE_LOGO_RE);
		// Only swap logos we actually ship a themed copy for.
		if (logo_match && logo_match[2] !== "erpnext-logo.svg") {
			const themed_logo = `/assets/custom_theme/images/${logo_match[2]}`;
			img.setAttribute("data-aig-themed-logo", themed_logo);
			themed = themed_logo;
		}
	}
	if (themed && img.getAttribute("src") !== themed) {
		img.setAttribute("src", themed);
	}
}

// Header brand logo (desk navbar) and the boot splash image.
// Server-side these come from Navbar Settings / Website Settings, but the
// desktop page is also cached in localStorage client-side, so keep a
// runtime swap as a fallback for stale caches.
function swap_brand_logos() {
	document.querySelectorAll("#brand-logo, .navbar-home img, .splash img").forEach((img) => {
		if (img.getAttribute("src") !== AIG_LOGO) {
			img.setAttribute("src", AIG_LOGO);
		}
	});
}

function recolor_desktop_icons() {
	document
		.querySelectorAll('img[src*="/icons/desktop_icons/"], img[src*="-logo.svg"]')
		.forEach(remap_icon);
	swap_brand_logos();
}

recolor_desktop_icons();

// The sidebar/workspace icons render after boot and re-render on navigation;
// re-apply whenever the DOM changes. Remapped URLs no longer match the regex,
// so this is a no-op for already-themed icons (no loop).
const aig_icon_observer = new MutationObserver(recolor_desktop_icons);
aig_icon_observer.observe(document.body, { childList: true, subtree: true });

/* AIG Phase 02.4: AIG home with Phase 04.1 navigation. */
(function () {
	"use strict";
	const id = "aig-home-02",
		logo = "/assets/custom_theme/images/aig_logo.png";
	let hidden = false,
		generation = 0;
	let pending = null,
		lastPath = "",
		navHeader = null;
	const el = (tag, cls, txt) => {
		const n = document.createElement(tag);
		if (cls) n.className = cls;
		if (txt != null) n.textContent = txt;
		return n;
	};
	const button = (text, fn, cls = "") => {
		const b = el("button", cls, text);
		b.type = "button";
		b.onclick = fn;
		return b;
	};
	const can = (dt, kind = "read") => {
		const f = window.frappe;
		return !!(
			f &&
			f.model &&
			typeof f.model["can_" + kind] === "function" &&
			f.model["can_" + kind](dt)
		);
	};
	function go(dt) {
		navigate(() => frappe.set_route("List", dt));
	}
	function remove() {
		if (document.getElementById(id)) {
			generation++;
			refreshHome = null;
			document.getElementById(id).remove();
		}
		document.body.classList.remove("aig-home-active");
	}
	function launcher(path, hash) {
		return (
			/^\/(?:desk|app)(?:\/(?:desktop|home))?\/?$/i.test(path) &&
			/^(?:#\/?(?:desktop|home|desk)?\/?)?$/i.test(hash)
		);
	}
	function isHome() {
		return launcher(location.pathname, location.hash);
	}
	function homeLinks(root) {
		for (const link of root.querySelectorAll("a[href]")) {
			const raw = link.getAttribute("href")?.trim();
			if (
				!raw ||
				raw === "#" ||
				raw === "/desk" ||
				raw.startsWith("?") ||
				raw.startsWith("javascript:")
			)
				continue;
			let url;
			try {
				url = new URL(link.getAttribute("href"), location.href);
			} catch {
				continue;
			}
			if (
				url.origin === location.origin &&
				launcher(url.pathname, url.hash) &&
				link.getAttribute("href") !== "/desk"
			) {
				link.setAttribute("href", "/desk");
			}
		}
	}
	document.addEventListener(
		"click",
		(event) => {
			const target = event.target?.closest?.("a[href],[data-route]");
			if (!target || event.defaultPrevented) return;
			const route = target.getAttribute("data-route") || "";
			let url;
			try {
				if (target.getAttribute("href"))
					url = new URL(target.getAttribute("href"), location.href);
			} catch {
				return;
			}
			if (url && url.origin !== location.origin) return;
			if (
				(url && launcher(url.pathname, url.hash) && target.getAttribute("href") !== "#") ||
				(!url && /^\/?(?:desktop|home|desk|app)\/?$/i.test(route))
			) {
				if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
				event.preventDefault();
				event.stopImmediatePropagation();
				if (!isHome()) location.assign("/desk");
			}
		},
		true
	);

	function list(dt, filters, fields, limit = 5) {
		return new Promise((resolve, reject) =>
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: dt,
					filters,
					fields,
					limit_page_length: limit,
					order_by: "modified desc",
				},
				callback: (r) => resolve(r.message || []),
				error: reject,
				quiet: true,
			})
		);
	}
	function count(dt, filters) {
		return new Promise((resolve, reject) =>
			frappe.call({
				method: "frappe.client.get_count",
				args: { doctype: dt, filters },
				callback: (r) => resolve(r.message),
				error: reject,
				quiet: true,
			})
		);
	}
	// AIG Phase 09
	let refreshHome = null,
		badgeSerial = 0,
		liveBound = false;
	function number09(n) {
		if (typeof n === "string" && /^\d+$/.test(n)) n = Number(n);
		if (!Number.isSafeInteger(n) || n < 0) throw Error("Invalid count");
		return n;
	}
	async function refreshBadge() {
		const user = frappe.session.user,
			serial = ++badgeSerial;
		if (!user || user === "Guest" || document.hidden) return;
		let n = null;
		try {
			n = number09(await count("Notification Log", { for_user: user, read: 0 }));
		} catch {
			/* Optional UI operation. Keep the existing view. */
		}
		if (serial !== badgeSerial || frappe.session.user !== user) return;
		for (const b of document.querySelectorAll(".a07-bell")) {
			const dot = b.querySelector(".a09-badge");
			if (!dot) continue;
			const str = n > 99 ? "99+" : n ? String(n) : "";
			if (dot.textContent !== str) dot.textContent = str;
			dot.hidden = !str;
			b.setAttribute("aria-label", n ? "Notifications, " + n + " unread" : "Notifications");
		}
	}
	function bindLive() {
		if (liveBound) return;
		liveBound = true;
		let waiting = false;
		const update = () => {
			if (document.hidden || !frappe.session?.user || frappe.session.user === "Guest")
				return;
			refreshBadge();
			refreshHome?.();
		};
		const schedule = () => {
			if (waiting) return;
			waiting = true;
			setTimeout(() => {
				waiting = false;
				update();
			}, 450);
		};
		for (const event of ["notification", "notification_update", "list_update", "doc_update"]) {
			try {
				frappe.realtime?.on?.(event, (data) => {
					if (
						event.includes("notification") ||
						!data?.doctype ||
						[
							"Notification Log",
							"Workflow Action",
							"ToDo",
							"Project",
							"Material Request",
						].includes(data.doctype)
					)
						schedule();
				});
			} catch {
				/* Optional UI operation. Keep the existing view. */
			}
		}
		document.addEventListener("visibilitychange", () => {
			if (!document.hidden) schedule();
		});
		window.addEventListener("focus", schedule);
		setInterval(update, 60000);
	}
	function page09(spec, start, size) {
		return new Promise((resolve, reject) =>
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: spec.dt,
					filters: spec.filters,
					fields: spec.fields,
					limit_start: start,
					limit_page_length: size,
					order_by: spec.order || "modified desc, name desc",
				},
				callback: (r) =>
					Array.isArray(r?.message) && !r.exc
						? resolve(r.message)
						: reject(Error("Unavailable")),
				error: reject,
				quiet: true,
			})
		);
	}
	// AIG Complete 16
	function day16() {
		const date = window.frappe?.datetime?.get_today?.();
		if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
		const now = new Date();
		return [
			now.getFullYear(),
			String(now.getMonth() + 1).padStart(2, "0"),
			String(now.getDate()).padStart(2, "0"),
		].join("-");
	}
	function dates16(spec, row, node) {
		if (spec.dt !== "ToDo" || !row.date) return;
		const day = day16(),
			date = String(row.date).slice(0, 10);
		if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > day) return;
		const target = node.querySelector("small");
		target.textContent = date === day ? "Due today" : "Overdue · " + date;
		target.classList.add(date === day ? "a16-today" : "a16-late");
	}
	function permitted16(dt, action = "read") {
		try {
			return (
				typeof dt === "string" &&
				!!dt &&
				!["Desktop", "Workspace", "Workspace Sidebar", "Desktop Icon"].includes(dt) &&
				can(dt, action)
			);
		} catch {
			return false;
		}
	}
	function directory16(leave = () => {}, createOnly = false) {
		if (document.getElementById("a16-directory")) return;
		const user = frappe.session.user;
		const types = new Set(aig06Modules.flatMap((row) => row[2]));
		const allowed = frappe.boot.user?.can_read;
		if (Array.isArray(allowed))
			for (const dt of allowed) if (typeof dt === "string") types.add(dt);
		const meta = (dt) => window.locals?.DocType?.[dt] || {};
		const single = (dt) => dt === "System Settings" || !!meta(dt).issingle;
		const creatable = (dt) => permitted16(dt, "create") && !single(dt) && !meta(dt).istable;
		const entries = Array.from(types)
			.filter((dt) => permitted16(dt) && !meta(dt).istable)
			.sort((a, b) => a.localeCompare(b));
		const box = el("dialog", "a07-inbox a10-browser a16-directory");
		box.id = "a16-directory";
		box.setAttribute("aria-label", "Document directory");
		const header = el("div", "modal-header"),
			close = button("×", () => box.close(), "close");
		close.setAttribute("aria-label", "Close directory");
		header.append(el("h4", "modal-title", "Document directory"), close);
		const tools = el("div", "a10-tools"),
			query = el("input", "a16-query"),
			mode = el("select", "a16-mode");
		query.type = "search";
		query.value = "";
		query.placeholder = "Find a document type";
		query.setAttribute("aria-label", query.placeholder);
		mode.setAttribute("aria-label", "Available actions");
		mode.append(el("option", "", "All documents"), el("option", "", "Can create"));
		mode.selectedIndex = createOnly ? 1 : 0;
		const body = el("div", "a16-body"),
			footer = el("div", "modal-footer"),
			info = el("small", "a16-info");
		info.setAttribute("role", "status");
		let offset = 0,
			busy = false;
		const prev = button("Previous", () => render(offset - 10), "btn btn-default"),
			next = button("Next", () => render(offset + 10), "btn btn-primary");
		tools.append(query, mode);
		footer.append(info, prev, next);
		box.append(header, tools, body, footer);
		const live = () => box.isConnected && user === frappe.session.user;
		async function open(dt, create) {
			if (busy || !live() || !permitted16(dt) || (create && !creatable(dt))) return;
			busy = true;
			info.textContent = "Opening…";
			try {
				if (frappe.model.with_doctype) await frappe.model.with_doctype(dt);
				if (!live() || !permitted16(dt)) return;
				if (meta(dt).istable || (create && !creatable(dt))) {
					info.textContent = "No standalone form available.";
					return;
				}
				const action = () =>
					create
						? frappe.new_doc(dt)
						: single(dt)
						? frappe.set_route("Form", dt, dt)
						: frappe.set_route("List", dt);
				box.close();
				leave();
				if (isHome()) navigate(action, create);
				else await action();
			} catch {
				if (live()) info.textContent = "Unable to open. Check your access and retry.";
			} finally {
				busy = false;
			}
		}
		function render(start = 0) {
			if (!live()) return;
			const words = query.value.toLowerCase().trim().split(/\s+/);
			const matches = entries.filter(
				(dt) =>
					permitted16(dt) &&
					!meta(dt).istable &&
					(!mode.selectedIndex || creatable(dt)) &&
					words.every((w) => dt.toLowerCase().includes(w))
			);
			offset = Math.max(
				0,
				Math.min(start, Math.max(0, Math.floor((matches.length - 1) / 10) * 10))
			);
			body.replaceChildren();
			for (const dt of matches.slice(offset, offset + 10)) {
				const row = el("div", "a16-row"),
					link = button(dt, () => open(dt, false), "a16-link");
				row.append(link);
				if (creatable(dt)) {
					const add = button("+ New", () => open(dt, true), "a16-add");
					add.setAttribute("aria-label", "Create " + dt);
					row.append(add);
				}
				body.append(row);
			}
			if (!matches.length) body.textContent = "No matching documents.";
			info.textContent = matches.length
				? offset +
				  1 +
				  "–" +
				  Math.min(offset + 10, matches.length) +
				  " of " +
				  matches.length
				: "0 results";
			prev.disabled = offset === 0;
			next.disabled = offset + 10 >= matches.length;
			box.scrollTop = 0;
		}
		query.addEventListener("input", () => render());
		mode.addEventListener("change", () => render());
		query.addEventListener("keydown", (e) => {
			if (e.key === "Enter" && !e.isComposing) {
				e.preventDefault();
				body.querySelector(mode.selectedIndex ? ".a16-add" : ".a16-link")?.click();
			}
		});
		document.body.append(box);
		box.addEventListener("close", () => box.remove());
		box.showModal();
		render();
		query.focus();
	}
	function row09(spec, r) {
		const dt = r.reference_doctype || r.reference_type || spec.dt;
		const target = r.reference_name || r.name;
		const linked = target && dt && can(dt);
		const title =
			String(r.description || r.project_name || r.reference_name || r.name)
				.replace(/<[^>]*>/g, " ")
				.replace(/\s+/g, " ")
				.trim()
				.slice(0, 110) || r.name;
		const item = linked
			? button(
					"",
					() => {
						if (!can(dt)) return;
						document.getElementById("a09-list")?.close();
						navigate(() => frappe.set_route("Form", dt, target));
					},
					"aig02-row a09-entry"
			  )
			: el("div", "aig02-row a09-entry");
		item.append(
			el("span", "", title),
			el(
				"small",
				"",
				r.date || (r.status && spec.dt !== "Workflow Action" && r.status) || dt
			)
		);
		dates16(spec, r, item);
		return item;
	}
	// AIG Phase 10
	function browse09(spec, user) {
		const inbox = spec.dt === "Notification Log";
		const key = inbox ? "a07-inbox" : "a09-list";
		if ((!inbox && !can(spec.dt)) || document.getElementById(key)) return;
		const box = el("dialog", "a07-inbox a09-browser a10-browser");
		box.id = key;
		box.setAttribute("aria-label", spec.label);
		const top = el("div", "modal-header"),
			close = button("×", () => box.close(), "close");
		close.setAttribute("aria-label", "Close");
		top.append(el("h4", "modal-title", spec.label), close);
		const tools = el("div", "a10-tools"),
			query = el("input", "a10-query");
		const [field, hint] = {
			ToDo: ["description", "Search task descriptions"],
			"Material Request": ["name", "Search request IDs"],
			"Workflow Action": ["reference_name", "Search document IDs"],
			Project: ["project_name", "Search project names"],
			"Notification Log": ["subject", "Search notifications"],
		}[spec.dt];
		query.type = "search";
		query.value = "";
		query.placeholder = hint;
		query.setAttribute("aria-label", hint);
		query.maxLength = 100;
		const choice = el("select", "a10-filter");
		choice.setAttribute("aria-label", inbox ? "Read status" : "Sort by last update");
		for (const label of inbox ? ["All", "Unread", "Read"] : ["Newest first", "Oldest first"]) {
			choice.append(el("option", "", label));
		}
		choice.selectedIndex = 0;
		let offset = 0,
			request = 0,
			term = "",
			mode = 0;
		const due = el("select", "a16-due");
		due.setAttribute("aria-label", "Task due date");
		for (const label of ["All due dates", "Overdue", "Due today", "Upcoming"])
			due.append(el("option", "", label));
		due.selectedIndex = 0;
		let dueMode = 0;
		const submit = () => {
			term = query.value.trim();
			mode = choice.selectedIndex;
			dueMode = due.selectedIndex;
			return load(0);
		};
		if (spec.dt === "ToDo") {
			tools.append(due);
			due.addEventListener("change", submit);
		}
		const reset = () => {
			due.selectedIndex = 0;
			query.value = "";
			choice.selectedIndex = 0;
			query.focus();
			return submit();
		};
		tools.append(
			query,
			choice,
			button("Search", submit, "a10-find"),
			button("Reset", reset, "a10-reset")
		);
		choice.addEventListener("change", submit);
		query.addEventListener("keydown", (e) => {
			if (e.key === "Enter" && !e.isComposing) {
				e.preventDefault();
				submit();
			}
		});
		query.addEventListener("search", () => {
			if (!query.value && term) submit();
		});
		const feed = el("div", "a07-feed"),
			foot = el("div", "modal-footer"),
			info = el("small");
		info.setAttribute("role", "status");
		feed.setAttribute("aria-live", "polite");
		const prev = button("Previous", () => load(offset - 15), "btn btn-default"),
			next = button("Next", () => load(offset + 15), "btn btn-primary");
		foot.append(info, prev, next);
		box.append(top, tools, feed, foot);
		document.body.append(box);
		box.addEventListener("close", () => {
			request++;
			box.remove();
		});
		box.showModal();
		function note(r) {
			const dt = r.document_type,
				ref = r.document_name;
			const item =
				dt && ref && can(dt)
					? button(
							"",
							() => {
								if (can(dt)) {
									box.close();
									navigate(() => frappe.set_route("Form", dt, ref));
								}
							},
							"a07-note"
					  )
					: el("div", "a07-note");
			if (!Number(r.read)) item.classList.add("a07-unread");
			item.append(
				el(
					"span",
					"",
					String(r.subject || "Notification")
						.replace(/<[^>]*>/g, "")
						.trim()
				),
				el("small", "", String(r.creation || "").slice(0, 16))
			);
			return item;
		}
		async function load(start) {
			const seq = ++request;
			const live = () => seq === request && box.isConnected && frappe.session.user === user;
			const filters = { ...spec.filters };
			if (spec.dt === "ToDo" && dueMode)
				filters.date = [["", "<", "=", ">"][dueMode], day16()];
			if (term) filters[field] = ["like", "%" + term + "%"];
			if (inbox && mode) filters.read = mode === 1 ? 0 : 1;
			const order = inbox
				? "creation desc, name desc"
				: mode === 1
				? "modified asc, name asc"
				: "modified desc, name desc";
			feed.textContent = "Loading…";
			prev.disabled = next.disabled = true;
			info.textContent = "";
			try {
				const rows = await page09({ ...spec, filters, order }, start, 16);
				if (!live()) return;
				offset = start;
				feed.replaceChildren();
				for (const r of rows.slice(0, 15)) feed.append(inbox ? note(r) : row09(spec, r));
				if (!rows.length)
					feed.textContent =
						term || dueMode || (inbox && mode) ? "No matching records." : spec.empty;
				info.textContent = rows.length
					? start + 1 + "–" + (start + Math.min(15, rows.length))
					: "";
				prev.disabled = start === 0;
				next.disabled = rows.length <= 15;
				box.scrollTop = 0;
			} catch {
				if (live())
					feed.replaceChildren(
						button(
							"Could not load records. Retry",
							() => load(start),
							"btn btn-default"
						)
					);
			}
		}
		return load(0);
	}
	// AIG Phase 15
	function installHomeLayout(user, bar, cards, panels) {
		const key = JSON.stringify(["aig15", frappe.boot.sitename || location.host, user, "home"]);
		const groups = [
			{ name: "Summary cards", root: cards },
			{ name: "Detail panels", root: panels },
		]
			.map((g) => ({ ...g, nodes: Array.from(g.root.children) }))
			.filter((g) => g.nodes.length);
		if (!groups.length) return;
		const defaults = () =>
			groups.map((g) =>
				g.nodes.map((node) => ({ node, id: node.dataset.a15, visible: true }))
			);
		function read() {
			const state = defaults();
			try {
				const saved = JSON.parse(window.localStorage.getItem(key) || "[]");
				if (!Array.isArray(saved)) return state;
				for (const rows of state) {
					const order = (x) => saved.findIndex((s) => s?.id === x.id);
					for (const x of rows) x.visible = saved[order(x)]?.visible !== false;
					const index = (x) => (order(x) < 0 ? saved.length : order(x));
					rows.sort((a, b) => index(a) - index(b));
				}
			} catch {
				/* Optional UI operation. Keep the existing view. */
			}
			return state.flat().some((x) => x.visible) ? state : defaults();
		}
		let currentLayout = read();
		function apply() {
			currentLayout.forEach((rows, i) => {
				const root = groups[i].root;
				for (const x of rows) x.node.hidden = !x.visible;
				root.replaceChildren(...rows.map((x) => x.node));
				root.hidden = !rows.some((x) => x.visible);
			});
		}
		const edit = button("Customize Home", show, "a15-edit");
		edit.setAttribute("aria-haspopup", "dialog");
		bar.append(edit);
		apply();
		function show() {
			if (frappe.session.user !== user || document.getElementById("a15-dialog")) return;
			let draft = currentLayout.map((rows) => rows.map((x) => ({ ...x })));
			const box = el("dialog", "a07-inbox a10-browser a15-dialog");
			box.id = "a15-dialog";
			box.setAttribute("aria-label", "Customize Home");
			const head = el("div", "modal-header"),
				close = button("×", () => box.close(), "close");
			close.setAttribute("aria-label", "Close without saving");
			head.append(el("h4", "modal-title", "Customize Home"), close);
			const content = el("div", "a15-content"),
				status = el("small", "a15-status"),
				footer = el("div", "modal-footer");
			status.setAttribute("role", "status");
			const restore = button(
				"Restore defaults",
				() => {
					draft = defaults();
					draw();
					status.textContent = "Select Save layout to restore the defaults.";
				},
				"btn btn-default a15-restore"
			);
			const save = button(
				"Save layout",
				() => {
					if (user !== frappe.session.user || !edit.isConnected) return;
					const prefs = draft.flat().map(({ id, visible }) => ({ id, visible }));
					if (!prefs.some((x) => x.visible)) {
						status.textContent = "Keep at least one card or panel visible.";
						return;
					}
					try {
						window.localStorage.setItem(key, JSON.stringify(prefs));
					} catch {
						status.textContent =
							"Browser storage is unavailable. Your layout has not changed.";
						return;
					}
					currentLayout = draft;
					apply();
					box.close();
				},
				"btn btn-primary a15-save"
			);
			footer.append(
				restore,
				button("Cancel", () => box.close(), "btn btn-default a15-cancel"),
				save
			);
			function draw() {
				content.replaceChildren();
				draft.forEach((rows, i) => {
					const section = el("section", "a15-section");
					section.append(el("h5", "", groups[i].name));
					rows.forEach((x, j) => {
						const title = x.node.dataset.a15Title;
						const line = el("div", "a15-line"),
							label = el("label"),
							check = el("input", "a15-check");
						check.type = "checkbox";
						check.checked = x.visible;
						check.addEventListener("change", () => {
							x.visible = check.checked;
							status.textContent = "";
						});
						label.append(check, el("span", "", title));
						line.append(label);
						for (const d of [-1, 1]) {
							const dest = j + d,
								arrow = button(
									d < 0 ? "↑" : "↓",
									() => {
										if (dest < 0 || dest >= rows.length) return;
										[rows[j], rows[dest]] = [rows[dest], rows[j]];
										draw();
										const target = content.children[i].children[dest + 1];
										const next = target.children[d < 0 ? 1 : 2];
										(next.disabled
											? target.querySelector(".a15-check")
											: next
										).focus();
										status.textContent =
											title + " moved to position " + (dest + 1) + ".";
									},
									d < 0 ? "a15-up" : "a15-down"
								);
							arrow.disabled = dest < 0 || dest >= rows.length;
							arrow.setAttribute(
								"aria-label",
								"Move " + title + (d < 0 ? " up" : " down")
							);
							line.append(arrow);
						}
						section.append(line);
					});
					content.append(section);
				});
			}
			draw();
			box.append(
				head,
				el(
					"p",
					"a15-help",
					"Choose what appears on Home. Use the arrows to change the order in each group."
				),
				content,
				status,
				footer
			);
			document.body.append(box);
			box.addEventListener("close", () => {
				box.remove();
				if (edit.isConnected) edit.focus();
			});
			box.showModal();
		}
	}
	function mount() {
		if (
			!window.frappe?.boot ||
			!frappe.session?.user ||
			frappe.session.user === "Guest" ||
			hidden ||
			!isHome() ||
			document.getElementById(id)
		)
			return;
		const token = ++generation,
			user = frappe.session.user,
			root = el("section", "", null);
		root.id = id;
		const side = el("aside", "aig02-side"),
			sideBrand = el("div", "aig23-sidebar-brand"),
			brand = el("img", "aig02-logo");
		brand.src = logo + "?v=024";
		brand.alt = "Adama Investment Group";
		sideBrand.append(brand, el("strong", "", "AIG ERP"));
		side.append(sideBrand);
		const searchSlot = el("div", "aig24-search-slot");
		const nav = el("nav", "aig23-nav");
		nav.setAttribute("aria-label", "AIG navigation");
		side.append(nav);
		const homeButton = navButton("Home", "home", () => {});
		homeButton.classList.add("active");
		homeButton.setAttribute("aria-current", "page");
		nav.append(homeButton, searchSlot);
		const art = el("div", "aig23-side-building");
		art.setAttribute("aria-hidden", "true");
		side.append(art);
		const main = el("main", "aig02-main"),
			tools = el("div", "aig24-tools"),
			hero = el("header", "aig02-hero");
		const copy = el("div");
		const name = frappe.boot.user?.full_name || frappe.session.user_fullname || user;
		copy.append(
			el("h1", "", "Welcome back, " + name.split(" ")[0]),
			el("p", "", "Here is what is happening at Adama Investment Group today."),
			el(
				"small",
				"",
				new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(new Date()) +
					"  ·  AIG ERP Portal"
			)
		);
		hero.append(copy, el("div", "aig02-art"));
		const heading = el("div", "aig24-heading");
		heading.append(
			el("strong", "", "Adama Investment Group"),
			el("small", "", "AIG Enterprise Resource Planning System")
		);
		tools.append(heading, aigBell(), accountControl(name, user));
		main.append(tools, hero);
		const cards = el("div", "aig02-cards"),
			panels = el("div", "aig02-panels");
		const specs = [
			{
				label: "My Tasks",
				dt: "ToDo",
				filters: { allocated_to: user, status: "Open" },
				fields: ["name", "description", "date", "reference_type", "reference_name"],
				icon: "Task",
				hint: "Open assignments",
				empty: "No open assignments.",
			},
			{
				label: "My Requests",
				dt: "Material Request",
				filters: { owner: user, docstatus: ["<", 2] },
				fields: ["name", "status"],
				icon: "Purchase Order",
				hint: "My material requests",
				empty: "No material requests.",
			},
			{
				label: "Pending Approvals",
				dt: "Workflow Action",
				filters: { status: "Open" },
				fields: ["name", "reference_doctype", "reference_name"],
				icon: "Task",
				hint: "Open workflow actions",
				empty: "No pending approvals.",
			},
			{
				label: "Active Projects",
				dt: "Project",
				filters: { status: "Open" },
				fields: ["name", "project_name", "status"],
				icon: "Project",
				hint: "Open projects",
				empty: "No open projects.",
			},
		].filter((s) => can(s.dt));
		function panel(title) {
			const p = el("article", "aig02-panel");
			p.append(el("h2", "", title));
			p.dataset.a15 = "panel:" + title;
			p.dataset.a15Title = title;
			panels.append(p);
			return p;
		}
		for (const s of specs) {
			const c = button("", () => browse09(s, user), "aig02-card a09-card"),
				symbol = el("span", "aig02-symbol"),
				detail = el("span", "a09-detail");
			symbol.append(icon(s.icon));
			s.value = el("strong", "", "…");
			s.note = el("small", "", s.hint);
			detail.append(el("span", "", s.label), s.value, s.note);
			c.append(symbol, detail);
			c.dataset.a15 = "card:" + s.dt;
			c.dataset.a15Title = s.label;
			cards.append(c);
			if (s.dt === "ToDo" || s.dt === "Workflow Action") {
				const p = panel(s.label);
				s.rows = el("div", "", "Loading…");
				p.append(
					s.rows,
					button("View all", () => browse09(s, user), "aig02-link")
				);
			}
		}
		const create = [
			["New task", "Task"],
			["Material request", "Material Request"],
			["Leave application", "Leave Application"],
			["Expense claim", "Expense Claim"],
			["Record attendance", "Attendance"],
			["Purchase order", "Purchase Order"],
			["Stock entry", "Stock Entry"],
			["New project", "Project"],
		].filter(([, dt]) => can(dt, "create"));
		if (create.length) {
			const p = panel("Quick Actions");
			for (const [label, dt] of create)
				p.append(
					button(
						label + "  ›",
						() => {
							if (can(dt, "create")) navigate(() => frappe.new_doc(dt), true);
						},
						"aig02-row"
					)
				);
		}
		const bar = el("div", "a09-bar"),
			stamp = el("small"),
			reload = button("Refresh", () => refreshHome?.(), "aig02-link");
		const shortcuts = el("div", "a16-shortcuts");
		shortcuts.append(
			button("Documents", () => directory16(), "a16-docs"),
			button("Quick access", () => quickAccess(() => {}), "a16-quick")
		);
		if (
			create.length ||
			aig06Modules.some((m) =>
				m[2].some(
					(dt) =>
						permitted16(dt) && permitted16(dt, "create") && dt !== "System Settings"
				)
			)
		)
			shortcuts.append(button("+ New", () => directory16(() => {}, true), "a16-new"));
		stamp.setAttribute("role", "status");
		bar.append(shortcuts, stamp, reload);
		main.append(bar, cards);
		if (!specs.length) {
			cards.hidden = true;
			stamp.hidden = true;
			reload.hidden = true;
		}
		if (panels.children.length) main.append(panels);
		installHomeLayout(user, bar, cards, panels);
		let serial = 0;
		refreshHome = async () => {
			if (token !== generation || user !== frappe.session.user) return;
			const run = ++serial,
				valid = () =>
					run === serial && token === generation && user === frappe.session.user;
			let failed = false;
			stamp.textContent = "Updating…";
			reload.disabled = true;
			await Promise.all(
				specs.map(async (s) => {
					try {
						const rows = await page09(s, 0, 6);
						let n = rows.length;
						if (n === 6) {
							try {
								n = number09(await count(s.dt, s.filters));
								if (n < 6) n = "6+";
							} catch {
								n = "6+";
							}
						}
						if (!valid()) return;
						s.value.textContent = String(n);
						s.note.textContent = s.hint;
						if (s.rows) {
							s.rows.replaceChildren();
							if (!rows.length) s.rows.append(el("p", "", s.empty));
							for (const r of rows.slice(0, 5)) s.rows.append(row09(s, r));
						}
					} catch {
						if (!valid()) return;
						failed = true;
						s.value.textContent = "—";
						s.note.textContent = "Unavailable";
						if (s.rows) s.rows.textContent = "Unable to load records.";
					}
				})
			);
			if (valid()) {
				stamp.textContent = failed
					? "Some records could not be loaded"
					: "Updated " +
					  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
				reload.disabled = false;
			}
		};
		refreshHome();
		const footer = el("footer", "aig02-footer");
		const identity = el("div", "aig23-footer-brand");
		const footerLogo = el("img", "aig23-footer-logo");
		footerLogo.src = logo + "?v=024";
		footerLogo.alt = "";
		const footerCopy = el("div", "aig23-footer-copy");
		footerCopy.append(
			el("strong", "", "Adama Investment Group"),
			el("span", "", "© " + new Date().getFullYear() + " All rights reserved.")
		);
		identity.append(footerLogo, footerCopy);
		const address = el("div", "aig23-footer-address");
		address.append(
			icon("map"),
			el(
				"span",
				"",
				"Around Franko, in previous bus station building, 2nd floor, Adama, Ethiopia"
			)
		);
		const powered = el("div", "aig23-footer-powered");
		powered.append(icon("code"), el("span", "", "Powered by AIG Tech"));
		footer.append(identity, address, powered);
		root.append(side, main, footer);
		document.body.append(root);
		document.body.classList.add("aig-home-active");
		decorateHeader();
		installSearch(searchSlot, nav, homeButton);
		setState("home");
		updateTab();
	}

	const paths = {
		search: "M21 21l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z",
		chevron: "M6 9l6 6 6-6",
		theme: "M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z",
		logout: "M10 17l5-5-5-5m5 5H3m10-8h7v16h-7",
		home: "M3 10 12 3l9 7v10h-6v-6H9v6H3z",
		Project: "M3 6h7l2 2h9v12H3z",
		Task: "M5 4h14v16H5zM8 9l2 2 5-5M8 15h8",
		Employee: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-2a8 8 0 0 1 16 0v2",
		"Sales Invoice": "M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8",
		"Purchase Order": "M4 4h16v16H4zM8 8h8M8 12h8M8 16h5",
		Item: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10",
		Asset: "M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6",
		Report: "M4 20h16M6 16v-5M12 16V4M18 16V8",
		"System Settings":
			"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",
		grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
		map: "M12 22S4 15 4 10a8 8 0 0 1 16 0c0 5-8 12-8 12zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
		code: "M8 6 2 12l6 6m8-12 6 6-6 6M14 4l-4 16",
	};
	function icon(key) {
		const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
		svg.setAttribute("viewBox", "0 0 24 24");
		svg.setAttribute("aria-hidden", "true");
		const p = document.createElementNS(svg.namespaceURI, "path");
		p.setAttribute("d", paths[key] || paths.grid);
		svg.append(p);
		return svg;
	}
	function navButton(label, key, fn) {
		const b = button("", fn, "aig23-nav-button");
		b.append(icon(key), el("span", "", label));
		return b;
	}
	function setState(value) {
		if (document.documentElement.dataset.aigDeskState !== value)
			document.documentElement.dataset.aigDeskState = value;
	}
	function decorateHeader() {
		if (!document.body) return;
		const brand =
			document.querySelector(".navbar-home") ||
			document.querySelector("#brand-logo")?.closest("a");
		const header =
			brand?.closest("header, .navbar") || document.querySelector("header.navbar, .navbar");
		if (!header || header.closest("#" + id)) return;
		if (navHeader !== header) {
			navHeader?.classList.remove("aig23-native-header");
			navHeader = header;
		}
		header.classList.add("aig23-native-header");
		if (!brand) return;
		brand.classList.add("aig23-native-brand");
		const img = brand.querySelector("img");
		if (img && img.getAttribute("src") !== logo) img.src = logo;
		if (!brand.dataset.aigHomeBound) {
			brand.dataset.aigHomeBound = "1";
			brand.addEventListener(
				"click",
				(e) => {
					if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
					e.preventDefault();
					e.stopImmediatePropagation();
					if (isHome()) {
						hidden = false;
						route();
					} else location.assign("/desk");
				},
				true
			);
		}
	}
	// AIG Phase 06. Each module opens its first readable destination.
	const aig06Modules = [
		["Projects", "Project", ["Project", "Timesheet", "Activity Type", "Project Type"]],
		["Tasks", "Task", ["Task", "ToDo", "Workflow Action"]],
		[
			"Human Resources",
			"Employee",
			[
				"Employee",
				"Attendance",
				"Employee Checkin",
				"Leave Application",
				"Leave Allocation",
				"Shift Assignment",
				"Department",
				"Designation",
				"Expense Claim",
				"Salary Slip",
				"Payroll Entry",
			],
		],
		[
			"Finance",
			"Sales Invoice",
			[
				"Sales Invoice",
				"Purchase Invoice",
				"Payment Entry",
				"Journal Entry",
				"Account",
				"Cost Center",
				"Budget",
				"Fiscal Year",
			],
		],
		[
			"Procurement",
			"Purchase Order",
			[
				"Purchase Order",
				"Material Request",
				"Request for Quotation",
				"Supplier Quotation",
				"Purchase Receipt",
				"Supplier",
			],
		],
		[
			"Inventory & Stock",
			"Item",
			[
				"Item",
				"Stock Entry",
				"Warehouse",
				"Stock Reconciliation",
				"Delivery Note",
				"Batch",
				"Serial No",
				"Item Group",
			],
		],
		[
			"Assets",
			"Asset",
			["Asset", "Asset Category", "Asset Movement", "Asset Repair", "Asset Maintenance"],
		],
		["Reports", "Report", ["Report"]],
		["Settings", "System Settings", ["System Settings"]],
	];
	// AIG Phase 11
	function accessStore(kind, user, write) {
		if (!user || user === "Guest" || frappe.session.user !== user) return write ? false : [];
		try {
			const key = JSON.stringify([
				"aig11",
				frappe.boot.sitename || location.host,
				user,
				kind,
			]);
			const storage = kind === "favorites" ? window.localStorage : window.sessionStorage;
			if (write) {
				if (write.length) storage.setItem(key, JSON.stringify(write));
				else storage.removeItem(key);
				return true;
			}
			const data = JSON.parse(storage.getItem(key) || "[]");
			return data
				.filter(
					(x) =>
						typeof x?.dt === "string" && typeof x.name === "string" && x.dt && x.name
				)
				.slice(0, 12);
		} catch {
			return write ? false : [];
		}
	}
	function sameDoc(a, b) {
		return !!a && !!b && a.dt === b.dt && a.name === b.name;
	}
	// AIG Phase 14
	function repaintStars() {
		for (const star of document.querySelectorAll(".a14-star")) star.paintFavorite?.();
	}
	window.addEventListener("storage", repaintStars);
	function changeFavorite(doc, user, feedback) {
		if (!doc || user !== frappe.session.user || !can(doc.dt)) {
			feedback.textContent = "Access unavailable.";
			return false;
		}
		const rows = accessStore("favorites", user),
			has = rows.some((r) => sameDoc(r, doc));
		if (!has && rows.length >= 12) {
			feedback.textContent = "Remove a favorite before adding another.";
			return false;
		}
		const updated = has
			? rows.filter((r) => !sameDoc(r, doc))
			: [{ dt: doc.dt, name: doc.name }, ...rows];
		if (!accessStore("favorites", user, updated)) {
			feedback.textContent = "Browser storage is unavailable.";
			return false;
		}
		feedback.textContent = has ? "Removed from favorites." : "Added to favorites.";
		repaintStars();
		return true;
	}
	function makeStar(doc, user, feedback, live) {
		const star = button(
			"",
			() => {
				if (!live() || user !== frappe.session.user) return;
				changeFavorite(doc, user, feedback);
				star.paintFavorite();
			},
			"a14-star"
		);
		star.paintFavorite = () => {
			const pinned = accessStore("favorites", user).some((r) => sameDoc(r, doc));
			const label =
				(pinned ? "Remove from favorites: " : "Add to favorites: ") +
				doc.dt +
				" · " +
				doc.name;
			star.title = label;
			star.setAttribute("aria-label", label);
			star.setAttribute("aria-pressed", String(pinned));
			const glyph = pinned ? "★" : "☆";
			if (star.textContent !== glyph) star.textContent = glyph;
		};
		star.paintFavorite();
		return star;
	}
	function updateFormStar(view, doc, user) {
		const slot = view.starSlot;
		if (!slot) return;
		if (!doc) {
			if (slot.children.length) slot.replaceChildren();
			slot.hidden = true;
			return;
		}
		if (sameDoc(doc, view.lastDoc) && view.lastUser === user && slot.children.length) return;
		const feedback = el("small", "a14-feedback");
		feedback.setAttribute("role", "status");
		const star = makeStar(
			doc,
			user,
			feedback,
			() => slot.isConnected && sameDoc(currentDoc(), doc)
		);
		slot.replaceChildren(star, feedback);
		slot.hidden = false;
	}
	function currentDoc() {
		const frm = window.cur_frm,
			r = frappe.get_route?.() || [];
		if (
			isHome() ||
			r[0] !== "Form" ||
			!frm?.doc ||
			frm.doc.__islocal ||
			frm.meta?.issingle ||
			frm.meta?.istable ||
			frm.doctype !== r[1] ||
			frm.doc.name !== r[2] ||
			!r[2] ||
			!can(r[1])
		)
			return null;
		return { dt: r[1], name: r[2] };
	}
	function recordVisit(view) {
		const doc = view.form ? currentDoc() : null,
			user = frappe.session.user;
		updateFormStar(view, doc, user);
		if (!doc) {
			view.lastDoc = null;
			return;
		}
		if (sameDoc(doc, view.lastDoc) && view.lastUser === user) return;
		view.lastDoc = doc;
		view.lastUser = user;
		const recent = accessStore("recent", user).filter((d) => !sameDoc(d, doc));
		accessStore("recent", user, [doc, ...recent].slice(0, 12));
	}
	function quickAccess(leave) {
		if (document.getElementById("a11-quick")) return;
		const user = frappe.session.user,
			doc = currentDoc();
		const box = el("dialog", "a07-inbox a10-browser a11-quick");
		box.id = "a11-quick";
		box.setAttribute("aria-label", "Quick access");
		const head = el("div", "modal-header"),
			close = button("×", () => box.close(), "close");
		close.setAttribute("aria-label", "Close");
		head.append(el("h4", "modal-title", "Quick access"), close);
		const tools = el("div", "a11-tools"),
			feed = el("div", "a11-feed"),
			status = el("small", "a11-status");
		status.setAttribute("role", "status");
		let kind = "favorites",
			seq = 0;
		const pins = button("Favorites", () => render("favorites"), "a11-tab"),
			recent = button("Recent", () => render("recent"), "a11-tab");
		const pin = button("", () => toggle(doc), "a11-pin");
		const clear = button(
			"Clear recent",
			() => {
				if (accessStore("recent", user, [])) render("recent");
				else status.textContent = "Storage is unavailable.";
			},
			"a11-clear"
		);
		tools.append(pins, recent, clear);
		box.append(head);
		if (doc) box.append(pin);
		box.append(tools, feed, status);
		document.body.append(box);
		box.addEventListener("close", () => {
			seq++;
			box.remove();
		});
		box.showModal();
		const saved = () => accessStore("favorites", user);
		function toggle(d) {
			if (changeFavorite(d, user, status)) return render(kind);
		}
		async function render(tab) {
			const ticket = ++seq;
			kind = tab;
			const live = () => ticket === seq && box.isConnected && frappe.session.user === user;
			const favorites = saved(),
				has = (d) => favorites.some((x) => sameDoc(x, d));
			pins.setAttribute("aria-pressed", String(kind === "favorites"));
			recent.setAttribute("aria-pressed", String(kind === "recent"));
			if (doc)
				pin.textContent = has(doc)
					? "★  Remove current document from favorites"
					: "☆  Add current document to favorites";
			const rows = accessStore(kind, user);
			clear.hidden = kind !== "recent" || !rows.length;
			status.textContent = "";
			feed.textContent = "Checking access…";
			const allowed = new Set();
			let errors = false;
			await Promise.all(
				[...new Set(rows.map((d) => d.dt))].map(async (dt) => {
					try {
						if (!can(dt)) return;
						const names = rows.filter((d) => d.dt === dt).map((d) => d.name);
						const records = await page09(
							{ dt, fields: ["name"], filters: { name: ["in", names] } },
							0,
							12
						);
						for (const r of records) allowed.add(JSON.stringify([dt, r.name]));
					} catch {
						errors = true;
					}
				})
			);
			if (!live()) return;
			feed.replaceChildren();
			for (const d of rows) {
				if (!allowed.has(JSON.stringify([d.dt, d.name]))) continue;
				const line = el("div", "a11-line"),
					go = button(
						"",
						() => {
							if (!live() || !can(d.dt)) return;
							box.close();
							leave();
							if (sameDoc(currentDoc(), d)) return;
							const open = () => frappe.set_route("Form", d.dt, d.name);
							if (isHome()) navigate(open);
							else open();
						},
						"a11-open"
					);
				go.append(el("small", "", d.dt), el("strong", "", d.name));
				const star = button(has(d) ? "★" : "☆", () => toggle(d), "a11-star");
				star.setAttribute("aria-pressed", String(has(d)));
				star.setAttribute("aria-label", (has(d) ? "Unpin " : "Pin ") + d.name);
				line.append(go, star);
				feed.append(line);
			}
			if (!feed.children.length)
				feed.textContent =
					kind === "favorites"
						? "Open a saved document and choose Quick access to add a favorite."
						: "No recent documents available.";
			if (rows.length > allowed.size) {
				status.textContent = errors
					? "Some entries could not be verified. Reopen to retry."
					: "Unavailable documents are hidden.";
				if (!errors && kind === "favorites") {
					const remove = button(
						"Remove unavailable favorites",
						() => {
							if (live())
								accessStore(
									kind,
									user,
									rows.filter((d) => allowed.has(JSON.stringify([d.dt, d.name])))
								);
							repaintStars();
							render(kind);
						},
						"a11-clear"
					);
					status.append(remove);
				}
			}
		}
		return render(saved().length ? "favorites" : "recent");
	}
	// AIG Phase 12
	function installFinder(nav, active, leave, allowed) {
		const fields = {
			Employee: ["employee_name", "Employee name"],
			Item: ["item_name", "Item name"],
			Project: ["project_name", "Project name"],
			Task: ["subject", "Subject"],
			Supplier: ["supplier_name", "Supplier name"],
			Asset: ["asset_name", "Asset name"],
			"Sales Invoice": ["customer_name", "Customer name"],
			"Purchase Invoice": ["supplier_name", "Supplier name"],
			"Purchase Order": ["supplier_name", "Supplier name"],
			"Purchase Receipt": ["supplier_name", "Supplier name"],
			"Leave Application": ["employee_name", "Employee name"],
			Attendance: ["employee_name", "Employee name"],
			"Salary Slip": ["employee_name", "Employee name"],
			"Expense Claim": ["employee_name", "Employee name"],
			"Workflow Action": ["reference_name", "Document ID"],
		};
		const types = [...new Set(aig06Modules.flatMap((m) => m[2]))]
			.filter((t) => t !== "System Settings" && allowed(t))
			.sort();
		if (!types.length) return;
		const user = frappe.session.user;
		const toggle = navButton("Find records", "search", () => expand(panel.hidden));
		toggle.classList.add("a12-launch");
		toggle.setAttribute("aria-expanded", "false");
		const panel = el("section", "a12-panel");
		panel.hidden = true;
		panel.id = "a12-panel";
		toggle.setAttribute("aria-controls", panel.id);
		panel.setAttribute("aria-label", "Find records");
		const type = el("select", "a12-type"),
			field = el("select", "a12-field"),
			input = el("input", "a12-term");
		type.setAttribute("aria-label", "Document type");
		field.setAttribute("aria-label", "Search field");
		input.type = "search";
		input.autocomplete = "off";
		input.maxLength = 100;
		input.value = "";
		input.placeholder = "Enter search text";
		input.setAttribute("aria-label", "Search text");
		for (const dt of types) type.append(el("option", "", dt));
		type.selectedIndex = Math.max(0, types.indexOf(active));
		const find = button("Search", () => search(0), "a12-go");
		const status = el("small", "a12-status"),
			results = el("div", "a12-results"),
			pager = el("div", "a12-pages");
		status.setAttribute("role", "status");
		// AIG Phase 13
		const storageKey = JSON.stringify([
			"aig13",
			frappe.boot.sitename || location.host,
			user,
			"searches",
		]);
		const sameUser = () => user && user !== "Guest" && frappe.session.user === user;
		const visibleSearch = (s) =>
			sameUser() &&
			types.includes(s.dt) &&
			allowed(s.dt) &&
			(s.field === "name" || fields[s.dt]?.[0] === s.field);
		const signature = (s) => JSON.stringify([s.dt, s.field, s.term]);
		const toolbar = el("div", "a13-controls");
		const save = button("Save search", saveSearch, "a13-save");
		const saved = button(
			"Saved",
			() => {
				showSaved(drawer13.hidden);
			},
			"a13-saved"
		);
		const drawer13 = el("div", "a13-drawer"),
			notice = el("small", "a13-feedback");
		drawer13.id = "a13-drawer";
		drawer13.hidden = true;
		notice.setAttribute("role", "status");
		saved.setAttribute("aria-controls", drawer13.id);
		saved.setAttribute("aria-expanded", "false");
		toolbar.append(save, saved);
		function readSaved() {
			if (!sameUser()) throw Error();
			const data = JSON.parse(window.localStorage.getItem(storageKey) || "[]");
			if (!Array.isArray(data)) throw Error();
			return data.filter(
				(s) =>
					s &&
					typeof s.dt === "string" &&
					typeof s.field === "string" &&
					typeof s.term === "string" &&
					s.term.trim() &&
					s.term.length <= 100
			);
		}
		function writeSaved(items) {
			if (!sameUser()) throw Error();
			if (items.length) window.localStorage.setItem(storageKey, JSON.stringify(items));
			else window.localStorage.removeItem(storageKey);
		}
		function showSaved(open) {
			drawer13.replaceChildren();
			drawer13.hidden = !open;
			saved.setAttribute("aria-expanded", String(open));
			if (!open) return;
			try {
				const items = readSaved().filter(visibleSearch);
				if (!items.length)
					drawer13.append(el("small", "", "No saved searches available."));
				for (const item of items) {
					const line = el("div", "a13-line");
					const run = button(
						"",
						() => {
							if (!visibleSearch(item)) {
								showSaved(false);
								reset();
								status.textContent = "Access unavailable.";
								return;
							}
							type.selectedIndex = types.indexOf(item.dt);
							change();
							field.selectedIndex = item.field === "name" ? 0 : 1;
							input.value = item.term;
							showSaved(false);
							return search(0);
						},
						"a13-run"
					);
					run.append(
						el(
							"small",
							"",
							item.dt + " · " + (item.field === "name" ? "ID" : fields[item.dt][1])
						),
						el("strong", "", item.term)
					);
					const remove = button(
						"×",
						() => {
							try {
								writeSaved(
									readSaved().filter((s) => signature(s) !== signature(item))
								);
								showSaved(true);
								notice.textContent = "Saved search removed.";
								saved.focus();
							} catch {
								notice.textContent = "Unable to update browser storage.";
							}
						},
						"a13-remove"
					);
					remove.setAttribute(
						"aria-label",
						"Remove search for " + item.term + " in " + item.dt
					);
					line.append(run, remove);
					drawer13.append(line);
				}
			} catch {
				drawer13.append(el("small", "", "Browser storage unavailable."));
			}
		}
		function saveSearch() {
			const term = input.value.trim(),
				dt = selected();
			if (!term.replace(/[%_]/g, "").trim() || term.length > 100) {
				notice.textContent = "Enter a name or ID first.";
				input.focus();
				return;
			}
			const item = { dt, term, field: field.selectedIndex === 1 ? fields[dt]?.[0] : "name" };
			try {
				if (!visibleSearch(item)) {
					notice.textContent = "Access unavailable.";
					return;
				}
				const items = readSaved();
				if (items.some((s) => signature(s) === signature(item))) {
					notice.textContent = "Already saved.";
					return;
				}
				if (items.filter(visibleSearch).length >= 12) {
					notice.textContent = "Remove a saved search to add another.";
					return;
				}
				writeSaved([item, ...items]);
				notice.textContent = "Saved in this browser.";
				if (!drawer13.hidden) showSaved(true);
			} catch {
				notice.textContent = "Browser storage unavailable.";
			}
		}
		let seq = 0,
			start = 0;
		const prev = button("Previous", () => search(start - 5), "a12-prev"),
			next = button("Next", () => search(start + 5), "a12-next");
		pager.append(prev, next);
		panel.append(
			type,
			field,
			input,
			find,
			toolbar,
			el("small", "a13-hint", "Saved searches stay in this browser."),
			notice,
			drawer13,
			status,
			results,
			pager
		);
		nav.append(toggle, panel);
		const selected = () => types[type.selectedIndex];
		function reset() {
			showSaved(false);
			notice.textContent = "";
			seq++;
			start = 0;
			find.disabled = false;
			results.replaceChildren();
			pager.hidden = true;
			status.textContent = "";
		}
		function change() {
			reset();
			field.replaceChildren(el("option", "", "Record ID"));
			if (fields[selected()]) field.append(el("option", "", fields[selected()][1]));
			field.selectedIndex = 0;
			input.value = "";
		}
		function expand(open) {
			panel.hidden = !open;
			toggle.setAttribute("aria-expanded", String(open));
			if (open) input.focus();
			else {
				reset();
				input.value = "";
				toggle.focus();
			}
		}
		type.addEventListener("change", change);
		field.addEventListener("change", reset);
		input.addEventListener("input", reset);
		input.addEventListener("keydown", (e) => {
			if (e.key === "Enter" && !e.isComposing) {
				e.preventDefault();
				search(0);
			}
			if (e.key === "Escape") {
				e.preventDefault();
				e.stopPropagation();
				expand(false);
			}
		});
		change();
		async function search(offset) {
			reset();
			const ticket = seq,
				dt = selected(),
				q = input.value.trim();
			if (!q || !q.replace(/[%_]/g, "").trim()) {
				status.textContent = "Enter a name or ID.";
				return;
			}
			if (!dt || !allowed(dt) || frappe.session.user !== user) {
				status.textContent = "Access unavailable.";
				return;
			}
			const key = field.selectedIndex === 1 ? fields[dt][0] : "name";
			const live = () =>
				seq === ticket &&
				panel.isConnected &&
				frappe.session.user === user &&
				!panel.hidden;
			find.disabled = true;
			status.textContent = "Searching…";
			try {
				const rows = await page09(
					{
						dt,
						filters: { [key]: ["like", "%" + q + "%"] },
						fields: key === "name" ? ["name"] : ["name", key],
					},
					offset,
					6
				);
				if (!live()) return;
				if (!allowed(dt)) {
					reset();
					status.textContent = "Access unavailable.";
					return;
				}
				start = offset;
				for (const row of rows.slice(0, 5)) {
					const b = button(
						"",
						() => {
							if (!live() || !allowed(dt)) return;
							expand(false);
							leave();
							if (sameDoc(currentDoc(), { dt, name: row.name })) return;
							const open = () => frappe.set_route("Form", dt, row.name);
							if (isHome()) navigate(open);
							else open();
						},
						"a12-hit"
					);
					b.append(el("strong", "", row.name));
					if (key !== "name" && row[key]) b.append(el("small", "", row[key]));
					const line = el("div", "a14-result");
					line.append(b, makeStar({ dt, name: row.name }, user, notice, live));
					results.append(line);
				}
				status.textContent = rows.length
					? "Results " + (offset + 1) + "–" + (offset + Math.min(5, rows.length))
					: "No matches";
				prev.disabled = !offset;
				next.disabled = rows.length <= 5;
				pager.hidden = !offset && next.disabled;
			} catch {
				if (live()) status.textContent = "Unable to search. Try another field or retry.";
			} finally {
				if (live()) find.disabled = false;
			}
		}
	}
	function installSearch(slot, nav, home, active = "", leave = () => {}) {
		const input = el("input", "aig24-filter");
		input.type = "search";
		input.placeholder = "Search menu";
		input.autocomplete = "off";
		input.setAttribute("aria-label", "Search modules and documents");
		input.setAttribute("aria-controls", "aig24-nav");
		nav.id = "aig24-nav";
		const clear = button("×", reset, "aig24-clear");
		clear.setAttribute("aria-label", "Clear search");
		clear.hidden = true;
		slot.append(icon("search"), input, clear);
		installFinder(nav, active, leave, allowed);
		const launch = navButton("Quick access", "grid", () => quickAccess(leave));
		launch.classList.add("a11-launch");
		launch.setAttribute("aria-haspopup", "dialog");
		nav.append(launch);
		const directory = navButton("Documents", "grid", () => directory16(leave));
		directory.classList.add("a16-launch");
		directory.setAttribute("aria-haspopup", "dialog");
		nav.append(directory);
		const groups = [];
		function allowed(dt) {
			try {
				return can(dt);
			} catch {
				return false;
			}
		}
		function open(dt) {
			if (!allowed(dt)) {
				filter();
				return;
			}
			leave();
			const action = () =>
				dt === "System Settings"
					? frappe.set_route("Form", dt, dt)
					: frappe.set_route("List", dt);
			if (isHome()) navigate(action);
			else action();
		}
		for (const [name, key, items] of aig06Modules) {
			const docs = items.filter(allowed);
			if (!docs.length) continue;
			const parent = navButton(name, key, () => open(docs[0]));
			parent.title = "Open " + docs[0];
			const panel = el("div", "a06-panel");
			panel.id = "a06-panel-" + groups.length;
			const group = {
				name,
				docs,
				parent,
				panel,
				expanded: docs.includes(active),
				links: [],
			};
			if (group.expanded) parent.classList.add("active");
			const row = el("div", "a06-row");
			row.append(parent);
			if (docs.length > 1 || docs[0] !== name) {
				parent.title = name + " documents";
				parent.setAttribute("aria-controls", panel.id);
				parent.onclick = () => {
					group.expanded = panel.hidden;
					input.value = "";
					filter();
				};
				group.more = parent;
				for (const dt of docs) {
					const child = button(dt, () => open(dt), "a06-doc");
					if (dt === active) child.setAttribute("aria-current", "page");
					panel.append(child);
					group.links.push({ dt, child });
				}
			} else if (group.expanded) parent.setAttribute("aria-current", "page");
			group.row = row;
			nav.append(row, panel);
			groups.push(group);
		}
		const empty = el("div", "aig24-empty", "No matching links");
		empty.setAttribute("role", "status");
		nav.append(empty);
		let results = [];
		function filter() {
			const q = (input.value || "").trim().toLowerCase(),
				words = q.split(/\s+/);
			clear.hidden = !input.value;
			results = [];
			const matches = (text) => words.every((w) => text.toLowerCase().includes(w));
			for (const g of groups) {
				const alias =
					g.name === "Human Resources"
						? " hr"
						: g.name === "Inventory & Stock"
						? " stock"
						: "";
				const label = g.name + alias;
				const found = g.docs.filter((dt) => allowed(dt) && matches(label + " " + dt));
				g.row.hidden = !found.length;
				const expanded = !!g.more && !!found.length && (!!q || g.expanded);
				g.panel.hidden = !expanded;
				g.more?.setAttribute("aria-expanded", String(expanded));
				g.parent.disabled = !allowed(g.docs[0]);
				if (found.length && !g.parent.disabled && (!q || !g.more)) results.push(g.parent);
				for (const { dt, child } of g.links) {
					child.hidden = !expanded || !found.includes(dt);
					if (!child.hidden) results.push(child);
				}
			}
			empty.hidden = !q || results.length > 0;
		}
		function reset() {
			input.value = "";
			filter();
			input.focus();
		}
		input.addEventListener("input", filter);
		input.addEventListener("keydown", (e) => {
			if (e.key === "Escape") {
				e.preventDefault();
				e.stopPropagation();
				reset();
			}
			if (e.key === "Enter" || e.key === "ArrowDown") {
				e.preventDefault();
				if (e.key === "Enter" && input.value.trim()) results[0]?.click();
				else results[0]?.focus();
			}
		});
		nav.addEventListener("keydown", (e) => {
			const i = results.indexOf(e.target);
			if (i < 0) return;
			if (e.key === "Escape") {
				e.preventDefault();
				reset();
			}
			if (e.key === "ArrowUp" || e.key === "ArrowDown") {
				e.preventDefault();
				(e.key === "ArrowUp"
					? results[i - 1] || input
					: results[i + 1] || results[i]
				).focus();
			}
		});
		home.onclick = reset;
		filter();
	}
	document.addEventListener(
		"keydown",
		(e) => {
			if (
				(e.ctrlKey || e.metaKey) &&
				e.key.toLowerCase() === "k" &&
				!e.altKey &&
				!e.shiftKey &&
				!document.querySelector(
					'dialog[open],.modal.show,[role="dialog"][aria-modal="true"]'
				)
			) {
				const input = document.querySelector(
					"#aig-home-02 .aig24-filter,.a31-rail .aig24-filter"
				);
				if (input) {
					e.preventDefault();
					e.stopImmediatePropagation();
					input.focus();
					input.select();
				}
			}
		},
		true
	);
	const tabIcon =
		"data:image/png;base64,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";
	function updateTab() {
		if (!document.head) return;
		if (
			document.getElementById(id) &&
			isHome() &&
			document.title !== "Adama Investment Group | AIG ERP"
		)
			document.title = "Adama Investment Group | AIG ERP";
		let link = document.getElementById("aig24-icon");
		if (!link) {
			link = el("link");
			link.id = "aig24-icon";
			link.rel = "icon";
			link.type = "image/png";
			document.head.append(link);
		}
		if (link.href !== tabIcon) link.href = tabIcon;
		for (const other of document.head.querySelectorAll('link[rel~="icon"]'))
			if (other !== link && other.href !== tabIcon) {
				other.type = "image/png";
				other.href = tabIcon;
			}
	}
	updateTab();
	if (document.head)
		new MutationObserver(updateTab).observe(document.head, {
			childList: true,
			subtree: true,
			characterData: true,
			attributes: true,
			attributeFilter: ["href", "rel"],
		});
	function nativeMenuAction(labels) {
		const menu = navHeader?.querySelectorAll("a, button, [data-label]") || [];
		const normalize = (v) => {
			try {
				return decodeURIComponent(v || "")
					.trim()
					.toLowerCase();
			} catch (_) {
				return String(v || "")
					.trim()
					.toLowerCase();
			}
		};
		return Array.from(menu).find((n) =>
			labels.some((label) =>
				[normalize(n.getAttribute("data-label")), normalize(n.textContent)].includes(label)
			)
		);
	}
	// AIG Phase 07
	function aigBell() {
		const trigger = button("", show, "a07-bell");
		trigger.setAttribute("aria-label", "Notifications");
		trigger.setAttribute("aria-haspopup", "dialog");
		const svg = icon("grid");
		svg.querySelector("path").setAttribute(
			"d",
			"M18 9a6 6 0 0 0-12 0c0 6-2.5 6-2.5 8h17C20.5 15 18 15 18 9M10 20a2.4 2.4 0 0 0 4 0M12 2v1"
		);
		const badge = el("span", "a09-badge");
		badge.hidden = true;
		badge.setAttribute("aria-hidden", "true");
		trigger.append(svg, badge);
		queueMicrotask(refreshBadge);
		function show() {
			const user = frappe.session.user;
			return browse09(
				{
					label: "Notifications",
					dt: "Notification Log",
					filters: { for_user: user },
					fields: [
						"name",
						"subject",
						"read",
						"creation",
						"document_type",
						"document_name",
					],
					empty: "No notifications yet.",
				},
				user
			);
		}
		return trigger;
	}
	function accountControl(name, user) {
		const wrap = el("div", "aig24-account");
		const trigger = button(
			"",
			() => {
				const open = menu.hidden;
				menu.hidden = !open;
				trigger.setAttribute("aria-expanded", String(open));
			},
			"aig24-account-trigger"
		);
		trigger.setAttribute("aria-expanded", "false");
		trigger.setAttribute("aria-label", "Account menu");
		const initials = String(name || user)
			.trim()
			.split(/\s+/)
			.slice(0, 2)
			.map((x) => x[0]?.toUpperCase() || "")
			.join("");
		const avatar = el("span", "aig24-avatar", initials || "U");
		const image = frappe.boot.user?.user_image || frappe.boot.user_info?.[user]?.image;
		if (typeof image === "string" && image) {
			try {
				const u = new URL(image, location.origin);
				if (u.origin === location.origin) {
					const photo = el("img");
					photo.src = u.href;
					photo.alt = "";
					photo.onerror = () => photo.remove();
					avatar.append(photo);
				}
			} catch (_) {
				/* Optional UI operation. Keep the existing view. */
			}
		}
		const info = el("span", "aig24-account-info");
		info.append(el("strong", "", name), el("small", "", frappe.boot.user?.email || user));
		trigger.append(avatar, info, icon("chevron"));
		const menu = el("div", "aig24-account-menu");
		menu.hidden = true;
		menu.setAttribute("role", "group");
		menu.setAttribute("aria-label", "Account actions");
		const close = () => {
			menu.hidden = true;
			trigger.setAttribute("aria-expanded", "false");
		};
		const item = (text, key, fn) => {
			const b = navButton(text, key, () => {
				close();
				fn();
			});
			menu.append(b);
		};
		item("Edit Profile", "Employee", () => {
			navigate(() => {
				const n = nativeMenuAction(["my settings", "edit profile", "my profile"]);
				if (n) {
					n.click();
					return;
				}
				return frappe.set_route("Form", "User", user);
			});
		});
		item("Toggle Theme", "theme", () => {
			const n = nativeMenuAction(["toggle theme"]);
			if (n) {
				n.click();
				return;
			}
			try {
				if (typeof frappe.ui?.ThemeSwitcher === "function") {
					const t = new frappe.ui.ThemeSwitcher();
					if (typeof t.show === "function") {
						t.show();
						return;
					}
				}
			} catch (_) {
				/* Optional UI operation. Keep the existing view. */
			}
			const h = document.documentElement;
			const dark =
				h.dataset.aigHomeTheme === "dark" ||
				(!h.dataset.aigHomeTheme && h.dataset.theme === "dark");
			h.dataset.aigHomeTheme = dark ? "light" : "dark";
			try {
				localStorage.setItem("aig-home-theme:" + user, h.dataset.aigHomeTheme);
			} catch (_) {
				/* Optional UI operation. Keep the existing view. */
			}
		});
		item("Logout", "logout", () => {
			const n = nativeMenuAction(["logout", "log out"]);
			if (n) {
				n.click();
				return;
			}
			if (typeof frappe.app?.logout === "function") {
				frappe.app.logout();
				return;
			}
			frappe.call({ method: "logout", callback: () => location.assign("/login") });
		});
		wrap.append(trigger, menu);
		wrap.addEventListener("keydown", (e) => {
			if (e.key === "Escape") {
				close();
				trigger.focus?.();
			}
		});
		try {
			const stored = localStorage.getItem("aig-home-theme:" + user);
			if (stored === "dark" || stored === "light")
				document.documentElement.dataset.aigHomeTheme = stored;
		} catch (_) {
			/* Optional UI operation. Keep the existing view. */
		}
		// Close on outside clicks without leaking a listener after leaving Home.
		const rootClose = (e) => {
			if (!wrap.isConnected) {
				document.removeEventListener("pointerdown", rootClose);
				return;
			}
			if (!wrap.contains(e.target)) close();
		};
		document.addEventListener?.("pointerdown", rootClose);
		return wrap;
	}
	function navigate(action, quickEntry = false) {
		if (pending) return;
		const op = {
			from: location.pathname + location.hash,
			started: performance.now(),
			changedAt: 0,
			done: false,
			quickEntry,
		};
		pending = op;
		// Keep the original dashboard in place until Frappe has changed route.
		if (!quickEntry) setState("transition");
		try {
			Promise.resolve(action()).then(
				() => {
					if (pending === op) {
						op.done = true;
						route();
					}
				},
				(err) => {
					console.warn("AIG navigation:", err);
					if (pending === op) {
						pending = null;
						setState(isHome() ? "home" : "native");
					}
				}
			);
		} catch (err) {
			console.warn("AIG navigation:", err);
			if (pending === op) {
				pending = null;
				setState(isHome() ? "home" : "native");
			}
		}
	}
	function route() {
		const path = location.pathname + location.hash,
			now = performance.now();
		const changed = path !== lastPath;
		if (changed) {
			lastPath = path;
			hidden = false;
			if (pending) pending.changedAt = now;
		}
		if (!document.body) return;
		if (pending) {
			if (!isHome()) {
				setState("transition");
				if (
					(pending.done && now - (pending.changedAt || now) > 220) ||
					now - pending.started > 4500
				) {
					pending = null;
					remove();
					setState("native");
				}
				return;
			}
			if (pending.quickEntry && pending.done) {
				// Native quick entry may open a modal without changing route.
				pending = null;
				setState("home");
				return;
			}
			if (now - pending.started > 4500) {
				pending = null;
				setState("home");
			} else return;
		}
		if (isHome() && !hidden) {
			if (!document.getElementById(id)) {
				setState("loading");
				try {
					mount();
				} catch (err) {
					console.error("AIG home:", err);
					hidden = true;
					setState("native");
				}
			}
			if (document.getElementById(id)) setState("home");
		} else {
			remove();
			setState("native");
		}
	}
	let bootStarted = performance.now(),
		started = false;
	function start() {
		if (started) return;
		if (!document.body || !window.frappe?.boot || !window.frappe?.session?.user) {
			if (performance.now() - bootStarted > 10000) {
				setState("native");
				return;
			}
			setTimeout(start, 75);
			return;
		}
		if (frappe.session.user === "Guest") {
			setState("native");
			return;
		}
		started = true;
		bindLive();
		decorateHeader();
		route();
		const tick = () => {
			route();
			if (document.getElementById(id)) {
				decorateHeader();
				updateTab();
			}
		};
		window.addEventListener("popstate", tick);
		// History changes can precede the native router event. Notify the gate
		// immediately, without changing URLs or interfering with the return value.
		for (const method of ["pushState", "replaceState"]) {
			try {
				const original = history[method];
				history[method] = function (...args) {
					const result = original.apply(this, args);
					queueMicrotask(tick);
					return result;
				};
			} catch (_) {
				/* Optional UI operation. Keep the existing view. */
			}
		}
		// Router event timing differs for Desk v16 routes; use both the native
		// event and a lightweight path watchdog, not a route-to-empty redirect.
		try {
			frappe.router?.on?.("change", tick);
		} catch (_) {
			/* Optional UI operation. Keep the existing view. */
		}
		window.addEventListener("resize", decorateHeader, { passive: true });
		setInterval(tick, 100);
	}
	// Phase 03.2 - one layout for standard lists and forms
	function initAigForms() {
		function deskScale() {
			return (
				parseFloat(
					window.getComputedStyle?.(document.body)?.getPropertyValue("--a08-scale")
				) || 1
			);
		}
		// Layout-only enhancement for the existing shared Desk template.
		let pair33 = null;
		function unpair33() {
			if (!pair33) return;
			const { group, org, company } = pair33;
			group.classList.remove("a33-grid");
			org.classList.remove("a33-org");
			company.classList.remove("a33-company");
			pair33 = null;
		}
		function aig33Clear() {
			unpair33();
			current.spacer?.remove();
			current.footerObserver?.disconnect();
			document.body.style.removeProperty("--a33-height");
			document.body.classList.remove("a33-live");
		}
		function aig33Layout(page, form) {
			const footer = current.footer;
			if (!current.spacer) {
				const spacer = el("div", "a33-spacer");
				spacer.setAttribute("aria-hidden", "true");
				footer.before(spacer);
				current.spacer = spacer;
				document.body.append(footer);
				document.body.classList.add("a33-live");
				const resize = () => {
					if (current?.footer !== footer) return;
					const h = Math.ceil(footer.getBoundingClientRect().height / deskScale());
					if (h > 0) document.body.style.setProperty("--a33-height", h + "px");
				};
				current.measureFooter = resize;
				resize();
				if (typeof ResizeObserver === "function") {
					current.footerObserver = new ResizeObserver(resize);
					current.footerObserver.observe(footer);
				}
			}
			if (!form) return;
			const sections = Array.from(page.querySelectorAll(".form-section")).filter(
				(n) => visible(n) && !n.closest(".grid-row,.form-in-grid,.modal")
			);
			const label = (n) =>
				(n.querySelector(".section-head")?.textContent || "")
					.toLowerCase()
					.replace(/[^a-z]/g, "");
			const org = sections.find(
				(n) =>
					/^(organizationalstructure|organisationalstructure|organizationstructure|organazationalstructure)/.test(
						label(n)
					) ||
					(n.querySelector(
						'[data-fieldname*="enterprise_unit"],[data-fieldname*="team_leader"]'
					) &&
						n.querySelector('[data-fieldname*="team"]'))
			);
			const company =
				org &&
				sections.find(
					(n) =>
						n !== org &&
						n.parentNode === org.parentNode &&
						(label(n).startsWith("companydetails") ||
							(n.querySelector('[data-fieldname="company"]') &&
								n.querySelector('[data-fieldname="department"]')))
				);
			const group = org?.parentNode;
			const valid =
				company &&
				group &&
				group.getBoundingClientRect().width / deskScale() >= 830 &&
				sections.indexOf(company) > sections.indexOf(org) &&
				sections
					.slice(sections.indexOf(org) + 1, sections.indexOf(company))
					.every((n) => n.querySelector('.form-grid,[data-fieldtype="Table"]'));
			if (!valid) {
				unpair33();
				return;
			}
			if (pair33?.org === org && pair33.company === company) return;
			unpair33();
			pair33 = { group, org, company };
			group.classList.add("a33-grid");
			org.classList.add("a33-org");
			company.classList.add("a33-company");
		}

		let current = null,
			scheduled = false,
			rail = null,
			original = [],
			drawer = false;
		const visible = (n) => !!(n?.getClientRects?.().length && n.getBoundingClientRect().width);
		const find = (root, s) => Array.from(root.querySelectorAll(s)).find(visible);
		function restore() {
			rail?.remove();
			rail = null;
			original.forEach((n) => {
				n.removeAttribute("inert");
				n.classList.remove("a32-covered");
			});
			original = [];
		}
		function cleanup() {
			restore();
			drawer = false;
			if (current) {
				current.page.classList.remove("a04-" + current.kind);
				current.page.classList.remove("a31-page");
				current.page.classList.remove("a32-list");
				current.page.style.removeProperty("--a41-gap");
				current.page.classList.remove("a41-offset");
				aig33Clear();
				current.header.remove();
				current.footer.remove();
				current.summary?.remove();
				current = null;
			}
		}
		function logout() {
			for (const box of document.querySelectorAll('.modal-content,[role="alertdialog"]')) {
				const msg = box.querySelector(".modal-body,.msgprint") || box;
				const yes =
					!!box.querySelector("button") &&
					/\b(log\s*out|sign\s*out)\b/i.test(msg.textContent) &&
					msg.textContent.length < 350;
				if (box.classList.contains("a31-logout") !== yes)
					box.classList.toggle("a31-logout", yes);
			}
		}
		function menu(width, dt) {
			const side = el("aside", "a31-rail");
			side.style.width = width + "px";
			const brand = el("div", "aig23-sidebar-brand"),
				img = el("img", "aig02-logo");
			img.src = logo + "?v=024";
			img.alt = "Adama Investment Group";
			brand.append(img, el("strong", "", "AIG ERP"));
			side.append(brand);
			const nav = el("nav", "a31-nav");
			nav.setAttribute("aria-label", "AIG navigation");
			const home = navButton("Home", "home", () => {}),
				slot = el("div", "aig24-search-slot");
			nav.append(home, slot);
			installSearch(slot, nav, home, dt, () => {
				drawer = false;
				queue();
			});
			home.onclick = () => location.assign("/desk");
			const art = el("div", "aig23-side-building");
			art.setAttribute("aria-hidden", "true");
			side.append(nav, art);
			return side;
		}
		// AIG Phase 04: identify the active native page without reading report rows.
		function aig04Page() {
			const route = frappe.get_route?.() || [];
			const type = String(route[0] || "")
				.toLowerCase()
				.replace(/[ _]/g, "-");
			if (isHome() || ["print", "printview", "print-preview"].includes(type)) return null;
			const head = find(document, ".page-head");
			const page =
				head?.closest(".page-container") ||
				head?.closest("[data-page-route]") ||
				find(document, ".page-container,[data-page-route]");
			if (!page) return null;
			const anchor =
				head ||
				find(page, ".page-body,.page-content,.layout-main") ||
				Array.from(page.children).find(
					(n) => !n.matches(".a31-header,.a33-spacer,.a32-footer")
				);
			if (!anchor || !page.contains(anchor)) return null;
			const title = find(
				head || page,
				".title-text,.page-title h3,.page-title .ellipsis"
			)?.textContent.trim();
			const form = !!find(page, ".form-layout,.form-page,.form-tabs-list");
			const list = !!find(
				page,
				".list-view-container,.frappe-list,.list-row-head,.list-paging-area,.list-filters,.standard-filter-section,.result"
			);
			let kind = "";
			if (type === "form" && form) kind = "form";
			else if (
				[
					"query-report",
					"queryreport",
					"report",
					"report-builder",
					"script-report",
				].includes(type) ||
				find(page, ".query-report,.report-wrapper,.report-summary,.report-view-container")
			)
				kind = "report";
			else if (
				["dashboard", "dashboard-view"].includes(type) ||
				find(page, ".dashboard-page,.dashboard-view")
			)
				kind = "dashboard";
			else if (
				["workspace", "workspaces", "workspaces-view"].includes(type) ||
				find(
					page,
					".workspace-container,.workspace-page,.workspace-body,.desk-page .widget-group"
				)
			)
				kind = "workspace";
			else if (form) kind = "form";
			else if (list || type === "list") kind = "list";
			if (!kind) kind = "page";
			const label = {
				form: "Record details",
				list: "List view",
				dashboard: "Dashboard",
				workspace: "Workspace",
				report: "Report",
				page: "AIG ERP",
			}[kind];
			const record = kind === "form" || kind === "list";
			const dt = record
				? (kind === "form" ? window.cur_frm?.doctype : window.cur_list?.doctype) ||
				  route[1] ||
				  title ||
				  page.dataset.pageRoute?.split("/")[1] ||
				  "AIG ERP"
				: title || route[1] || label;
			return { page, head: anchor, kind, dt: String(dt), label, form: kind === "form" };
		}
		function setup(page, head, dt, form, kind, label) {
			const header = el("div", "a31-header"),
				top = el("div", "a31-top"),
				name = el("div", "a31-name");
			name.append(
				el("strong", "", "Adama Investment Group"),
				el("small", "", "AIG Enterprise Resource Planning System")
			);
			const toggle = button(
				"AIG menu",
				() => {
					drawer = !drawer;
					queue();
				},
				"a31-toggle"
			);
			toggle.hidden = true;
			const user = frappe.session.user,
				full =
					frappe.boot.user?.full_name ||
					frappe.session.user_fullname ||
					frappe.boot.user_info?.[user]?.fullname ||
					user;
			const starSlot = el("div", "a14-slot");
			starSlot.hidden = true;
			top.append(name, toggle, starSlot, aigBell(), accountControl(full, user));
			const banner = el("div", "a32-banner"),
				titles = el("div");
			titles.append(el("strong", "", dt), el("small", "", label));
			banner.append(titles, el("div", "a32-photo"));
			header.append(top, banner);
			const footer = el("footer", "aig02-footer");
			const identity = el("div", "aig23-footer-brand");
			const footerLogo = el("img", "aig23-footer-logo");
			footerLogo.src = logo + "?v=024";
			footerLogo.alt = "";
			const footerCopy = el("div", "aig23-footer-copy");
			footerCopy.append(
				el("strong", "", "Adama Investment Group"),
				el("span", "", "© " + new Date().getFullYear() + " All rights reserved.")
			);
			identity.append(footerLogo, footerCopy);
			const address = el("div", "aig23-footer-address");
			address.append(
				icon("map"),
				el(
					"span",
					"",
					"Around Franko, in previous bus station building, 2nd floor, Adama, Ethiopia"
				)
			);
			const powered = el("div", "aig23-footer-powered");
			powered.append(icon("code"), el("span", "", "Powered by AIG Tech"));
			footer.append(identity, address, powered);
			footer.classList.add("a32-footer");
			head.before(header);
			page.append(footer);
			page.classList.add("a31-page");
			if (kind === "list") page.classList.add("a32-list");
			page.classList.add("a04-" + kind);
			current = { page, head, header, footer, toggle, dt, form, kind, starSlot };
		}
		function sync() {
			logout();
			if (!current) homeLinks(document);
			if (
				document.documentElement.dataset.aigDeskState !== "native" ||
				!window.frappe?.boot ||
				!frappe.session?.user ||
				frappe.session.user === "Guest" ||
				find(document, ".print-preview-wrapper:not(.hide)")
			) {
				cleanup();
				return;
			}
			const view = aig04Page();
			if (!view) {
				cleanup();
				return;
			}
			const { page, head, dt, form, kind, label } = view;
			if (
				current &&
				(current.page !== page ||
					current.head !== head ||
					current.kind !== kind ||
					current.dt !== dt ||
					!current.header.isConnected ||
					!current.footer.isConnected)
			)
				cleanup();
			if (!current) setup(page, head, dt, form, kind, label);
			aig33Layout(page, form);
			try {
				recordVisit(current);
			} catch {
				/* Optional UI operation. Keep the existing view. */
			}
			// The rail belongs to AIG regardless of the remembered Frappe sidebar width.
			const full = innerWidth >= 960;
			if (full) drawer = false;
			const left = Math.max(
				0,
				Math.round(page.getBoundingClientRect().left / deskScale()) || 0
			);
			const width = full
				? left >= 180 && left <= 440
					? left
					: 248
				: Math.min(260, innerWidth - 40);
			const gap = full ? Math.max(0, width - left) : 0;
			if (current.gap !== gap) {
				current.gap = gap;
				page.style.setProperty("--a41-gap", gap + "px");
				if (gap) page.classList.add("a41-offset");
				else page.classList.remove("a41-offset");
			}
			if (current.toggle.hidden !== full) current.toggle.hidden = full;
			current.toggle.setAttribute("aria-expanded", String(drawer));
			if (!full && !drawer) {
				restore();
				return;
			}
			if (!rail) {
				rail = menu(width, kind === "report" ? "Report" : dt);
				document.body.append(rail);
			}
			for (const n of document.querySelectorAll(
				".body-sidebar,.body-sidebar-container,.desk-sidebar,.sidebar-container,.app-sidebar,.sidebar-wrapper,.desktop-sidebar,.sidebar-menu-container,.workspace-sidebar"
			)) {
				if (
					!n.inert &&
					!n.contains(page) &&
					!page.contains(n) &&
					!n.contains(rail) &&
					!n.querySelector(".form-sidebar,.list-sidebar,.page-container")
				) {
					n.inert = true;
					n.classList.add("a32-covered");
					original.push(n);
				}
			}
			if (rail.style.width !== width + "px") rail.style.width = width + "px";
		}
		function queue() {
			if (scheduled) return;
			scheduled = true;
			requestAnimationFrame(() => {
				scheduled = false;
				try {
					sync();
				} catch (err) {
					cleanup();
					console.warn("AIG layout:", err);
				}
			});
		}
		function boot() {
			new MutationObserver((records) => {
				for (const record of records) {
					if (record.attributeName === "href")
						homeLinks(record.target.parentNode || record.target);
					for (const child of record.addedNodes || []) {
						if (child.nodeType === 1)
							homeLinks(
								child.matches("a[href]") ? child.parentNode || child : child
							);
					}
				}
				queue();
			}).observe(document.body, {
				childList: true,
				subtree: true,
				attributes: true,
				attributeFilter: ["class", "aria-hidden", "href"],
			});
			new MutationObserver(queue).observe(document.documentElement, {
				attributes: true,
				attributeFilter: ["data-aig-desk-state"],
			});
			window.addEventListener("resize", () => {
				drawer = false;
				current?.measureFooter?.();
				restore();
				queue();
			});
			document.addEventListener(
				"pointerdown",
				(e) => {
					if (e.target?.closest?.("dialog[open]")) return;
					if (
						drawer &&
						rail &&
						!rail.contains(e.target) &&
						!current?.toggle.contains(e.target)
					) {
						drawer = false;
						queue();
					}
				},
				true
			);
			document.addEventListener("keydown", (e) => {
				if (document.querySelector("dialog[open]")) return;
				if (e.key === "Escape" && drawer) {
					drawer = false;
					queue();
					current?.toggle.focus();
				}
			});
			queue();
		}
		if (document.body) boot();
		else document.addEventListener("DOMContentLoaded", boot, { once: true });
	}

	setState(isHome() ? "loading" : "native");
	start();
	initAigForms();
})();
