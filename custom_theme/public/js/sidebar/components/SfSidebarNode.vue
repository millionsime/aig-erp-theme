<template>
	<template v-if="node.item_type === 'Divider'"></template>

	<template v-else-if="node.item_type === 'Group'">
		<SfSidebarNode
			v-for="child in node.children"
			:key="child.id"
			:node="child"
			:collapsed="collapsed"
			:depth="depth"
			:active-id="activeId"
			:ancestor-ids="ancestorIds"
			:open-map="openMap"
			:can-manage="canManage"
			:drag-state="dragState"
			@toggle-node="$emit('toggle-node', $event)"
			@select-node="$emit('select-node', $event)"
			@drag-start="$emit('drag-start', $event)"
			@drag-over="$emit('drag-over', $event)"
			@drag-leave="$emit('drag-leave', $event)"
			@drop-node="$emit('drop-node', $event)"
			@drag-end="$emit('drag-end')"
		/>
	</template>

	<li v-else class="sf-sidebar-menu-item sf-relative sf-list-none" :data-node-id="node.id">
		<div
			v-if="collapsed && depth === 0"
			ref="railBtnRef"
			class="sf-flex sf-justify-center"
			@mouseenter="onRailEnter"
			@mouseleave="onRailLeave"
		>
			<component
				:is="node.route && !hasChildren ? 'a' : 'button'"
				:href="node.route && !hasChildren ? node.route : undefined"
				:type="node.route && !hasChildren ? undefined : 'button'"
				:target="node.open_in_new_tab && !hasChildren ? '_blank' : undefined"
				:rel="node.open_in_new_tab && !hasChildren ? 'noopener noreferrer' : undefined"
				class="sf-rail-btn sf-relative sf-flex sf-h-9 sf-w-9 sf-items-center sf-justify-center sf-rounded-lg sf-border-0 sf-cursor-pointer sf-no-underline sf-transition-colors"
				:class="
					isActive || hasActiveDescendant
						? 'sf-bg-sidebar-active sf-text-sidebar-strong sf-shadow-sf-xs sf-border sf-border-sidebar-border'
						: 'sf-bg-transparent sf-text-sidebar-foreground hover:sf-bg-sidebar-accent hover:sf-text-sidebar-accent-foreground'
				"
				:aria-label="node.label"
				@click="onRailClick"
			>
				<SfIcon :name="node.icon || (hasChildren ? 'folder' : 'circle')" :size="17" />
			</component>

			<Teleport to="body">
				<div
					v-if="railHover"
					class="sf-rail-flyout sf-fixed sf-z-[1060]"
					:style="flyoutStyle"
					@mouseenter="cancelRailLeave"
					@mouseleave="onRailLeave"
				>
					<div
						v-if="!hasChildren"
						class="sf-rounded-md sf-border sf-border-sidebar-border sf-bg-sidebar-popover sf-px-2.5 sf-py-1.5 sf-text-xs sf-font-medium sf-text-sidebar-strong sf-shadow-sf-popover sf-whitespace-nowrap"
					>
						<span>{{ node.label }}</span>
						<span
							v-if="node.badge"
							class="sf-ml-1.5 sf-rounded sf-bg-sidebar-accent sf-px-1 sf-py-0.5 sf-text-[10px] sf-text-sidebar-muted"
						>
							{{ node.badge }}
						</span>
					</div>

					<div
						v-else
						class="sf-w-60 sf-max-h-[70vh] sf-overflow-y-auto sf-rounded-xl sf-border sf-border-sidebar-border sf-bg-sidebar-popover sf-p-1.5 sf-shadow-sf-popover"
					>
						<div
							class="sf-flex sf-items-center sf-justify-between sf-px-2 sf-py-1.5 sf-text-xs sf-font-semibold sf-text-sidebar-strong sf-border-b sf-border-sidebar-border sf-mb-1"
						>
							<a
								v-if="node.route"
								:href="node.route"
								:target="node.open_in_new_tab ? '_blank' : undefined"
								:rel="node.open_in_new_tab ? 'noopener noreferrer' : undefined"
								class="sf-truncate sf-text-inherit sf-no-underline hover:sf-underline"
								@click="onFlyoutHeaderClick($event)"
							>
								{{ node.label }}
							</a>
							<span v-else class="sf-truncate">{{ node.label }}</span>
						</div>
						<div class="sf-space-y-0.5">
							<SfSidebarFlyoutNode
								v-for="child in node.children"
								:key="child.id"
								:node="child"
								:active-id="activeId"
								:depth="0"
								@select="onFlyoutSelect"
							/>
						</div>
					</div>
				</div>
			</Teleport>
		</div>

		<template v-else-if="!collapsed">
			<div
				class="sf-menu-row sf-group sf-relative sf-flex sf-items-center sf-rounded-md sf-transition-colors"
				:class="[
					isActive
						? 'sf-bg-sidebar-active sf-text-sidebar-strong sf-font-medium sf-shadow-sf-xs sf-border sf-border-sidebar-border'
						: hasActiveDescendant
						? 'sf-text-sidebar-strong sf-font-medium hover:sf-bg-sidebar-accent'
						: 'sf-text-sidebar-foreground hover:sf-bg-sidebar-accent hover:sf-text-sidebar-accent-foreground',
					isBeingDragged ? 'sf-opacity-40' : '',
					dropIndicatorClass,
				]"
				:draggable="canManage ? 'true' : 'false'"
				@dragstart="onDragStart"
				@dragover="onDragOver"
				@dragleave="onDragLeave"
				@drop="onDrop"
				@dragend="onDragEnd"
			>
				<a
					v-if="node.route"
					:href="node.route"
					:target="node.open_in_new_tab ? '_blank' : undefined"
					:rel="node.open_in_new_tab ? 'noopener noreferrer' : undefined"
					class="sf-flex sf-h-8 sf-flex-1 sf-min-w-0 sf-items-center sf-gap-2.5 sf-px-2.5 sf-text-[13px] sf-text-inherit sf-no-underline"
					:aria-current="isActive ? 'page' : undefined"
					draggable="false"
					@click="onExpandedLinkClick"
				>
					<SfIcon
						v-if="node.icon || depth === 0"
						:name="node.icon || (hasChildren ? 'folder' : 'circle')"
						:size="depth === 0 ? 16 : 14"
						:class="
							isActive
								? 'sf-text-sidebar-strong'
								: 'sf-text-sidebar-muted group-hover:sf-text-sidebar-accent-foreground'
						"
					/>
					<span class="sf-flex-1 sf-truncate">{{ node.label }}</span>
					<span
						v-if="node.badge"
						class="sf-ml-auto sf-shrink-0 sf-rounded-full sf-bg-sidebar-accent sf-px-1.5 sf-py-0.5 sf-text-[10px] sf-font-medium sf-text-sidebar-muted sf-leading-none"
					>
						{{ node.badge }}
					</span>
					<SfIcon
						v-if="node.open_in_new_tab"
						name="external-link"
						:size="12"
						class="sf-shrink-0 sf-opacity-45"
					/>
				</a>

				<button
					v-else
					type="button"
					class="sf-flex sf-h-8 sf-flex-1 sf-min-w-0 sf-items-center sf-gap-2.5 sf-px-2.5 sf-text-[13px] sf-text-inherit sf-bg-transparent sf-border-0 sf-cursor-pointer sf-text-left"
					:aria-expanded="isNodeOpen ? 'true' : 'false'"
					@click="$emit('toggle-node', node.id)"
				>
					<SfIcon
						v-if="node.icon || depth === 0"
						:name="node.icon || (isNodeOpen ? 'folder-open' : 'folder')"
						:size="depth === 0 ? 16 : 14"
						:class="
							isActive || hasActiveDescendant
								? 'sf-text-sidebar-strong'
								: 'sf-text-sidebar-muted group-hover:sf-text-sidebar-accent-foreground'
						"
					/>
					<span class="sf-flex-1 sf-truncate">{{ node.label }}</span>
					<span
						v-if="node.badge"
						class="sf-ml-auto sf-shrink-0 sf-rounded-full sf-bg-sidebar-accent sf-px-1.5 sf-py-0.5 sf-text-[10px] sf-font-medium sf-text-sidebar-muted sf-leading-none"
					>
						{{ node.badge }}
					</span>
				</button>

				<span
					v-if="canManage"
					class="sf-drag-handle sf-hidden group-hover:sf-flex sf-h-7 sf-w-5 sf-shrink-0 sf-items-center sf-justify-center sf-text-sidebar-muted sf-opacity-60 hover:sf-opacity-100 sf-cursor-grab active:sf-cursor-grabbing"
					:title="__('Drag to reorder or nest')"
					aria-hidden="true"
				>
					<SfIcon name="grip-vertical" :size="13" />
				</span>

				<button
					v-if="hasChildren"
					type="button"
					class="sf-flex sf-h-8 sf-w-7 sf-shrink-0 sf-items-center sf-justify-center sf-rounded-md sf-bg-transparent sf-border-0 sf-cursor-pointer sf-text-sidebar-muted hover:sf-text-sidebar-strong"
					:aria-label="isNodeOpen ? 'Collapse submenu' : 'Expand submenu'"
					:aria-expanded="isNodeOpen ? 'true' : 'false'"
					@click.stop="$emit('toggle-node', node.id)"
				>
					<SfIcon
						name="chevron-right"
						:size="14"
						class="sf-transition-transform sf-duration-200"
						:class="isNodeOpen ? 'sf-rotate-90' : ''"
					/>
				</button>
			</div>

			<ul
				v-if="hasChildren && isNodeOpen"
				class="sf-sidebar-sub sf-m-0 sf-mt-0.5 sf-list-none sf-border-l sf-border-sidebar-border sf-pl-2.5 sf-py-0.5 sf-space-y-0.5"
				:style="{ marginLeft: depth === 0 ? '15px' : '11px' }"
			>
				<SfSidebarNode
					v-for="child in node.children"
					:key="child.id"
					:node="child"
					:collapsed="false"
					:depth="depth + 1"
					:active-id="activeId"
					:ancestor-ids="ancestorIds"
					:open-map="openMap"
					:can-manage="canManage"
					:drag-state="dragState"
					@toggle-node="$emit('toggle-node', $event)"
					@select-node="$emit('select-node', $event)"
					@drag-start="$emit('drag-start', $event)"
					@drag-over="$emit('drag-over', $event)"
					@drag-leave="$emit('drag-leave', $event)"
					@drop-node="$emit('drop-node', $event)"
					@drag-end="$emit('drag-end')"
				/>
			</ul>
		</template>
	</li>
