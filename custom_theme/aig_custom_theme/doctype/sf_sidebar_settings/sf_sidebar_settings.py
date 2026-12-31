from __future__ import annotations

import frappe
from frappe import _
from frappe.model.document import Document

from custom_theme.aig_custom_theme.doctype.sf_sidebar_item.sf_sidebar_item import validate_safe_url


def get_default_user_menu_items() -> list[dict]:
	return [
		{
			"label": "My Profile",
			"item_type": "Route",
			"icon": "user",
			"route": "/app/user/{user}",
			"enabled": 1,
		},
		{
			"label": "My Settings",
			"item_type": "Action",
			"icon": "settings",
			"action_key": "my_settings",
			"enabled": 1,
		},
		{
			"label": "Session Defaults",
			"item_type": "Action",
			"icon": "sliders-horizontal",
			"action_key": "session_defaults",
			"enabled": 1,
		},
		{
			"label": "Divider Admin",
			"item_type": "Divider",
			"enabled": 1,
		},
		{
			"label": "Manage Sidebar",
			"item_type": "Route",
			"icon": "panel-left",
			"route": "/app/sf-sidebar-item/view/tree",
			"role": "System Manager",
			"enabled": 1,
		},
		{
			"label": "Sidebar Settings",
			"item_type": "Route",
			"icon": "wrench",
			"route": "/app/sf-sidebar-settings",
			"role": "System Manager",
			"enabled": 1,
		},
		{
			"label": "Divider System",
			"item_type": "Divider",
			"enabled": 1,
		},
		{
			"label": "Keyboard Shortcuts",
			"item_type": "Action",
			"icon": "keyboard",
			"action_key": "keyboard_shortcuts",
			"enabled": 1,
		},
		{
			"label": "Reload Cache",
			"item_type": "Action",
			"icon": "rotate-ccw",
			"action_key": "reload_cache",
			"enabled": 1,
		},
		{
			"label": "Divider Logout",
			"item_type": "Divider",
			"enabled": 1,
		},
		{
			"label": "Log out",
			"item_type": "Action",
			"icon": "log-out",
			"action_key": "logout",
			"enabled": 1,
		},
	]


class SFSidebarSettings(Document):
	def validate(self):
		if (
			not frappe.flags.in_install
			and not frappe.flags.in_migrate
			and not getattr(frappe.flags, "in_fixtures", False)
			and not getattr(frappe.flags, "in_import", False)
			and not self.flags.ignore_permissions
		):
			from custom_theme.api.sidebar import assert_can_manage_sidebar

			assert_can_manage_sidebar()
			if frappe.session.user != "Administrator":
				self._validate_restriction_edit_permission()

		width = frappe.utils.cint(self.sidebar_width or 256)
		if width < 200 or width > 360:
			frappe.throw(_("Sidebar Width must be between 200 and 360 pixels."))
		self.sidebar_width = width

		for row in self.get("user_menu_items") or []:
			if row.item_type in ("Route", "URL"):
				if not row.route:
					frappe.throw(
						_("Row {0}: Route / URL is required for type {1}.").format(row.idx, row.item_type)
					)
				test_url = row.route.replace("{user}", "user")
				validate_safe_url(test_url, _("Row {0} Route / URL").format(row.idx))
			elif row.item_type == "Action":
				if not row.action_key:
					frappe.throw(_("Row {0}: Built-in Action is required for type Action.").format(row.idx))

		self._deduplicate_and_validate_restrictions()

	def _validate_restriction_edit_permission(self):
		user_roles = set(frappe.get_roles(frappe.session.user))
		if "System Manager" in user_roles:
			return

		before = self.get_doc_before_save()
		old_roles = (
			sorted({r.role for r in (before.get("restricted_editor_roles") or []) if r.role})
			if before
			else []
		)
		new_roles = sorted({r.role for r in (self.get("restricted_editor_roles") or []) if r.role})
		old_users = (
			sorted({u.user for u in (before.get("restricted_editor_users") or []) if u.user})
			if before
			else []
		)
		new_users = sorted({u.user for u in (self.get("restricted_editor_users") or []) if u.user})

		if old_roles != new_roles or old_users != new_users:
			frappe.throw(
				_("Only unrestricted System Managers can change Sidebar Modification Restrictions."),
				frappe.PermissionError,
			)

	def _deduplicate_and_validate_restrictions(self):
		seen_roles = set()
		unique_roles = []
		for row in self.get("restricted_editor_roles") or []:
			if row.role and row.role not in seen_roles:
				seen_roles.add(row.role)
				unique_roles.append(row)
		self.set("restricted_editor_roles", unique_roles)

		seen_users = set()
		unique_users = []
		for row in self.get("restricted_editor_users") or []:
			if row.user == "Administrator":
				frappe.throw(_("Administrator cannot be added to Restricted Users."))
			if row.user and row.user not in seen_users:
				seen_users.add(row.user)
				unique_users.append(row)
		self.set("restricted_editor_users", unique_users)

	def on_update(self):
		if (
			getattr(frappe.flags, "in_fixtures", False)
			or getattr(frappe.flags, "in_import", False)
			or frappe.flags.in_migrate
			or frappe.flags.in_install
		):
			return
		from custom_theme.api.sidebar import clear_sidebar_cache

		clear_sidebar_cache(publish_realtime=True)


@frappe.whitelist()
def reset_default_user_menu():
	from custom_theme.api.sidebar import assert_can_manage_sidebar

	assert_can_manage_sidebar()
	doc = frappe.get_single("SF Sidebar Settings")
	doc.set("user_menu_items", [])
	for item in get_default_user_menu_items():
		doc.append("user_menu_items", item)
	doc.save()
	return True


@frappe.whitelist()
def seed_default_navigation():
	from custom_theme.api.sidebar import assert_can_manage_sidebar, clear_sidebar_cache
	from custom_theme.install import create_default_sidebar_items

	assert_can_manage_sidebar()
	created = create_default_sidebar_items(force=False)
	clear_sidebar_cache(publish_realtime=True)
	return created
