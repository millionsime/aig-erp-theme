app_name = "custom_theme"
app_title = "AIG Custom Theme"
app_publisher = "Mesfin Tsegaye"
app_description = "Simple Frappe Theme"
app_email = "codewithmesfin@gmail.com"
app_license = "mit"


app_include_css = ["custom_theme.bundle.css"]
app_include_js = ["custom_theme.bundle.js"]

web_include_css = ["custom_theme_login.bundle.css"]
web_include_js = ["custom_theme_login.bundle.js"]

extend_bootinfo = "custom_theme.boot.extend_bootinfo"

after_install = "custom_theme.install.after_install"
after_migrate = ["custom_theme.install.after_migrate"]

fixture_auto_order = True
fixtures = [
	{
		"dt": "SF Sidebar Item",
		"or_filters": [
			[
				"link_to",
				"in",
				[
					"SF Sidebar Item",
					"SF Sidebar Settings",
					"User",
					"Role",
					"permission-manager",
					"System Settings",
					"ToDo",
					"Event",
					"Note",
				],
			],
			[
				"label",
				"in",
				[
					"Desktop",
					"Home",
					"Navigation & Theme",
					"Users & Security",
				],
			],
		],
	},
	{"dt": "SF Sidebar Settings"},
]

has_permission = {
	"SF Sidebar Item": "custom_theme.api.sidebar.has_sidebar_item_permission",
	"SF Sidebar Settings": "custom_theme.api.sidebar.has_sidebar_settings_permission",
}

doc_events = {
	"User": {
		"on_update": "custom_theme.api.sidebar.clear_sidebar_cache",
	},
	"Role": {
		"on_update": "custom_theme.api.sidebar.clear_sidebar_cache",
		"on_trash": "custom_theme.api.sidebar.clear_sidebar_cache",
	},
	"Custom DocPerm": {
		"on_update": "custom_theme.api.sidebar.clear_sidebar_cache",
		"on_trash": "custom_theme.api.sidebar.clear_sidebar_cache",
	},
	"Role Profile": {
		"on_update": "custom_theme.api.sidebar.clear_sidebar_cache",
	},
	"System Settings": {
		"on_update": "custom_theme.api.sidebar.clear_sidebar_cache",
	},
}
