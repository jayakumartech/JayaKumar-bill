"use client";

import { useState } from "react";
import {
  Activity, ArrowDownLeft, ArrowUpRight, Bell, Boxes, BriefcaseBusiness,
  ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Command, CreditCard,
  FileBarChart, FilePlus2, Home, Languages, LayoutDashboard, Menu, MoreHorizontal,
  Package, Plus, Search, Settings, ShieldCheck, ShoppingBag, ShoppingCart,
  Sparkles, Users, Wallet, X
} from "lucide-react";

const navGroups = [
  { title: "WORKSPACE", items: [
    { label: "Overview", icon: LayoutDashboard, active: true },
    { label: "Billing & invoices", icon: FilePlus2, tag: "New" },
    { label: "Quotations", icon: FileBarChart },
    { label: "Sales", icon: ShoppingBag },
  ]},
  { title: "MANAGE", items: [
    { label: "Products & inventory", icon: Boxes },
    { label: "Purchases", icon: ShoppingCart },
    { label: "Customers", icon: Users },
    { label: "Suppliers", icon: BriefcaseBusiness },
  ]},
  { title: "INSIGHTS", items: [
    { label: "Expenses & accounts", icon: Wallet },
    { label: "Reports & analytics", icon: Activity },
  ]},
];

const transactions = [
  { name: "Walk-in customer", detail: "INV-2026-0048 · Today, 11:42 AM", amount: "₹8,450", status: "Paid", initials: "WC", tone: "blue" },
  { name: "Arun Traders", detail: "INV-2026-0047 · Today, 10:18 AM", amount: "₹12,800", status: "Pending", initials: "AT", tone: "violet" },
  { name: "Meena Stores", detail: "INV-2026-0046 · Yesterday", amount: "₹3,250", status: "Paid", initials: "MS", tone: "amber" },
  { name: "Kumar Agencies", detail: "INV-2026-0045 · Yesterday", amount: "₹6,700", status: "Overdue", initials: "KA", tone: "green" },
];

