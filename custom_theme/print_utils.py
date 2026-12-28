"""Helpers for the AIG print formats (exposed to Jinja through hooks.jinja)."""

import base64
import os

import frappe
from frappe.utils import money_in_words

AIG_CONTACT = {
	"city": "Adama, Ethiopia",
	"phone": "+251-949200075",
	"email": "info@aig.org.et",
	"web": "www.aig.org.et",
	"tin": "0089662663",
}


_IMAGES: dict = {}


def aig_image(name: str) -> str:
	"""Return a print image as a data URI, so it shows in the browser and in the PDF
	(wkhtmltopdf cannot always reach the site's own /assets URL from inside a container)."""
	if "/" in name or "\\" in name or ".." in name:
		return ""
	path = os.path.join(os.path.dirname(__file__), "public", "images", "print", name)
	if name not in _IMAGES:
		if not os.path.exists(path):
			return ""
		with open(path, "rb") as f:
			_IMAGES[name] = "data:image/png;base64," + base64.b64encode(f.read()).decode()
	return _IMAGES[name]


def aig_contact() -> dict:
	return AIG_CONTACT


def aig_tin(company: str | None = None) -> str:
	"""AIG's TIN: the Company record's Tax ID when set, else the registered AIG TIN."""
	if company:
		tax_id = frappe.db.get_value("Company", company, "tax_id")
		if tax_id:
			return tax_id
	return AIG_CONTACT["tin"]


def aig_in_words(amount, currency=None) -> str:
	return money_in_words(amount, currency or frappe.defaults.get_global_default("currency") or "ETB")


def aig_company_bank(company: str) -> dict:
	"""The company's default bank account, for 'pay to' lines on invoices."""
	row = frappe.db.get_value(
		"Bank Account",
		{"company": company, "is_company_account": 1, "is_default": 1, "disabled": 0},
		["bank", "account_name", "bank_account_no", "branch_code"],
		as_dict=True,
	)
	return row or {}
