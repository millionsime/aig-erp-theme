from __future__ import annotations

import inspect
import time
from collections import defaultdict
from urllib.parse import quote

import frappe
from frappe import _
from frappe.utils import cint, strip_html
from frappe.utils.nestedset import rebuild_tree

CACHE_VERSION_KEY = "custom_theme:sidebar:version"
CACHE_TTL_SECONDS = 3600
TARGET_LINK_TYPES = {"DocType", "Page", "Report", "Dashboard", "Workspace"}
URL_LINK_TYPES = {"URL", "External Link"}
SIDEBAR_MANAGER_ROLES = {"System Manager", "Workspace Manager"}
SIDEBAR_ADMIN_ROUTES = ("/app/sf-sidebar-item", "/app/sf-sidebar-settings")
WRITE_PERMISSION_TYPES = {"create", "write", "delete", "import", "submit", "cancel", "amend"}


def _cache():
	return frappe.cache() if callable(frappe.cache) else frappe.cache


def _rebuild_sidebar_tree():
	if frappe.db.table_exists("SF Sidebar Item"):
		frappe.db.sql(
			"""
			UPDATE `tabSF Sidebar Item`
			SET old_parent = COALESCE(parent_sf_sidebar_item, '')
			"""
		)
		parent_names = {
			p
			for p in frappe.get_all(
				"SF Sidebar Item",
				filters={"parent_sf_sidebar_item": ("is", "set")},
				pluck="parent_sf_sidebar_item",
			)
			if p
		}
		if parent_names:
			frappe.db.set_value(
				"SF Sidebar Item",
				{"name": ("in", list(parent_names)), "is_group": 0},
				"is_group",
				1,
				update_modified=False,
			)

	params = inspect.signature(rebuild_tree).parameters
	if len(params) >= 2:
		rebuild_tree("SF Sidebar Item", "parent_sf_sidebar_item")
	else:
		rebuild_tree("SF Sidebar Item")


def _get_cache_version() -> str:
	cache = _cache()
	version = cache.get_value(CACHE_VERSION_KEY)
	if not version:
		version = str(time.time_ns())
		cache.set_value(CACHE_VERSION_KEY, version)
	return str(version)


def _bump_cache_version() -> str:
	version = str(time.time_ns())
	_cache().set_value(CACHE_VERSION_KEY, version)
	return version


def clear_sidebar_cache(doc=None, method=None, publish_realtime: bool = False):
	_bump_cache_version()

	def _post_commit_notify():
		_bump_cache_version()
		if publish_realtime:
			try:
				frappe.publish_realtime("custom_theme_sidebar_updated", {"ts": time.time()})
			except Exception:
				pass

	if getattr(frappe.db, "after_commit", None) is not None and not frappe.flags.in_test:
		frappe.db.after_commit.add(_post_commit_notify)
	elif publish_realtime:
		try:
			frappe.publish_realtime("custom_theme_sidebar_updated", {"ts": time.time()}, after_commit=True)
		except Exception:
			pass


def _get_modification_restrictions() -> tuple[set[str], set[str]]:
	if not frappe.db.table_exists("SF Sidebar Item Role"):
		return set(), set()

	restricted_roles = {
		r.role
		for r in frappe.get_all(
			"SF Sidebar Item Role",
			filters={
				"parent": "SF Sidebar Settings",
				"parenttype": "SF Sidebar Settings",
				"parentfield": "restricted_editor_roles",
			},
			fields=["role"],
		)
		if r.role
	}
	restricted_users = {
		u.user
		for u in frappe.get_all(
			"SF Sidebar Item User",
			filters={
				"parent": "SF Sidebar Settings",
				"parenttype": "SF Sidebar Settings",
				"parentfield": "restricted_editor_users",
			},
			fields=["user"],
		)
		if u.user
	}
	return restricted_roles, restricted_users


def is_developer_mode() -> bool:
	return bool(frappe.conf.developer_mode)


