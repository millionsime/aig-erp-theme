<template>
	<div
		v-if="!isHiddenForRoute"
		class="sf-sidebar-shell"
		:data-state="isCollapsed && !isMobile ? 'collapsed' : 'expanded'"
		:data-mobile-open="mobileOpen ? 'true' : 'false'"
	>
		<div
			v-if="isMobile && mobileOpen"
			class="sf-fixed sf-inset-0 sf-z-[1040] sf-bg-black/50 sf-backdrop-blur-[1px] sf-transition-opacity"
			@click="closeMobile"
		></div>

		<aside
			class="sf-sidebar sf-flex sf-flex-col sf-h-screen sf-bg-sidebar sf-text-sidebar-foreground sf-border-r sf-border-sidebar-border sf-select-none"
			:class="[
				isMobile ? 'sf-sidebar-mobile' : 'sf-sidebar-desktop',
				isMobile && mobileOpen ? 'sf-sidebar-mobile-open' : '',
			]"
			:style="asideStyle"
			role="navigation"
			:aria-label="__('Primary Sidebar Navigation')"
		>
			<header class="sf-sidebar-header sf-shrink-0 sf-p-2 sf-pb-1">
				<div class="sf-flex sf-items-center sf-gap-1">
					<SfUserMenu
						:user="userProfile"
						:menu-items="userMenuItems"
						:brand-title="settings.brand_title"
						:collapsed="effectiveCollapsed"
						:show-theme-toggle="settings.show_theme_toggle"
						@navigate="onChildNavigate"
					/>
					<button
						v-if="isMobile"
						type="button"
						class="sf-flex sf-h-8 sf-w-8 sf-shrink-0 sf-items-center sf-justify-center sf-rounded-md sf-bg-transparent sf-border-0 sf-text-sidebar-muted hover:sf-bg-sidebar-accent hover:sf-text-sidebar-strong sf-cursor-pointer"
						:aria-label="__('Close Sidebar')"
						@click="closeMobile"
					>
						<SfIcon name="x" :size="16" />
					</button>
				</div>
			</header>

			<div
				v-if="settings.show_search_trigger || settings.show_notifications_trigger"
				class="sf-standard-band sf-shrink-0 sf-px-2 sf-pt-1 sf-pb-2 sf-space-y-0.5"
			>
				<button
					v-if="settings.show_search_trigger"
					type="button"
					class="sf-standard-row sf-group sf-flex sf-w-full sf-items-center sf-rounded-md sf-border-0 sf-bg-transparent sf-text-sidebar-foreground hover:sf-bg-sidebar-accent hover:sf-text-sidebar-accent-foreground sf-transition-colors sf-cursor-pointer"
					:class="
						effectiveCollapsed
							? 'sf-h-9 sf-w-9 sf-mx-auto sf-justify-center sf-p-0'
							: 'sf-h-8 sf-gap-2.5 sf-px-2.5 sf-text-[13px]'
					"
					:title="
						effectiveCollapsed
							? `${__('Search')} (${isMac ? '⌘K' : 'Ctrl+K'})`
							: undefined
					"
					:aria-label="__('Search')"
					@click="handleSearch"
				>
					<SfIcon
						name="search"
						:size="effectiveCollapsed ? 17 : 16"
						class="sf-text-sidebar-muted group-hover:sf-text-sidebar-accent-foreground"
					/>
					<span v-if="!effectiveCollapsed" class="sf-flex-1 sf-text-left sf-truncate">
						{{ __("Search") }}
					</span>
					<span
						v-if="!effectiveCollapsed"
						class="sf-ml-auto sf-text-[11px] sf-text-sidebar-muted sf-opacity-75 sf-font-normal"
					>
						{{ isMac ? "⌘K" : "Ctrl K" }}
					</span>
				</button>

				<button
					v-if="settings.show_notifications_trigger"
					type="button"
					class="sidebar-notification sf-standard-row sf-group sf-relative sf-flex sf-w-full sf-items-center sf-rounded-md sf-border-0 sf-bg-transparent sf-text-sidebar-foreground hover:sf-bg-sidebar-accent hover:sf-text-sidebar-accent-foreground sf-transition-colors sf-cursor-pointer"
					:class="
						effectiveCollapsed
							? 'sf-h-9 sf-w-9 sf-mx-auto sf-justify-center sf-p-0'
							: 'sf-h-8 sf-gap-2.5 sf-px-2.5 sf-text-[13px]'
					"
					:title="effectiveCollapsed ? __('Notifications') : undefined"
					:aria-label="__('Notifications')"
					@click="handleNotifications"
				>
					<SfIcon
						name="bell"
						:size="effectiveCollapsed ? 17 : 16"
						class="sf-text-sidebar-muted group-hover:sf-text-sidebar-accent-foreground"
					/>
					<span v-if="!effectiveCollapsed" class="sf-flex-1 sf-text-left sf-truncate">
						{{ __("Notifications") }}
					</span>
					<span
						v-if="unreadNotifications > 0 && !effectiveCollapsed"
						class="sf-ml-auto sf-rounded-full sf-bg-sidebar-strong sf-px-1.5 sf-py-0.5 sf-text-[10px] sf-font-medium sf-text-sidebar sf-leading-none"
					>
						{{ unreadNotifications > 99 ? "99+" : unreadNotifications }}
					</span>
					<span
						v-else-if="unreadNotifications > 0 && effectiveCollapsed"
						class="sf-absolute sf-top-1.5 sf-right-1.5 sf-h-2 sf-w-2 sf-rounded-full sf-bg-red-500"
					></span>
				</button>
			</div>

			<div
				class="sf-sidebar-content sf-flex-1 sf-min-h-0 sf-overflow-y-auto sf-px-2 sf-py-2"
			>
				<nav v-if="items.length > 0" class="sf-w-full">
					<ul class="sf-m-0 sf-list-none sf-p-0 sf-space-y-0.5">
						<SfSidebarNode
							v-for="node in items"
							:key="node.id"
							:node="node"
							:collapsed="effectiveCollapsed"
							:depth="0"
							:active-id="activeNodeId"
							:ancestor-ids="activeAncestorIds"
							:open-map="openMap"
							:can-manage="canEditSidebar"
							:drag-state="dragState"
							@toggle-node="toggleNode"
							@select-node="selectNode"
							@drag-start="handleDragStart"
							@drag-over="handleDragOver"
							@drag-leave="handleDragLeave"
							@drop-node="handleDropNode"
							@drag-end="handleDragEnd"
						/>
					</ul>
				</nav>

				<div
					v-else-if="!effectiveCollapsed"
					class="sf-flex sf-flex-col sf-items-center sf-justify-center sf-rounded-lg sf-border sf-border-dashed sf-border-sidebar-border sf-px-3 sf-py-6 sf-text-center"
				>
					<SfIcon name="panel-left" :size="20" class="sf-mb-2 sf-text-sidebar-muted" />
					<p class="sf-m-0 sf-text-xs sf-font-medium sf-text-sidebar-strong">
						{{ __("No Navigation Items") }}
					</p>
					<p class="sf-mt-1 sf-mb-3 sf-text-[11px] sf-text-sidebar-muted">
						{{
							userProfile.can_manage_sidebar
								? __("Create role-based sidebar items in SF Sidebar Item.")
								: __("No navigation items are assigned to your role yet.")
						}}
					</p>
					<button
						v-if="userProfile.can_manage_sidebar"
						type="button"
						class="sf-inline-flex sf-items-center sf-gap-1.5 sf-rounded-md sf-border sf-border-sidebar-border sf-bg-sidebar-active sf-px-2.5 sf-py-1.5 sf-text-xs sf-font-medium sf-text-sidebar-strong hover:sf-bg-sidebar-accent sf-cursor-pointer"
						@click="openSidebarManager"
					>
						<SfIcon name="plus" :size="13" />
						<span>{{ __("Configure Sidebar") }}</span>
					</button>
				</div>
			</div>

			<footer v-if="!isMobile" class="sf-sidebar-footer sf-shrink-0 sf-p-2">
				<button
					type="button"
					class="sf-collapse-btn sf-flex sf-h-8 sf-w-full sf-items-center sf-rounded-md sf-border-0 sf-bg-transparent sf-text-sidebar-muted hover:sf-bg-sidebar-accent hover:sf-text-sidebar-strong sf-transition-colors sf-cursor-pointer"
					:class="
						effectiveCollapsed ? 'sf-justify-center sf-px-0' : 'sf-gap-2 sf-px-2.5'
					"
					:title="effectiveCollapsed ? __('Expand sidebar') : __('Collapse sidebar')"
					:aria-label="
						effectiveCollapsed ? __('Expand sidebar') : __('Collapse sidebar')
					"
					:aria-pressed="effectiveCollapsed ? 'true' : 'false'"
					@click="toggleCollapsed"
				>
					<SfIcon
						:name="effectiveCollapsed ? 'panel-left-open' : 'panel-left-close'"
						:size="16"
					/>
					<span
						v-if="!effectiveCollapsed"
						class="sf-flex-1 sf-text-left sf-text-xs sf-font-medium sf-truncate"
					>
						{{ __("Collapse") }}
					</span>
				</button>
			</footer>
		</aside>

		<nav
			v-if="isMobile"
			class="sf-mobile-bottom-nav sf-fixed sf-bottom-0 sf-left-0 sf-right-0 sf-z-[1035] sf-flex sf-items-center sf-justify-around sf-border-t sf-border-sidebar-border sf-bg-sidebar sf-text-sidebar-muted sf-select-none"
			role="navigation"
			:aria-label="__('Mobile Navigation Bar')"
		>
			<button
				type="button"
				class="sf-mobile-nav-btn sf-flex sf-flex-1 sf-flex-col sf-items-center sf-justify-center sf-gap-0.5 sf-h-14 sf-border-0 sf-bg-transparent sf-cursor-pointer sf-transition-colors"
				:class="
					isHomeRoute && !mobileOpen
						? 'sf-text-sidebar-strong sf-font-semibold'
						: 'sf-text-sidebar-muted'
				"
				:aria-label="__('Home')"
				@click="goHomeMobile"
			>
				<SfIcon name="home" :size="20" />
				<span class="sf-text-[10px] sf-leading-tight">{{ __("Home") }}</span>
			</button>

			<button
				v-if="settings.show_search_trigger"
				type="button"
				class="sf-mobile-nav-btn sf-flex sf-flex-1 sf-flex-col sf-items-center sf-justify-center sf-gap-0.5 sf-h-14 sf-border-0 sf-bg-transparent sf-cursor-pointer sf-text-sidebar-muted sf-transition-colors"
				:aria-label="__('Search')"
				@click="handleSearch"
			>
				<SfIcon name="search" :size="20" />
				<span class="sf-text-[10px] sf-leading-tight">{{ __("Search") }}</span>
			</button>

			<button
				v-if="settings.show_notifications_trigger"
				type="button"
				class="sidebar-notification sf-mobile-nav-btn sf-relative sf-flex sf-flex-1 sf-flex-col sf-items-center sf-justify-center sf-gap-0.5 sf-h-14 sf-border-0 sf-bg-transparent sf-cursor-pointer sf-text-sidebar-muted sf-transition-colors"
				:aria-label="__('Notifications')"
				@click="handleNotifications"
			>
				<div class="sf-relative">
					<SfIcon name="bell" :size="20" />
					<span
						v-if="unreadNotifications > 0"
						class="sf-absolute -sf-top-0.5 -sf-right-0.5 sf-h-2 sf-w-2 sf-rounded-full sf-bg-red-500"
					></span>
				</div>
				<span class="sf-text-[10px] sf-leading-tight">{{ __("Alerts") }}</span>
			</button>

			<button
				type="button"
				class="sf-mobile-nav-btn sf-flex sf-flex-1 sf-flex-col sf-items-center sf-justify-center sf-gap-0.5 sf-h-14 sf-border-0 sf-bg-transparent sf-cursor-pointer sf-text-sidebar-muted sf-transition-colors"
				:aria-label="__('Profile')"
				@click="goProfileMobile"
			>
				<SfIcon name="user" :size="20" />
				<span class="sf-text-[10px] sf-leading-tight">{{ __("Profile") }}</span>
			</button>

			<button
				type="button"
				class="sf-mobile-nav-btn sf-flex sf-flex-1 sf-flex-col sf-items-center sf-justify-center sf-gap-0.5 sf-h-14 sf-border-0 sf-bg-transparent sf-cursor-pointer sf-transition-colors"
				:class="
					mobileOpen
						? 'sf-text-sidebar-strong sf-font-semibold'
						: 'sf-text-sidebar-muted'
				"
				:aria-label="__('Menu')"
				:aria-expanded="mobileOpen ? 'true' : 'false'"
				@click="toggleMobile"
			>
				<SfIcon name="menu" :size="20" />
				<span class="sf-text-[10px] sf-leading-tight">{{ __("Menu") }}</span>
			</button>
		</nav>
	</div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import SfIcon from "./SfIcon.vue";
