from __future__ import annotations

from datetime import datetime

import frappe

DEFAULT_TITLE = "Adama Investment Group"
DEFAULT_EYEBROW = "Enterprise Resource Planning (ERP)"
DEFAULT_TAGLINE = (
	"Harvesting growth, shaping the future, and realizing success through transformative service delivery."
)
DEFAULT_CARD_TITLE = "Sign In to AIG ERP"
DEFAULT_ADDRESS = "Around Franko, in previous bus station building, 2nd floor, Adama, Ethiopia"
DEFAULT_POWERED_BY = "Powered by AIG Tech"
DEFAULT_LOGO = "/assets/custom_theme/images/aig_logo.png"
DEFAULT_HERO_IMAGE = "/assets/custom_theme/images/aig_building.jpg"


@frappe.whitelist(allow_guest=True)
def get_login_branding():
	return {
		"title": DEFAULT_TITLE,
		"eyebrow": DEFAULT_EYEBROW,
		"tagline": DEFAULT_TAGLINE,
		"card_title": DEFAULT_CARD_TITLE,
		"address": DEFAULT_ADDRESS,
		"powered_by": DEFAULT_POWERED_BY,
		"logo": DEFAULT_LOGO,
		"hero_image": DEFAULT_HERO_IMAGE,
		"year": datetime.now().year,
	}
