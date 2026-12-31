from __future__ import annotations

from urllib.parse import urlparse

import frappe
from frappe import _
from frappe.utils.nestedset import NestedSet

SAFE_URL_SCHEMES = {"http", "https"}
TARGET_LINK_TYPES = {"DocType", "Page", "Report", "Dashboard", "Workspace"}
URL_LINK_TYPES = {"URL", "External Link"}


def validate_safe_url(url: str | None, field_label: str = "URL") -> str:
	if not url:
		return ""

	cleaned = url.strip()
	if not cleaned:
		return ""

	if cleaned.startswith("//") or any(ord(ch) < 32 for ch in cleaned):
		frappe.throw(
			_("{0} must be a valid relative path (starting with /) or http(s) URL.").format(field_label)
		)

	if cleaned.startswith("/"):
		return cleaned

	parsed = urlparse(cleaned)
	if parsed.scheme.lower() not in SAFE_URL_SCHEMES or not parsed.netloc:
		frappe.throw(
			_(
				"{0} has an unsupported or unsafe scheme. Use a relative path (/app/...) or http(s):// URL."
			).format(field_label)
		)

	return cleaned


class SFSidebarItem(NestedSet):
	nsm_parent_field = "parent_sf_sidebar_item"

	def _is_bulk_sync(self) -> bool:
		return bool(getattr(frappe.flags, "in_fixtures", False) or getattr(frappe.flags, "in_import", False))

	def _check_manager_permission(self):
		if (
			frappe.flags.in_install
			or frappe.flags.in_migrate
			or self._is_bulk_sync()
			or self.flags.ignore_permissions
		):
			return
		from custom_theme.api.sidebar import assert_can_manage_sidebar

		assert_can_manage_sidebar()

	def validate(self):
		self._check_manager_permission()
		self.label = (self.label or "").strip()
		if not self.label:
			frappe.throw(_("Label is required."))

		self._normalize_item_type()
		self._validate_parent()
		self._validate_destination()
		self._deduplicate_access_tables()

	def _normalize_item_type(self):
		if self.item_type == "Group":
			self.is_group = 1
			self.link_type = "None"
			self.link_to = None
			self.doc_view = None
			self.url = None
			self.open_in_new_tab = 0
		elif self.item_type == "Divider":
			self.is_group = 0
			self.link_type = "None"
			self.link_to = None
			self.doc_view = None
			self.url = None
			self.open_in_new_tab = 0
			self.icon = None
			self.badge = None
		elif self.item_type == "Link":
			if not self.link_type:
				self.link_type = "None" if self.is_group else "DocType"

	def _validate_parent(self):
		if not self.parent_sf_sidebar_item:
			return

		if self.parent_sf_sidebar_item == self.name:
			frappe.throw(_("A sidebar item cannot be its own parent."))

		parent = frappe.db.get_value(
			"SF Sidebar Item",
			self.parent_sf_sidebar_item,
			["item_type", "is_group", "lft", "rgt"],
			as_dict=True,
		)
		if not parent:
			if self._is_bulk_sync():
				return
			frappe.throw(_("Parent Sidebar Item {0} does not exist.").format(self.parent_sf_sidebar_item))

		if parent.item_type == "Divider":
			frappe.throw(_("A Divider cannot have child items."))

		if not self.is_new() and self.lft and self.rgt and parent.lft and parent.rgt:
			if self.lft <= parent.lft and parent.rgt <= self.rgt:
				frappe.throw(_("Cannot move a sidebar item under one of its own descendants."))

		if not parent.is_group:
			frappe.db.set_value(
				"SF Sidebar Item", self.parent_sf_sidebar_item, "is_group", 1, update_modified=False
			)

	def _validate_destination(self):
		if self.item_type != "Link":
			return

		if self.link_type in URL_LINK_TYPES:
			self.link_to = None
			self.doc_view = None
			if not self.url:
				frappe.throw(_("URL is required when Link Type is {0}.").format(self.link_type))
			self.url = validate_safe_url(self.url, _("URL"))
		elif self.link_type in TARGET_LINK_TYPES:
			self.url = None
			if self.link_type != "DocType":
				self.doc_view = None
			if not self.link_to:
				frappe.throw(_("Link To is required when Link Type is {0}.").format(self.link_type))
			if not self._is_bulk_sync() and not frappe.db.exists(self.link_type, self.link_to):
				frappe.throw(_("{0} '{1}' does not exist.").format(self.link_type, self.link_to))
		else:
			self.link_to = None
			self.doc_view = None
			self.url = None
			self.open_in_new_tab = 0

	def _deduplicate_access_tables(self):
		seen_roles = set()
		unique_roles = []
		for row in self.get("allowed_roles") or []:
			if row.role and row.role not in seen_roles:
				seen_roles.add(row.role)
				unique_roles.append(row)
		self.set("allowed_roles", unique_roles)

		seen_users = set()
		unique_users = []
		for row in self.get("allowed_users") or []:
			if row.user and row.user not in seen_users:
				seen_users.add(row.user)
				unique_users.append(row)
		self.set("allowed_users", unique_users)

	def on_update(self):
		if not self._is_bulk_sync():
			super().on_update()
		self._invalidate_sidebar_cache()

	def on_trash(self):
		self._check_manager_permission()
		if not self._is_bulk_sync():
			super().on_trash(allow_root_deletion=True)
		self._invalidate_sidebar_cache()

	def before_rename(self, olddn, newdn, merge=False):
		self._check_manager_permission()

	def after_rename(self, old_name, new_name, merge=False):
		self._invalidate_sidebar_cache()

	def _invalidate_sidebar_cache(self):
		if self._is_bulk_sync() or frappe.flags.in_migrate or frappe.flags.in_install:
			return
		from custom_theme.api.sidebar import clear_sidebar_cache

		clear_sidebar_cache(publish_realtime=True)


