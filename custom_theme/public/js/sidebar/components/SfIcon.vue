<template>
	<component
		v-if="resolvedComponent"
		:is="resolvedComponent"
		:size="size"
		:stroke-width="strokeWidth"
		class="sf-shrink-0"
		aria-hidden="true"
	/>
	<svg
		v-else-if="frappeSpriteHref"
		class="icon icon-sm sf-shrink-0 sf-frappe-icon"
		:width="size"
		:height="size"
		aria-hidden="true"
	>
		<use :href="frappeSpriteHref"></use>
	</svg>
	<Circle
		v-else
		:size="Math.max(10, size - 4)"
		:stroke-width="strokeWidth"
		class="sf-shrink-0 sf-opacity-60"
		aria-hidden="true"
	/></template>

<script setup>
import { computed } from "vue";
import {
	Activity,
	AlertCircle,
	Archive,
	ArrowUpRight,
	Award,
	BarChart2,
	BarChart3,
	Bell,
	Book,
	BookOpen,
	Box,
	Boxes,
	Briefcase,
	Building,
	Building2,
	Calculator,
	Calendar,
	CalendarCheck,
	CheckCircle2,
	CheckSquare,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	ChevronsUpDown,
	Circle,
	Clipboard,
	ClipboardCheck,
	ClipboardList,
	Clock,
	Cloud,
	Code,
	Coins,
	Compass,
	Contact,
	CreditCard,
	Database,
	DollarSign,
	Download,
	ExternalLink,
	Factory,
	File,
	FileCheck,
	FileCode,
	FileSpreadsheet,
	FileText,
	Filter,
	Flag,
	Folder,
	FolderKanban,
	FolderOpen,
	Gauge,
	GitBranch,
	GitFork,
	Globe,
	Grid,
	GripVertical,
	HardDrive,
	Headphones,
	Heart,
	HelpCircle,
	History,
	Home,
	IdCard,
	Inbox,
	Key,
	KeyRound,
	Keyboard,
	Landmark,
	Layers,
	LayoutDashboard,
	LayoutGrid,
	LifeBuoy,
	Link,
	List,
	ListChecks,
	ListTodo,
	Lock,
	LogOut,
	Mail,
	Map,
	MapPin,
	Menu,
	MessageSquare,
	Monitor,
	Moon,
	MoreHorizontal,
	NotebookPen,
	Package,
	PanelLeft,
	PanelLeftClose,
	PanelLeftOpen,
	Percent,
	Phone,
	PieChart,
	Plug,
	Plus,
	Printer,
	Receipt,
	RefreshCw,
	Repeat,
	Rocket,
	RotateCcw,
	Search,
	Send,
	Server,
	Settings,
	Settings2,
	Share2,
	Shield,
	ShieldCheck,
	ShoppingBag,
	ShoppingCart,
	SlidersHorizontal,
	Sparkles,
	Star,
	StickyNote,
	Store,
	Sun,
	Table,
	Tag,
	Tags,
	Target,
	Terminal,
	Ticket,
	TrendingUp,
	Truck,
	Upload,
	User,
	UserCheck,
	UserCog,
	UserPlus,
	Users,
	Wallet,
	Warehouse,
	Workflow,
	Wrench,
	X,
	Zap,
} from "lucide-vue-next";

