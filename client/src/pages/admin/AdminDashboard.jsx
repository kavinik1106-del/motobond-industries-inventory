import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Boxes, Building2, ClipboardList, IndianRupee, Package, TriangleAlert } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Input from '../../components/Input';
import ErrorState from '../../components/ErrorState';
import { SkeletonCard } from '../../components/Skeleton';
import { dashboardService } from '../../services/dashboardService';
import { enquiryService } from '../../services/enquiryService';

const enquiryStatusTone = {
  NEW: 'blue',
  UNDER_REVIEW: 'amber',
  RESPONDED: 'green',
  CLOSED: 'slate'
};

const tooltipStyle = {
  borderRadius: 10,
  border: '1px solid #E1E7EF',
  boxShadow: '0 12px 28px rgba(16, 28, 44, 0.12)',
  fontSize: 12
};

const getDefaultDateRange = () => {
  const today = new Date();
  const firstMonth = new Date(today.getFullYear(), today.getMonth() - 11, 1);
  const toDateInput = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return {
    from: toDateInput(firstMonth),
    to: toDateInput(today)
  };
};

export default function AdminDashboard() {
  const queryClient = useQueryClient();
  const [hasEnquiryAccess, setHasEnquiryAccess] = useState(() => Boolean(enquiryService.getAdminKey()));
  const [enquiryAccessMessage, setEnquiryAccessMessage] = useState('');
  const [dateRange, setDateRange] = useState(getDefaultDateRange);
  const [appliedDateRange, setAppliedDateRange] = useState(getDefaultDateRange);
  const invalidDateRange = Boolean(dateRange.from && dateRange.to && dateRange.from > dateRange.to);
  const { data, isLoading: loading, error, refetch } = useQuery({
    queryKey: ['dashboard', 'admin', 'enterprise-overview-v2', appliedDateRange],
    queryFn: async ({ signal }) => {
      const [summaryResponse, categoryResponse, movementResponse, lowStockResponse, vendorResponse] = await Promise.all([
        dashboardService.summary({ signal }),
        dashboardService.categories({ signal }),
        dashboardService.movements(appliedDateRange, { signal }),
        dashboardService.lowStock({ limit: 100 }, { signal }),
        dashboardService.vendors({ signal })
      ]);
      const summary = summaryResponse.data.data;
      if (!Array.isArray(summary.recentMovements)) {
        throw new Error('Dashboard data was incomplete. Please retry the request.');
      }
      const monthly = new Map();
      movementResponse.data.data.forEach((item) => {
        const month = item._id.date.slice(0, 7);
        if (!monthly.has(month)) {
          monthly.set(month, {
            month,
            label: new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
            RECEIPT: 0,
            CUT: 0
          });
        }
        monthly.get(month)[item._id.type] += item.metres;
      });
      return {
        summary,
        categories: categoryResponse.data.data,
        movements: [...monthly.values()],
        lowStock: lowStockResponse.data.data,
        vendors: vendorResponse.data.data
      };
    }
  });

  const enquiriesQuery = useQuery({
    queryKey: ['dashboard', 'admin-enquiries'],
    enabled: hasEnquiryAccess,
    retry: (failureCount, queryError) => queryError.status !== 401 && failureCount < 3,
    queryFn: async ({ signal }) => {
      const [statsResponse, enquiriesResponse] = await Promise.all([
        enquiryService.getStats({ signal }),
        enquiryService.list({ page: 1, limit: 5, sort: 'newest' }, { signal })
      ]);
      const stats = statsResponse.data.data;
      const enquiries = enquiriesResponse.data.data;
      if (!stats || typeof stats.total !== 'number' || !Array.isArray(enquiries)) {
        throw new Error('Enquiry data was incomplete. Please retry the request.');
      }
      return {
        stats,
        enquiries
      };
    }
  });

  useEffect(() => {
    if (enquiriesQuery.error?.status !== 401) return;
    enquiryService.clearAdminKey();
    setHasEnquiryAccess(false);
    setEnquiryAccessMessage('Admin access was not accepted. Unlock enquiries again to view customer enquiry data.');
    queryClient.removeQueries({ queryKey: ['dashboard', 'admin-enquiries'] });
    queryClient.removeQueries({ queryKey: ['enquiries'] });
    queryClient.removeQueries({ queryKey: ['enquiry-stats'] });
  }, [enquiriesQuery.error, queryClient]);

  if (loading || (!data && !error)) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4].map((item) => <SkeletonCard key={item} />)}</div>;
  if (error || !data) return <ErrorState message={error?.message || 'Dashboard data is currently unavailable.'} onRetry={refetch} />;

  const { summary, categories, movements, lowStock, vendors } = data;
  const enquiryStats = hasEnquiryAccess ? enquiriesQuery.data?.stats : undefined;
  const enquiries = hasEnquiryAccess ? enquiriesQuery.data?.enquiries || [] : [];

  const cards = [
    { label: 'Total products', value: summary.totalProductCount, detail: `${summary.activeProductCount} active`, icon: Package, tone: 'text-blue-700 bg-blue-50' },
    { label: 'Available rolls', value: summary.availableRollCount, detail: 'Ready for issue', icon: Boxes, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Available stock', value: `${Number(summary.availableMetres).toLocaleString()} m`, detail: 'Across active rolls', icon: BarChart3, tone: 'text-blue-700 bg-blue-50' },
    { label: 'Low-stock products', value: summary.lowStockCount, detail: 'Below minimum level', icon: TriangleAlert, tone: summary.lowStockCount ? 'text-amber-700 bg-amber-50' : 'text-emerald-700 bg-emerald-50' },
    { label: 'Total vendors', value: summary.totalVendorCount, detail: 'Registered suppliers', icon: Building2, tone: 'text-indigo-700 bg-indigo-50' },
    {
      label: 'Customer enquiries',
      value: enquiryStats?.total ?? (enquiriesQuery.error ? 'Unavailable' : 'Locked'),
      detail: enquiryStats
        ? `${enquiryStats.new} awaiting review`
        : enquiryAccessMessage || enquiriesQuery.error?.message || 'Open Enquiries to unlock customer enquiry data',
      icon: ClipboardList,
      tone: 'text-blue-700 bg-blue-50'
    },
    { label: 'Inventory value', value: `₹${Number(summary.inventoryValue).toLocaleString()}`, detail: 'Remaining stock value', icon: IndianRupee, tone: 'text-slate-700 bg-slate-100' }
  ];

  const activity = [
    ...summary.recentMovements.map((item) => ({
      id: `movement-${item._id}`,
      createdAt: item.createdAt,
      title: `${item.type === 'RECEIPT' ? 'Stock received' : item.type === 'CUT' ? 'Material issued' : `${item.type} recorded`} · ${item.product?.name || 'Unknown product'}`,
      detail: `${Math.abs(Number(item.lengthChanged || 0)).toLocaleString()} m · ${item.roll?.rollId || 'No roll reference'}`,
      tone: item.type === 'RECEIPT' ? 'bg-emerald-500' : item.type === 'CUT' ? 'bg-blue-600' : 'bg-amber-500'
    })),
    ...enquiries.map((item) => ({
      id: `enquiry-${item._id}`,
      createdAt: item.createdAt,
      title: `Customer enquiry · ${item.companyName || item.customerName}`,
      detail: `${item.enquiryNumber} · ${item.product?.name || 'Product enquiry'} · ${(item.status || 'NEW').replace('_', ' ')}`,
      tone: 'bg-indigo-500'
    }))
  ].sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt)).slice(0, 8);

  return (
    <>
      <Helmet><title>Admin Dashboard | Motobond Industries</title></Helmet>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Operations overview</p>
          <h1 className="page-title mt-2">Admin Dashboard</h1>
          <p className="muted mt-1">Live inventory, purchasing and customer activity for Motobond Industries.</p>
        </div>
        {summary.lowStockCount > 0 && <Badge tone="red" className="px-3 py-2"><TriangleAlert className="mr-1.5 h-4 w-4" />{summary.lowStockCount} low-stock alerts</Badge>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, detail, icon: Icon, tone }) => (
          <Card key={label} className="relative overflow-hidden p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-semibold text-steel">{label}</p>
              <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></div>
            </div>
            <p className="mt-3 text-2xl font-black tracking-tight text-ink">{typeof value === 'number' ? value.toLocaleString() : value}</p>
            <p className="mt-1 text-xs text-steel">{detail}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="font-bold text-ink">Stock distribution by category</h2><p className="mt-1 text-xs text-steel">Available metres across active product lines</p></div>
            <Badge tone="blue">{categories.length} categories</Badge>
          </div>
          <div className="mt-5 h-72">
            {categories.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categories} margin={{ top: 8, right: 8, bottom: 60, left: 14 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" interval={0} angle={-35} textAnchor="end" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} label={{ value: 'Metres', angle: -90, position: 'insideLeft', fontSize: 11, fill: '#5D6A7B' }} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${Number(value).toLocaleString()} m`, 'Available stock']} />
                  <Bar dataKey="metres" name="Available metres" fill="#2457A7" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="grid h-full place-items-center text-sm text-steel">No category stock data.</div>}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><h2 className="font-bold text-ink">Purchases and material consumption</h2><p className="mt-1 text-xs text-steel">Monthly metres recorded through stock transactions</p></div>
            <div className="grid gap-2 sm:grid-cols-[150px_150px_auto]">
              <Input id="movement-from" label="From" type="date" value={dateRange.from} onChange={(event) => setDateRange((current) => ({ ...current, from: event.target.value }))} />
              <Input id="movement-to" label="To" type="date" value={dateRange.to} onChange={(event) => setDateRange((current) => ({ ...current, to: event.target.value }))} />
              <Button className="self-end" size="sm" disabled={invalidDateRange} onClick={() => setAppliedDateRange(dateRange)}>Apply</Button>
            </div>
          </div>
          {invalidDateRange && <p className="mt-2 text-xs font-semibold text-red-700">The start date must be on or before the end date.</p>}
          <div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold text-steel" aria-label="Chart legend">
            <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-brand" />Purchases (m)</span>
            <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />Material issued (m)</span>
          </div>
          <div className="mt-5 h-72">
            {movements.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={movements} margin={{ top: 8, right: 8, bottom: 20, left: 14 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} label={{ value: 'Metres', angle: -90, position: 'insideLeft', fontSize: 11, fill: '#5D6A7B' }} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${Number(value).toLocaleString()} m`]} />
                  <Bar dataKey="RECEIPT" name="Purchases (m)" fill="#2457A7" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="CUT" name="Material issued (m)" fill="#F59E0B" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="grid h-full place-items-center text-sm text-steel">No movement data for the selected period.</div>}
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="font-bold text-ink">Vendor purchasing overview</h2><p className="mt-1 text-xs text-steel">Recorded purchase value and stock volumes by supplier</p></div>
          <Badge tone="slate">Top {vendors.length} of {summary.totalVendorCount} vendors</Badge>
        </div>
        {vendors.length ? (
          <div className="mt-4 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vendors} layout="vertical" margin={{ top: 8, right: 24, bottom: 18, left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(value) => `₹${Number(value).toLocaleString()}`} label={{ value: 'Recorded purchase value (₹)', position: 'insideBottom', offset: -12, fontSize: 11, fill: '#5D6A7B' }} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [name === 'Purchase value' ? `₹${Number(value).toLocaleString()}` : value, name]} />
                <Bar dataKey="purchaseValue" name="Purchase value" fill="#2457A7" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <div className="grid min-h-32 place-items-center text-sm text-steel">No vendor purchases have been recorded.</div>}
        {vendors.length > 0 && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
            {vendors.slice(0, 5).map((vendor) => (
              <div key={vendor.vendorId} className="rounded-lg border border-line p-3 text-xs">
                <p className="font-bold text-ink">{vendor.name}</p>
                <p className="mt-1 text-steel">{vendor.purchaseCount} purchases · {vendor.rollCount} rolls</p>
                <p className="mt-1 font-semibold text-steel">{Number(vendor.totalMetres).toLocaleString()} m purchased</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div><h2 className="font-bold text-ink">Recent customer enquiries</h2><p className="mt-1 text-xs text-steel">Latest requests from the Motobond Industries website</p></div>
            <Link to="/admin/enquiries" className="text-sm font-bold text-brand hover:underline">View all</Link>
          </div>
          {enquiries.length ? (
            <div className="divide-y divide-line">
              {enquiries.map((item) => (
                <Link key={item._id} to="/admin/enquiries" className="flex items-start justify-between gap-4 px-5 py-4 transition hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{item.companyName || item.customerName}</p>
                    <p className="mt-1 truncate text-xs text-steel">{item.enquiryNumber} · {item.product?.name || 'Product enquiry'}</p>
                    <time className="mt-1 block text-xs text-steel">{new Date(item.createdAt).toLocaleString()}</time>
                  </div>
                  <Badge tone={enquiryStatusTone[item.status] || 'slate'}>{(item.status || 'NEW').replace('_', ' ')}</Badge>
                </Link>
              ))}
            </div>
          ) : <div className="p-8 text-sm text-steel">No customer enquiries have been received.</div>}
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div><h2 className="font-bold text-ink">Activity timeline</h2><p className="mt-1 text-xs text-steel">Recent stock and customer events</p></div>
            <Link to="/admin/history" className="text-sm font-bold text-brand hover:underline">Stock history</Link>
          </div>
          {activity.length ? (
            <ol className="mt-5 space-y-4">
              {activity.map((item) => (
                <li key={item.id} className="relative flex gap-3">
                  <span className="relative mt-1 flex h-4 w-4 shrink-0 items-center justify-center">
                    <span className={`h-2.5 w-2.5 rounded-full ${item.tone}`} />
                  </span>
                  <div className="min-w-0 flex-1 border-b border-line pb-4 last:border-0 last:pb-0">
                    <p className="text-sm font-semibold text-ink">{item.title}</p>
                    <p className="mt-1 text-xs text-steel">{item.detail}</p>
                    <time className="mt-1 block text-[11px] text-steel">{new Date(item.createdAt).toLocaleString()}</time>
                  </div>
                </li>
              ))}
            </ol>
          ) : <div className="grid min-h-32 place-items-center text-sm text-steel">No activity is available yet.</div>}
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div><h2 className="font-bold text-ink">Recent inventory movements</h2><p className="mt-1 text-xs text-steel">Auditable receipts, cuts and stock adjustments</p></div>
          <Link to="/admin/history" className="text-sm font-bold text-brand hover:underline">View history</Link>
        </div>
        {summary.recentMovements.length ? (
          <>
            <div className="space-y-3 p-4 md:hidden">
              {summary.recentMovements.map((item) => (
                <article key={item._id} className="rounded-xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="font-bold text-ink">{item.product?.name || 'Unknown product'}</p><p className="mt-1 text-xs text-steel">{item.product?.sku} · {item.roll?.rollId || 'Unknown roll'}</p></div>
                    <Badge tone={item.type === 'RECEIPT' ? 'green' : item.type === 'CUT' ? 'amber' : item.type === 'DAMAGE' ? 'red' : 'blue'}>{item.type}</Badge>
                  </div>
                  <p className="mt-3 text-sm font-bold">{item.lengthChanged > 0 ? '+' : ''}{item.lengthChanged} m · {item.vendor?.name || 'No vendor'}</p>
                  <time className="mt-1 block text-xs text-steel">{new Date(item.createdAt).toLocaleString()}</time>
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="data-table min-w-[820px]">
                <thead className="bg-slate-50 text-xs uppercase text-steel"><tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Product</th><th className="px-5 py-3">Roll</th><th className="px-5 py-3">Movement</th><th className="px-5 py-3">Quantity</th><th className="px-5 py-3">Vendor</th></tr></thead>
                <tbody>
                  {summary.recentMovements.map((item) => (
                    <tr key={item._id} className="border-t border-line text-sm">
                      <td className="px-5 py-3">{new Date(item.createdAt).toLocaleString()}</td>
                      <td className="px-5 py-3"><p className="font-bold">{item.product?.name || 'Unknown product'}</p><p className="text-xs text-steel">{item.product?.sku}</p></td>
                      <td className="px-5 py-3 font-semibold">{item.roll?.rollId || 'Unknown roll'}</td>
                      <td className="px-5 py-3"><Badge tone={item.type === 'RECEIPT' ? 'green' : item.type === 'CUT' ? 'amber' : item.type === 'DAMAGE' ? 'red' : 'blue'}>{item.type}</Badge></td>
                      <td className="px-5 py-3 font-bold">{item.lengthChanged > 0 ? '+' : ''}{item.lengthChanged} m</td>
                      <td className="px-5 py-3">{item.vendor?.name || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : <div className="p-8 text-sm text-steel">No stock transactions have been recorded.</div>}
      </Card>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div><h2 className="font-bold text-ink">Low-stock products</h2><p className="mt-1 text-xs text-steel">Items below their configured minimum</p></div>
          <div className="flex items-center gap-3">
            <Badge tone="amber">{summary.lowStockCount} products</Badge>
            <Link to="/admin/low-stock" className="text-sm font-bold text-brand hover:underline">Manage</Link>
          </div>
        </div>
        {lowStock.length ? (
          <>
          <div className="space-y-3 p-4 md:hidden">
            {lowStock.slice(0, 8).map((product) => (
              <article key={product._id} className="rounded-xl border border-line p-4">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="font-bold text-ink">{product.name}</p><p className="mt-1 text-xs text-steel">{product.sku}</p></div>
                  <Badge tone={product.stockStatus === 'CRITICAL' ? 'red' : 'amber'}>{product.stockStatus === 'CRITICAL' ? 'Critical' : 'Low stock'}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-xs text-steel">Current</p><p className="mt-1 font-bold">{Number(product.availableMetres).toLocaleString()} m</p></div>
                  <div><p className="text-xs text-steel">Minimum</p><p className="mt-1 font-semibold">{product.minStockLevel} m</p></div>
                </div>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="data-table min-w-[720px]">
              <thead className="bg-slate-50 text-xs uppercase text-steel"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3">SKU</th><th className="px-5 py-3">Current</th><th className="px-5 py-3">Minimum</th><th className="px-5 py-3">Status</th></tr></thead>
              <tbody>
                {lowStock.slice(0, 8).map((product) => (
                  <tr key={product._id} className="border-t border-line text-sm">
                    <td className="px-5 py-3 font-bold">{product.name}</td>
                    <td className="px-5 py-3">{product.sku}</td>
                    <td className="px-5 py-3">{Number(product.availableMetres).toLocaleString()} m</td>
                    <td className="px-5 py-3">{product.minStockLevel} m</td>
                    <td className="px-5 py-3"><Badge tone={product.stockStatus === 'CRITICAL' ? 'red' : 'amber'}>{product.stockStatus === 'CRITICAL' ? 'Critical' : 'Low stock'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        ) : <div className="p-8 text-sm text-steel">No low-stock products.</div>}
      </Card>
    </>
  );
}