@frappe.whitelist()
def get_children(doctype, parent="", is_root=False, **filters):
	frappe.has_permission("SF Sidebar Item", "read", throw=True)

	cond_parent = None if (is_root or not parent or parent == "Sidebar Navigation") else parent

	fields = [
		"name as value",
		"label as title",
		"is_group as expandable",
		"item_type",
		"icon",
		"enabled",
		"sort_order",
	]
	query_filters = {"parent_sf_sidebar_item": cond_parent if cond_parent else ("is", "not set")}

	children = frappe.get_all(
		"SF Sidebar Item",
		fields=fields,
		filters=query_filters,
		order_by="sort_order asc, creation asc",
	)
	for child in children:
		order_suffix = f" [#{child.sort_order}]" if child.sort_order is not None else ""
		disabled_suffix = f" ({_('Disabled')})" if not child.enabled else ""
		child["title"] = f"{child['title']}{order_suffix}{disabled_suffix}"
	return children


@frappe.whitelist()
def add_node():
	from custom_theme.api.sidebar import assert_can_manage_sidebar

	assert_can_manage_sidebar()
	frappe.has_permission("SF Sidebar Item", "create", throw=True)
	from frappe.desk.treeview import make_tree_args

	args = make_tree_args(**frappe.form_dict)
	if args.parent in ("Sidebar Navigation", "All SF Sidebar Items", ""):
		args.parent = None
	args.parent_sf_sidebar_item = args.parent

	doc = frappe.new_doc("SF Sidebar Item")
	doc.label = args.get("label")
	doc.item_type = args.get("item_type") or (
		"Group" if frappe.utils.cint(args.get("is_group")) and not args.get("link_type") else "Link"
	)
	doc.is_group = frappe.utils.cint(args.get("is_group"))
	doc.parent_sf_sidebar_item = args.parent_sf_sidebar_item
	doc.icon = args.get("icon") or ""
	doc.sort_order = frappe.utils.cint(args.get("sort_order") or 0)
	doc.link_type = args.get("link_type") or ("None" if doc.is_group else "DocType")
	doc.link_to = args.get("link_to") or None
	doc.doc_view = args.get("doc_view") or None
	doc.url = args.get("url") or None
	doc.open_in_new_tab = frappe.utils.cint(args.get("open_in_new_tab") or 0)
	doc.enabled = 1
	doc.insert()
	return doc.name