export default function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState("Overview");
  const [period, setPeriod] = useState("This month");
  const [notice, setNotice] = useState("");
  const [language, setLanguage] = useState("EN");

  const stats = [
    { label: "Total sales", value: "₹2,48,650", change: "+12.8%", positive: true, icon: Wallet, tint: "mint", note: "vs. last month" },
    { label: "Total purchases", value: "₹1,36,200", change: "+8.2%", positive: true, icon: ShoppingCart, tint: "blue", note: "vs. last month" },
    { label: "Receivables", value: "₹42,850", change: "12 invoices", positive: false, icon: ArrowDownLeft, tint: "orange", note: "awaiting payment" },
    { label: "Net profit", value: "₹68,420", change: "+16.4%", positive: true, icon: Activity, tint: "purple", note: "vs. last month" },
  ];

  return (
    <main className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Command size={21} strokeWidth={2.4} /></div>
          <div><strong>JayaKumar<span>Bill</span></strong><small>BUSINESS SUITE</small></div>
          <button className="icon-btn mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={19}/></button>
        </div>
        <button className="workspace-switch" onClick={() => setNotice("Shop switcher will be available after account setup.")}>
          <div className="workspace-avatar">S</div><div className="workspace-copy"><strong>Your business</strong><small>Free workspace</small></div><ChevronDown size={16}/>
        </button>
        <nav className="side-nav">
          {navGroups.map(group => <div className="nav-group" key={group.title}>
            <p className="nav-heading">{group.title}</p>
            {group.items.map(item => <button key={item.label} onClick={() => { setActiveNav(item.label); setNotice(item.label === "Overview" ? "" : item.label + " is planned for an upcoming release."); setMenuOpen(false); }} className={`nav-link ${activeNav === item.label ? "selected" : ""}`}>
              <item.icon size={18}/><span>{item.label}</span>{item.tag && <em>{item.tag}</em>}
            </button>)}
          </div>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="upgrade-card"><div className="upgrade-icon"><Sparkles size={17}/></div><strong>Make business simpler</strong><p>Your business tools, all in one place.</p><button onClick={() => setNotice("Plan options will be introduced in a later release.")}>Explore plans <ArrowUpRight size={14}/></button></div>
          <button className="nav-link" onClick={() => setNotice("Settings will be available after account setup.")}><Settings size={18}/><span>Settings</span></button>
          <button className="nav-link" onClick={() => setNotice("Help centre is coming soon.")}><CircleHelp size={18}/><span>Help & support</span></button>
          <div className="profile-row"><div className="profile-avatar">JK</div><div className="profile-copy"><strong>Business owner</strong><small>Admin account preview</small></div><MoreHorizontal size={19}/></div>
        </div>
      </aside>

      {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-btn mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={21}/></button><span className="breadcrumb">Workspace</span><ChevronRight size={15}/><strong>{activeNav}</strong></div>
          <div className="topbar-actions"><button className="search-trigger" onClick={() => setNotice("Search will be enabled as modules are connected.")}><Search size={17}/><span>Search anything</span><kbd>⌘ K</kbd></button><button className="icon-btn language-btn" onClick={() => setLanguage(language === "EN" ? "தமிழ்" : "EN")}><Languages size={18}/><span>{language}</span></button><button className="icon-btn notification-btn" onClick={() => setNotice("You're all caught up. Notifications will appear here.")} aria-label="Notifications"><Bell size={19}/><i/></button><div className="top-avatar">JK</div></div>
        </header>

        <div className="page-content">
          <div className="welcome-row"><div><div className="eyebrow"><span className="live-dot"/> YOUR BUSINESS AT A GLANCE</div><h1>Good morning <span>👋</span></h1><p>Here’s what’s happening with your business today.</p></div><button className="primary-btn" onClick={() => setNotice("Invoice creation will be enabled in the Billing release.")}><Plus size={18}/> Create invoice</button></div>
          {notice && <div className="notice"><ShieldCheck size={17}/><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={16}/></button></div>}
          <div className="section-toolbar"><div><h2>Business overview</h2><p>Track your business performance in one place.</p></div><button className="period-select" onClick={() => setPeriod(period === "This month" ? "Last month" : "This month")}>{period}<ChevronDown size={15}/></button></div>
          <div className="stats-grid">{stats.map((stat) => <article className="stat-card" key={stat.label}><div className="stat-top"><span>{stat.label}</span><div className={`stat-icon ${stat.tint}`}><stat.icon size={18}/></div></div><div className="stat-value">{stat.value}</div><div className="stat-foot"><span className={stat.positive ? "positive" : "neutral"}>{stat.change}</span><span>{stat.note}</span></div></article>)}</div>

          <div className="content-grid">
            <section className="panel sales-panel"><div className="panel-heading"><div><h3>Sales performance</h3><p>Your revenue overview</p></div><button className="more-btn" onClick={() => setNotice("Detailed sales analytics will be available in Reports.")}><MoreHorizontal size={20}/></button></div><div className="chart-summary"><strong>₹2,48,650</strong><span className="trend"><ArrowUpRight size={14}/> 12.8%</span><small>compared to previous period</small></div><div className="chart-area"><div className="chart-y"><span>₹60k</span><span>₹40k</span><span>₹20k</span><span>₹0</span></div><div className="chart-plot"><div className="chart-grid"><i/><i/><i/><i/></div><svg viewBox="0 0 600 180" preserveAspectRatio="none" role="img" aria-label="Illustrative sales trend chart"><defs><linearGradient id="areaFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#17a987" stopOpacity=".22"/><stop offset="100%" stopColor="#17a987" stopOpacity="0"/></linearGradient></defs><path d="M0 135 C35 128 48 100 82 112 S130 130 164 91 S215 105 246 78 S300 96 328 65 S380 88 410 52 S465 72 492 43 S550 55 600 18 L600 180 L0 180Z" fill="url(#areaFill)"/><path d="M0 135 C35 128 48 100 82 112 S130 130 164 91 S215 105 246 78 S300 96 328 65 S380 88 410 52 S465 72 492 43 S550 55 600 18" fill="none" stroke="#17a987" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round"/></svg><div className="chart-x"><span>1</span><span>5</span><span>10</span><span>15</span><span>20</span><span>25</span><span>30</span></div></div></div><div className="chart-legend"><span><i/> This month</span><span><i/> Previous month</span></div></section>

            <section className="panel quick-panel"><div className="panel-heading"><div><h3>Quick actions</h3><p>Get things done faster</p></div></div><div className="quick-grid"><button onClick={() => setNotice("Invoice creation is coming in the Billing release.")}><div className="quick-icon mint"><FilePlus2 size={20}/></div><strong>New invoice</strong><small>Create a bill</small></button><button onClick={() => setNotice("Product management is coming in the Inventory release.")}><div className="quick-icon blue"><Package size={20}/></div><strong>Add product</strong><small>Update your stock</small></button><button onClick={() => setNotice("Customer management is coming in a later release.")}><div className="quick-icon purple"><Users size={20}/></div><strong>Add customer</strong><small>Grow your network</small></button><button onClick={() => setNotice("Purchase entry is coming in a later release.")}><div className="quick-icon orange"><ShoppingCart size={20}/></div><strong>New purchase</strong><small>Record purchases</small></button></div></section>
          </div>

          <section className="panel transactions-panel"><div className="panel-heading"><div><h3>Recent transactions</h3><p>A quick look at your latest activity</p></div><button className="text-btn" onClick={() => setNotice("All transactions will be available in the Sales module.")}>View all <ArrowUpRight size={15}/></button></div><div className="transaction-table"><div className="table-head"><span>CUSTOMER</span><span>AMOUNT</span><span>STATUS</span><span>ACTION</span></div>{transactions.map((tx) => <div className="transaction-row" key={tx.name}><div className="customer-cell"><div className={`customer-avatar ${tx.tone}`}>{tx.initials}</div><div><strong>{tx.name}</strong><small>{tx.detail}</small></div></div><strong className="amount-cell">{tx.amount}</strong><span><i className={`status-dot ${tx.status.toLowerCase()}`}/><span className={`status-text ${tx.status.toLowerCase()}`}>{tx.status}</span></span><button className="row-more" onClick={() => setNotice("Transaction details will be available when billing is connected.")} aria-label={`More about ${tx.name}`}><MoreHorizontal size={19}/></button></div>)}</div><div className="table-footer"><span>Showing sample dashboard entries</span><div><button disabled aria-label="Previous page"><ChevronLeft size={16}/></button><button className="page-number">1</button><button disabled aria-label="Next page"><ChevronRight size={16}/></button></div></div></section>
          <footer className="footer"><span>© 2026 JayaKumar Bill</span><span>Built for businesses that want to grow.</span><span>Version 0.1 · Preview</span></footer>
        </div>
      </section>
    </main>
  );
}