</template>

<script>
export default {
	name: "SfSidebarNode",
};
</script>

<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import SfIcon from "./SfIcon.vue";
import SfSidebarFlyoutNode from "./SfSidebarFlyoutNode.vue";

const props = defineProps({
	node: { type: Object, required: true },
	collapsed: { type: Boolean, default: false },
	depth: { type: Number, default: 0 },
	activeId: { type: String, default: null },
	ancestorIds: { type: Object, default: () => new Set() },
	openMap: { type: Object, default: () => ({}) },
	canManage: { type: Boolean, default: false },
	dragState: {
		type: Object,
		default: () => ({ draggingId: null, overId: null, position: null }),
	},
});

const emit = defineEmits([
	"toggle-node",
	"select-node",
	"drag-start",
	"drag-over",
	"drag-leave",
	"drop-node",
	"drag-end",
]);

const __ = (text) => (window.__ ? window.__(text) : text);

const hasChildren = computed(
	() => Array.isArray(props.node.children) && props.node.children.length > 0
);
const isActive = computed(() => props.node.id === props.activeId);
const hasActiveDescendant = computed(() => props.ancestorIds?.has?.(props.node.id) || false);

const isBeingDragged = computed(() => props.dragState?.draggingId === props.node.id);
const dropIndicatorClass = computed(() => {
	if (
		!props.dragState ||
		props.dragState.overId !== props.node.id ||
		!props.dragState.position
	) {
		return "";
	}
	return `sf-drop-${props.dragState.position}`;
});

