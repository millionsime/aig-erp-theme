<template>
	<div class="sf-w-full">
		<template v-if="node.item_type === 'Divider'"></template>

		<template v-else-if="node.item_type === 'Group'">
			<SfSidebarFlyoutNode
				v-for="child in node.children"
				:key="child.id"
				:node="child"
				:active-id="activeId"
				:depth="depth"
				@select="$emit('select', $event)"
			/>
		</template>

		<div v-else class="sf-w-full">
			<div
				v-if="hasChildren"
				class="sf-flex sf-items-center sf-rounded-md sf-transition-colors"
				:class="
					isActive
						? 'sf-bg-sidebar-active sf-text-sidebar-strong sf-font-medium'
						: 'hover:sf-bg-sidebar-accent sf-text-sidebar-foreground'
				"
				:style="{ paddingLeft: depth > 0 ? `${depth * 12}px` : undefined }"
			>
				<a
					v-if="node.route"
					:href="node.route"
					:target="node.open_in_new_tab ? '_blank' : undefined"
					:rel="node.open_in_new_tab ? 'noopener noreferrer' : undefined"
					class="sf-flex sf-flex-1 sf-min-w-0 sf-items-center sf-gap-2 sf-px-2 sf-py-1.5 sf-text-[13px] sf-text-inherit sf-no-underline"
					@click="onSelect($event)"
				>
					<SfIcon v-if="node.icon" :name="node.icon" :size="14" class="sf-opacity-80" />
					<span class="sf-truncate">{{ node.label }}</span>
				</a>
				<button
					v-else
					type="button"
					class="sf-flex sf-flex-1 sf-min-w-0 sf-items-center sf-gap-2 sf-px-2 sf-py-1.5 sf-text-[13px] sf-text-inherit sf-bg-transparent sf-border-0 sf-cursor-pointer sf-text-left"
					@click="expanded = !expanded"
				>
					<SfIcon v-if="node.icon" :name="node.icon" :size="14" class="sf-opacity-80" />
					<span class="sf-truncate">{{ node.label }}</span>
				</button>
				<button
					type="button"
					class="sf-flex sf-h-7 sf-w-7 sf-shrink-0 sf-items-center sf-justify-center sf-rounded sf-bg-transparent sf-border-0 sf-cursor-pointer sf-text-sidebar-muted hover:sf-text-sidebar-strong"
					@click.stop="expanded = !expanded"
				>
					<SfIcon
						name="chevron-right"
						:size="13"
						class="sf-transition-transform sf-duration-150"
						:class="expanded ? 'sf-rotate-90' : ''"
					/>
				</button>
			</div>

			<a
				v-else
				:href="node.route || '#'"
				:target="node.open_in_new_tab ? '_blank' : undefined"
				:rel="node.open_in_new_tab ? 'noopener noreferrer' : undefined"
				class="sf-flex sf-items-center sf-gap-2 sf-rounded-md sf-px-2 sf-py-1.5 sf-text-[13px] sf-no-underline sf-transition-colors"
				:class="
					isActive
						? 'sf-bg-sidebar-active sf-text-sidebar-strong sf-font-medium'
						: 'sf-text-sidebar-foreground hover:sf-bg-sidebar-accent hover:sf-text-sidebar-accent-foreground'
				"
				:style="{ paddingLeft: depth > 0 ? `${8 + depth * 12}px` : undefined }"
				@click="onSelect($event)"
			>
				<SfIcon v-if="node.icon" :name="node.icon" :size="14" class="sf-opacity-80" />
				<span class="sf-flex-1 sf-truncate">{{ node.label }}</span>
				<span
					v-if="node.badge"
					class="sf-rounded sf-bg-sidebar-accent sf-px-1.5 sf-py-0.5 sf-text-[10px] sf-font-medium sf-text-sidebar-muted"
				>
					{{ node.badge }}
				</span>
			</a>

			<div
				v-if="hasChildren && expanded"
				class="sf-mt-0.5 sf-ml-3 sf-border-l sf-border-sidebar-border sf-pl-1.5 sf-space-y-0.5"
			>
				<SfSidebarFlyoutNode
					v-for="child in node.children"
					:key="child.id"
					:node="child"
					:active-id="activeId"
					:depth="depth + 1"
					@select="$emit('select', $event)"
				/>
			</div>
		</div>
	</div>
</template>

<script>
export default {
	name: "SfSidebarFlyoutNode",
};
</script>

<script setup>
import { computed, ref } from "vue";
import SfIcon from "./SfIcon.vue";

const props = defineProps({
	node: { type: Object, required: true },
	activeId: { type: String, default: null },
	depth: { type: Number, default: 0 },
});

const emit = defineEmits(["select"]);

const hasChildren = computed(
	() => Array.isArray(props.node.children) && props.node.children.length > 0
);
const isActive = computed(() => props.node.id === props.activeId);
const expanded = ref(true);

function onSelect(e) {
	if (e.metaKey || e.ctrlKey || e.shiftKey || props.node.open_in_new_tab) {
		return;
	}
	e.preventDefault();
	emit("select", props.node);
}
</script>
