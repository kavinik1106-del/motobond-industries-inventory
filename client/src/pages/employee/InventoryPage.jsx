import { Fragment, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Download, MoreHorizontal, Scissors, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Input from '../../components/Input';
import Modal from '../../components/Modal';
import SearchBar from '../../components/SearchBar';
import Select from '../../components/Select';
import Pagination from '../../components/Pagination';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { useToast } from '../../context/ToastContext';
import { inventoryService } from '../../services/inventoryService';
import { productService } from '../../services/productService';
import exportCsv from '../../utils/exportCsv';

export default function InventoryPage() {
  const location = useLocation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState(new URLSearchParams(location.search).get('search') || '');
  const debouncedSearch = useDebouncedValue(search);
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('name:asc');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(location.state?.productId || null);
  const [rollPage, setRollPage] = useState(1);
  const [rollSort, setRollSort] = useState('purchaseDate:desc');
  const [action, setAction] = useState(null);
  const [actionValue, setActionValue] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmAction, setConfirmAction] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [sortBy, sortOrder] = sort.split(':');
  const [rollSortBy, rollSortOrder] = rollSort.split(':');

  useEffect(() => {
    setSearch(new URLSearchParams(location.search).get('search') || '');
    setExpanded(location.state?.productId || null);
    setRollPage(1);
  }, [location.key]);

  const inventoryQuery = useQuery({
    queryKey: ['inventory', { page, limit: 20, search: debouncedSearch, category, sortBy, sortOrder }],
    queryFn: async ({ signal }) => (await inventoryService.list(
      { page, limit: 20, search: debouncedSearch, category, sortBy, sortOrder },
      { signal }
    )).data
  });
  const categoriesQuery = useQuery({
    queryKey: ['products', 'inventory-categories'],
    queryFn: async ({ signal }) => {
      const response = await productService.categories({ signal });
      return response.data.data.map((item) => item.category);
    }
  });
  const rollsQuery = useQuery({
    queryKey: ['product-inventory', expanded, { page: rollPage, limit: 20, sortBy: rollSortBy, sortOrder: rollSortOrder }],
    queryFn: async ({ signal }) => (await inventoryService.product(
      expanded,
      { page: rollPage, limit: 20, sortBy: rollSortBy, sortOrder: rollSortOrder },
      { signal }
    )).data.data,
    enabled: Boolean(expanded)
  });
  const data = inventoryQuery.data?.data || [];
  const pagination = inventoryQuery.data?.pagination || { page: 1, pages: 1 };
  const categories = categoriesQuery.data || [];
  const rollData = rollsQuery.data;
  const loading = inventoryQuery.isLoading;
  const error = inventoryQuery.error;

  const executeAction = async () => {
    if (!action?.roll) return;
    setSubmitting(true);
    try {
      let response;
      if (action.type === 'cut') response = await inventoryService.cut({ roll: action.roll._id, cutLength: Number(actionValue), notes: actionReason });
      if (action.type === 'damage') response = await inventoryService.damage({ roll: action.roll._id, damagedLength: Number(actionValue), notes: actionReason });
      if (action.type === 'adjust') response = await inventoryService.adjust({ roll: action.roll._id, newRemainingLength: Number(actionValue), reason: actionReason });
      toast.success(response.data.message);
      setAction(null);
      setConfirmAction(false);
      setActionValue('');
      setActionReason('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['inventory'] }),
        queryClient.invalidateQueries({ queryKey: ['product-inventory', action.productId] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['low-stock'] })
      ]);
    } catch (operationError) {
      toast.error(operationError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openAction = (type, roll) => {
    setAction({ type, roll, productId: expanded });
    setActionValue(type === 'adjust' ? String(roll.remainingLength) : '');
    setActionReason('');
    setConfirmAction(false);
  };

  const exportInventory = async () => {
    setExporting(true);
    try {
      const rows = await inventoryService.listAll({ search: debouncedSearch, category });
      if (!rows.length) {
        toast.error('No inventory products match the current filters');
        return;
      }
      exportCsv('motobond-inventory.csv', [
        { label: 'Product', value: (row) => row.name },
        { label: 'SKU', value: (row) => row.sku },
        { label: 'Category', value: (row) => row.category },
        { label: 'Available rolls', value: (row) => row.availableRollCount },
        { label: 'Available metres', value: (row) => row.availableMetres },
        { label: 'Minimum stock (m)', value: (row) => row.minStockLevel },
        { label: 'Status', value: (row) => row.stockStatus }
      ], rows);
      toast.success(`Exported ${rows.length} inventory products`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setExporting(false);
    }
  };

  const actionTitle = action?.type === 'cut' ? 'Cut tape roll' : action?.type === 'damage' ? 'Record damaged stock' : 'Adjust remaining length';
  const currentActionRoll = rollData?.rolls?.find((roll) => roll._id === action?.roll?._id) || action?.roll;
  const remainingPreview = action?.type === 'cut'
    ? Math.max(0, currentActionRoll.remainingLength - Number(actionValue || 0))
    : null;
  const actionValueValid = action?.type === 'adjust'
    ? Number(actionValue) >= 0 && Boolean(actionReason.trim())
    : Number(actionValue) > 0 && Number(actionValue) <= currentActionRoll?.remainingLength;

  return (
    <>
      <Helmet><title>Inventory | Motobond Industries</title></Helmet>
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div><h1 className="page-title">Inventory</h1><p className="muted mt-1">Search active products and view individual physical rolls</p></div>
        <Button variant="secondary" onClick={exportInventory} disabled={exporting}>
          <Download className="h-4 w-4" /> {exporting ? 'Preparing CSV...' : 'Export inventory'}
        </Button>
      </div>

      <Card className="p-4">
        <div className="mb-4 grid gap-3 md:grid-cols-[minmax(240px,420px)_220px_220px]">
          <SearchBar value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search product name or SKU" />
          <Select id="category" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} aria-label="Filter category">
            <option value="">All categories</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
          <Select id="inventory-sort" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }} aria-label="Sort inventory">
            <option value="name:asc">Product name (A-Z)</option>
            <option value="sku:asc">SKU (A-Z)</option>
            <option value="category:asc">Category (A-Z)</option>
            <option value="minStockLevel:asc">Minimum stock (low first)</option>
            <option value="minStockLevel:desc">Minimum stock (high first)</option>
          </Select>
        </div>
        {categoriesQuery.error && <div className="mb-4"><ErrorState message={`Category filter unavailable: ${categoriesQuery.error.message}`} onRetry={categoriesQuery.refetch} /></div>}

        {loading ? (
          <div className="space-y-3">{[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-16 w-full" />)}</div>
        ) : error ? <ErrorState message={error.message} onRetry={inventoryQuery.refetch} /> : data.length === 0 ? (
          <EmptyState title="No inventory records" description="Try a different search or category." />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="data-table min-w-[1080px]">
              <thead>
                <tr>
                  {['Product', 'Category', 'Latest vendor', 'Available rolls', 'Available metres', 'Roll length', 'Product updated', 'Stock status', 'Details'].map((heading) => <th key={heading}>{heading}</th>)}
                </tr>
              </thead>
              <tbody>
            {data.map((product) => (
              <Fragment key={product._id}>
                <tr>
                  <td>
                    <p className="font-semibold text-ink">{product.name}</p>
                    <p className="mt-1 text-xs font-medium text-steel">{product.sku}</p>
                  </td>
                  <td className="whitespace-nowrap">{product.category}</td>
                  <td className="whitespace-nowrap">{product.latestVendorName || '—'}</td>
                  <td className="text-right tabular-nums">{Number(product.availableRollCount || 0).toLocaleString()}</td>
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums">{Number(product.availableMetres || 0).toLocaleString()} m</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{Number(product.standardRollLength).toLocaleString()} m</td>
                  <td className="whitespace-nowrap text-xs text-steel">{product.updatedAt ? new Date(product.updatedAt).toLocaleDateString() : '—'}</td>
                  <td>
                    {product.stockStatus === 'CRITICAL'
                      ? <Badge tone="red">Critical</Badge>
                      : product.stockStatus === 'LOW' ? <Badge tone="amber">Low stock</Badge> : <Badge tone="green">Healthy</Badge>}
                  </td>
                  <td>
                    <Button type="button" size="sm" variant="secondary" onClick={() => { setExpanded(expanded === product._id ? null : product._id); setRollPage(1); }}>
                      {expanded === product._id ? 'Hide rolls' : 'View rolls'}
                      {expanded === product._id ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </Button>
                  </td>
                </tr>
                {expanded === product._id && (
                  <tr>
                    <td colSpan={9} className="bg-slate-50/70 p-4">
                  <div>
                    {rollsQuery.isLoading ? (
                      <Skeleton className="h-24 w-full" />
                    ) : rollsQuery.error ? (
                      <ErrorState message={rollsQuery.error.message} onRetry={rollsQuery.refetch} />
                    ) : rollData?.rolls?.length ? (
                      <>
                      <div className="mb-3 flex justify-end">
                        <Select
                          id={`roll-sort-${product._id}`}
                          value={rollSort}
                          onChange={(event) => { setRollSort(event.target.value); setRollPage(1); }}
                          aria-label="Sort rolls"
                          className="w-full max-w-xs"
                        >
                          <option value="purchaseDate:desc">Purchase date (newest)</option>
                          <option value="purchaseDate:asc">Purchase date (oldest)</option>
                          <option value="rollId:asc">Roll ID (A-Z)</option>
                          <option value="remainingLength:desc">Remaining length (high first)</option>
                          <option value="remainingLength:asc">Remaining length (low first)</option>
                        </Select>
                      </div>
                      <div className="space-y-3 md:hidden">
                        {rollData.rolls.map((roll) => (
                          <article key={roll._id} className="rounded-xl border border-line bg-white p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div><p className="font-bold text-ink">{roll.rollId}</p><p className="mt-1 text-xs text-steel">{roll.vendor?.name || 'Unknown vendor'}</p></div>
                              <Badge tone={roll.status === 'AVAILABLE' ? 'green' : roll.status === 'DAMAGED' ? 'red' : 'slate'}>{roll.status}</Badge>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                              <div><p className="text-xs text-steel">Original length</p><p className="mt-1 font-semibold">{roll.originalLength} m</p></div>
                              <div><p className="text-xs text-steel">Remaining</p><p className="mt-1 font-bold">{roll.remainingLength} m</p></div>
                              <div className="col-span-2"><p className="text-xs text-steel">Purchase date</p><p className="mt-1 font-semibold">{new Date(roll.purchaseDate).toLocaleDateString()}</p></div>
                            </div>
                            <div className="mt-3 flex gap-2 border-t border-line pt-3">
                              {roll.status === 'AVAILABLE' && <Button size="sm" variant="secondary" onClick={() => openAction('cut', roll)}><Scissors className="h-4 w-4" /> Cut</Button>}
                              <Button size="sm" variant="secondary" onClick={() => openAction('damage', roll)}><ShieldAlert className="h-4 w-4 text-red-600" /> Damage</Button>
                              <Button size="sm" variant="secondary" onClick={() => openAction('adjust', roll)}><SlidersHorizontal className="h-4 w-4 text-sky-600" /> Adjust</Button>
                            </div>
                          </article>
                        ))}
                      </div>
                      <div className="hidden overflow-x-auto rounded-xl border border-line md:block">
                        <table className="data-table min-w-[760px]">
                          <thead className="bg-slate-50 text-xs uppercase text-steel"><tr><th className="px-4 py-3">Roll ID</th><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Original</th><th className="px-4 py-3">Remaining</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead>
                          <tbody>
                            {rollData.rolls.map((roll) => (
                              <tr key={roll._id} className="border-t border-line text-sm">
                                <td className="px-4 py-3 font-bold">{roll.rollId}</td>
                                <td className="px-4 py-3">{roll.vendor?.name || 'Unknown'}</td>
                                <td className="px-4 py-3">{roll.originalLength} m</td>
                                <td className="px-4 py-3 font-bold">{roll.remainingLength} m</td>
                                <td className="px-4 py-3"><Badge tone={roll.status === 'AVAILABLE' ? 'green' : roll.status === 'DAMAGED' ? 'red' : 'slate'}>{roll.status}</Badge></td>
                                <td className="px-4 py-3">
                                  <details className="group relative inline-block">
                                    <summary className="grid h-8 w-8 cursor-pointer list-none place-items-center rounded-lg text-steel transition hover:bg-slate-100 hover:text-ink [&::-webkit-details-marker]:hidden" aria-label={`Actions for ${roll.rollId}`} title="Roll actions">
                                      <MoreHorizontal className="h-4 w-4" />
                                    </summary>
                                    <div className="absolute right-0 top-9 z-20 min-w-40 rounded-lg border border-line bg-white p-1 shadow-xl">
                                      {roll.status === 'AVAILABLE' && (
                                        <button type="button" onClick={(event) => { event.currentTarget.closest('details').open = false; openAction('cut', roll); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-semibold text-ink hover:bg-slate-50">
                                          <Scissors className="h-3.5 w-3.5 text-brand" /> Cut tape
                                        </button>
                                      )}
                                      <button type="button" onClick={(event) => { event.currentTarget.closest('details').open = false; openAction('damage', roll); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-semibold text-ink hover:bg-slate-50">
                                        <ShieldAlert className="h-3.5 w-3.5 text-red-600" /> Record damage
                                      </button>
                                      <button type="button" onClick={(event) => { event.currentTarget.closest('details').open = false; openAction('adjust', roll); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-semibold text-ink hover:bg-slate-50">
                                        <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600" /> Adjust length
                                      </button>
                                    </div>
                                  </details>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="mt-3"><Pagination page={rollPage} pages={rollData.pagination?.pages || 1} onPageChange={setRollPage} /></div>
                      </>
                    ) : <EmptyState title="No rolls" description="This product has no physical roll records." />}
                  </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4"><Pagination page={page} pages={pagination.pages} onPageChange={setPage} /></div>
      </Card>

      <Modal open={Boolean(action)} title={confirmAction ? `Confirm ${actionTitle.toLowerCase()}` : actionTitle} onClose={() => { setAction(null); setConfirmAction(false); }}>
        {action && (
          <div className="space-y-4">
            {confirmAction ? (
              <>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
                  <p className="font-bold text-ink">{currentActionRoll.rollId}</p>
                  {action.type === 'cut' && <p className="mt-2 text-steel">{currentActionRoll.remainingLength} m current − {Number(actionValue).toFixed(2)} m cut = <strong className="text-ink">{remainingPreview.toFixed(2)} m remaining</strong></p>}
                  {action.type === 'damage' && <p className="mt-2 text-steel">Record {Number(actionValue).toFixed(2)} m as damaged stock. Current remaining length: {currentActionRoll.remainingLength} m.</p>}
                  {action.type === 'adjust' && <p className="mt-2 text-steel">Change the recorded balance from {currentActionRoll.remainingLength} m to {Number(actionValue).toFixed(2)} m.</p>}
                  {actionReason && <p className="mt-2 text-steel">Note: {actionReason}</p>}
                </div>
                <p className="text-sm text-steel">Confirm to write this permanent inventory transaction.</p>
                <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setConfirmAction(false)}>Back</Button><Button disabled={submitting} onClick={executeAction}>{submitting ? 'Saving...' : 'Confirm and save'}</Button></div>
              </>
            ) : (
              <>
                <div className="rounded-lg bg-slate-50 p-4"><p className="text-sm font-bold">{currentActionRoll.rollId}</p><p className="mt-1 text-xs text-steel">Remaining: {currentActionRoll.remainingLength} metres</p></div>
                <Input id="action-value" label={action.type === 'adjust' ? 'Corrected remaining length (metres)' : 'Length (metres)'} type="number" min="0" step="0.01" value={actionValue} onChange={(event) => setActionValue(event.target.value)} />
                <Input id="action-notes" label={action.type === 'adjust' ? 'Adjustment reason (required)' : 'Notes (optional)'} value={actionReason} onChange={(event) => setActionReason(event.target.value)} />
                {action.type === 'cut' && actionValue && <p className="text-sm font-semibold text-steel">New remaining length: {remainingPreview.toFixed(2)} m</p>}
                {action.type === 'adjust' && !actionReason.trim() && <p className="text-xs font-semibold text-red-700">An adjustment reason is required.</p>}
                <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setAction(null)}>Cancel</Button><Button disabled={submitting || !actionValueValid} onClick={() => setConfirmAction(true)}>Review transaction</Button></div>
              </>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
