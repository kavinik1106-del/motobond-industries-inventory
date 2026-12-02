import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Download } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Select from '../../components/Select';
import Input from '../../components/Input';
import Pagination from '../../components/Pagination';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import SearchBar from '../../components/SearchBar';
import { Skeleton } from '../../components/Skeleton';
import { productService } from '../../services/productService';
import { transactionService } from '../../services/transactionService';
import { useToast } from '../../context/ToastContext';
import exportCsv from '../../utils/exportCsv';
import useDebouncedValue from '../../hooks/useDebouncedValue';

export default function HistoryPage() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ type: '', product: '', from: '', to: '' });
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('createdAt:desc');
  const [exporting, setExporting] = useState(false);
  const debouncedSearch = useDebouncedValue(search);
  const [sortBy, sortOrder] = sort.split(':');
  const invalidDateRange = Boolean(filters.from && filters.to && filters.from > filters.to);

  const productsQuery = useQuery({
    queryKey: ['products', 'history-filter'],
    queryFn: async ({ signal }) => (await productService.list({ limit: 100 }, { signal })).data.data
  });
  const transactionsQuery = useQuery({
    queryKey: ['transactions', { ...filters, search: debouncedSearch, page, limit: 20, sortBy, sortOrder }],
    queryFn: async ({ signal }) => (await transactionService.list(
      { ...filters, search: debouncedSearch, page, limit: 20, sortBy, sortOrder },
      { signal }
    )).data,
    enabled: !invalidDateRange
  });
  const products = productsQuery.data || [];
  const transactions = transactionsQuery.data?.data || [];
  const pagination = transactionsQuery.data?.pagination || { page: 1, pages: 1 };
  const loading = transactionsQuery.isLoading;
  const error = transactionsQuery.error;

  const setFilter = (field) => (event) => {
    setPage(1);
    setFilters((current) => ({ ...current, [field]: event.target.value }));
  };
  const tone = (type) => type === 'RECEIPT' ? 'green' : type === 'CUT' ? 'amber' : type === 'DAMAGE' ? 'red' : 'blue';

  const exportTransactions = async () => {
    if (invalidDateRange) {
      toast.error('The start date must be on or before the end date');
      return;
    }
    setExporting(true);
    try {
      const rows = await transactionService.listAll({ ...filters, search: debouncedSearch, sortBy, sortOrder });
      if (!rows.length) {
        toast.error('No transactions match the current filters');
        return;
      }
      exportCsv('motobond-stock-history.csv', [
        { label: 'Date', value: (item) => new Date(item.createdAt).toISOString() },
        { label: 'Product', value: (item) => item.product?.name },
        { label: 'SKU', value: (item) => item.product?.sku },
        { label: 'Roll ID', value: (item) => item.roll?.rollId },
        { label: 'Type', value: (item) => item.type },
        { label: 'Quantity (m)', value: (item) => item.lengthChanged },
        { label: 'Remaining (m)', value: (item) => item.remainingAfter },
        { label: 'Vendor', value: (item) => item.vendor?.name },
        { label: 'Invoice', value: (item) => item.invoiceNumber },
        { label: 'Notes', value: (item) => item.notes }
      ], rows);
      toast.success(`Exported ${rows.length} stock transactions`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <Helmet><title>Stock History | Motobond Industries</title></Helmet>
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div><h1 className="page-title">Stock History</h1><p className="muted mt-1">Permanent inventory movement records</p></div>
        <Button variant="secondary" onClick={exportTransactions} disabled={exporting}>
          <Download className="h-4 w-4" /> {exporting ? 'Preparing CSV...' : 'Export transactions'}
        </Button>
      </div>
      <Card className="p-4">
        <div className="mb-4 max-w-md"><SearchBar value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search product, SKU, roll, invoice or notes" /></div>
        {productsQuery.error && <div className="mb-4"><ErrorState message={`Product filter unavailable: ${productsQuery.error.message}`} onRetry={productsQuery.refetch} /></div>}
        <div className="mb-4 grid gap-3 md:grid-cols-5">
          <Select id="type-filter" label="Transaction type" value={filters.type} onChange={setFilter('type')}>
            <option value="">All types</option>{['RECEIPT', 'CUT', 'DAMAGE', 'ADJUSTMENT'].map((type) => <option key={type} value={type}>{type}</option>)}
          </Select>
          <Select id="product-filter" label="Product" value={filters.product} onChange={setFilter('product')}>
            <option value="">All products</option>{products.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}
          </Select>
          <Input id="from-date" label="From date" type="date" value={filters.from} onChange={setFilter('from')} />
          <Input id="to-date" label="To date" type="date" value={filters.to} onChange={setFilter('to')} />
          <Select id="transaction-sort" label="Sort by" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
            <option value="createdAt:desc">Newest first</option>
            <option value="createdAt:asc">Oldest first</option>
            <option value="type:asc">Transaction type</option>
            <option value="lengthChanged:desc">Quantity (high first)</option>
            <option value="lengthChanged:asc">Quantity (low first)</option>
          </Select>
        </div>

        {invalidDateRange ? <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">The start date must be on or before the end date.</p>
          : loading ? <div className="space-y-3">{[1, 2, 3, 4, 5].map((item) => <Skeleton key={item} className="h-14 w-full" />)}</div>
          : error ? <ErrorState message={error.message} onRetry={transactionsQuery.refetch} />
          : transactions.length === 0 ? <EmptyState title="No transactions" description="No stock movements match these filters." /> : (
            <>
            <div className="space-y-3 lg:hidden">
              {transactions.map((item) => (
                <article key={item._id} className="rounded-xl border border-line bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="font-bold text-ink">{item.product?.name || 'Unknown product'}</p><p className="mt-1 text-xs text-steel">{item.product?.sku} · {item.roll?.rollId || 'Unknown roll'}</p></div>
                    <Badge tone={tone(item.type)}>{item.type}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div><p className="text-xs text-steel">Quantity</p><p className="mt-1 font-bold">{item.lengthChanged > 0 ? '+' : ''}{item.lengthChanged} m</p></div>
                    <div><p className="text-xs text-steel">Remaining</p><p className="mt-1 font-bold">{item.remainingAfter} m</p></div>
                    <div><p className="text-xs text-steel">Vendor</p><p className="mt-1 font-semibold">{item.vendor?.name || '—'}</p></div>
                    <div><p className="text-xs text-steel">Date</p><p className="mt-1 font-semibold">{new Date(item.createdAt).toLocaleDateString()}</p></div>
                  </div>
                  {item.notes && <p className="mt-3 border-t border-line pt-3 text-xs text-steel">{item.notes}</p>}
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto lg:block">
              <table className="data-table min-w-[900px]">
                <thead className="border-b border-line bg-slate-50 text-xs uppercase text-steel">
                  <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">Roll</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Quantity</th><th className="px-4 py-3">Remaining</th><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Notes</th></tr>
                </thead>
                <tbody>
                  {transactions.map((item) => (
                    <tr key={item._id} className="border-b border-line text-sm last:border-0">
                      <td className="px-4 py-3">{new Date(item.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3"><p className="font-bold">{item.product?.name || 'Unknown'}</p><p className="text-xs text-steel">{item.product?.sku}</p></td>
                      <td className="px-4 py-3 font-semibold">{item.roll?.rollId || 'Unknown'}</td>
                      <td className="px-4 py-3"><Badge tone={tone(item.type)}>{item.type}</Badge></td>
                      <td className="px-4 py-3 font-bold">{item.lengthChanged > 0 ? '+' : ''}{item.lengthChanged} m</td>
                      <td className="px-4 py-3">{item.remainingAfter} m</td>
                      <td className="px-4 py-3">{item.vendor?.name || '—'}</td>
                      <td className="max-w-[220px] px-4 py-3 text-steel">{item.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        <div className="mt-4"><Pagination page={page} pages={pagination.pages} onPageChange={setPage} /></div>
      </Card>
    </>
  );
}