import SfUserMenu from "./SfUserMenu.vue";
import SfSidebarNode from "./SfSidebarNode.vue";
import {
	findAncestorIds,
	findBestActiveNodeId,
	navigateTo,
	normalizeDeskPath,
	openGlobalSearch,
	toggleNotifications,
} from "../utils";

const COLLAPSE_STORAGE_KEY = "custom_theme:sidebar:collapsed";
const OPEN_NODES_STORAGE_KEY = "custom_theme:sidebar:open_nodes";
const COLLAPSED_WIDTH_PX = 56;
const MOBILE_BREAKPOINT_PX = 768;

const props = defineProps({
	initialPayload: {
		type: Object,
		required: true,
	},
});

const __ = (text) => (window.__ ? window.__(text) : text);

const payload = ref(props.initialPayload || {});
const currentPath = ref(window.location.pathname);
const isMobile = ref(window.innerWidth < MOBILE_BREAKPOINT_PX);
const mobileOpen = ref(false);
const unreadNotifications = ref(window.frappe?.boot?.notification_unread_count || 0);

const isMac = computed(() =>
	/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "")
);

const settings = computed(() => ({
	brand_title: "",
	sidebar_width: 256,
	default_collapsed: false,
	show_search_trigger: true,
	show_notifications_trigger: true,
	show_theme_toggle: true,
	...(payload.value.settings || {}),
}));

