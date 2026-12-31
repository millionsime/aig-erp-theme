from __future__ import annotations

import json
import os

import frappe


def _get_exported_sidebar_fixture_names() -> set[str]:
	fixtures_dir = frappe.get_app_path("custom_theme", "fixtures")
	if not os.path.isdir(fixtures_dir):
		return set()
	names: set[str] = set()
	for fname in sorted(os.listdir(fixtures_dir)):
		if fname.endswith("sf_sidebar_item.json"):
			try:
				with open(os.path.join(fixtures_dir, fname), encoding="utf-8") as f:
					data = json.load(f)
				if isinstance(data, list):
					for row in data:
						if isinstance(row, dict) and row.get("name"):
							names.add(row["name"])
			except Exception:
				continue
	return names


def _has_exported_sidebar_fixtures() -> bool:
	return bool(_get_exported_sidebar_fixture_names())


def _prune_stale_sidebar_items_in_production():
	if frappe.conf.developer_mode:
		return
	if not frappe.db.table_exists("SF Sidebar Item"):
		return

	fixture_names = _get_exported_sidebar_fixture_names()
	if not fixture_names:
		return

	existing_names = set(frappe.get_all("SF Sidebar Item", pluck="name"))
	if not fixture_names.issubset(existing_names):
		return

	stale_names = existing_names - fixture_names
	if not stale_names:
		return

	prev_in_fixtures = getattr(frappe.flags, "in_fixtures", False)
	frappe.flags.in_fixtures = True
	try:
		for name in stale_names:
			frappe.delete_doc("SF Sidebar Item", name, force=1, ignore_permissions=True, for_reload=True)
	finally:
		frappe.flags.in_fixtures = prev_in_fixtures


def _finalize_sidebar_sync():
	_prune_stale_sidebar_items_in_production()
	if frappe.db.table_exists("SF Sidebar Item") and frappe.db.count("SF Sidebar Item") > 0:
		from custom_theme.api.sidebar import _rebuild_sidebar_tree

		_rebuild_sidebar_tree()

	from custom_theme.api.sidebar import clear_sidebar_cache

	clear_sidebar_cache(publish_realtime=False)


def after_install():
	if not _has_exported_sidebar_fixtures():
		setup_default_settings()
		create_default_sidebar_items(force=False)

	from custom_theme.api.sidebar import clear_sidebar_cache

	clear_sidebar_cache(publish_realtime=False)


def after_sync():
	_finalize_sidebar_sync()


def after_migrate():
	_finalize_sidebar_sync()


def setup_default_settings():
	from custom_theme.aig_custom_theme.doctype.sf_sidebar_settings.sf_sidebar_settings import (
		get_default_user_menu_items,
	)

	settings = frappe.get_single("SF Sidebar Settings")
	settings.enable_custom_sidebar = 1
	if not settings.sidebar_width:
		settings.sidebar_width = 256
	settings.show_search_trigger = 1
	settings.show_notifications_trigger = 1
	settings.show_theme_toggle = 1

	if not settings.user_menu_items:
		for row in get_default_user_menu_items():
			settings.append("user_menu_items", row)

	settings.flags.ignore_permissions = True
	settings.save()


def _create_item(
	label: str,
	item_type: str = "Link",
	parent: str | None = None,
	is_group: int = 0,
	icon: str = "",
	sort_order: int = 0,
	link_type: str = "None",
	link_to: str | None = None,
	doc_view: str | None = None,
	url: str | None = None,
	open_in_new_tab: int = 0,
	badge: str = "",
	default_open: int = 0,
	roles: list[str] | None = None,
) -> str | None:
	if item_type == "Link" and link_type in ("DocType", "Workspace", "Page", "Report", "Dashboard"):
		if not link_to or not frappe.db.exists(link_type, link_to):
			return None

	doc = frappe.new_doc("SF Sidebar Item")
	doc.label = label
	doc.item_type = item_type
	doc.parent_sf_sidebar_item = parent
	doc.is_group = 1 if (item_type == "Group" or is_group) else 0
	doc.icon = icon
	doc.sort_order = sort_order
	doc.link_type = link_type
	doc.link_to = link_to
	doc.doc_view = doc_view
	doc.url = url
	doc.open_in_new_tab = open_in_new_tab
	doc.badge = badge
	doc.default_open = default_open
	doc.enabled = 1
	doc.enforce_target_permission = 1

	for role in roles or []:
		if frappe.db.exists("Role", role):
			doc.append("allowed_roles", {"role": role})

	doc.flags.ignore_permissions = True
	doc.insert()
	return doc.name