const isNodeOpen = computed(() => {
	if (props.node.id in props.openMap) {
		return Boolean(props.openMap[props.node.id]);
	}
	return Boolean(props.node.default_open || hasActiveDescendant.value);
});

function onDragStart(e) {
	if (!props.canManage || props.collapsed) {
		e.preventDefault();
		return;
	}
	e.stopPropagation();
	if (e.dataTransfer) {
		e.dataTransfer.effectAllowed = "move";
		e.dataTransfer.setData("text/plain", props.node.id);
	}
	emit("drag-start", props.node.id);
}

function onDragOver(e) {
	if (!props.canManage || props.collapsed || !props.dragState?.draggingId) return;
	if (props.dragState.draggingId === props.node.id) return;
	e.preventDefault();
	e.stopPropagation();
	if (e.dataTransfer) {
		e.dataTransfer.dropEffect = "move";
	}
	const rect = e.currentTarget.getBoundingClientRect();
	const offsetY = e.clientY - rect.top;
	const ratio = rect.height > 0 ? offsetY / rect.height : 0.5;
	let position = "inside";
	if (ratio < 0.25) {
		position = "before";
	} else if (ratio > 0.75) {
		position = "after";
	}
	emit("drag-over", { targetId: props.node.id, position });
}

function onDragLeave(e) {
	if (!props.canManage || props.collapsed) return;
	if (!e.currentTarget.contains(e.relatedTarget)) {
		emit("drag-leave", props.node.id);
	}
}

