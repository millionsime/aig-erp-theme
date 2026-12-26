from __future__ import annotations

from datetime import datetime

import frappe
from frappe.core.doctype.navbar_settings.navbar_settings import get_app_logo

DEFAULT_TITLE = "Adama Investment Group"
DEFAULT_EYEBROW = "Enterprise Resource Platform"
DEFAULT_TAGLINE = "Unified operations, financial precision, and intelligent management across every division."


def _resolve_brand_title() -> str:
	try:
		if frappe.db.table_exists("SF Sidebar Settings"):
			brand = (frappe.db.get_single_value("SF Sidebar Settings", "brand_title") or "").strip()
			if brand and brand.lower() != "frappe":
				return brand
	except Exception:
		pass

	try:
		app_name = (frappe.db.get_single_value("Website Settings", "app_name") or "").strip()
		if app_name and app_name.lower() != "frappe":
			return app_name
	except Exception:
		pass

	try:
		if frappe.db.table_exists("Company"):
			company_name = frappe.db.get_value("Company", {}, "name", order_by="creation asc")
			if company_name:
				return company_name
	except Exception:
		pass

	return DEFAULT_TITLE


@frappe.whitelist(allow_guest=True)
def get_login_branding():
	logo = ""
	try:
		logo = get_app_logo() or ""
	except Exception:
		logo = ""

	return {
		"title": _resolve_brand_title(),
		"eyebrow": DEFAULT_EYEBROW,
		"tagline": DEFAULT_TAGLINE,
		"logo": logo,
		"year": datetime.now().year,
	}
