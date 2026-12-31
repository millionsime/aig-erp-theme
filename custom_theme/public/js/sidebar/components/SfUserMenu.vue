<template>
	<div class="sf-relative sf-w-full" ref="triggerWrapRef">
		<button
			type="button"
			class="sf-user-trigger sf-group sf-flex sf-w-full sf-items-center sf-gap-2.5 sf-rounded-lg sf-p-1.5 sf-text-left sf-transition-colors sf-cursor-pointer sf-border-0 sf-bg-transparent"
			:class="[
				collapsed ? 'sf-justify-center sf-p-1' : '',
				isOpen
					? 'sf-bg-sidebar-accent sf-text-sidebar-accent-foreground'
					: 'hover:sf-bg-sidebar-accent',
			]"
			:aria-expanded="isOpen ? 'true' : 'false'"
			aria-haspopup="menu"
			:title="collapsed ? `${user.full_name} (${user.email})` : undefined"
			@click.stop="toggleMenu"
		>
			<div
				class="sf-relative sf-flex sf-h-8 sf-w-8 sf-shrink-0 sf-items-center sf-justify-center sf-overflow-hidden sf-rounded-lg sf-border sf-border-sidebar-border sf-bg-sidebar-accent sf-text-xs sf-font-semibold sf-text-sidebar-strong"
			>
				<img
					v-if="user.user_image && !imgFailed"
					:src="user.user_image"
					:alt="user.full_name"
					class="sf-h-full sf-w-full sf-object-cover"
					@error="imgFailed = true"
				/>
				<span v-else>{{ user.initials || "U" }}</span>
			</div>

			<div v-if="!collapsed" class="sf-grid sf-flex-1 sf-min-w-0 sf-leading-tight">
				<span class="sf-truncate sf-text-[13px] sf-font-semibold sf-text-sidebar-strong">
					{{ user.full_name }}
				</span>
				<span class="sf-truncate sf-text-[11px] sf-text-sidebar-muted">
					{{ subtitle }}
				</span>
			</div>

			<SfIcon
				v-if="!collapsed"
				name="chevrons-up-down"
				:size="15"
				class="sf-ml-auto sf-text-sidebar-muted group-hover:sf-text-sidebar-strong sf-transition-colors"
			/>
		</button>

		<Teleport to="body">
			<div
				v-if="isOpen"
				ref="menuRef"
				role="menu"
				class="sf-dropdown-popover sf-fixed sf-z-[1060] sf-w-60 sf-rounded-xl sf-border sf-border-sidebar-border sf-bg-sidebar-popover sf-p-1.5 sf-text-sidebar-foreground sf-shadow-sf-popover"
				:style="menuStyle"
				@click.stop
			>
				<div class="sf-flex sf-items-center sf-gap-2.5 sf-px-2 sf-py-2">
					<div
						class="sf-flex sf-h-9 sf-w-9 sf-shrink-0 sf-items-center sf-justify-center sf-overflow-hidden sf-rounded-lg sf-border sf-border-sidebar-border sf-bg-sidebar-accent sf-text-xs sf-font-semibold sf-text-sidebar-strong"
					>
						<img
							v-if="user.user_image && !imgFailed"
							:src="user.user_image"
							:alt="user.full_name"
							class="sf-h-full sf-w-full sf-object-cover"
							@error="imgFailed = true"
						/>
						<span v-else>{{ user.initials || "U" }}</span>
					</div>
					<div class="sf-grid sf-flex-1 sf-min-w-0 sf-leading-tight">
						<span
							class="sf-truncate sf-text-[13px] sf-font-semibold sf-text-sidebar-strong"
						>
							{{ user.full_name }}
						</span>
						<span class="sf-truncate sf-text-[11px] sf-text-sidebar-muted">
							{{ user.email }}
						</span>
					</div>
				</div>

				<div class="sf-my-1 sf-h-px sf-bg-sidebar-border"></div>

				<template v-if="showThemeToggle">
					<button
						type="button"
						role="menuitem"
						class="sf-menu-item sf-flex sf-w-full sf-items-center sf-gap-2 sf-rounded-md sf-px-2 sf-py-1.5 sf-text-[13px] sf-text-sidebar-foreground sf-bg-transparent sf-border-0 sf-cursor-pointer hover:sf-bg-sidebar-accent hover:sf-text-sidebar-accent-foreground sf-transition-colors"
						@click="handleThemeToggle"
					>
						<SfIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" :size="15" />
						<span class="sf-flex-1 sf-text-left sf-truncate">
							{{ currentTheme === "dark" ? __("Light Mode") : __("Dark Mode") }}
						</span>
						<span
							class="sf-rounded sf-bg-sidebar-accent sf-px-1.5 sf-py-0.5 sf-text-[10px] sf-font-medium sf-text-sidebar-muted sf-uppercase"
						>
							{{ currentTheme }}
						</span>
					</button>
					<div class="sf-my-1 sf-h-px sf-bg-sidebar-border"></div>
				</template>

				<template v-for="(item, idx) in menuItems" :key="idx">
					<div
						v-if="item.item_type === 'Divider'"
						class="sf-my-1 sf-h-px sf-bg-sidebar-border"
						role="separator"
					></div>
					<a
						v-else-if="item.item_type === 'Route' || item.item_type === 'URL'"
						role="menuitem"
						:href="item.route"
						:target="item.open_in_new_tab ? '_blank' : undefined"
						:rel="item.open_in_new_tab ? 'noopener noreferrer' : undefined"
						class="sf-menu-item sf-flex sf-w-full sf-items-center sf-gap-2 sf-rounded-md sf-px-2 sf-py-1.5 sf-text-[13px] sf-text-sidebar-foreground sf-no-underline hover:sf-bg-sidebar-accent hover:sf-text-sidebar-accent-foreground sf-transition-colors"
						@click="handleRouteClick($event, item)"
					>
						<SfIcon
							:name="item.icon || 'arrow-up-right'"
							:size="15"
							class="sf-opacity-80"
						/>
						<span class="sf-flex-1 sf-truncate">{{ item.label }}</span>
						<SfIcon
							v-if="item.open_in_new_tab"
							name="external-link"
							:size="12"
							class="sf-opacity-50"
						/>
					</a>
					<button
						v-else
						type="button"
						role="menuitem"
						class="sf-menu-item sf-flex sf-w-full sf-items-center sf-gap-2 sf-rounded-md sf-px-2 sf-py-1.5 sf-text-[13px] sf-bg-transparent sf-border-0 sf-cursor-pointer sf-transition-colors"
						:class="
							item.action_key === 'logout'
								? 'sf-text-red-600 dark:sf-text-red-400 hover:sf-bg-red-500/10'
								: 'sf-text-sidebar-foreground hover:sf-bg-sidebar-accent hover:sf-text-sidebar-accent-foreground'
						"
						@click="handleActionClick(item)"
					>
						<SfIcon :name="item.icon || 'circle'" :size="15" class="sf-opacity-80" />
						<span class="sf-flex-1 sf-text-left sf-truncate">{{ item.label }}</span>
					</button>
				</template>
			</div>
		</Teleport>
	</div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import SfIcon from "./SfIcon.vue";
