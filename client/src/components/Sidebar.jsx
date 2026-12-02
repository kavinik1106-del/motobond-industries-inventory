import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';

export default function Sidebar({ open, onClose, collapsed = false, onToggle, brand, items, footer }) {
  return (
    <>
      {open && <button type="button" className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" onClick={onClose} aria-label="Close navigation overlay" />}
      <aside data-collapsed={collapsed} className={`portal-sidebar fixed inset-y-0 left-0 z-50 flex w-64 transform flex-col border-r border-white/5 bg-[#111d2b] text-white transition-all duration-200 lg:static lg:z-30 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className={`flex h-16 items-center border-b border-white/10 ${collapsed ? 'justify-center px-2 lg:justify-between lg:px-3' : 'justify-between px-5'}`}>
          <div className={collapsed ? 'lg:hidden' : 'min-w-0 flex-1'}>{brand}</div>
          {collapsed && <div className="hidden h-9 w-9 place-items-center rounded-xl bg-brand text-xs font-black tracking-wide lg:grid" aria-label="Motobond Industries">MB</div>}
          <button type="button" onClick={onToggle} className="hidden rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white lg:inline-flex" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close navigation">
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className={`flex-1 space-y-1 py-5 ${collapsed ? 'px-2 lg:px-3' : 'px-3'}`}>
          {items}
        </nav>
        {footer && <div className={`border-t border-white/10 ${collapsed ? 'p-2 lg:p-3' : 'p-4'}`}>{footer}</div>}
      </aside>
    </>
  );
}