def can_manage_sidebar(user: str | None = None) -> bool:
	if not is_developer_mode():
		return False

	user = user or frappe.session.user
	if not user or user == "Guest":
		return False
	if user == "Administrator":
		return True

	user_roles = set(frappe.get_roles(user))
	if not (user_roles & SIDEBAR_MANAGER_ROLES):
		return False

	restricted_roles, restricted_users = _get_modification_restrictions()
	if user in restricted_users:
		return False
	if user_roles & restricted_roles:
		return False

	return True


def assert_can_manage_sidebar(user: str | None = None):
	if not is_developer_mode():
		frappe.throw(
			_("Sidebar customization is only allowed when the site is running in Developer Mode."),
			frappe.PermissionError,
		)

	if not can_manage_sidebar(user):
		frappe.throw(
			_(
				"You do not have permission to modify the sidebar. Only unrestricted users with System Manager or Workspace Manager role can manage sidebar items and settings."
			),
			frappe.PermissionError,
		)


def has_sidebar_item_permission(doc=None, ptype: str = "read", user: str | None = None):
	user = user or frappe.session.user
	if not user or user == "Guest":
		return False

	if ptype in WRITE_PERMISSION_TYPES:
		return can_manage_sidebar(user)

	if user == "Administrator":
		return True

	user_roles = set(frappe.get_roles(user))
	return bool(user_roles & SIDEBAR_MANAGER_ROLES)


def has_sidebar_settings_permission(doc=None, ptype: str = "read", user: str | None = None):
	return has_sidebar_item_permission(doc=doc, ptype=ptype, user=user)


def _slugify(value: str) -> str:
	return frappe.scrub(value or "").replace("_", "-")


def _get_user_initials(full_name: str) -> str:
	parts = [p for p in (full_name or "").strip().split() if p]
	if not parts:
		return "U"
	if len(parts) == 1:
		return parts[0][:2].upper()
	return (parts[0][0] + parts[-1][0]).upper()


def _has_target_permission(
	link_type: str, link_to: str, user: str, user_roles: set[str], is_admin: bool
) -> bool:
	if is_admin:
		return True
	if not link_to:
		return False

	try:
		if link_type == "DocType":
			if not frappe.db.exists("DocType", link_to):
				return False
			if link_to in ("SF Sidebar Item", "SF Sidebar Settings"):
				return can_manage_sidebar(user)
			return bool(frappe.has_permission(link_to, ptype="read", user=user))

		if link_type == "Page":
			if not frappe.db.exists("Page", link_to):
				return False
			page_roles = {
				r.role
				for r in frappe.get_all(
					"Has Role", filters={"parent": link_to, "parenttype": "Page"}, fields=["role"]
				)
			}
			if not page_roles:
				return True
			return bool(user_roles & page_roles)

		if link_type == "Report":
			report = frappe.db.get_value("Report", link_to, ["ref_doctype", "disabled"], as_dict=True)
			if not report or cint(report.disabled):
				return False
			if report.ref_doctype and not frappe.has_permission(report.ref_doctype, ptype="read", user=user):
				return False
			report_roles = {
				r.role
				for r in frappe.get_all(
					"Has Role", filters={"parent": link_to, "parenttype": "Report"}, fields=["role"]
				)
			}
			if report_roles and not (user_roles & report_roles):
				return False
			return True

		if link_type == "Dashboard":
			if not frappe.db.exists("Dashboard", link_to):
				return False
			return bool(frappe.has_permission("Dashboard", ptype="read", user=user))

		if link_type == "Workspace":
			ws = frappe.db.get_value("Workspace", link_to, ["public", "for_user", "is_hidden"], as_dict=True)
			if not ws or cint(ws.is_hidden):
				return False
			if not cint(ws.public) and ws.for_user != user:
				return False
			ws_roles = {
				r.role
				for r in frappe.get_all(
					"Has Role", filters={"parent": link_to, "parenttype": "Workspace"}, fields=["role"]
				)
			}
			if ws_roles and not (user_roles & ws_roles):
				return False
			return True
	except Exception:
		return False

	return True


