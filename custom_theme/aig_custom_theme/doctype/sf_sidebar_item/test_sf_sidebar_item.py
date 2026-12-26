from __future__ import annotations

import frappe

try:
	from frappe.tests import UnitTestCase as BaseTestCase
except ImportError:
	from frappe.tests.utils import FrappeTestCase as BaseTestCase

from custom_theme.api.sidebar import (
	build_sidebar_payload,
	can_manage_sidebar,
	clear_sidebar_cache,
	get_sidebar_config,
	reorder_sidebar_item,
	update_sidebar_item_order,
)


class TestSFSidebarItem(BaseTestCase):
	def setUp(self):
		super().setUp()
		self.created_items = []
		self.created_roles = []
		self.created_users = []
		self._orig_developer_mode = frappe.conf.get("developer_mode")
		frappe.conf.developer_mode = 1

		settings = frappe.get_single("SF Sidebar Settings")
		settings.enable_custom_sidebar = 1
		settings.sidebar_width = 256
		settings.save(ignore_permissions=True)
		clear_sidebar_cache(publish_realtime=False)

	def tearDown(self):
		frappe.set_user("Administrator")
		frappe.conf.developer_mode = 1
		settings = frappe.get_single("SF Sidebar Settings")
		settings.set("restricted_editor_roles", [])
		settings.set("restricted_editor_users", [])
		settings.save(ignore_permissions=True)
		for name in reversed(self.created_items):
			if frappe.db.exists("SF Sidebar Item", name):
				frappe.delete_doc("SF Sidebar Item", name, force=True, ignore_permissions=True)
		for user in self.created_users:
			if frappe.db.exists("User", user):
				frappe.delete_doc("User", user, force=True, ignore_permissions=True)
		for role in self.created_roles:
			if frappe.db.exists("Role", role):
				frappe.delete_doc("Role", role, force=True, ignore_permissions=True)
		if self._orig_developer_mode is None:
			frappe.conf.pop("developer_mode", None)
		else:
			frappe.conf.developer_mode = self._orig_developer_mode
		clear_sidebar_cache(publish_realtime=False)
		super().tearDown()

	def _make_item(self, **kwargs):
		doc = frappe.new_doc("SF Sidebar Item")
		doc.label = kwargs.pop("label", "Test Nav Item")
		doc.item_type = kwargs.pop("item_type", "Link")
		doc.enabled = kwargs.pop("enabled", 1)
		doc.link_type = kwargs.pop("link_type", "URL")
		if doc.item_type == "Link" and doc.link_type == "URL" and "url" not in kwargs:
			doc.url = "/app/todo"
		roles = kwargs.pop("roles", [])
		users = kwargs.pop("users", [])
		for key, val in kwargs.items():
			setattr(doc, key, val)
		for r in roles:
			doc.append("allowed_roles", {"role": r})
		for u in users:
			doc.append("allowed_users", {"user": u})
		doc.insert(ignore_permissions=True)
		self.created_items.append(doc.name)
		return doc

	def _make_role(self, role_name: str):
		if not frappe.db.exists("Role", role_name):
			role = frappe.get_doc({"doctype": "Role", "role_name": role_name})
			role.insert(ignore_permissions=True)
			self.created_roles.append(role_name)
		return role_name

	def _make_user(self, email: str, roles: list[str] | None = None):
		if not frappe.db.exists("User", email):
			user = frappe.get_doc(
				{
					"doctype": "User",
					"email": email,
					"first_name": "SF",
					"last_name": "Tester",
					"enabled": 1,
					"user_type": "System User",
					"send_welcome_email": 0,
				}
			)
			for r in roles or []:
				user.append("roles", {"role": r})
			user.insert(ignore_permissions=True)
			self.created_users.append(email)
		return email

	def _find_node(self, nodes: list[dict], node_id: str) -> dict | None:
		for node in nodes:
			if node.get("id") == node_id:
				return node
			found = self._find_node(node.get("children") or [], node_id)
			if found:
				return found
		return None

	def test_unlimited_depth_nesting(self):
		l0 = self._make_item(label="Level 0 Group", item_type="Group", is_group=1, link_type="None")
		l1 = self._make_item(label="Level 1 Folder", parent_sf_sidebar_item=l0.name, is_group=1, link_type="None")
		l2 = self._make_item(label="Level 2 Folder", parent_sf_sidebar_item=l1.name, is_group=1, link_type="None")
		l3 = self._make_item(label="Level 3 Folder", parent_sf_sidebar_item=l2.name, is_group=1, link_type="None")
		l4 = self._make_item(label="Level 4 Leaf", parent_sf_sidebar_item=l3.name, link_type="URL", url="/app/todo")

		payload = build_sidebar_payload("Administrator")
		self.assertTrue(payload["enabled"])

		n0 = self._find_node(payload["items"], l0.name)
		self.assertIsNotNone(n0)
		n4 = self._find_node(n0["children"], l4.name)
		self.assertIsNotNone(n4)
		self.assertEqual(n4["depth"], 4)
		self.assertEqual(n4["route"], "/app/todo")

	def test_cycle_and_divider_parent_validation(self):
		parent = self._make_item(label="Parent Folder", is_group=1, link_type="None")
		child = self._make_item(label="Child Folder", parent_sf_sidebar_item=parent.name, is_group=1, link_type="None")

		parent.reload()
		parent.parent_sf_sidebar_item = child.name
		with self.assertRaises(frappe.ValidationError):
			parent.save(ignore_permissions=True)

		divider = self._make_item(label="Sep", item_type="Divider", link_type="None")
		with self.assertRaises(frappe.ValidationError):
			self._make_item(label="Invalid Child", parent_sf_sidebar_item=divider.name, link_type="URL", url="/app")

	def test_xss_url_validation(self):
		for bad_url in ["javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "//evil.example/path"]:
			with self.assertRaises(frappe.ValidationError):
				self._make_item(label="Bad Link", link_type="URL", url=bad_url)

		good_internal = self._make_item(label="Good Internal", link_type="URL", url="/app/user")
		good_external = self._make_item(label="Good External", link_type="URL", url="https://frappe.io")
		self.assertEqual(good_internal.url, "/app/user")
		self.assertEqual(good_external.url, "https://frappe.io")

	def test_role_and_user_based_access_control(self):
		role_finance = self._make_role("SF Test Finance Role")
		role_other = self._make_role("SF Test Other Role")

		user_finance = self._make_user("sf_finance@example.com", roles=[role_finance])
		user_other = self._make_user("sf_other@example.com", roles=[role_other])
		user_direct = self._make_user("sf_direct@example.com", roles=[role_other])

		grp = self._make_item(
			label="Finance Group",
			item_type="Group",
			is_group=1,
			link_type="None",
			roles=[role_finance],
			users=[user_direct],
		)
		leaf = self._make_item(
			label="Finance Vault",
			parent_sf_sidebar_item=grp.name,
			link_type="URL",
			url="/app/account",
		)
		public_grp = self._make_item(label="Open Group", item_type="Group", is_group=1, link_type="None")
		restricted_child = self._make_item(
			label="Secret Child",
			parent_sf_sidebar_item=public_grp.name,
			link_type="URL",
			url="/app/secret",
			roles=[role_finance],
		)

		p_fin = build_sidebar_payload(user_finance)
		self.assertIsNotNone(self._find_node(p_fin["items"], leaf.name))
		self.assertIsNotNone(self._find_node(p_fin["items"], restricted_child.name))

		p_dir = build_sidebar_payload(user_direct)
		self.assertIsNotNone(self._find_node(p_dir["items"], leaf.name))
		self.assertIsNone(self._find_node(p_dir["items"], restricted_child.name))
		self.assertIsNone(self._find_node(p_dir["items"], public_grp.name))

		p_other = build_sidebar_payload(user_other)
		self.assertIsNone(self._find_node(p_other["items"], grp.name))
		self.assertIsNone(self._find_node(p_other["items"], leaf.name))
		self.assertIsNone(self._find_node(p_other["items"], public_grp.name))

	def test_guest_rejected(self):
		frappe.set_user("Guest")
		with self.assertRaises(frappe.PermissionError):
			get_sidebar_config()

	def test_all_link_types_and_open_in_new_tab_configuration(self):
		parent = self._make_item(label="Mixed Folder", is_group=1, link_type="None")
		dt_default = self._make_item(
			label="ToDo Same Tab",
			parent_sf_sidebar_item=parent.name,
			link_type="DocType",
			link_to="ToDo",
			doc_view="List",
		)
		dt_new_tab = self._make_item(
			label="ToDo New Tab",
			parent_sf_sidebar_item=parent.name,
			link_type="DocType",
			link_to="ToDo",
			doc_view="List",
			open_in_new_tab=1,
		)
		ext_same_tab = self._make_item(
			label="Docs Same Tab",
			parent_sf_sidebar_item=parent.name,
			link_type="External Link",
			url="https://docs.frappe.io",
			open_in_new_tab=0,
		)
		ext_new_tab = self._make_item(
			label="Docs New Tab",
			parent_sf_sidebar_item=parent.name,
			link_type="External Link",
			url="https://frappe.io",
			open_in_new_tab=1,
		)

		payload = build_sidebar_payload("Administrator")
		n_dt_default = self._find_node(payload["items"], dt_default.name)
		n_dt_new = self._find_node(payload["items"], dt_new_tab.name)
		n_ext_same = self._find_node(payload["items"], ext_same_tab.name)
		n_ext_new = self._find_node(payload["items"], ext_new_tab.name)

		self.assertFalse(n_dt_default["open_in_new_tab"])
		self.assertTrue(n_dt_new["open_in_new_tab"])
		self.assertEqual(n_dt_new["route"], "/app/todo")
		self.assertFalse(n_ext_same["open_in_new_tab"])
		self.assertTrue(n_ext_same["is_external"])
		self.assertTrue(n_ext_new["open_in_new_tab"])
		self.assertEqual(n_ext_new["route"], "https://frappe.io")

	def test_manager_roles_and_explicit_modification_restrictions(self):
		restricted_role = self._make_role("SF No Sidebar Edit Role")
		regular_user = self._make_user("sf_regular@example.com", roles=["Employee"])
		ws_mgr = self._make_user("sf_wsmgr@example.com", roles=["Workspace Manager"])
		sys_mgr_blocked_user = self._make_user("sf_sys_blocked@example.com", roles=["System Manager"])
		ws_mgr_blocked_role = self._make_user(
			"sf_ws_blocked_role@example.com", roles=["Workspace Manager", restricted_role]
		)

		frappe.set_user("Administrator")
		settings = frappe.get_single("SF Sidebar Settings")
		settings.append("restricted_editor_users", {"user": sys_mgr_blocked_user})
		settings.append("restricted_editor_roles", {"role": restricted_role})
		settings.save()

		settings.append("restricted_editor_users", {"user": "Administrator"})
		with self.assertRaises(frappe.ValidationError):
			settings.save()
		settings.reload()

		self.assertTrue(can_manage_sidebar("Administrator"))
		self.assertTrue(can_manage_sidebar(ws_mgr))
		self.assertFalse(can_manage_sidebar(regular_user))
		self.assertFalse(can_manage_sidebar(sys_mgr_blocked_user))
		self.assertFalse(can_manage_sidebar(ws_mgr_blocked_role))

		frappe.set_user(ws_mgr)
		doc = frappe.new_doc("SF Sidebar Item")
		doc.label = "WS Mgr Item"
		doc.item_type = "Link"
		doc.link_type = "URL"
		doc.url = "/app/todo"
		doc.insert()
		self.created_items.append(doc.name)

		s_doc = frappe.get_single("SF Sidebar Settings")
		s_doc.set("restricted_editor_users", [])
		with self.assertRaises(frappe.PermissionError):
			s_doc.save()

		frappe.set_user(regular_user)
		self.assertFalse(frappe.has_permission("SF Sidebar Item", "create", user=regular_user))
		with self.assertRaises(frappe.PermissionError):
			update_sidebar_item_order(doc.name, 5)

		frappe.set_user(sys_mgr_blocked_user)
		self.assertFalse(frappe.has_permission("SF Sidebar Item", "write", doc=doc, user=sys_mgr_blocked_user))
		self.assertFalse(frappe.has_permission("SF Sidebar Settings", "write", doc=settings, user=sys_mgr_blocked_user))
		with self.assertRaises(frappe.PermissionError):
			doc_copy = frappe.new_doc("SF Sidebar Item")
			doc_copy.label = "Blocked Create"
			doc_copy.item_type = "Link"
			doc_copy.link_type = "URL"
			doc_copy.url = "/app/todo"
			doc_copy.insert()
		with self.assertRaises(frappe.PermissionError):
			doc.reload()
			doc.label = "Blocked Edit"
			doc.save()
		with self.assertRaises(frappe.PermissionError):
			update_sidebar_item_order(doc.name, 99)
		p_blocked = build_sidebar_payload(sys_mgr_blocked_user)
		self.assertFalse(p_blocked["user"]["can_manage_sidebar"])
		admin_routes = [m.get("route") for m in p_blocked["user_menu"] if m.get("route")]
		self.assertNotIn("/app/sf-sidebar-item/view/tree", admin_routes)
		self.assertNotIn("/app/sf-sidebar-settings", admin_routes)

		frappe.set_user(ws_mgr_blocked_role)
		self.assertFalse(frappe.has_permission("SF Sidebar Item", "delete", doc=doc, user=ws_mgr_blocked_role))
		with self.assertRaises(frappe.PermissionError):
			frappe.delete_doc("SF Sidebar Item", doc.name)
		with self.assertRaises(frappe.PermissionError):
			update_sidebar_item_order(doc.name, 77)

	def test_drag_drop_reorder_reparent_and_immediate_reflection(self):
		frappe.set_user("Administrator")
		root = self._make_item(label="Reorder Root", is_group=1, link_type="None", sort_order=900)
		a = self._make_item(label="Item A", parent_sf_sidebar_item=root.name, sort_order=10, url="/app/todo")
		b = self._make_item(label="Item B", parent_sf_sidebar_item=root.name, sort_order=20, url="/app/note")
		c = self._make_item(label="Item C", parent_sf_sidebar_item=root.name, sort_order=30, url="/app/event")

		p1 = build_sidebar_payload("Administrator")
		r1 = self._find_node(p1["items"], root.name)
		self.assertEqual([n["id"] for n in r1["children"]], [a.name, b.name, c.name])

		p2 = reorder_sidebar_item(c.name, a.name, "before")
		r2 = self._find_node(p2["items"], root.name)
		self.assertEqual([n["id"] for n in r2["children"]], [c.name, a.name, b.name])

		p3 = reorder_sidebar_item(b.name, a.name, "inside")
		r3 = self._find_node(p3["items"], root.name)
		self.assertEqual([n["id"] for n in r3["children"]], [c.name, a.name])
		a_node = self._find_node(r3["children"], a.name)
		self.assertEqual([n["id"] for n in a_node["children"]], [b.name])

		with self.assertRaises(frappe.ValidationError):
			reorder_sidebar_item(a.name, b.name, "inside")

		p4 = update_sidebar_item_order(a.name, 1)
		r4 = self._find_node(p4["items"], root.name)
		self.assertEqual([n["id"] for n in r4["children"]], [a.name, c.name])

		frappe.delete_doc("SF Sidebar Item", b.name)
		frappe.delete_doc("SF Sidebar Item", c.name)
		p5 = build_sidebar_payload("Administrator")
		self.assertIsNone(self._find_node(p5["items"], b.name))
		self.assertIsNone(self._find_node(p5["items"], c.name))

	def test_developer_mode_required_for_all_modifications(self):
		frappe.set_user("Administrator")
		sys_mgr = self._make_user("sf_prod_sysmgr@example.com", roles=["System Manager"])
		item = self._make_item(label="Prod Lock Item", sort_order=10, url="/app/todo")

		frappe.conf.developer_mode = 0
		clear_sidebar_cache(publish_realtime=False)

		self.assertFalse(can_manage_sidebar("Administrator"))
		self.assertFalse(can_manage_sidebar(sys_mgr))
		self.assertFalse(frappe.has_permission("SF Sidebar Item", "write", doc=item, user=sys_mgr))
		self.assertFalse(frappe.has_permission("SF Sidebar Item", "delete", doc=item, user=sys_mgr))

		payload = build_sidebar_payload("Administrator")
		self.assertFalse(payload["developer_mode"])
		self.assertFalse(payload["user"]["can_manage_sidebar"])
		admin_routes = [m.get("route") for m in payload["user_menu"] if m.get("route")]
		self.assertNotIn("/app/sf-sidebar-item/view/tree", admin_routes)
		self.assertNotIn("/app/sf-sidebar-settings", admin_routes)

		with self.assertRaises(frappe.PermissionError):
			doc = frappe.new_doc("SF Sidebar Item")
			doc.label = "Should Fail In Prod"
			doc.item_type = "Link"
			doc.link_type = "URL"
			doc.url = "/app/todo"
			doc.insert()

		with self.assertRaises(frappe.PermissionError):
			update_sidebar_item_order(item.name, 50)

		with self.assertRaises(frappe.PermissionError):
			frappe.delete_doc("SF Sidebar Item", item.name)

		with self.assertRaises(frappe.PermissionError):
			settings = frappe.get_single("SF Sidebar Settings")
			settings.sidebar_width = 280
			settings.save()

	def test_sidebar_hidden_before_setup_complete_and_for_non_desk_users(self):
		from unittest.mock import patch

		frappe.set_user("Administrator")
		with patch.object(frappe, "is_setup_complete", return_value=False):
			payload = build_sidebar_payload("Administrator")
			self.assertFalse(payload["enabled"])

		self.assertFalse(build_sidebar_payload("Guest")["enabled"])

		web_user = frappe.get_doc(
			{
				"doctype": "User",
				"email": "sf_webonly@example.com",
				"first_name": "Web",
				"last_name": "Only",
				"enabled": 1,
				"user_type": "Website User",
				"send_welcome_email": 0,
			}
		)
		web_user.insert(ignore_permissions=True)
		self.created_users.append(web_user.name)
		self.assertFalse(build_sidebar_payload(web_user.name)["enabled"])
