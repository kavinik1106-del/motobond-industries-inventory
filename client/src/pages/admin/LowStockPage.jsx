import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { TriangleAlert } from 'lucide-react';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Input from '../../components/Input';
import Select from '../../components/Select';
import Modal from '../../components/Modal';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import SearchBar from '../../components/SearchBar';
import Pagination from '../../components/Pagination';
import { Skeleton } from '../../components/Skeleton';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { useToast } from '../../context/ToastContext';
import { dashboardService } from '../../services/dashboardService';
import { productService } from '../../services/productService';

export default function LowStockPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState(null);
  const [minimum, setMinimum] = useState('');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('availableMetres:asc');
  const debouncedSearch = useDebouncedValue(search);
  const [sortBy, sortOrder] = sort.split(':');

  const productsQuery = useQuery({
    queryKey: ['low-stock', 'list', { page, limit: 20, search: debouncedSearch, sortBy, sortOrder }],
    queryFn: async ({ signal }) => (await dashboardService.lowStock(
      { page, limit: 20, search: debouncedSearch, sortBy, sortOrder },
      { signal }
    )).data
  });
  const products = productsQuery.data?.data || [];
  const pagination = productsQuery.data?.pagination || { page: 1, pages: 1 };

  const saveMinimum = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const detail = await productService.get(selected._id);
      const payload = { ...detail.data.data, minStockLevel: Number(minimum) };
      delete payload._id;
      delete payload.createdAt;
      delete payload.updatedAt;
      delete payload.__v;
      await productService.update(selected._id, payload);
      toast.success('Minimum stock level updated');
      setSelected(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['low-stock'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['products'] })
      ]);
    } catch (operationError) {
      toast.error(operationError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Helmet><title>Low-stock Alerts | Motobond Industries</title></Helmet>
      <div className="mb-6"><h1 className="page-title">Low-stock Alerts</h1><p className="muted mt-1">Active products below their configured minimum inventory</p></div>
      <div className="mb-4 grid gap-3 md:grid-cols-[minmax(240px,420px)_240px]">
        <SearchBar value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search low-stock products" />
        <Select id="low-stock-sort" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }} aria-label="Sort low-stock products">
          <option value="availableMetres:asc">Current stock (lowest)</option>
          <option value="availableMetres:desc">Current stock (highest)</option>
          <option value="availableRollCount:asc">Available rolls (fewest)</option>
          <option value="name:asc">Product name (A-Z)</option>
          <option value="sku:asc">SKU (A-Z)</option>
        </Select>
      </div>
      <Card className="p-4">
        {productsQuery.isLoading ? <div className="space-y-3">{[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-16 w-full" />)}</div>
          : productsQuery.error ? <ErrorState message={productsQuery.error.message} onRetry={productsQuery.refetch} />
          : products.length === 0 ? <EmptyState title="No low-stock products" description="All active products are above their minimum stock levels." />
          : (
            <>
            <div className="space-y-3 md:hidden">
              {products.map((product) => (
                <article key={product._id} className="rounded-xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="font-bold text-ink">{product.name}</p><p className="mt-1 text-xs text-steel">{product.sku} · {product.category}</p></div>
                    <Badge tone={product.stockStatus === 'CRITICAL' ? 'red' : 'amber'}>{product.stockStatus === 'CRITICAL' ? 'Critical' : 'Low'}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div><p className="text-xs text-steel">Current</p><p className="mt-1 font-black text-red-700">{Number(product.availableMetres).toLocaleString()} m</p></div>
                    <div><p className="text-xs text-steel">Minimum</p><p className="mt-1 font-semibold">{product.minStockLevel} m</p></div>
                  </div>
                  <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={() => { setSelected(product); setMinimum(String(product.minStockLevel)); }}>Update minimum</Button>
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="data-table min-w-[800px]">
                <thead className="border-b border-line bg-slate-50 text-xs uppercase text-steel"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Current stock</th><th className="px-4 py-3">Minimum stock</th><th className="px-4 py-3">Action</th></tr></thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product._id} className="border-b border-line text-sm last:border-0">
                      <td className="px-4 py-3 font-bold">{product.name}</td>
                      <td className="px-4 py-3">{product.sku}</td>
                      <td className="px-4 py-3">{product.category}</td>
                      <td className="px-4 py-3"><span className="font-black text-red-700">{Number(product.availableMetres).toLocaleString()} m</span></td>
                      <td className="px-4 py-3">{product.minStockLevel} m</td>
                      <td className="px-4 py-3"><Button size="sm" variant="secondary" onClick={() => { setSelected(product); setMinimum(String(product.minStockLevel)); }}>Update minimum</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        {products.length > 0 && <div className="mt-4"><Pagination page={page} pages={pagination.pages} onPageChange={setPage} /></div>}
      </Card>

      <Modal open={Boolean(selected)} title="Update minimum stock level" onClose={() => setSelected(null)}>
        {selected && (
          <div>
            <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <TriangleAlert className="mt-0.5 h-5 w-5 text-amber-700" />
              <div><p className="font-bold text-ink">{selected.name}</p><p className="mt-1 text-xs text-steel">Current: {selected.availableMetres} m · Minimum: {selected.minStockLevel} m</p></div>
            </div>
            <Input id="minimum-stock" label="Minimum stock level (metres)" type="number" min="0" step="0.1" value={minimum} onChange={(event) => setMinimum(event.target.value)} />
            <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setSelected(null)}>Cancel</Button><Button disabled={saving || minimum.trim() === '' || !Number.isFinite(Number(minimum)) || Number(minimum) < 0} onClick={saveMinimum}>{saving ? 'Saving...' : 'Update level'}</Button></div>
          </div>
        )}
      </Modal>
    </>
  );
}