def _resolve_item_route(
	item: dict, single_doctypes: set[str], report_meta: dict[str, dict]
) -> tuple[str | None, bool]:
	if item.get("item_type") != "Link":
		return None, False

	link_type = item.get("link_type") or "None"
	link_to = item.get("link_to")

	if link_type in URL_LINK_TYPES:
		url = (item.get("url") or "").strip()
		if not url:
			return None, False
		is_external = link_type == "External Link" or url.startswith(("http://", "https://"))
		return url, is_external

	if link_type == "None" or not link_to:
		return None, False

	slug = _slugify(link_to)

	if link_type == "DocType":
		if link_to in single_doctypes:
			return f"/app/{slug}", False
		doc_view = item.get("doc_view") or "List"
		if doc_view == "Tree":
			return f"/app/{slug}/view/tree", False
		if doc_view == "Report Builder":
			return f"/app/{slug}/view/report", False
		if doc_view == "Dashboard":
			return f"/app/{slug}/view/dashboard", False
		if doc_view == "Calendar":
			return f"/app/{slug}/view/calendar/default", False
		if doc_view == "Kanban":
			return f"/app/{slug}/view/kanban", False
		if doc_view == "New":
			return f"/app/{slug}/new", False
		return f"/app/{slug}", False

	if link_type == "Page":
		return f"/app/{slug}", False

	if link_type == "Report":
		rep = report_meta.get(link_to) or {}
		if rep.get("report_type") == "Report Builder" and rep.get("ref_doctype"):
			ref_slug = _slugify(rep["ref_doctype"])
			return f"/app/{ref_slug}/view/report/{quote(link_to, safe='')}", False
		return f"/app/query-report/{quote(link_to, safe='')}", False

	if link_type == "Dashboard":
		return f"/app/dashboard-view/{quote(link_to, safe='')}", False

	if link_type == "Workspace":
		return f"/app/{slug}", False

	return None, False


def _clean_dividers(nodes: list[dict]) -> list[dict]:
	cleaned = []
	for node in nodes:
		if node.get("item_type") == "Divider":
			if not cleaned or cleaned[-1].get("item_type") == "Divider":
				continue
		cleaned.append(node)
	while cleaned and cleaned[-1].get("item_type") == "Divider":
		cleaned.pop()
	return cleaned


