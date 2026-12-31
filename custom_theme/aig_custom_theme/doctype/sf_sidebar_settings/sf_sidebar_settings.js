frappe.ui.form.on("SF Sidebar Settings", {
	refresh(frm) {
		const canEdit = Boolean(
			frappe.boot?.developer_mode && frappe.boot?.custom_theme?.user?.can_manage_sidebar
		);

		frm.add_custom_button(__("Manage Sidebar Tree"), () => {
			frappe.set_route("Tree", "SF Sidebar Item");
		});

		if (!canEdit) {
			frm.set_read_only();
			frm.disable_save();
			frm.dashboard.set_headline_alert(
				frappe.boot?.developer_mode
					? __("You are restricted from modifying Sidebar Settings.")
					: __(
							"Sidebar editing is disabled in production. Enable Developer Mode to customize the sidebar."
					  ),
				"orange"
			);
			return;
		}

		frm.add_custom_button(__("Reset Default User Menu"), () => {
			frappe.confirm(
				__("Replace all User Menu Items with the default routing items?"),
				() => {
					frappe.call({
						method: "custom_theme.aig_custom_theme.doctype.sf_sidebar_settings.sf_sidebar_settings.reset_default_user_menu",
						callback() {
							frm.reload_doc();
							frappe.show_alert({
								message: __("Default user menu restored"),
								indicator: "green",
							});
						},
					});
				}
			);
		});

		frm.add_custom_button(__("Seed Default Navigation"), () => {
			frappe.call({
				method: "custom_theme.aig_custom_theme.doctype.sf_sidebar_settings.sf_sidebar_settings.seed_default_navigation",
				callback(r) {
					if (r.message) {
						frappe.show_alert({
							message: __("Created {0} default sidebar items", [r.message]),
							indicator: "green",
						});
					} else {
						frappe.show_alert({
							message: __("Sidebar items already exist"),
							indicator: "blue",
						});
					}
					if (window.custom_theme?.notify_sidebar_changed) {
						window.custom_theme.notify_sidebar_changed();
					} else if (window.custom_theme?.refresh_sidebar) {
						window.custom_theme.refresh_sidebar();
					}
				},
			});
		});
	},

	after_save() {
		if (window.custom_theme?.notify_sidebar_changed) {
			window.custom_theme.notify_sidebar_changed();
		} else if (window.custom_theme?.refresh_sidebar) {
			window.custom_theme.refresh_sidebar();
		}
	},
});