def create_default_sidebar_items(force: bool = False) -> int:
	if not force and frappe.db.count("SF Sidebar Item") > 0:
		return 0

	created = 0

	def add(**kwargs) -> str | None:
		nonlocal created
		name = _create_item(**kwargs)
		if name:
			created += 1
		return name

	add(label="Home", icon="home", sort_order=10, link_type="URL", url="/app")
	add(
		label="To Do",
		icon="check-square",
		sort_order=20,
		link_type="DocType",
		link_to="ToDo",
		doc_view="List",
	)
	add(
		label="Calendar & Events",
		icon="calendar",
		sort_order=30,
		link_type="DocType",
		link_to="Event",
		doc_view="Calendar",
	)
	add(
		label="Notes", icon="sticky-note", sort_order=40, link_type="DocType", link_to="Note", doc_view="List"
	)

	if frappe.db.exists("DocType", "Sales Invoice"):
		acc_folder = add(
			label="Accounting",
			is_group=1,
			icon="landmark",
			sort_order=50,
			link_type="None",
		)
		add(
			label="Sales Invoices",
			parent=acc_folder,
			icon="receipt",
			sort_order=10,
			link_type="DocType",
			link_to="Sales Invoice",
			doc_view="List",
		)
		add(
			label="Purchase Invoices",
			parent=acc_folder,
			icon="file-text",
			sort_order=20,
			link_type="DocType",
			link_to="Purchase Invoice",
			doc_view="List",
		)
		add(
			label="Payment Entries",
			parent=acc_folder,
			icon="wallet",
			sort_order=30,
			link_type="DocType",
			link_to="Payment Entry",
			doc_view="List",
		)
		acc_ledger = add(
			label="Ledger & Masters",
			parent=acc_folder,
			is_group=1,
			icon="book-open",
			sort_order=40,
			link_type="None",
		)
		add(
			label="Chart of Accounts",
			parent=acc_ledger,
			icon="git-branch",
			sort_order=10,
			link_type="DocType",
			link_to="Account",
			doc_view="Tree",
		)
		add(
			label="Journal Entries",
			parent=acc_ledger,
			icon="notebook-pen",
			sort_order=20,
			link_type="DocType",
			link_to="Journal Entry",
			doc_view="List",
		)
		add(
			label="General Ledger",
			parent=acc_ledger,
			icon="bar-chart-3",
			sort_order=30,
			link_type="Report",
			link_to="General Ledger",
		)

	if frappe.db.exists("DocType", "Sales Order"):
		sales_folder = add(
			label="Selling",
			is_group=1,
			icon="trending-up",
			sort_order=60,
			link_type="None",
		)
		add(
			label="Customers",
			parent=sales_folder,
			icon="users",
			sort_order=10,
			link_type="DocType",
			link_to="Customer",
			doc_view="List",
		)
		add(
			label="Quotations",
			parent=sales_folder,
			icon="file-spreadsheet",
			sort_order=20,
			link_type="DocType",
			link_to="Quotation",
			doc_view="List",
		)
		add(
			label="Sales Orders",
			parent=sales_folder,
			icon="shopping-cart",
			sort_order=30,
			link_type="DocType",
			link_to="Sales Order",
			doc_view="List",
		)

	if frappe.db.exists("DocType", "Item"):
		stock_folder = add(
			label="Inventory & Buying",
			is_group=1,
			icon="package",
			sort_order=70,
			link_type="None",
		)
		add(
			label="Items",
			parent=stock_folder,
			icon="box",
			sort_order=10,
			link_type="DocType",
			link_to="Item",
			doc_view="List",
		)
		add(
			label="Warehouses",
			parent=stock_folder,
			icon="warehouse",
			sort_order=20,
			link_type="DocType",
			link_to="Warehouse",
			doc_view="Tree",
		)
		add(
			label="Purchase Orders",
			parent=stock_folder,
			icon="shopping-bag",
			sort_order=30,
			link_type="DocType",
			link_to="Purchase Order",
			doc_view="List",
		)
		add(
			label="Suppliers",
			parent=stock_folder,
			icon="truck",
			sort_order=40,
			link_type="DocType",
			link_to="Supplier",
			doc_view="List",
		)

	if frappe.db.exists("DocType", "Employee"):
		hr_folder = add(
			label="People & HR",
			is_group=1,
			icon="briefcase",
			sort_order=80,
			link_type="None",
		)
		add(
			label="Employees",
			parent=hr_folder,
			icon="id-card",
			sort_order=10,
			link_type="DocType",
			link_to="Employee",
			doc_view="List",
		)
		add(
			label="Departments",
			parent=hr_folder,
			icon="building-2",
			sort_order=20,
			link_type="DocType",
			link_to="Department",
			doc_view="Tree",
		)
		if frappe.db.exists("DocType", "Leave Application"):
			add(
				label="Leave Applications",
				parent=hr_folder,
				icon="calendar-check",
				sort_order=30,
				link_type="DocType",
				link_to="Leave Application",
				doc_view="List",
			)

	nav_mgmt = add(
		label="Navigation & Theme",
		is_group=1,
		icon="panel-left",
		sort_order=90,
		link_type="None",
		default_open=1,
		roles=["System Manager", "Workspace Manager"],
	)
	add(
		label="Sidebar Tree",
		parent=nav_mgmt,
		icon="git-fork",
		sort_order=10,
		link_type="DocType",
		link_to="SF Sidebar Item",
		doc_view="Tree",
		badge="Tree",
		roles=["System Manager", "Workspace Manager"],
	)
	add(
		label="Sidebar Items List",
		parent=nav_mgmt,
		icon="list",
		sort_order=20,
		link_type="DocType",
		link_to="SF Sidebar Item",
		doc_view="List",
		roles=["System Manager", "Workspace Manager"],
	)
	add(
		label="Sidebar Settings",
		parent=nav_mgmt,
		icon="sliders-horizontal",
		sort_order=30,
		link_type="DocType",
		link_to="SF Sidebar Settings",
		roles=["System Manager", "Workspace Manager"],
	)

	access_mgmt = add(
		label="Users & Security",
		is_group=1,
		icon="shield",
		sort_order=100,
		link_type="None",
		roles=["System Manager"],
	)
	add(
		label="Users",
		parent=access_mgmt,
		icon="users",
		sort_order=10,
		link_type="DocType",
		link_to="User",
		doc_view="List",
		roles=["System Manager"],
	)
	add(
		label="Roles",
		parent=access_mgmt,
		icon="key-round",
		sort_order=20,
		link_type="DocType",
		link_to="Role",
		doc_view="List",
		roles=["System Manager"],
	)
	add(
		label="Role Permissions",
		parent=access_mgmt,
		icon="lock",
		sort_order=30,
		link_type="Page",
		link_to="permission-manager",
		roles=["System Manager"],
	)

	add(
		label="System Settings",
		icon="settings",
		sort_order=110,
		link_type="DocType",
		link_to="System Settings",
		roles=["System Manager"],
	)

	return created