def _build_filtered_tree(user: str, user_roles: set[str], is_admin: bool) -> list[dict]:
	if not frappe.db.table_exists("SF Sidebar Item"):
		return []

	rows = frappe.get_all(
		"SF Sidebar Item",
		fields=[
			"name",
			"label",
			"item_type",
			"parent_sf_sidebar_item",
			"is_group",
			"icon",
			"sort_order",
			"badge",
			"default_open",
			"link_type",
			"link_to",
			"doc_view",
			"url",
			"open_in_new_tab",
			"enforce_target_permission",
		],
		filters={"enabled": 1},
		order_by="sort_order asc, creation asc",
	)

	if not rows:
		return []

	item_names = [r["name"] for r in rows]

	roles_by_item: dict[str, set[str]] = defaultdict(set)
	for r in frappe.get_all(
		"SF Sidebar Item Role",
		filters={"parent": ("in", item_names), "parenttype": "SF Sidebar Item"},
		fields=["parent", "role"],
	):
		if r.role:
			roles_by_item[r.parent].add(r.role)

	users_by_item: dict[str, set[str]] = defaultdict(set)
	for u in frappe.get_all(
		"SF Sidebar Item User",
		filters={"parent": ("in", item_names), "parenttype": "SF Sidebar Item"},
		fields=["parent", "user"],
	):
		if u.user:
			users_by_item[u.parent].add(u.user)

	doctype_targets = {r["link_to"] for r in rows if r["link_type"] == "DocType" and r["link_to"]}
	single_doctypes: set[str] = set()
	if doctype_targets:
		single_doctypes = set(
			frappe.get_all(
				"DocType",
				filters={"name": ("in", list(doctype_targets)), "issingle": 1},
				pluck="name",
			)
		)

	report_targets = {r["link_to"] for r in rows if r["link_type"] == "Report" and r["link_to"]}
	report_meta: dict[str, dict] = {}
	if report_targets:
		for rep in frappe.get_all(
			"Report",
			filters={"name": ("in", list(report_targets))},
			fields=["name", "report_type", "ref_doctype"],
		):
			report_meta[rep.name] = rep

	children_map: dict[str | None, list[dict]] = defaultdict(list)
	row_ids = set(item_names)
	for row in rows:
		parent_id = row.get("parent_sf_sidebar_item") or None
		if parent_id and parent_id not in row_ids:
			continue
		children_map[parent_id].append(row)

	def build_subtree(parent_id: str | None, visited: frozenset[str], depth: int) -> list[dict]:
		result = []
		for row in children_map.get(parent_id, []):
			node_id = row["name"]
			if node_id in visited:
				continue

			allowed_roles = roles_by_item.get(node_id, set())
			allowed_users = users_by_item.get(node_id, set())
			if (allowed_roles or allowed_users) and not is_admin:
				if user not in allowed_users and not (user_roles & allowed_roles):
					continue

			item_type = row["item_type"]

			if item_type == "Divider":
				result.append(
					{
						"id": node_id,
						"label": _(row["label"]),
						"item_type": "Divider",
						"sort_order": cint(row.get("sort_order") or 0),
						"children": [],
					}
				)
				continue

			child_nodes = build_subtree(node_id, visited | {node_id}, depth + 1)

			route = None
			is_external = False
			if item_type == "Link":
				link_type = row.get("link_type") or "None"
				link_to = row.get("link_to")
				enforce_perm = cint(row.get("enforce_target_permission", 1))

				if link_type in TARGET_LINK_TYPES and link_to:
					has_perm = (
						True
						if not enforce_perm
						else _has_target_permission(link_type, link_to, user, user_roles, is_admin)
					)
					if has_perm:
						route, is_external = _resolve_item_route(row, single_doctypes, report_meta)
					else:
						if not child_nodes:
							continue
				elif link_type in URL_LINK_TYPES:
					route, is_external = _resolve_item_route(row, single_doctypes, report_meta)

			if item_type == "Group" and not child_nodes:
				continue
			if item_type == "Link" and not route and not child_nodes:
				continue

			result.append(
				{
					"id": node_id,
					"parent_id": parent_id,
					"label": _(row["label"]),
					"item_type": item_type,
					"icon": (row.get("icon") or "").strip(),
					"badge": (row.get("badge") or "").strip(),
					"sort_order": cint(row.get("sort_order") or 0),
					"default_open": bool(cint(row.get("default_open"))),
					"is_group": bool(cint(row.get("is_group")) or child_nodes),
					"link_type": row.get("link_type") or "None",
					"link_to": row.get("link_to") or "",
					"route": route,
					"is_external": is_external,
					"open_in_new_tab": bool(cint(row.get("open_in_new_tab"))),
					"depth": depth,
					"children": child_nodes,
				}
			)

		return _clean_dividers(result)

	return build_subtree(None, frozenset(), 0)


def _get_user_menu_items(
	settings, user: str, user_roles: set[str], is_admin: bool, is_manager: bool
) -> list[dict]:
	from custom_theme.aig_custom_theme.doctype.sf_sidebar_settings.sf_sidebar_settings import (
		get_default_user_menu_items,
	)

	raw_items = list(settings.get("user_menu_items") or [])
	if not raw_items:
		raw_items = [frappe._dict(item) for item in get_default_user_menu_items()]

	encoded_user = quote(user, safe="")
	menu = []
	for row in raw_items:
		if not cint(row.get("enabled", 1)):
			continue

		item_type = row.get("item_type") or "Route"
		if item_type == "Divider":
			menu.append({"item_type": "Divider"})
			continue

		raw_route = (row.get("route") or "").strip()
		is_sidebar_admin_link = any(raw_route.startswith(prefix) for prefix in SIDEBAR_ADMIN_ROUTES)

		if is_sidebar_admin_link:
			if not is_manager:
				continue
		else:
			required_role = row.get("role")
			if required_role and not is_admin and required_role not in user_roles:
				continue

		route = raw_route.replace("{user}", encoded_user) if raw_route else ""

		menu.append(
			{
				"label": _(row.get("label") or ""),
				"item_type": item_type,
				"icon": (row.get("icon") or "").strip(),
				"route": route or None,
				"action_key": row.get("action_key") or None,
				"open_in_new_tab": bool(cint(row.get("open_in_new_tab"))),
			}
		)

	return _clean_dividers(menu)


