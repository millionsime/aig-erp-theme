/* AIG Phase 02.5 */
(() => {
	if (!/^\/login\/?$/.test(location.pathname) && document.body?.dataset.path !== "login") return;
	const icon =
		"data:image/png;base64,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";
	function update() {
		const links = [...document.head.querySelectorAll('link[rel~="icon"]')];
		if (!links.length) {
			const link = document.createElement("link");
			link.rel = "icon";
			document.head.append(link);
			links.push(link);
		}
		for (const link of links) {
			if (link.getAttribute("href") !== icon) {
				link.type = "image/png";
				link.setAttribute("sizes", "64x64");
				link.setAttribute("href", icon);
			}
		}
	}
	update();
	new MutationObserver(update).observe(document.head, {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: ["href", "rel"],
	});
})();

// AIG Phase 01: presentation only; keep native Frappe authentication intact.
(function () {
	"use strict";
	const logo = "/assets/custom_theme/images/aig_logo.png";
	function el(tag, cls, text) {
		const n = document.createElement(tag);
		if (cls) n.className = cls;
		if (text) n.textContent = text;
		return n;
	}
	function brandLogo() {
		const n = el("img", "aig-brand-logo");
		n.src = logo;
		n.alt = "AIG";
		return n;
	}
	function init() {
		if (document.body.dataset.path !== "login") return;
		document.querySelectorAll("img.app-logo").forEach((n) => {
			n.src = logo;
			n.alt = "AIG";
		});
		const card = document.querySelector(".login-content.page-card");
		if (!card || !card.parentElement || document.querySelector(".aig-hero")) return;
		const head = card.querySelector(".page-card-head");
		if (head) {
			const h = head.querySelector("h4");
			if (h && /^sign in$/i.test(h.textContent.trim())) h.textContent = "Sign In to AIG ERP";
		}
		const submit = card.querySelector(".btn-login");
		if (
			submit &&
			submit.childElementCount === 0 &&
			/^continue$/i.test(submit.textContent.trim())
		)
			submit.textContent = "Sign In";
		const host = card.parentElement;
		host.classList.add("aig-auth-layout");
		const hero = el("aside", "aig-hero");
		hero.setAttribute("aria-label", "Adama Investment Group");
		const brand = el("div", "aig-brand");
		brand.append(brandLogo());
		const copy = el("div", "aig-brand-copy");
		copy.append(
			el("h1", "", "Adama Investment Group"),
			el("p", "", "Enterprise Resource Planning (ERP)")
		);
		brand.append(copy);
		hero.append(
			brand,
			el("div", "aig-gold-rule"),
			el(
				"p",
				"aig-tagline",
				"Harvesting growth, shaping the future, and realizing success through transformative service delivery."
			)
		);
		const icons = el("div", "aig-icons");
		icons.setAttribute("aria-hidden", "true");
		const paths = [
			"M3 20h18M5 17v-5h3v5m3 0V8h3v9m3 0V4h3v13",
			"M8 4h8v3H8zM6 6H4v15h16V6h-2M8 12h8M8 16h6",
			"M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-3a8 8 0 0 1 16 0v3",
			"M12 3 2 9l10 6 10-6-10-6zM2 13l10 6 10-6M2 17l10 6 10-6",
			"M12 3v3m0 12v3M3 12h3m12 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
		];
		paths.forEach((p) => {
			const tile = el("span", "aig-icon");
			const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
			svg.setAttribute("viewBox", "0 0 24 24");
			const path = document.createElementNS(svg.namespaceURI, "path");
			path.setAttribute("d", p);
			svg.append(path);
			tile.append(svg);
			icons.append(tile);
		});
		hero.append(icons, el("div", "aig-architecture"));
		host.insertBefore(hero, card);
		const footer = el("footer", "aig-footer");
		const identity = el("div", "aig-footer-identity");
		identity.append(brandLogo());
		const info = el("div", "");
		info.append(
			el(
				"div",
				"",
				"© " + new Date().getFullYear() + " Adama Investment Group. All rights reserved."
			),
			el(
				"div",
				"aig-address",
				"Around Franko, in previous bus station building, 2nd floor, Adama, Ethiopia"
			)
		);
		identity.append(info);
		footer.append(identity, el("div", "aig-powered", "Powered by AIG Tech"));
		document.body.append(footer);
		document.body.classList.add("aig-phase01");
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
	else init();
})();
