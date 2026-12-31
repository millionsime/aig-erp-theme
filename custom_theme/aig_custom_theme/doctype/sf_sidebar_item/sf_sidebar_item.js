frappe.ui.form.on("SF Sidebar Item", {
	setup(frm) {
		frm.set_query("parent_sf_sidebar_item", () => {
			const filters = [["SF Sidebar Item", "item_type", "!=", "Divider"]];
			if (!frm.is_new()) {
				filters.push(["SF Sidebar Item", "name", "!=", frm.doc.name]);
			}
			return { filters };
		});
	},

	refresh(frm) {
		frm.add_custom_button(__("Open Sidebar Tree"), () => {
			frappe.set_route("Tree", "SF Sidebar Item");
		});

		frm.add_custom_button(__("Sidebar Settings"), () => {
			frappe.set_route("Form", "SF Sidebar Settings");
		});

		if (!frappe.boot?.developer_mode || !frappe.boot?.custom_theme?.user?.can_manage_sidebar) {
			frm.set_read_only();
			frm.disable_save();
			frm.dashboard.set_headline_alert(
				frappe.boot?.developer_mode
					? __("You are restricted from modifying Sidebar items.")
					: __(
							"Sidebar editing is disabled in production. Enable Developer Mode to customize the sidebar."
					  ),
				"orange"
			);
		}
	},

	item_type(frm) {
		if (frm.doc.item_type === "Group") {
			frm.set_value("is_group", 1);
			frm.set_value("link_type", "None");
		} else if (frm.doc.item_type === "Divider") {
			frm.set_value("is_group", 0);
			frm.set_value("link_type", "None");
		} else if (
			frm.doc.item_type === "Link" &&
			(!frm.doc.link_type || frm.doc.link_type === "None")
		) {
			frm.set_value("link_type", frm.doc.is_group ? "None" : "DocType");
		}
	},

	link_type(frm) {
		frm.set_value("link_to", "");
		frm.set_value("doc_view", "");
		if (!["URL", "External Link"].includes(frm.doc.link_type)) {
			frm.set_value("url", "");
		}
		if (frm.doc.link_type === "None") {
			frm.set_value("open_in_new_tab", 0);
		}
	},

	after_save() {
		if (window.custom_theme?.notify_sidebar_changed) {
			window.custom_theme.notify_sidebar_changed();
		} else if (window.custom_theme?.refresh_sidebar) {
			window.custom_theme.refresh_sidebar();
		}
	},
});
