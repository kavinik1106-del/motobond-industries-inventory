import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Boxes, ClipboardList, IndianRupee, Package, PackagePlus, Ruler, Scissors } from 'lucide-react';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import SearchBar from '../../components/SearchBar';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import { Skeleton, SkeletonCard } from '../../components/Skeleton';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { dashboardService } from '../../services/dashboardService';
import { inventoryService } from '../../services/inventoryService';

const stockTone = { HEALTHY: 'green', LOW: 'amber', CRITICAL: 'red' };

export default function EmployeeDashboard() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const { data, isLoading: loading, error, refetch } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: async ({ signal }) => (await dashboardService.summary({ signal })).data.data
  });
  const inventoryQuery = useQuery({
    queryKey: ['employee-dashboard-inventory', debouncedSearch],
    queryFn: async ({ signal }) => (await inventoryService.list({
      page: 1,
      limit: 6,
      search: debouncedSearch
    }, { signal })).data
  });

  if (loading) {
    return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <SkeletonCard key={item} />)}</div>;
  }
  if (error) return <ErrorState message={error.message} onRetry={refetch} />;

  const cards = [
    { label: 'Active products', value: data.activeProductCount, icon: Package, tone: 'text-blue-700 bg-blue-50' },
    { label: 'Available rolls', value: data.availableRollCount, icon: Boxes, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Available metres', value: `${Number(data.availableMetres || 0).toLocaleString()} m`, icon: Ruler, tone: 'text-blue-700 bg-blue-50' },
    { label: 'Inventory value', value: `₹${Number(data.inventoryValue || 0).toLocaleString()}`, icon: IndianRupee, tone: 'text-slate-700 bg-slate-100' }
  ];
  const products = inventoryQuery.data?.data || [];
  const actions = [
    { to: '/employee/inventory', title: 'Find a product', detail: 'Search stock and inspect roll details', icon: Boxes },
    { to: '/employee/receive', title: 'Receive stock', detail: 'Record supplier deliveries', icon: PackagePlus },
    { to: '/employee/receive', state: { operation: 'cut' }, title: 'Issue material', detail: 'Record a cut and retain the roll balance', icon: Scissors },
    { to: '/employee/history', title: 'Transaction history', detail: 'Review receipts, cuts and adjustments', icon: ClipboardList }
  ];

  return (
    <>
      <Helmet><title>Employee Dashboard | Motobond Industries</title></Helmet>
      <div className="mb-6">
        <p className="eyebrow">Inventory workspace</p>
        <h1 className="page-title mt-2">Good work starts with a clear stock picture.</h1>
        <p className="muted mt-2">Search products, check physical rolls and record material movements for Motobond Industries.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-semibold text-steel">{label}</p>
              <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></div>
            </div>
            <p className="mt-4 text-2xl font-black tracking-tight text-ink">{typeof value === 'number' ? value.toLocaleString() : value}</p>
          </Card>
        ))}
      </div>

      <section className="mt-6" aria-labelledby="employee-actions-title">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div><p className="eyebrow">Daily operations</p><h2 id="employee-actions-title" className="mt-1 text-lg font-bold text-ink">Quick actions</h2></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {actions.map(({ to, state, title, detail, icon: Icon }) => (
            <Link key={title} to={to} state={state} className="group rounded-2xl border border-line bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-brand"><Icon className="h-5 w-5" /></span>
                <ArrowRight className="h-4 w-4 text-steel transition group-hover:translate-x-1 group-hover:text-brand" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-ink">{title}</h3>
              <p className="mt-1 text-xs leading-5 text-steel">{detail}</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_.75fr]">
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <p className="eyebrow">Live inventory</p>
            <div className="mt-1 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div><h2 className="text-lg font-bold text-ink">Find available products</h2><p className="mt-1 text-xs text-steel">Stock figures and availability come from the inventory API.</p></div>
              <Link to="/employee/inventory" className="inline-flex items-center gap-1 text-sm font-bold text-brand hover:underline">Open inventory <ArrowRight className="h-4 w-4" /></Link>
            </div>
            <div className="mt-4"><SearchBar value={search} onChange={setSearch} placeholder="Search product name or SKU" /></div>
          </div>
          {inventoryQuery.isLoading ? (
            <div className="space-y-3 p-5">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-16 w-full" />)}</div>
          ) : inventoryQuery.error ? (
            <div className="p-5"><ErrorState message={inventoryQuery.error.message} onRetry={inventoryQuery.refetch} /></div>
          ) : products.length ? (
            <div className="divide-y divide-line">
              {products.map((product) => (
                <Link key={product._id} to="/employee/inventory" state={{ productId: product._id }} className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{product.name}</p>
                    <p className="mt-1 truncate text-xs text-steel">{product.sku} · {product.category}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="text-right">
                      <p className="text-sm font-bold text-ink">{Number(product.availableMetres).toLocaleString()} m</p>
                      <p className="text-xs text-steel">{product.availableRollCount} available rolls</p>
                    </div>
                    <Badge tone={stockTone[product.stockStatus] || 'slate'}>{product.stockStatus === 'CRITICAL' ? 'Critical' : product.stockStatus === 'LOW' ? 'Low stock' : 'Healthy'}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="p-5"><EmptyState title="No products match that search" description="Try a different product name or SKU." /></div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <p className="eyebrow">Recent activity</p>
            <div className="mt-1 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-ink">Stock movements</h2>
              <Link to="/employee/history" className="text-sm font-bold text-brand hover:underline">View all</Link>
            </div>
          </div>
          {data.recentMovements?.length ? (
            <ol className="divide-y divide-line">
              {data.recentMovements.slice(0, 6).map((item) => (
                <li key={item._id} className="flex items-start justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{item.product?.name || 'Unknown product'}</p>
                    <p className="mt-1 truncate text-xs text-steel">{item.roll?.rollId || 'Unknown roll'} · {new Date(item.createdAt).toLocaleString()}</p>
                    <p className="mt-1 text-xs font-semibold text-steel">{Math.abs(Number(item.lengthChanged || 0)).toLocaleString()} m</p>
                  </div>
                  <Badge tone={item.type === 'CUT' ? 'amber' : item.type === 'DAMAGE' ? 'red' : item.type === 'RECEIPT' ? 'green' : 'blue'}>{item.type}</Badge>
                </li>
              ))}
            </ol>
          ) : <div className="p-8 text-sm text-steel">No stock movements recorded.</div>}
          <div className="border-t border-line bg-surface px-5 py-4 text-xs leading-5 text-steel">
            When tape is issued, the unused length remains on its original roll record for the next job.
          </div>
        </Card>
      </div>
    </>
  );
}