const userProfile = computed(() => ({
	name: window.frappe?.session?.user || "",
	full_name: window.frappe?.session?.user_fullname || "User",
	email: window.frappe?.session?.user_email || "",
	user_image: "",
	initials: "U",
	role_label: "",
	is_system_manager: false,
	can_manage_sidebar: false,
	...(payload.value.user || {}),
}));

const userMenuItems = computed(() => payload.value.user_menu || []);
const items = computed(() => payload.value.items || []);
const canEditSidebar = computed(() =>
	Boolean(
		payload.value.developer_mode && userProfile.value.can_manage_sidebar && !isMobile.value
	)
);

const isHomeRoute = computed(() => {
	const p = normalizeDeskPath(currentPath.value);
	return p === "/app" || p === "/app/home" || p === "/app/desktop";
});

function readStoredCollapsed() {
	try {
		const saved = localStorage.getItem(COLLAPSE_STORAGE_KEY);
		if (saved === "1") return true;
		if (saved === "0") return false;
	} catch {}
	return Boolean(settings.value.default_collapsed);
}

const isCollapsed = ref(readStoredCollapsed());
const effectiveCollapsed = computed(() => !isMobile.value && isCollapsed.value);

function loadOpenMap() {
	try {
		const raw = localStorage.getItem(OPEN_NODES_STORAGE_KEY);
		if (raw) {
			const parsed = JSON.parse(raw);
			if (parsed && typeof parsed === "object") return parsed;
		}
	} catch {}
	return {};
}