def _get_user_profile(user: str, user_roles: set[str], is_admin: bool, is_manager: bool) -> dict:
	user_doc = frappe.db.get_value(
		"User",
		user,
		["full_name", "email", "user_image", "role_profile_name"],
		as_dict=True,
	) or frappe._dict(full_name=user, email=user, user_image=None, role_profile_name=None)

	full_name = strip_html(user_doc.full_name or user)
	role_label = user_doc.role_profile_name
	if not role_label:
		if is_admin:
			role_label = _("Administrator")
		elif "System Manager" in user_roles:
			role_label = _("System Manager")
		elif "Workspace Manager" in user_roles:
			role_label = _("Workspace Manager")
		else:
			display_roles = sorted(r for r in user_roles if r not in {"All", "Desk User", "Guest"})
			role_label = _(display_roles[0]) if display_roles else _("Workspace Member")

	return {
		"name": user,
		"full_name": full_name,
		"email": user_doc.email or user,
		"user_image": user_doc.user_image or "",
		"initials": _get_user_initials(full_name),
		"role_label": role_label,
		"is_system_manager": is_admin or ("System Manager" in user_roles),
		"can_manage_sidebar": is_manager,
	}


def _is_setup_complete() -> bool:
	if hasattr(frappe, "is_setup_complete"):
		return bool(frappe.is_setup_complete())
	return bool(cint(frappe.db.get_single_value("System Settings", "setup_complete")))


def _is_desk_user(user: str) -> bool:
	if not user or user == "Guest":
		return False
	if user == "Administrator":
		return True
	user_info = frappe.db.get_value("User", user, ["enabled", "user_type"], as_dict=True)
	if not user_info or not cint(user_info.enabled):
		return False
	return user_info.user_type == "System User"


def build_sidebar_payload(user: str | None = None) -> dict:
	user = user or frappe.session.user
	if not _is_desk_user(user):
		return {"enabled": False}

	if not _is_setup_complete():
		return {"enabled": False}

	if not frappe.db.table_exists("SF Sidebar Item"):
		return {"enabled": False}

	cache = _cache()
	version = _get_cache_version()
	dev_mode = is_developer_mode()
	cache_key = f"custom_theme:sidebar:v{version}:d{int(dev_mode)}:{user}"
	cached = cache.get_value(cache_key)
	if cached is not None:
		return cached

	try:
		settings = frappe.get_single("SF Sidebar Settings")
	except Exception:
		return {"enabled": False}

	enabled = bool(cint(settings.get("enable_custom_sidebar", 1)))
	if not enabled:
		payload = {"enabled": False}
		cache.set_value(cache_key, payload, expires_in_sec=CACHE_TTL_SECONDS)
		return payload

	user_roles = set(frappe.get_roles(user))
	is_admin = user == "Administrator"
	is_manager = can_manage_sidebar(user)

	items = _build_filtered_tree(user, user_roles, is_admin)
	user_menu = _get_user_menu_items(settings, user, user_roles, is_admin, is_manager)
	user_profile = _get_user_profile(user, user_roles, is_admin, is_manager)

	site_title = (
		(settings.get("brand_title") or "").strip()
		or frappe.db.get_single_value("Website Settings", "app_name")
		or frappe.local.site
		or "Frappe"
	)

	payload = {
		"enabled": True,
		"developer_mode": dev_mode,
		"settings": {
			"brand_title": site_title,
			"sidebar_width": max(200, min(360, cint(settings.get("sidebar_width") or 256))),
			"default_collapsed": bool(cint(settings.get("default_collapsed"))),
			"show_search_trigger": bool(cint(settings.get("show_search_trigger", 1))),
			"show_notifications_trigger": bool(cint(settings.get("show_notifications_trigger", 1))),
			"show_theme_toggle": bool(cint(settings.get("show_theme_toggle", 1))),
		},
		"user": user_profile,
		"user_menu": user_menu,
		"items": items,
		"total_configured_items": frappe.db.count("SF Sidebar Item", {"enabled": 1}),
	}

	cache.set_value(cache_key, payload, expires_in_sec=CACHE_TTL_SECONDS)
	return payload


