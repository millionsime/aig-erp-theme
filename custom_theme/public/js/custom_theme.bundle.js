import { createApp } from "vue";
import SfSidebar from "./sidebar/components/SfSidebar.vue";
import { initWorkspaceReflow } from "./workspace_reflow";

const MOUNT_ID = "custom-theme-sidebar-root";

function isSetupWizardRoute() {
	const path = (window.location.pathname || "").toLowerCase();
	if (path.includes("/setup-wizard")) return true;
	const route = window.frappe?.get_route?.();
	if (Array.isArray(route) && String(route[0] || "").toLowerCase() === "setup-wizard") {
		return true;
	}
	return false;
}

function isSetupComplete() {
	if (!window.frappe || !window.frappe.boot) return false;
	if (frappe.boot.home_page === "setup-wizard") return false;
	const raw =
		frappe.boot.setup_complete !== undefined
			? frappe.boot.setup_complete
			: frappe.boot.sysdefaults?.setup_complete;
	return Boolean(Number(raw));
}

function isLoggedInDeskUser() {
	const user = frappe.boot?.user?.name || frappe.session?.user;
	if (!user || user === "Guest") return false;
	if (
		frappe.boot?.user?.user_type &&
		frappe.boot.user.user_type !== "System User" &&
		user !== "Administrator"
	) {
		return false;
	}
	return true;
}

function isDeskEnvironment() {
	if (!window.frappe || !window.frappe.boot) return false;
	if (!window.app) return false;
	if (!isLoggedInDeskUser()) return false;
	if (!isSetupComplete()) return false;
	if (isSetupWizardRoute()) return false;
	return true;
}

function enableBodyOverrideImmediately() {
	if (isDeskEnvironment() && frappe.boot.custom_theme?.enabled) {
		document.body.classList.add("custom-theme-sidebar-enabled");
	} else {
		document.body.classList.remove("custom-theme-sidebar-enabled");
	}
}

function patchFrappeSidebarApi() {
	const coreSidebar = window.frappe?.app?.sidebar;
	if (!coreSidebar || coreSidebar.__custom_theme_patched) return;

	coreSidebar.__custom_theme_patched = true;

	coreSidebar.toggle_width = () => {
		window.custom_theme?.sidebar?.toggle?.();
	};
	coreSidebar.open = () => {
		window.custom_theme?.sidebar?.open?.();
	};
	coreSidebar.close = () => {
		window.custom_theme?.sidebar?.close?.();
	};

	if (
		typeof coreSidebar.add_standard_items === "function" &&
		!coreSidebar.standard_items_setup
	) {
		try {
			coreSidebar.setup_notifications?.();
		} catch (e) {
			void e;
		}
	}

	const originalApplyVisibility = coreSidebar.apply_page_visibility?.bind(coreSidebar);
	coreSidebar.apply_page_visibility = function () {
		try {
			if (this.wrapper) {
				this.wrapper.show();
			}
			document.body.classList.remove("dock-pinned", "dock-active", "dock-open");
		} catch {
			if (originalApplyVisibility) originalApplyVisibility();
		}
	};

	if (window.frappe?.ui?.Page) {
		window.frappe.ui.Page.title_action = () =>
			window.innerWidth < 768 ? () => window.custom_theme?.sidebar?.open?.() : null;
	}
}

function mountSfSidebar(payload) {
	if (!payload || !payload.enabled || !isDeskEnvironment()) {
		document.body.classList.remove("custom-theme-sidebar-enabled");
		return;
	}

	if (document.getElementById(MOUNT_ID)) {
		patchFrappeSidebarApi();
		return;
	}

	document.body.classList.add("custom-theme-sidebar-enabled");

	const mountEl = document.createElement("div");
	mountEl.id = MOUNT_ID;
	document.body.insertBefore(mountEl, document.body.firstChild);

	const app = createApp(SfSidebar, {
		initialPayload: payload,
	});

	app.mount(mountEl);

	window.custom_theme = window.custom_theme || {};
	window.custom_theme.app = app;

	patchFrappeSidebarApi();
}

async function initSfSidebar() {
	if (!isDeskEnvironment()) {
		document.body.classList.remove("custom-theme-sidebar-enabled");
		return;
	}

	initWorkspaceReflow();

	const bootPayload = frappe.boot.custom_theme;
	if (bootPayload && typeof bootPayload.enabled === "boolean") {
		mountSfSidebar(bootPayload);
		return;
	}

	try {
		const res = await frappe.xcall("custom_theme.api.sidebar.get_sidebar_config");
		if (res && res.enabled) {
			mountSfSidebar(res);
		}
	} catch (err) {
		console.warn("custom_theme: could not load sidebar configuration", err);
	}
}

enableBodyOverrideImmediately();

if (window.jQuery) {
	window.jQuery(document).on("startup app_ready", () => {
		initSfSidebar();
	});
}

if (document.readyState === "complete" || document.readyState === "interactive") {
	setTimeout(() => {
		if (isDeskEnvironment() && !document.getElementById(MOUNT_ID)) {
			initSfSidebar();
		}
	}, 150);
}
