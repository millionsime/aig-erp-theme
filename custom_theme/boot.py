import frappe


def extend_bootinfo(bootinfo):
	user = frappe.session.user
	if not user or user == "Guest":
		return
	if hasattr(frappe, "is_setup_complete") and not frappe.is_setup_complete():
		bootinfo.custom_theme = {"enabled": False}
		return
	try:
		from custom_theme.api.sidebar import build_sidebar_payload

		bootinfo.custom_theme = build_sidebar_payload(user)
	except Exception:
		frappe.log_error(title="custom_theme: failed to build sidebar bootinfo")
		bootinfo.custom_theme = {"enabled": False}