@frappe.whitelist()
def get_sidebar_config():
	if frappe.session.user == "Guest":
		frappe.throw(_("Authentication required."), frappe.PermissionError)
	return build_sidebar_payload(frappe.session.user)


def _is_descendant(ancestor_id: str, candidate_id: str) -> bool:
	current = candidate_id
	seen = set()
	while current:
		if current == ancestor_id:
			return True
		if current in seen:
			break
		seen.add(current)
		current = frappe.db.get_value("SF Sidebar Item", current, "parent_sf_sidebar_item")
	return False


@frappe.whitelist()
def reorder_sidebar_item(item_id: str, target_id: str, position: str = "before"):
	assert_can_manage_sidebar()

	if position not in ("before", "after", "inside"):
		frappe.throw(_("Invalid drop position: {0}").format(position))
	if not item_id or not target_id or item_id == target_id:
		frappe.throw(_("Invalid source or target sidebar item."))

	item = frappe.db.get_value(
		"SF Sidebar Item", item_id, ["name", "parent_sf_sidebar_item", "item_type"], as_dict=True
	)
	target = frappe.db.get_value(
		"SF Sidebar Item",
		target_id,
		["name", "parent_sf_sidebar_item", "item_type", "is_group"],
		as_dict=True,
	)
	if not item or not target:
		frappe.throw(_("Sidebar item not found."))

	if position == "inside":
		if target.item_type == "Divider":
			frappe.throw(_("Cannot nest items inside a Divider."))
		new_parent = target.name
	else:
		new_parent = target.parent_sf_sidebar_item or None

	if new_parent and _is_descendant(item.name, new_parent):
		frappe.throw(_("Cannot move a sidebar item into itself or one of its descendants."))

	old_parent = item.parent_sf_sidebar_item or None
	parent_changed = old_parent != new_parent

	if position == "inside" and not cint(target.is_group):
		frappe.db.set_value("SF Sidebar Item", target.name, "is_group", 1, update_modified=False)

	sibling_filters = {
		"parent_sf_sidebar_item": new_parent if new_parent else ("is", "not set"),
		"name": ("!=", item.name),
	}
	siblings = frappe.get_all(
		"SF Sidebar Item",
		filters=sibling_filters,
		fields=["name"],
		order_by="sort_order asc, creation asc",
	)
	ordered_names = [s.name for s in siblings]

	if position == "inside":
		ordered_names.append(item.name)
	else:
		try:
			target_idx = ordered_names.index(target.name)
		except ValueError:
			target_idx = len(ordered_names)
		insert_idx = target_idx if position == "before" else target_idx + 1
		ordered_names.insert(insert_idx, item.name)

	if parent_changed:
		frappe.db.set_value(
			"SF Sidebar Item",
			item.name,
			"parent_sf_sidebar_item",
			new_parent,
			update_modified=True,
		)

	for idx, name in enumerate(ordered_names):
		frappe.db.set_value(
			"SF Sidebar Item",
			name,
			"sort_order",
			(idx + 1) * 10,
			update_modified=(name == item.name),
		)

	if parent_changed:
		_rebuild_sidebar_tree()

	clear_sidebar_cache(publish_realtime=True)
	return build_sidebar_payload(frappe.session.user)


@frappe.whitelist()
def update_sidebar_item_order(item_id: str, sort_order: int):
	assert_can_manage_sidebar()
	if not item_id or not frappe.db.exists("SF Sidebar Item", item_id):
		frappe.throw(_("Sidebar item not found."))

	doc = frappe.get_doc("SF Sidebar Item", item_id)
	doc.sort_order = cint(sort_order)
	doc.save()
	return build_sidebar_payload(frappe.session.user)
