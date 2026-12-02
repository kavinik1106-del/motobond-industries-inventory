import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, PanelLeftClose, PanelLeftOpen, Search, UserRound } from 'lucide-react';
import RealtimeStatus from './RealtimeStatus';

export default function Navbar({ title, searchPath, onMenuClick, onToggleSidebar, collapsed = false, actions, className = '' }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const performSearch = () => {
    const term = search.trim();
    if (!term) return;
    navigate(`${searchPath}/inventory?search=${encodeURIComponent(term)}`);
    setSearchOpen(false);
  };
  const submitSearch = (event) => {
    event.preventDefault();
    performSearch();
  };

  return (
    <header className={`sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur md:px-6 ${className}`}>
      <div className="flex items-center gap-3">
        <button type="button" onClick={onMenuClick} className="rounded-lg p-2 text-ink hover:bg-slate-100 lg:hidden" aria-label="Open navigation">
          <Menu className="h-5 w-5" />
        </button>
        <button type="button" onClick={onToggleSidebar} className="hidden rounded-lg p-2 text-steel transition hover:bg-slate-100 hover:text-ink lg:inline-flex" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <span className="font-bold text-ink">{title}</span>
      </div>
      <div className="flex items-center gap-3">
        <form
          onSubmit={submitSearch}
          className={`${searchOpen ? 'absolute left-4 right-4 top-[calc(100%+0.5rem)] z-40 flex rounded-xl border border-line bg-white p-2 shadow-card lg:static lg:mx-3 lg:w-72 lg:border-0 lg:p-0 lg:shadow-none' : 'hidden lg:flex lg:w-72'}`}
          role="search"
        >
          <label className="sr-only" htmlFor="global-inventory-search">Search inventory</label>
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-steel" />
            <input id="global-inventory-search" className="field h-10 py-2 pl-9 pr-10" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                performSearch();
              }
            }} placeholder="Search inventory..." maxLength={120} />
            <button type="button" onClick={performSearch} className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-lg text-steel transition hover:bg-blue-50 hover:text-brand" aria-label="Search inventory">
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
        <button type="button" onClick={() => setSearchOpen((value) => !value)} className="rounded-lg p-2 text-steel transition hover:bg-slate-100 hover:text-ink lg:hidden" aria-label={searchOpen ? 'Close global search' : 'Open global search'} aria-expanded={searchOpen}>
          <Search className="h-5 w-5" />
        </button>
        <RealtimeStatus />
        {actions}
        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => setWorkspaceOpen((value) => !value)}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-left transition hover:bg-slate-50"
            aria-expanded={workspaceOpen}
            aria-haspopup="menu"
          >
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-steel"><UserRound className="h-4 w-4" /></span>
            <span className="hidden text-xs font-semibold text-ink md:block">Workspace</span>
            <ChevronDown className="h-3.5 w-3.5 text-steel" />
          </button>
          {workspaceOpen && (
            <div className="absolute right-0 top-12 z-50 w-48 rounded-xl border border-line bg-white p-1.5 shadow-xl" role="menu" aria-label="Workspace navigation">
              <p className="px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider text-steel">Switch workspace</p>
              <Link to="/admin" onClick={() => setWorkspaceOpen(false)} role="menuitem" className="block rounded-lg px-2.5 py-2 text-sm font-medium text-ink transition hover:bg-slate-50">Administration</Link>
              <Link to="/employee" onClick={() => setWorkspaceOpen(false)} role="menuitem" className="block rounded-lg px-2.5 py-2 text-sm font-medium text-ink transition hover:bg-slate-50">Inventory operations</Link>
              <div className="my-1 border-t border-line" />
              <Link to="/" onClick={() => setWorkspaceOpen(false)} role="menuitem" className="block rounded-lg px-2.5 py-2 text-sm font-medium text-steel transition hover:bg-slate-50 hover:text-ink">Public website</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
