const DEFAULT_BRAND = {
	title: "Adama Investment Group",
	eyebrow: "Enterprise Resource Platform",
	tagline: "Unified operations, financial precision, and intelligent management across every division.",
	logo: "",
	year: new Date().getFullYear(),
};

function isLoginPage() {
	const path = (window.location.pathname || "").replace(/\/+$/, "");
	if (path === "/login") return true;
	return Boolean(document.querySelector("section.for-login, form.form-login"));
}

function getStandardFrappeLogoSrc() {
	const existing = document.querySelector(".for-login img.app-logo, .page-card-head img.app-logo");
	return (existing?.getAttribute("src") || "").trim();
}

function renderLogoInto(logoBox, logoUrl, title) {
	logoBox.innerHTML = "";
	const fallbackText = (title || "AIG")
		.split(/\s+/)
		.filter(Boolean)
		.map((w) => w[0])
		.join("")
		.slice(0, 3)
		.toUpperCase();

	const showFallback = () => {
		logoBox.innerHTML = "";
		const span = document.createElement("span");
		span.className = "sf-login-logo-fallback";
		span.textContent = fallbackText || "AIG";
		logoBox.appendChild(span);
	};

	if (!logoUrl) {
		showFallback();
		return;
	}

	const img = document.createElement("img");
	img.src = logoUrl;
	img.alt = title || DEFAULT_BRAND.title;
	img.onerror = showFallback;
	logoBox.appendChild(img);
}

function applyBrandingToDom(refs, brand) {
	const title = brand.title || DEFAULT_BRAND.title;
	const eyebrow = brand.eyebrow || DEFAULT_BRAND.eyebrow;
	const tagline = brand.tagline || DEFAULT_BRAND.tagline;
	const year = brand.year || DEFAULT_BRAND.year;

	refs.titleEl.textContent = title;
	refs.eyebrowTextEl.textContent = eyebrow;
	refs.taglineEl.textContent = tagline;
	refs.footerEl.textContent = `© ${year} ${title}`;
	renderLogoInto(refs.logoBox, brand.logo || "", title);
}

function mountTwoColumnLogin() {
	if (!isLoginPage()) return;
	if (document.querySelector(".sf-login-split")) return;

	const firstSection = document.querySelector(
		"section.for-login, section.for-forgot, section.for-signup, section.for-login-with-email-link, section.for-email-login"
	);
	if (!firstSection || !firstSection.parentElement) return;

	const originalHost = firstSection.parentElement;
	const initialLogo = getStandardFrappeLogoSrc();
	document.body.classList.add("sf-login-page");

	const split = document.createElement("div");
	split.className = "sf-login-split";

	const brandCol = document.createElement("aside");
	brandCol.className = "sf-login-brand-col";

	const brandInner = document.createElement("div");
	brandInner.className = "sf-login-brand-inner";

	const logoBox = document.createElement("div");
	logoBox.className = "sf-login-logo-box";

	const eyebrow = document.createElement("div");
	eyebrow.className = "sf-login-eyebrow";
	const dot = document.createElement("span");
	dot.className = "sf-login-eyebrow-dot";
	const eyebrowTextEl = document.createElement("span");
	eyebrow.appendChild(dot);
	eyebrow.appendChild(eyebrowTextEl);

	const titleEl = document.createElement("h1");
	titleEl.className = "sf-login-brand-title";

	const taglineEl = document.createElement("p");
	taglineEl.className = "sf-login-brand-tagline";

	brandInner.appendChild(logoBox);
	brandInner.appendChild(eyebrow);
	brandInner.appendChild(titleEl);
	brandInner.appendChild(taglineEl);

	const footerEl = document.createElement("div");
	footerEl.className = "sf-login-brand-footer";

	brandCol.appendChild(brandInner);
	brandCol.appendChild(footerEl);

	const formCol = document.createElement("main");
	formCol.className = "sf-login-form-col";

	const formInner = document.createElement("div");
	formInner.className = "sf-login-form-inner";

	const sections = Array.from(originalHost.children).filter(
		(el) => el.tagName === "SECTION" || el.tagName === "NOSCRIPT"
	);
	sections.forEach((sec) => formInner.appendChild(sec));

	formCol.appendChild(formInner);
	split.appendChild(brandCol);
	split.appendChild(formCol);
	originalHost.appendChild(split);

	const refs = { logoBox, eyebrowTextEl, titleEl, taglineEl, footerEl };
	applyBrandingToDom(refs, { ...DEFAULT_BRAND, logo: initialLogo });

	fetch("/api/method/custom_theme.api.login.get_login_branding", {
		method: "GET",
		credentials: "same-origin",
		headers: { Accept: "application/json" },
	})
		.then((r) => (r.ok ? r.json() : null))
		.then((data) => {
			if (data && data.message) {
				applyBrandingToDom(refs, {
					...data.message,
					logo: data.message.logo || initialLogo,
				});
			}
		})
		.catch(() => {});
}

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", mountTwoColumnLogin);
} else {
	mountTwoColumnLogin();
}