const openMap = reactive(loadOpenMap());

function saveOpenMap() {
	try {
		localStorage.setItem(OPEN_NODES_STORAGE_KEY, JSON.stringify(openMap));
	} catch {}
}

const activeNodeId = computed(() => findBestActiveNodeId(items.value, currentPath.value));
const activeAncestorIds = computed(() => findAncestorIds(items.value, activeNodeId.value));
const isHiddenForRoute = computed(() => {
	const path = (currentPath.value || "").toLowerCase();
	if (path.includes("/setup-wizard")) return true;
	const route = window.frappe?.get_route?.();
	if (Array.isArray(route) && String(route[0] || "").toLowerCase() === "setup-wizard") {
		return true;
	}
	const user = window.frappe?.session?.user || window.frappe?.boot?.user?.name;
	if (!user || user === "Guest") return true;
	const setupDone =
		window.frappe?.boot?.setup_complete !== undefined
			? window.frappe.boot.setup_complete
			: window.frappe?.boot?.sysdefaults?.setup_complete;
	return !Boolean(Number(setupDone));
});

watch(
	activeAncestorIds,
	(ancestors) => {
		ancestors.forEach((id) => {
			if (!openMap[id]) {
				openMap[id] = true;
			}
		});
	},
	{ immediate: true }
);

