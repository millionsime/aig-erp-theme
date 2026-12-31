frappe.provide("frappe.treeview_settings");

function notifyLiveSidebar() {
	if (window.custom_theme?.notify_sidebar_changed) {
		window.custom_theme.notify_sidebar_changed();
	} else if (window.custom_theme?.refresh_sidebar) {
		window.custom_theme.refresh_sidebar();
	}
}

function canEditSidebarNow() {
	return Boolean(
		frappe.boot?.developer_mode && frappe.boot?.custom_theme?.user?.can_manage_sidebar
	);
}

frappe.treeview_settings["SF Sidebar Item"] = {
	breadcrumb: "AIG Custom Theme",
	title: __("SF Sidebar Navigation"),
	get_tree_root: false,
	root_label: "Sidebar Navigation",
	get_tree_nodes:
		"custom_theme.aig_custom_theme.doctype.sf_sidebar_item.sf_sidebar_item.get_children",
	add_tree_node:
		"custom_theme.aig_custom_theme.doctype.sf_sidebar_item.sf_sidebar_item.add_node",
	ignore_fields: ["parent_sf_sidebar_item"],
	fields: [
		{
			fieldtype: "Data",
			fieldname: "label",
			label: __("Label"),
			reqd: 1,
		},
		{
			fieldtype: "Select",
			fieldname: "item_type",
			label: __("Item Type"),
			options: "Link\nGroup\nDivider",
			default: "Link",
			reqd: 1,
		},
		{
			fieldtype: "Check",
			fieldname: "is_group",
			label: __("Is Group (Allow Nested Children)"),
			default: 0,
		},
		{
			fieldtype: "Icon",
			fieldname: "icon",
			label: __("Icon"),
			description: __("Select an icon from Frappe's supported icon library."),
		},
		{
			fieldtype: "Int",
			fieldname: "sort_order",
			label: __("Sort Order"),
			default: 0,
		},
		{
			fieldtype: "Select",
			fieldname: "link_type",
			label: __("Link Type"),
			options: "DocType\nWorkspace\nPage\nReport\nDashboard\nExternal Link\nURL\nNone",
			default: "DocType",
			depends_on: "eval:doc.item_type == 'Link'",
		},
		{
			fieldtype: "Dynamic Link",
			fieldname: "link_to",
			label: __("Link To"),
			options: "link_type",
			depends_on:
				"eval:doc.item_type == 'Link' && ['DocType', 'Workspace', 'Page', 'Report', 'Dashboard'].includes(doc.link_type)",
		},
		{
			fieldtype: "Data",
			fieldname: "url",
			label: __("URL"),
			depends_on:
				"eval:doc.item_type == 'Link' && ['URL', 'External Link'].includes(doc.link_type)",
		},
		{
			fieldtype: "Check",
			fieldname: "open_in_new_tab",
			label: __("Open in New Tab"),
			default: 0,
			depends_on: "eval:doc.item_type == 'Link' && doc.link_type != 'None'",
		},
	],
	toolbar: [
		{
			label: __("Set Order"),
			condition(node) {
				return !node.is_root && canEditSidebarNow();
			},
			click(node) {
				frappe.prompt(
					[
						{
							fieldname: "sort_order",
							fieldtype: "Int",
							label: __("Sort Order"),
							reqd: 1,
							default: node.data?.sort_order ?? 0,
							description: __("Lower numbers appear first among siblings."),
						},
					],
					(values) => {
						frappe
							.xcall("custom_theme.api.sidebar.update_sidebar_item_order", {
								item_id: node.data?.value || node.label,
								sort_order: values.sort_order,
							})
							.then(() => {
								frappe.show_alert({
									message: __("Order updated"),
									indicator: "green",
								});
								notifyLiveSidebar();

								const tv =
									frappe.views?.trees?.["SF Sidebar Item"] || window.cur_tree;
								if (
									tv?.tree &&
									typeof tv.tree.load_children === "function" &&
									tv.tree.root_node
								) {
									tv.tree.root_node.loaded = false;
									tv.tree.load_children(tv.tree.root_node, true);
								} else if (tv && typeof tv.make_tree === "function") {
									tv.make_tree();
								}
							});
					},
					__("Change Item Order"),
					__("Update")
				);
			},
		},
	],
	onload(treeview) {
		treeview.page.add_inner_button(__("Sidebar Settings"), () => {
			frappe.set_route("Form", "SF Sidebar Settings");
		});
		treeview.page.add_inner_button(__("Refresh Live Sidebar"), () => {
			notifyLiveSidebar();
			frappe.show_alert({ message: __("Sidebar refreshed"), indicator: "green" });
		});

		const canEdit = canEditSidebarNow();
		if (!canEdit) {
			treeview.can_create = false;
			treeview.can_write = false;
			treeview.can_delete = false;
			treeview.page.set_indicator?.(
				frappe.boot?.developer_mode ? __("Read Only") : __("Production"),
				"orange"
			);
		}

		treeview.make_tree();

		if (!canEdit) {
			treeview.page.clear_primary_action?.();
			treeview.page.btn_primary?.hide?.();
		}
		if (treeview.tree && typeof treeview.tree.reload_node === "function") {
			const reloadFn = treeview.tree.reload_node.bind(treeview.tree);
			treeview.tree.reload_node = function (...args) {
				const res = reloadFn(...args);
				notifyLiveSidebar();
				return res;
			};
		}
	},
	extend_toolbar: true,
};
