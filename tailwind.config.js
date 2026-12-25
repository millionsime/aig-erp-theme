module.exports = {
	prefix: "sf-",
	corePlugins: {
		preflight: false,
	},
	content: [
		"./custom_theme/public/js/**/*.{js,vue,ts}",
	],
	theme: {
		extend: {
			colors: {
				sidebar: {
					DEFAULT: "var(--sf-sidebar-bg)",
					foreground: "var(--sf-sidebar-fg)",
					muted: "var(--sf-sidebar-fg-muted)",
					strong: "var(--sf-sidebar-fg-strong)",
					accent: "var(--sf-sidebar-accent)",
					"accent-foreground": "var(--sf-sidebar-accent-fg)",
					active: "var(--sf-sidebar-active-bg)",
					border: "var(--sf-sidebar-border)",
					ring: "var(--sf-sidebar-ring)",
					popover: "var(--sf-popover-bg)",
				},
			},
			borderRadius: {
				sf: "0.5rem",
			},
			boxShadow: {
				"sf-xs": "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
				"sf-popover":
					"0 10px 30px -6px rgba(0, 0, 0, 0.14), 0 4px 12px -4px rgba(0, 0, 0, 0.08)",
			},
		},
	},
	plugins: [],
};