const currentWidthPx = computed(() => {
	if (isMobile.value) return 0;
	return effectiveCollapsed.value ? COLLAPSED_WIDTH_PX : settings.value.sidebar_width;
});

const asideStyle = computed(() => {
	if (isMobile.value) {
		return { width: "280px" };
	}
	return { width: `${currentWidthPx.value}px` };
});

function syncBodyLayoutState() {
	if (isHiddenForRoute.value) {
		document.body.classList.remove(
			"custom-theme-sidebar-enabled",
			"custom-theme-mobile-nav-active"
		);
		document.documentElement.style.setProperty("--sf-sidebar-current-width", "0px");
		return;
	}
	document.body.classList.add("custom-theme-sidebar-enabled");
	const widthVal = `${currentWidthPx.value}px`;
	document.documentElement.style.setProperty("--sf-sidebar-current-width", widthVal);
	document.documentElement.style.setProperty("--sidebar-width", widthVal);
	document.body.dataset.sfSidebarCollapsed = effectiveCollapsed.value ? "true" : "false";
	document.body.classList.toggle("custom-theme-mobile-nav-active", isMobile.value);
}

watch([currentWidthPx, effectiveCollapsed, isMobile, isHiddenForRoute], syncBodyLayoutState, {
	immediate: true,
});

function toggleCollapsed() {
	if (isMobile.value) {
		mobileOpen.value = !mobileOpen.value;
		return;
	}
	isCollapsed.value = !isCollapsed.value;
	try {
		localStorage.setItem(COLLAPSE_STORAGE_KEY, isCollapsed.value ? "1" : "0");
	} catch {}
}

function openSidebar() {
	if (isMobile.value) {
		mobileOpen.value = true;
	} else {
		isCollapsed.value = false;
		try {
			localStorage.setItem(COLLAPSE_STORAGE_KEY, "0");
		} catch {}
	}
}

function closeSidebar() {
	if (isMobile.value) {
		mobileOpen.value = false;
	} else {
		isCollapsed.value = true;
		try {
			localStorage.setItem(COLLAPSE_STORAGE_KEY, "1");
		} catch {}
	}
}