import { executeMenuAction, getCurrentTheme, navigateTo, toggleDeskTheme } from "../utils";

const props = defineProps({
	user: {
		type: Object,
		required: true,
	},
	menuItems: {
		type: Array,
		default: () => [],
	},
	brandTitle: {
		type: String,
		default: "",
	},
	collapsed: {
		type: Boolean,
		default: false,
	},
	showThemeToggle: {
		type: Boolean,
		default: true,
	},
});

const emit = defineEmits(["navigate"]);

const __ = (text) => (window.__ ? window.__(text) : text);

const isOpen = ref(false);
const imgFailed = ref(false);
const currentTheme = ref(getCurrentTheme());
const triggerWrapRef = ref(null);
const menuRef = ref(null);
const menuStyle = ref({});

const subtitle = computed(() => {
	return props.user.email || props.user.role_label || props.brandTitle || "";
});

function updatePosition() {
	if (!triggerWrapRef.value) return;
	const rect = triggerWrapRef.value.getBoundingClientRect();
	const isRtl = document.documentElement.dir === "rtl";

	if (props.collapsed) {
		const style = {
			top: `${Math.max(8, rect.top)}px`,
		};
		if (isRtl) {
			style.right = `${window.innerWidth - rect.left + 10}px`;
		} else {
			style.left = `${rect.right + 10}px`;
		}
		menuStyle.value = style;
	} else {
		const style = {
			top: `${rect.bottom + 6}px`,
			width: `${Math.max(236, Math.round(rect.width))}px`,
		};
		if (isRtl) {
			style.right = `${window.innerWidth - rect.right}px`;
		} else {
			style.left = `${rect.left}px`;
		}
		menuStyle.value = style;
	}
}

function toggleMenu() {
	isOpen.value = !isOpen.value;
	if (isOpen.value) {
		currentTheme.value = getCurrentTheme();
		nextTick(() => {
			updatePosition();

			if (menuRef.value) {
				const mRect = menuRef.value.getBoundingClientRect();
				if (mRect.bottom > window.innerHeight - 10) {
					const overflow = mRect.bottom - (window.innerHeight - 10);
					const topVal = Math.max(8, mRect.top - overflow);
					menuStyle.value = { ...menuStyle.value, top: `${topVal}px` };
				}
			}
		});
	}
}

function closeMenu() {
	isOpen.value = false;
}

function handleRouteClick(e, item) {
	if (e.metaKey || e.ctrlKey || e.shiftKey || item.open_in_new_tab) {
		closeMenu();
		return;
	}
	e.preventDefault();
	closeMenu();
	const isExternal = item.route?.startsWith("http://") || item.route?.startsWith("https://");
	navigateTo(item.route, { isExternal, openInNewTab: item.open_in_new_tab });
	emit("navigate");
}

function handleActionClick(item) {
	closeMenu();
	executeMenuAction(item.action_key);
	emit("navigate");
}

function handleThemeToggle() {
	currentTheme.value = toggleDeskTheme();
}

function onDocClick(e) {
	if (!isOpen.value) return;
	if (triggerWrapRef.value?.contains(e.target) || menuRef.value?.contains(e.target)) return;
	closeMenu();
}

function onKeyDown(e) {
	if (e.key === "Escape" && isOpen.value) {
		closeMenu();
	}
}

onMounted(() => {
	document.addEventListener("click", onDocClick, true);
	document.addEventListener("keydown", onKeyDown);
	window.addEventListener("resize", closeMenu);
});

onBeforeUnmount(() => {
	document.removeEventListener("click", onDocClick, true);
	document.removeEventListener("keydown", onKeyDown);
	window.removeEventListener("resize", closeMenu);
});
</script>
