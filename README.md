# AIG Custom Theme (`custom_theme`)

A modern, production-grade **shadcn/ui-inspired SaaS Sidebar & UI/UX theme** for the Frappe Framework. Built with **Vue 3**, **Tailwind CSS** (prefix-scoped to prevent Bootstrap/Desk collisions), and **Frappe's native icon ecosystem**, `custom_theme` completely overrides the default Frappe Desk sidebar with a clean, fast, role-based, infinitely nestable navigation experience—compatible with **Frappe v15, v16, and future versions**.

---

## Key Features

- **Complete Default Sidebar Override (v15, v16 & Future Versions)**: Cleanly replaces Frappe's legacy workspace sidebar (v15) and body sidebar/dock (v16+) without breaking Form/List sidebars, native Awesomebar search, or Notifications.
- **Dynamic Unlimited-Depth Nesting**: Manage navigation hierarchies of any depth (1, 2, 3, 5+ levels) through the NestedSet Tree DocType **`SF Sidebar Item`** (`/app/sf-sidebar-item/view/tree`).
- **Every Frappe Destination Supported at Any Level**: Link any item at any nesting depth to a `DocType` (List, Tree, Report Builder, Dashboard, New, Calendar, Kanban), `Workspace`, `Page`, `Report`, `Dashboard`, `External Link`, `URL`, or collapsible folder (`None`), with per-item **`Open in New Tab`** control (defaults to opening within the current page).
- **Frappe Native Icon Picker**: Uses Frappe's built-in searchable `Icon` picker across `SF Sidebar Item`, Tree View Quick-Add, and `SF Sidebar Settings`, rendering all Frappe-supported Lucide, Espresso, and Custom Icons with automatic Light/Dark ink inheritance.
- **Top Header User Dropdown Menu**: Displays the logged-in user's avatar, name, and email/role with a customizable, role-filtered shadcn dropdown menu (routing links, `{user}` placeholder support, Light/Dark theme switch, My Settings, Session Defaults, Reload Cache, and Log out).
- **Bottom Collapse Toggle & Icon Rail**: Clean bottom collapse/expand button (`⌘B` / `Ctrl+B` or `Ctrl+/`) switching smoothly between the full sidebar and a `56px` icon rail with floating tooltips and multi-level hover flyout menus.
- **Original Search & Notifications Experience**: Preserves Frappe's borderless sidebar Search (`⌘K` / `Ctrl+K` native Awesomebar with `⌘G` Global Search handoff) and Notifications trigger.
- **Drag-and-Drop & Numeric Ordering**: Authorized managers in Developer Mode can drag any nav item directly inside the sidebar to reorder (`before` / `after`) or nest (`inside`) at any level, or set an explicit numeric `Sort Order` in Form View or Tree View.
- **Instant Live Reflection**: Every create, edit, reorder, rename, or delete updates the live sidebar immediately via post-commit cache invalidation, Socket.IO realtime events, and cross-tab `BroadcastChannel` sync.
- **Production-Grade Security & RBAC**:
  - **100% Server-Side Filtering**: Navigation items are filtered per user by explicit `Allowed Roles`, `Allowed Users`, subtree inheritance, empty-folder pruning, and Frappe's native target permissions.
  - **Developer Mode Lockdown**: Sidebar editing, creation, reordering, and deletion are strictly blocked in production unless `developer_mode` is enabled on the site.
  - **Manager Roles & Explicit Editor Restrictions**: Only `System Manager` and `Workspace Manager` roles (in Developer Mode) can manage the sidebar, and administrators can explicitly block specific users or roles from modifying the sidebar in `SF Sidebar Settings`.
- **Responsive Mobile Bottom Navbar**: On mobile screens (`< 768px`), displays a sleek bottom navigation bar (`Home`, `Search`, `Alerts`, `Profile`, and **`Menu`** on the right/end) that slides open the full sidebar drawer smoothly.
- **Workspace Auto-Reflow**: Automatically collapses blank spaces left behind when role- or user-restricted Workspace Shortcuts, Cards, Number Cards, Charts, Quick Lists, or Custom Blocks are hidden, seamlessly rearranging remaining items without affecting Workspace Edit Mode.
- **Light Mode, Dark Mode & RTL Ready**: Automatically syncs with Frappe's theme mode (`Light`, `Dark`, `Automatic`) and ships with RTL CSS builds.

---

