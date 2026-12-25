frappe.listview_settings["SF Sidebar Item"] = {
	add_fields: ["enabled", "sort_order", "item_type", "link_type", "link_to"],

	get_indicator(doc) {
		if (!doc.enabled) {
			return [__("Disabled"), "gray", "enabled,=,0"];
		}
		return [__("Enabled"), "green", "enabled,=,1"];
	},

	onload(listview) {
		listview.page.add_inner_button(__("Sidebar Tree"), () => {
			frappe.set_route("Tree", "SF Sidebar Item");
		});
		listview.page.add_inner_button(__("Sidebar Settings"), () => {
			frappe.set_route("Form", "SF Sidebar Settings");
		});


		if (typeof listview.refresh === "function") {
			const origRefresh = listview.refresh.bind(listview);
			listview.refresh = function (...args) {
				const res = origRefresh(...args);
				if (window.custom_theme?.notify_sidebar_changed) {
					window.custom_theme.notify_sidebar_changed();
				}
				return res;
			};
		}
	},
};
