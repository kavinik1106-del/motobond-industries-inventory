import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Boxes, ChevronRight, ClipboardList, Home, PackagePlus, ReceiptText, Settings, TriangleAlert } from 'lucide-react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { dashboardService } from '../services/dashboardService';
import { enquiryService } from '../services/enquiryService';

export default function PortalLayout({ variant = 'employee' }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const isAdmin = variant === 'admin';
  const base = isAdmin ? '/admin' : '/employee';
  const { data: dashboardSummary } = useQuery({
    queryKey: ['dashboard', 'navigation-summary'],
    queryFn: async ({ signal }) => (await dashboardService.summary({ signal })).data.data,
    enabled: isAdmin
  });
  const lowStockCount = dashboardSummary?.lowStockCount;
  const { data: enquiryStats } = useQuery({
    queryKey: ['enquiry-stats'],
    queryFn: async ({ signal }) => (await enquiryService.getStats({ signal })).data.data,
    enabled: isAdmin && Boolean(enquiryService.getAdminKey())
  });
  const newEnquiryCount = isAdmin && enquiryService.getAdminKey() ? enquiryStats?.new || 0 : 0;

  const items = [
    { to: base, label: 'Dashboard', icon: Home, end: true },
    { to: `${base}/inventory`, label: 'Inventory', icon: Boxes },
    { to: `${base}/receive`, label: 'Receive Stock', icon: PackagePlus },
    { to: `${base}/history`, label: 'Stock History', icon: ReceiptText },
    ...(isAdmin ? [
      { to: `${base}/low-stock`, label: 'Low-stock Alerts', icon: TriangleAlert },
      { to: `${base}/enquiries`, label: 'Enquiries', icon: ClipboardList },
      { to: `${base}/settings`, label: 'Products & Vendors', icon: Settings }
    ] : [])
  ];
  const currentItem = items.find(({ to, end }) => (
    end ? location.pathname === to : location.pathname === to || location.pathname.startsWith(`${to}/`)
  )) || items[0];

  return (
    <div className="min-h-screen bg-surface lg:flex">
      <Sidebar
        open={open}
        onClose={() => setOpen(false)}
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        brand={
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand text-xs font-black tracking-wide">MB</span>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight">Motobond Industries</div>
              <div className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-400">
                {isAdmin ? 'Administration' : 'Inventory operations'}
              </div>
            </div>
          </div>
        }
        items={items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setOpen(false)}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              collapsed ? 'lg:justify-center lg:px-2' : ''} ${
                isActive ? 'bg-brand text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span className={collapsed ? 'hidden lg:inline-flex' : 'flex-1'}>{label}</span>
            {isAdmin && label === 'Low-stock Alerts' && lowStockCount > 0 && (
            <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white ${collapsed ? 'lg:absolute lg:-right-1 lg:-top-1' : ''}`}>{lowStockCount}</span>
            )}
            {isAdmin && label === 'Enquiries' && newEnquiryCount > 0 && (
            <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-blue-200 px-1 text-[10px] font-black text-ink ${collapsed ? 'lg:absolute lg:-right-1 lg:-top-1' : ''}`}>{newEnquiryCount}</span>
            )}
          </NavLink>
        ))}
        footer={
          <NavLink to="/" title="Return to website" className={`block truncate text-xs font-bold text-slate-300 hover:text-white ${collapsed ? 'lg:text-center' : ''}`}>
            <span className={collapsed ? 'lg:hidden' : ''}>Return to website</span>
            {collapsed && <span className="hidden lg:inline">MB</span>}
          </NavLink>
        }
      />
      <div className="min-w-0 flex-1">
        <Navbar
          title={isAdmin ? 'Administration' : 'Inventory Operations'}
          searchPath={base}
          onMenuClick={() => setOpen(true)}
          onToggleSidebar={() => setCollapsed((value) => !value)}
          collapsed={collapsed}
        />
        <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-[1600px] px-4 py-6 md:px-6 xl:px-8">
          <nav aria-label="Breadcrumb" className="mb-6 flex min-w-0 items-center gap-2 text-xs font-medium text-steel">
            <Link to={base} className="shrink-0 transition hover:text-brand">{isAdmin ? 'Administration' : 'Inventory operations'}</Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span aria-current="page" className="truncate font-semibold text-ink">{currentItem.label}</span>
          </nav>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