function onDrop(e) {
	if (!props.canManage || props.collapsed || !props.dragState?.draggingId) return;
	e.preventDefault();
	e.stopPropagation();
	emit("drop-node", { targetId: props.node.id });
}

function onDragEnd() {
	if (!props.canManage) return;
	emit("drag-end");
}

const railBtnRef = ref(null);
const railHover = ref(false);
const flyoutStyle = ref({});
let leaveTimer = null;

function computeFlyoutPosition() {
	if (!railBtnRef.value) return;
	const rect = railBtnRef.value.getBoundingClientRect();
	const isRtl = document.documentElement.dir === "rtl";
	const top = Math.min(Math.max(8, rect.top), window.innerHeight - 60);
	if (isRtl) {
		flyoutStyle.value = {
			top: `${top}px`,
			right: `${window.innerWidth - rect.left + 10}px`,
		};
	} else {
		flyoutStyle.value = {
			top: `${top}px`,
			left: `${rect.right + 10}px`,
		};
	}
}

function onRailEnter() {
	cancelRailLeave();
	computeFlyoutPosition();
	railHover.value = true;
}

function onRailLeave() {
	cancelRailLeave();
	leaveTimer = setTimeout(() => {
		railHover.value = false;
	}, 140);
}

function cancelRailLeave() {
	if (leaveTimer) {
		clearTimeout(leaveTimer);
		leaveTimer = null;
	}
}

function onRailClick(e) {
	if (hasChildren.value) {
		e.preventDefault();
		computeFlyoutPosition();
		railHover.value = !railHover.value;
		return;
	}
	if (e.metaKey || e.ctrlKey || e.shiftKey || props.node.open_in_new_tab) {
		return;
	}
	e.preventDefault();
	railHover.value = false;
	emit("select-node", props.node);
}

function onFlyoutSelect(targetNode) {
	railHover.value = false;
	emit("select-node", targetNode);
}

function onFlyoutHeaderClick(e) {
	if (e.metaKey || e.ctrlKey || e.shiftKey || props.node.open_in_new_tab) {
		railHover.value = false;
		return;
	}
	e.preventDefault();
	onFlyoutSelect(props.node);
}

function onExpandedLinkClick(e) {
	if (e.metaKey || e.ctrlKey || e.shiftKey || props.node.open_in_new_tab) {
		return;
	}
	e.preventDefault();
	emit("select-node", props.node);
}

onBeforeUnmount(() => {
	cancelRailLeave();
});
</script>