## Requirements & Compatibility

| Component | Supported Versions |
| --- | --- |
| Frappe Framework | `version-15`, `version-16`, and future versions |
| Python | `>= 3.10` (tested on Python 3.10+ AST & Python 3.14) |
| Node / Yarn | Node `>= 18` (for rebuilding CSS/JS assets) |

---

## Installation

Install `custom_theme` into your Frappe bench using the [bench](https://github.com/frappe/bench) CLI:

```bash
cd $PATH_TO_YOUR_BENCH

# 1. Fetch the app
bench get-app $URL_OF_THIS_REPO --branch version-1

# 2. Install on your site (creates DocTypes, default settings, and starter navigation)
bench --site <your-site-name> install-app custom_theme

# 3. Build production assets and clear cache
bench build --app custom_theme --production
bench --site <your-site-name> clear-cache
```

After installation, `custom_theme` automatically:
1. Creates **`SF Sidebar Settings`** with default User Dropdown Menu routing items.
2. Seeds a clean starter multi-level navigation tree tailored to your installed apps (Frappe, ERPNext, HRMS, etc.).
3. Activates the custom SaaS sidebar across Frappe Desk immediately.

---

## How to Use

### 1. Enabling Sidebar Customization (Developer Mode vs. Production)

For maximum production safety, **sidebar customization is locked read-only whenever `developer_mode` is disabled**:
- In **Production** (`developer_mode` off/unset):
  - No user can create, edit, reorder, or delete sidebar items or settings.
  - Drag handles are never rendered in the DOM, and sidebar admin shortcuts are hidden from the user menu.
- In **Development** (`developer_mode` enabled):
  - Unrestricted users with **`System Manager`** or **`Workspace Manager`** role (and `Administrator`) can customize the sidebar.

To enable customization on a development/staging site:

```bash
bench --site <your-site-name> set-config developer_mode 1
bench --site <your-site-name> clear-cache
```

When ready for production, turn it back off:

```bash
bench --site <your-site-name> set-config developer_mode 0
bench --site <your-site-name> clear-cache
```

---

### 2. Building Your Nested Sidebar Structure (`SF Sidebar Item`)

Open **User Menu (top-left) → Manage Sidebar** or navigate to `/app/sf-sidebar-item/view/tree`.

1. **Add Root or Child Items**:
   - Click **`+ Add SF Sidebar Item`** or select any node and click **`Add Child`** to nest items to any depth.
   - Check **`Is Group (Allow Nested Children)`** on any item that should hold sub-items.
2. **Choose an Icon**:
   - Click the **`Icon`** field to open Frappe's native searchable icon picker and choose any supported icon.
3. **Configure Destination & Behavior**:
   - Select **`Link Type`**: `DocType`, `Workspace`, `Page`, `Report`, `Dashboard`, `External Link`, `URL`, or `None` (collapsible folder).
   - For `DocType`, optionally pick **`DocType View`** (`List`, `Tree`, `Report Builder`, `Dashboard`, `New`, `Calendar`, `Kanban`).
   - Toggle **`Open in New Tab`** if you want the link to open in a new browser tab (unchecked by default = opens within the current page).
   - Optionally add a short **`Badge`** (e.g., `New`, `Beta`, `Tree`).
4. **Live Instant Updates**:
   - Every item you create, edit, rename, reorder, or delete reflects immediately in the live sidebar—no manual page reload needed.

---

### 3. Reordering Navigation Items

You can change the order of navigation items in **two ways** (while in Developer Mode with sidebar manager access):

1. **Drag-and-Drop Directly in the Sidebar**:
   - Hover over any sidebar item to reveal its subtle grip handle on the right.
   - Drag and drop onto another item:
     - **Top edge**: Insert **before** the target item.
     - **Center**: Nest **inside** the target item (automatically promotes it to a group).
     - **Bottom edge**: Insert **after** the target item.
   - Order persists immediately and syncs across open tabs.
2. **Explicit Numeric `Sort Order`**:
   - In **Tree View**, select a node → **More actions → `Set Order`** and enter any integer (lower numbers appear first).
   - Or edit **`Sort Order`** directly in the `SF Sidebar Item` Form View.

---

### 4. Role-Based & User-Based Access Control

#### Controlling Who Can See Each Nav Item
On any `SF Sidebar Item`, open the **Role & User Access Control** section:
- **`Allowed Roles`**: Add one or more Frappe Roles. Only users with at least one matching role (or listed in `Allowed Users`) can see this item and its subtree.
- **`Allowed Users`**: Grant access to specific users individually.
- **`Enforce Frappe Target Permission`** (enabled by default): Additionally verifies Frappe's standard read permissions on the linked `DocType`, `Workspace`, `Page`, `Report`, or `Dashboard`.
- **Automatic Cleanup**: If a parent node is denied for a user, its entire subtree is pruned server-side. Any collapsible folder whose children are all hidden for a user is automatically hidden.

#### Restricting Users or Roles from Modifying the Sidebar
Open **`SF Sidebar Settings`** (`/app/sf-sidebar-settings`) → **Sidebar Modification Restrictions**:
- **`Restricted Roles (Cannot Modify Sidebar)`**: Any user holding a listed role is blocked from modifying `SF Sidebar Item` and `SF Sidebar Settings`, even if they also have `System Manager` or `Workspace Manager`.
- **`Restricted Users (Cannot Modify Sidebar)`**: Explicitly block individual users from modifying the sidebar.
- Only `Administrator` or unrestricted `System Manager` users can alter these restriction tables (`Administrator` can never be locked out).

---

### 5. Configuring the Sidebar & Top User Dropdown Menu (`SF Sidebar Settings`)

Navigate to `/app/sf-sidebar-settings` to customize:
- **`Enable Custom Sidebar`**: Master toggle to enable or disable the theme override.
- **`Sidebar Width (px)`**: Expanded desktop width (`200`–`360px`, default `256px`).
- **`Collapsed by Default`**: Default rail state for first-time users (individual users' toggle state is remembered in `localStorage`).
- **`Show Quick Search Button` / `Show Notifications Trigger` / `Show Theme Toggle in User Menu`**: Toggle utility controls.
- **`User Menu Items`**: Add, reorder, or role-restrict routing links (`Route`, `URL`, `Action`, `Divider`) shown in the top-left User Dropdown Menu. Use `{user}` in routes (e.g., `/app/user/{user}`) to link dynamically to the signed-in user.

---

### 6. Exporting & Deploying Fixtures (Dev → Production)

Only Frappe-framework and `custom_theme`-owned records (**`SF Sidebar Item`** scoped to Frappe/theme links and **`SF Sidebar Settings`**) are exported via fixtures in `custom_theme/hooks.py`, keeping `custom_theme` completely portable across any Frappe app without conflicting with app-specific Workspaces, Roles, or DocType permissions:

```
custom_theme/fixtures/
├── 1_sf_sidebar_item.json
└── 2_sf_sidebar_settings.json
```

After customizing your Frappe/theme sidebar items or settings on a development site, export them before committing:

```bash
bench --site <dev-site> export-fixtures --app custom_theme
```

When deploying to staging or production (even with `developer_mode` disabled), Frappe automatically imports the fixtures in order and rebuilds the `SF Sidebar Item` NestedSet tree:

```bash
bench --site <prod-site> migrate
bench --site <prod-site> clear-cache
```

---

### 7. Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `⌘B` / `Ctrl+B` | Collapse / Expand sidebar |
| `Ctrl+/` | Collapse / Expand sidebar (Frappe native shortcut) |
| `⌘K` / `Ctrl+K` | Open Frappe Awesomebar Search |
| `⌘G` / `Ctrl+G` | Open Frappe Global Search |
| `Escape` | Close open dropdowns, search modal, or mobile drawer |

---

## Development & Testing

### Rebuilding Frontend Assets
If you modify Vue components or Tailwind classes under `custom_theme/public/`:

```bash
# 1. Recompile Tailwind CSS partial
cd apps/custom_theme
yarn install
yarn build:css

# 2. Build Frappe production bundles
cd ../..
bench build --app custom_theme --production
bench --site <your-site-name> clear-cache
```

### Running Backend Tests
```bash
bench --site <your-site-name> run-tests --app custom_theme
```

### Code Quality (`pre-commit`)
```bash
cd apps/custom_theme
pre-commit install
```
Configured with `ruff`, `eslint`, `prettier`, and `pyupgrade`.

---

## Credits

This theme is developed by **Mesfin Tsegaye** (Founder of **Mevinai**) with the help of **Antigravity**, AI model **Gemini Neon**.

---

## License

MIT — see [license.txt](license.txt) for details.