const ICON_MAP = {
	activity: Activity,
	"alert-circle": AlertCircle,
	archive: Archive,
	"arrow-up-right": ArrowUpRight,
	award: Award,
	"bar-chart": BarChart2,
	"bar-chart-2": BarChart2,
	"bar-chart-3": BarChart3,
	bell: Bell,
	book: Book,
	"book-open": BookOpen,
	box: Box,
	boxes: Boxes,
	briefcase: Briefcase,
	building: Building,
	"building-2": Building2,
	calculator: Calculator,
	calendar: Calendar,
	"calendar-check": CalendarCheck,
	"check-circle": CheckCircle2,
	"check-circle-2": CheckCircle2,
	"check-square": CheckSquare,
	"chevron-down": ChevronDown,
	"chevron-left": ChevronLeft,
	"chevron-right": ChevronRight,
	"chevrons-up-down": ChevronsUpDown,
	circle: Circle,
	clipboard: Clipboard,
	"clipboard-check": ClipboardCheck,
	"clipboard-list": ClipboardList,
	clock: Clock,
	cloud: Cloud,
	code: Code,
	coins: Coins,
	compass: Compass,
	contact: Contact,
	"credit-card": CreditCard,
	database: Database,
	"dollar-sign": DollarSign,
	download: Download,
	"external-link": ExternalLink,
	factory: Factory,
	file: File,
	"file-check": FileCheck,
	"file-code": FileCode,
	"file-spreadsheet": FileSpreadsheet,
	"file-text": FileText,
	filter: Filter,
	flag: Flag,
	folder: Folder,
	"folder-kanban": FolderKanban,
	"folder-open": FolderOpen,
	gauge: Gauge,
	"git-branch": GitBranch,
	"git-fork": GitFork,
	globe: Globe,
	grid: Grid,
	"grip-vertical": GripVertical,
	"hard-drive": HardDrive,
	headphones: Headphones,
	heart: Heart,
	"help-circle": HelpCircle,
	history: History,
	home: Home,
	"id-card": IdCard,
	inbox: Inbox,
	key: Key,
	"key-round": KeyRound,
	keyboard: Keyboard,
	landmark: Landmark,
	layers: Layers,
	"layout-dashboard": LayoutDashboard,
	"layout-grid": LayoutGrid,
	"life-buoy": LifeBuoy,
	link: Link,
	list: List,
	"list-checks": ListChecks,
	"list-todo": ListTodo,
	lock: Lock,
	"log-out": LogOut,
	mail: Mail,
	map: Map,
	"map-pin": MapPin,
	menu: Menu,
	"message-square": MessageSquare,
	monitor: Monitor,
	moon: Moon,
	"more-horizontal": MoreHorizontal,
	"notebook-pen": NotebookPen,
	package: Package,
	"panel-left": PanelLeft,
	"panel-left-close": PanelLeftClose,
	"panel-left-open": PanelLeftOpen,
	percent: Percent,
	phone: Phone,
	"pie-chart": PieChart,
	plug: Plug,
	plus: Plus,
	printer: Printer,
	receipt: Receipt,
	"refresh-cw": RefreshCw,
	repeat: Repeat,
	rocket: Rocket,
	"rotate-ccw": RotateCcw,
	search: Search,
	send: Send,
	server: Server,
	settings: Settings,
	"settings-2": Settings2,
	"share-2": Share2,
	shield: Shield,
	"shield-check": ShieldCheck,
	"shopping-bag": ShoppingBag,
	"shopping-cart": ShoppingCart,
	"sliders-horizontal": SlidersHorizontal,
	sparkles: Sparkles,
	star: Star,
	"sticky-note": StickyNote,
	store: Store,
	sun: Sun,
	table: Table,
	tag: Tag,
	tags: Tags,
	target: Target,
	terminal: Terminal,
	ticket: Ticket,
	"trending-up": TrendingUp,
	truck: Truck,
	upload: Upload,
	user: User,
	"user-check": UserCheck,
	"user-cog": UserCog,
	"user-plus": UserPlus,
	users: Users,
	wallet: Wallet,
	warehouse: Warehouse,
	workflow: Workflow,
	wrench: Wrench,
	x: X,
	zap: Zap,
};

const props = defineProps({
	name: {
		type: String,
		default: "",
	},
	size: {
		type: Number,
		default: 16,
	},
	strokeWidth: {
		type: Number,
		default: 1.75,
	},
});

const SAFE_ICON_RE = /^[a-z0-9_-]+$/i;

const rawTrimmedName = computed(() => (props.name || "").trim());

const normalizedName = computed(() =>
	rawTrimmedName.value
		.toLowerCase()
		.replace(/^lucide-/, "")
		.replace(/[_\s]+/g, "-")
);

const resolvedComponent = computed(() => {
	if (!normalizedName.value) return null;
	return ICON_MAP[normalizedName.value] || null;
});

const frappeSpriteHref = computed(() => {
	if (resolvedComponent.value || !rawTrimmedName.value) return "";
	if (!SAFE_ICON_RE.test(rawTrimmedName.value)) return "";


	if (typeof document !== "undefined") {
		if (document.getElementById(`icon-${rawTrimmedName.value}`)) {
			return `#icon-${rawTrimmedName.value}`;
		}
		if (document.getElementById(`icon-${normalizedName.value}`)) {
			return `#icon-${normalizedName.value}`;
		}
		if (document.getElementById(`es-line-${normalizedName.value}`)) {
			return `#es-line-${normalizedName.value}`;
		}
	}


	return `#icon-${rawTrimmedName.value}`;
});
</script>