function toggleMobile() {
	mobileOpen.value = !mobileOpen.value;
}

function closeMobile() {
	mobileOpen.value = false;
}

function goHomeMobile() {
	closeMobile();
	navigateTo("/app");
}

function goProfileMobile() {
	closeMobile();
	if (userProfile.value.name) {
		navigateTo(`/app/user/${encodeURIComponent(userProfile.value.name)}`);
	}
}

function toggleNode(nodeId) {
	const current = nodeId in openMap ? Boolean(openMap[nodeId]) : false;
	openMap[nodeId] = !current;
	saveOpenMap();
}

function selectNode(node) {
	if (node.route) {
		navigateTo(node.route, {
			openInNewTab: Boolean(node.open_in_new_tab),
		});
		if (isMobile.value) {
			closeMobile();
		}
	} else if (node.children && node.children.length) {
		toggleNode(node.id);
	}
}

function onChildNavigate() {
	if (isMobile.value) {
		closeMobile();
	}
}

function handleSearch() {
	if (isMobile.value) closeMobile();
	openGlobalSearch();
}

function handleNotifications() {
	if (isMobile.value) closeMobile();
	toggleNotifications();
}

function openSidebarManager() {
	navigateTo("/app/sf-sidebar-item/view/tree");
	if (isMobile.value) closeMobile();
}

const dragState = reactive({
	draggingId: null,
	overId: null,
	position: null,
});

function isDescendantInItems(ancestorId, candidateId) {
	function findNode(nodes, targetId) {
		for (const n of nodes || []) {
			if (n.id === targetId) return n;
			const found = findNode(n.children, targetId);
			if (found) return found;
		}
		return null;
	}
	function containsId(node, targetId) {
		if (!node) return false;
		if (node.id === targetId) return true;
		return (node.children || []).some((child) => containsId(child, targetId));
	}
	const ancestor = findNode(items.value, ancestorId);
	return containsId(ancestor, candidateId);
}

function handleDragStart(nodeId) {
	dragState.draggingId = nodeId;
	dragState.overId = null;
	dragState.position = null;
}

function handleDragOver({ targetId, position }) {
	if (!dragState.draggingId || dragState.draggingId === targetId) return;
	if (isDescendantInItems(dragState.draggingId, targetId)) {
		dragState.overId = null;
		dragState.position = null;
		return;
	}
	dragState.overId = targetId;
	dragState.position = position;
}

function handleDragLeave(nodeId) {
	if (dragState.overId === nodeId) {
		dragState.overId = null;
		dragState.position = null;
	}
}

function handleDragEnd() {
	dragState.draggingId = null;
	dragState.overId = null;
	dragState.position = null;
}

async function handleDropNode({ targetId }) {
	const itemId = dragState.draggingId;
	const position = dragState.position || "after";
	handleDragEnd();

	if (!itemId || !targetId || itemId === targetId) return;
	if (isDescendantInItems(itemId, targetId)) return;
	if (!window.frappe?.xcall) return;

	try {
		const res = await frappe.xcall("custom_theme.api.sidebar.reorder_sidebar_item", {
			item_id: itemId,
			target_id: targetId,
			position,
		});
		if (res && res.enabled) {
			payload.value = res;
			if (position === "inside") {
				openMap[targetId] = true;
				saveOpenMap();
			}
			syncBodyLayoutState();
			broadcastSidebarChanged();
			frappe.show_alert?.({ message: __("Sidebar order updated"), indicator: "green" });
		}
	} catch (err) {
		console.warn("custom_theme: reorder failed", err);
	}
}

let broadcastChannel = null;
let refreshTimer = null;
let refreshSeq = 0;

function broadcastSidebarChanged() {
	try {
		broadcastChannel?.postMessage({ type: "updated", ts: Date.now() });
	} catch {}
}

