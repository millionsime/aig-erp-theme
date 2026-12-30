const DEFAULT_BRAND = {
	title: "Adama Investment Group",
	eyebrow: "Enterprise Resource Planning (ERP)",
	tagline:
		"Harvesting growth, shaping the future, and realizing success through transformative service delivery.",
	card_title: "Sign In to AIG ERP",
	address: "Around Franko, in previous bus station building, 2nd floor, Adama, Ethiopia",
	powered_by: "Powered by AIG Tech",
	logo: "/assets/custom_theme/images/aig_logo.png",
	hero_image: "/assets/custom_theme/images/aig_building.jpg",
	year: new Date().getFullYear(),
};

const FEATURE_ICONS = [
	`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<path d="M4 20h16"/>
		<path d="M7 20v-7"/>
		<path d="M12 20V8"/>
		<path d="M17 20V4"/>
	</svg>`,
	`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<rect x="6" y="4" width="12" height="16" rx="2"/>
		<path d="M9 4.5V3.5A1.5 1.5 0 0 1 10.5 2h3A1.5 1.5 0 0 1 15 3.5v1"/>
		<path d="M9.5 10.5h5"/>
		<path d="M9.5 14.5h5"/>
	</svg>`,
	`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<circle cx="12" cy="8.5" r="3.5"/>
		<path d="M5.5 19.5c.8-3.2 3.3-5 6.5-5s5.7 1.8 6.5 5"/>
	</svg>`,
	`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<path d="M12 3 3 8l9 5 9-5-9-5Z"/>
		<path d="M3 12.5 12 17.5l9-5"/>
		<path d="M3 17 12 22l9-5"/>
	</svg>`,
	`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<circle cx="12" cy="12" r="3.75"/>
		<path d="M12 3.5v2"/>
		<path d="M12 18.5v2"/>
		<path d="m5.99 5.99 1.42 1.42"/>
		<path d="m16.59 16.59 1.42 1.42"/>
		<path d="M3.5 12h2"/>
		<path d="M18.5 12h2"/>
		<path d="m5.99 18.01 1.42-1.42"/>
		<path d="m16.59 7.41 1.42-1.42"/>
	</svg>`,
];

const CODE_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
	<polyline points="8 7 3 12 8 17"/>
	<polyline points="16 7 21 12 16 17"/>
	<line x1="14" y1="5" x2="10" y2="19"/>