async function refreshConfig() {
	if (!window.frappe?.xcall) return;
	const seq = ++refreshSeq;
	try {
		const res = await frappe.xcall("custom_theme.api.sidebar.get_sidebar_config");
		if (seq !== refreshSeq) return;
		if (res && res.enabled) {
			payload.value = res;
			syncBodyLayoutState();
		} else if (res && res.enabled === false) {
			window.location.reload();
		}
	} catch (err) {
		console.warn("custom_theme: failed to refresh sidebar config", err);
	}
}

function scheduleRefresh(broadcast = false) {
	if (broadcast) broadcastSidebarChanged();
	if (refreshTimer) clearTimeout(refreshTimer);
	refreshTimer = setTimeout(() => {
		refreshTimer = null;
		refreshConfig();
	}, 60);
}

function onRealtimeSidebarUpdated() {
	scheduleRefresh(false);
}

function onRealtimeNotification() {
	unreadNotifications.value += 1;
}

function updateCurrentPath() {
	currentPath.value = window.location.pathname;
}

function handleResize() {
	const wasMobile = isMobile.value;
	isMobile.value = window.innerWidth < MOBILE_BREAKPOINT_PX;
	if (!isMobile.value && wasMobile) {
		mobileOpen.value = false;
	}
}

function handleKeyDown(e) {
	if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
		const tag = (document.activeElement?.tagName || "").toLowerCase();
		const isEditable =
			tag === "input" || tag === "textarea" || document.activeElement?.isContentEditable;
		if (!isEditable) {
			e.preventDefault();
			toggleCollapsed();
		}
	}
	if (e.key === "Escape" && isMobile.value && mobileOpen.value) {
		closeMobile();
	}
}

onMounted(() => {
	syncBodyLayoutState();
	window.addEventListener("resize", handleResize);
	window.addEventListener("popstate", updateCurrentPath);
	document.addEventListener("keydown", handleKeyDown);

	if (window.frappe?.router?.on) {
		frappe.router.on("change", updateCurrentPath);
	}
	if (window.jQuery) {
		window.jQuery(document).on("page-change.custom_theme", updateCurrentPath);
	}

	if (window.frappe?.realtime?.on) {
		frappe.realtime.on("custom_theme_sidebar_updated", onRealtimeSidebarUpdated);
		frappe.realtime.on("notification", onRealtimeNotification);
	}

	if (typeof BroadcastChannel !== "undefined") {
		try {
			broadcastChannel = new BroadcastChannel("custom_theme_sidebar");
			broadcastChannel.onmessage = () => scheduleRefresh(false);
		} catch {
			broadcastChannel = null;
		}
	}

	window.custom_theme = window.custom_theme || {};
	window.custom_theme.sidebar = {
		toggle: toggleCollapsed,
		open: openSidebar,
		close: closeSidebar,
		refresh: refreshConfig,
		isCollapsed: () => effectiveCollapsed.value,
	};
	window.custom_theme.refresh_sidebar = refreshConfig;
	window.custom_theme.notify_sidebar_changed = () => scheduleRefresh(true);
});

onBeforeUnmount(() => {
	if (refreshTimer) clearTimeout(refreshTimer);
	window.removeEventListener("resize", handleResize);
	window.removeEventListener("popstate", updateCurrentPath);
	document.removeEventListener("keydown", handleKeyDown);
	document.body.classList.remove("custom-theme-mobile-nav-active");
	if (window.jQuery) {
		window.jQuery(document).off("page-change.custom_theme");
	}
	if (window.frappe?.realtime?.off) {
		frappe.realtime.off("custom_theme_sidebar_updated", onRealtimeSidebarUpdated);
		frappe.realtime.off("notification", onRealtimeNotification);
	}
	if (broadcastChannel) {
		try {
			broadcastChannel.close();
		} catch {}
		broadcastChannel = null;
	}
});
</script>