</svg>`;

function isLoginPage() {
	const path = (window.location.pathname || "").replace(/\/+$/, "");
	if (path === "/login") return true;
	return Boolean(document.querySelector("section.for-login, form.form-login"));
}

function renderLogoInto(container, logoUrl, title) {
	container.innerHTML = "";
	const fallbackText = (title || "AIG")
		.split(/\s+/)
		.filter(Boolean)
		.map((w) => w[0])
		.join("")
		.slice(0, 3)
		.toUpperCase();

	const showFallback = () => {
		container.innerHTML = "";
		const span = document.createElement("span");
		span.className = "sf-login-logo-fallback";
		span.textContent = fallbackText || "AIG";
		container.appendChild(span);
	};

	if (!logoUrl) {
		showFallback();
		return;
	}

	const img = document.createElement("img");
	img.src = logoUrl;
	img.alt = title || DEFAULT_BRAND.title;
	img.onerror = showFallback;
	container.appendChild(img);
}

function updateCardLogosAndTitles(formCol, brand) {
	const logoUrl = brand.logo || DEFAULT_BRAND.logo;
	const cardTitle = brand.card_title || DEFAULT_BRAND.card_title;

	formCol.querySelectorAll("img.app-logo").forEach((img) => {
		img.src = logoUrl;
		img.alt = brand.title || DEFAULT_BRAND.title;
	});

	formCol
		.querySelectorAll(
			"section.for-login .page-card-head h4, section.for-email-login .page-card-head h4, section.for-login-with-email-link .page-card-head h4"
		)
		.forEach((h4) => {
			h4.textContent = cardTitle;
		});
}

function applyBrandingToDom(refs, brand) {
	const title = brand.title || DEFAULT_BRAND.title;
	const eyebrow = brand.eyebrow || DEFAULT_BRAND.eyebrow;
	const tagline = brand.tagline || DEFAULT_BRAND.tagline;
	const address = brand.address || DEFAULT_BRAND.address;
	const poweredBy = brand.powered_by || DEFAULT_BRAND.powered_by;
	const logo = brand.logo || DEFAULT_BRAND.logo;
	const heroImage = brand.hero_image || DEFAULT_BRAND.hero_image;
	const year = brand.year || DEFAULT_BRAND.year;

	refs.titleEl.textContent = title;
	refs.eyebrowEl.textContent = eyebrow;
	refs.taglineEl.textContent = tagline;
	refs.footerCopyEl.textContent = `© ${year} ${title}. All rights reserved.`;
	refs.footerAddressEl.textContent = address;
	refs.poweredByTextEl.textContent = poweredBy;

	renderLogoInto(refs.headerLogoRing, logo, title);
	renderLogoInto(refs.footerLogoRing, logo, title);

	if (refs.heroImg && heroImage) {
		refs.heroImg.src = heroImage;
		refs.heroImg.alt = `${title} Headquarters`;
	}

	updateCardLogosAndTitles(refs.formCol, brand);
}

function mountLoginLayout() {
	if (!isLoginPage()) return;
	if (document.querySelector(".sf-login-shell")) return;

	const firstSection = document.querySelector(
		"section.for-login, section.for-forgot, section.for-signup, section.for-login-with-email-link, section.for-email-login"
	);
	if (!firstSection || !firstSection.parentElement) return;

	const originalHost = firstSection.parentElement;
	document.body.classList.add("sf-login-page");

	const shell = document.createElement("div");
	shell.className = "sf-login-shell";

	const main = document.createElement("div");
	main.className = "sf-login-main";

	const container = document.createElement("div");
	container.className = "sf-login-container";

	const brandCol = document.createElement("aside");
	brandCol.className = "sf-login-brand-col";

	const brandHeader = document.createElement("div");
	brandHeader.className = "sf-login-brand-header";

	const headerLogoRing = document.createElement("div");
	headerLogoRing.className = "sf-login-logo-ring sf-login-logo-ring--lg";

	const headerDivider = document.createElement("span");
	headerDivider.className = "sf-login-brand-divider";
	headerDivider.setAttribute("aria-hidden", "true");

	const headerText = document.createElement("div");
	headerText.className = "sf-login-brand-heading";

	const titleEl = document.createElement("h1");
	titleEl.className = "sf-login-brand-title";

	const eyebrowEl = document.createElement("p");
	eyebrowEl.className = "sf-login-eyebrow";

	headerText.appendChild(titleEl);
	headerText.appendChild(eyebrowEl);
	brandHeader.appendChild(headerLogoRing);
	brandHeader.appendChild(headerDivider);
	brandHeader.appendChild(headerText);

	const goldRule = document.createElement("div");
	goldRule.className = "sf-login-gold-rule";
	goldRule.setAttribute("aria-hidden", "true");

	const taglineEl = document.createElement("p");
	taglineEl.className = "sf-login-brand-tagline";

	const iconsRow = document.createElement("div");
	iconsRow.className = "sf-login-feature-icons";
	FEATURE_ICONS.forEach((svgMarkup, idx) => {
		const badge = document.createElement("div");
		badge.className = `sf-login-feature-icon sf-login-feature-icon--${idx + 1}`;
		badge.innerHTML = svgMarkup;
		iconsRow.appendChild(badge);
	});

	const heroWrap = document.createElement("div");
	heroWrap.className = "sf-login-hero-wrap";
	const heroArc = document.createElement("div");
	heroArc.className = "sf-login-hero-arc";
	heroArc.setAttribute("aria-hidden", "true");
	heroArc.innerHTML = `<svg viewBox="0 0 600 180" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
		<defs>
			<linearGradient id="sfHeroArcGrad" x1="160" y1="60" x2="590" y2="140" gradientUnits="userSpaceOnUse">
				<stop offset="0%" stop-color="#c9a24b" stop-opacity="0.1"/>
				<stop offset="45%" stop-color="#d4af5a" stop-opacity="0.88"/>
				<stop offset="82%" stop-color="#e3c67f" stop-opacity="0.55"/>
				<stop offset="100%" stop-color="#f5ead0" stop-opacity="0"/>
			</linearGradient>
		</defs>
		<path d="M185 88 C315 10, 475 26, 592 142 C486 48, 336 28, 195 96 Z" fill="url(#sfHeroArcGrad)"/>
	</svg>`;
	const heroImg = document.createElement("img");
	heroImg.className = "sf-login-hero-img";
	heroImg.loading = "eager";
	heroImg.decoding = "async";
	heroWrap.appendChild(heroArc);
	heroWrap.appendChild(heroImg);

	brandCol.appendChild(brandHeader);
	brandCol.appendChild(goldRule);
	brandCol.appendChild(taglineEl);
	brandCol.appendChild(iconsRow);
	brandCol.appendChild(heroWrap);

	const formCol = document.createElement("main");
	formCol.className = "sf-login-form-col";

	const formCard = document.createElement("div");
	formCard.className = "sf-login-card";

	const goldCorner = document.createElement("div");
	goldCorner.className = "sf-login-card-corner";
	goldCorner.setAttribute("aria-hidden", "true");
	formCard.appendChild(goldCorner);

	const formInner = document.createElement("div");
	formInner.className = "sf-login-form-inner";

	const sections = Array.from(originalHost.children).filter(
		(el) => el.tagName === "SECTION" || el.tagName === "NOSCRIPT"
	);
	sections.forEach((sec) => formInner.appendChild(sec));

	formCard.appendChild(formInner);
	formCol.appendChild(formCard);

	container.appendChild(brandCol);
	container.appendChild(formCol);
	main.appendChild(container);

	const footer = document.createElement("footer");
	footer.className = "sf-login-footer";

	const footerLeft = document.createElement("div");
	footerLeft.className = "sf-login-footer-left";

	const footerLogoRing = document.createElement("div");
	footerLogoRing.className = "sf-login-logo-ring sf-login-logo-ring--sm";

	const footerMeta = document.createElement("div");
	footerMeta.className = "sf-login-footer-meta";

	const footerCopyEl = document.createElement("p");
	footerCopyEl.className = "sf-login-footer-copy";

	const footerAddressEl = document.createElement("p");
	footerAddressEl.className = "sf-login-footer-address";

	footerMeta.appendChild(footerCopyEl);
	footerMeta.appendChild(footerAddressEl);
	footerLeft.appendChild(footerLogoRing);
	footerLeft.appendChild(footerMeta);

	const footerRight = document.createElement("div");
	footerRight.className = "sf-login-footer-right";

	const codeIcon = document.createElement("span");
	codeIcon.className = "sf-login-code-icon";
	codeIcon.innerHTML = CODE_ICON_SVG;

	const poweredByTextEl = document.createElement("span");
	poweredByTextEl.className = "sf-login-powered-by";

	footerRight.appendChild(codeIcon);
	footerRight.appendChild(poweredByTextEl);

	footer.appendChild(footerLeft);
	footer.appendChild(footerRight);

	shell.appendChild(main);
	shell.appendChild(footer);
	originalHost.appendChild(shell);

	const refs = {
		headerLogoRing,
		footerLogoRing,
		titleEl,
		eyebrowEl,
		taglineEl,
		heroImg,
		formCol,
		footerCopyEl,
		footerAddressEl,
		poweredByTextEl,
	};

	applyBrandingToDom(refs, DEFAULT_BRAND);

	fetch("/api/method/custom_theme.api.login.get_login_branding", {
		method: "GET",
		credentials: "same-origin",
		headers: { Accept: "application/json" },
	})
		.then((r) => (r.ok ? r.json() : null))
		.then((data) => {
			if (data && data.message) {
				applyBrandingToDom(refs, {
					...DEFAULT_BRAND,
					...data.message,
				});
			}
		})
		.catch(() => {});
}

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", mountLoginLayout);
} else {
	mountLoginLayout();
}
