import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Package, Pencil, Plus } from 'lucide-react';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Input from '../../components/Input';
import Select from '../../components/Select';
import Modal from '../../components/Modal';
import SearchBar from '../../components/SearchBar';
import Pagination from '../../components/Pagination';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { useToast } from '../../context/ToastContext';
import { productService } from '../../services/productService';
import { vendorService } from '../../services/vendorService';

const emptyProduct = {
  name: '', sku: '', category: '', width: '', thickness: '', brand: '',
  standardRollLength: 100, purchasePrice: '', sellingPrice: '', minStockLevel: 100
};

const emptyVendor = { name: '', contactPerson: '', email: '', phone: '', address: '' };

export default function SettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('products');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('name:asc');
  const debouncedSearch = useDebouncedValue(search);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [vendorForm, setVendorForm] = useState(emptyVendor);
  const [submitting, setSubmitting] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [vendorPurchasePage, setVendorPurchasePage] = useState(1);
  const [vendorPurchaseSearch, setVendorPurchaseSearch] = useState('');
  const [vendorPurchaseSort, setVendorPurchaseSort] = useState('purchaseDate:desc');
  const debouncedPurchaseSearch = useDebouncedValue(vendorPurchaseSearch);
  const [sortBy, sortOrder] = sort.split(':');
  const [purchaseSortBy, purchaseSortOrder] = vendorPurchaseSort.split(':');

  const listQuery = useQuery({
    queryKey: [tab, 'admin-list', { page, search: debouncedSearch, limit: 20, sortBy, sortOrder }],
    queryFn: async ({ signal }) => {
      const response = tab === 'products'
        ? await productService.list({ page, limit: 20, search: debouncedSearch, sortBy, sortOrder }, { signal })
        : await vendorService.list({ page, limit: 20, search: debouncedSearch, sortBy, sortOrder }, { signal });
      return response.data;
    }
  });
  const products = tab === 'products' ? listQuery.data?.data || [] : [];
  const vendors = tab === 'vendors' ? listQuery.data?.data || [] : [];
  const pagination = listQuery.data?.pagination || { page: 1, pages: 1 };
  const loading = listQuery.isLoading;
  const error = listQuery.error;
  const vendorPurchaseQuery = useQuery({
    queryKey: ['vendor-purchases', selectedVendor?._id, { page: vendorPurchasePage, search: debouncedPurchaseSearch, sortBy: purchaseSortBy, sortOrder: purchaseSortOrder }],
    queryFn: async ({ signal }) => (await vendorService.purchases(selectedVendor._id, {
      page: vendorPurchasePage,
      limit: 10,
      search: debouncedPurchaseSearch,
      sortBy: purchaseSortBy,
      sortOrder: purchaseSortOrder
    }, { signal })).data,
    enabled: Boolean(selectedVendor)
  });
  const vendorPurchases = vendorPurchaseQuery.data?.data || null;
  const vendorPurchasePagination = vendorPurchaseQuery.data?.pagination || { page: 1, pages: 1 };

  const openProduct = (product = null) => {
    setEditing(product);
    setProductForm(product ? { ...product } : emptyProduct);
    setModalOpen(true);
  };

  const openVendor = (vendor = null) => {
    setEditing(vendor);
    setVendorForm(vendor ? { ...vendor } : emptyVendor);
    setModalOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      if (tab === 'products') {
        const payload = {
          ...productForm,
          width: Number(productForm.width),
          thickness: Number(productForm.thickness),
          standardRollLength: Number(productForm.standardRollLength),
          purchasePrice: Number(productForm.purchasePrice),
          sellingPrice: Number(productForm.sellingPrice),
          minStockLevel: Number(productForm.minStockLevel)
        };
        const response = editing
          ? await productService.update(editing._id, payload)
          : await productService.create(payload);
        toast.success(response.data.message);
        await queryClient.invalidateQueries({ queryKey: ['products'] });
      } else {
        const response = editing
          ? await vendorService.update(editing._id, vendorForm)
          : await vendorService.create(vendorForm);
        toast.success(response.data.message);
        await queryClient.invalidateQueries({ queryKey: ['vendors'] });
      }
      setModalOpen(false);
      setEditing(null);
    } catch (operationError) {
      toast.error(operationError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const setProductStatus = async (product) => {
    try {
      const response = await productService.setStatus(product._id, !product.isActive);
      toast.success(response.data.message);
      await queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (operationError) {
      toast.error(operationError.message);
    }
  };

  const setVendorStatus = async (vendor) => {
    try {
      const response = await vendorService.setStatus(vendor._id, !vendor.isActive);
      toast.success(response.data.message);
      await queryClient.invalidateQueries({ queryKey: ['vendors'] });
    } catch (operationError) {
      toast.error(operationError.message);
    }
  };

  const viewVendor = async (vendor) => {
    setSelectedVendor(vendor);
    setVendorPurchasePage(1);
    setVendorPurchaseSearch('');
  };

  const changeTab = (nextTab) => {
    setTab(nextTab);
    setPage(1);
    setSearch('');
    setSort('name:asc');
    setSelectedVendor(null);
  };

  return (
    <>
      <Helmet><title>Products & Vendors | Motobond Industries</title></Helmet>
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div><h1 className="page-title">Products & Vendors</h1><p className="muted mt-1">Manage active catalogue and supply partners</p></div>
        <Button onClick={() => tab === 'products' ? openProduct() : openVendor()}><Plus className="h-4 w-4" /> Add {tab === 'products' ? 'product' : 'vendor'}</Button>
      </div>

      <div className="mb-4 inline-flex rounded-xl border border-line bg-white p-1">
        <button type="button" onClick={() => changeTab('products')} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${tab === 'products' ? 'bg-ink text-white' : 'text-steel'}`}><Package className="h-4 w-4" /> Products</button>
        <button type="button" onClick={() => changeTab('vendors')} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${tab === 'vendors' ? 'bg-ink text-white' : 'text-steel'}`}><Building2 className="h-4 w-4" /> Vendors</button>
      </div>

      <Card className="p-4">
        <div className="mb-4 grid gap-3 md:grid-cols-[minmax(240px,420px)_240px]">
          <SearchBar value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder={`Search ${tab}`} />
          <Select
            id="catalogue-sort"
            value={sort}
            onChange={(event) => { setSort(event.target.value); setPage(1); }}
            aria-label={`Sort ${tab}`}
          >
            <option value="name:asc">Name (A-Z)</option>
            {tab === 'products' ? (
              <>
                <option value="sku:asc">SKU (A-Z)</option>
                <option value="category:asc">Category (A-Z)</option>
                <option value="minStockLevel:asc">Minimum stock (low first)</option>
                <option value="minStockLevel:desc">Minimum stock (high first)</option>
              </>
            ) : <option value="contactPerson:asc">Contact person (A-Z)</option>}
          </Select>
        </div>
        {loading ? <div className="space-y-3">{[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-14 w-full" />)}</div>
          : error ? <ErrorState message={error.message} onRetry={listQuery.refetch} />
          : tab === 'products' ? (
            products.length ? (
              <>
              <div className="space-y-3 md:hidden">
                {products.map((product) => (
                  <article key={product._id} className="rounded-xl border border-line p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div><p className="font-bold text-ink">{product.name}</p><p className="mt-1 text-xs text-steel">{product.sku} · {product.brand}</p></div>
                      <Badge tone={product.isActive ? 'green' : 'slate'}>{product.isActive ? 'Active' : 'Inactive'}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-steel">{product.category} · {product.width} mm · Minimum {product.minStockLevel} m</p>
                    <div className="mt-3 flex gap-2 border-t border-line pt-3">
                      <Button variant="secondary" size="sm" onClick={() => openProduct(product)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                      <Button variant={product.isActive ? 'danger' : 'secondary'} size="sm" onClick={() => setProductStatus(product)}>{product.isActive ? 'Deactivate' : 'Activate'}</Button>
                    </div>
                  </article>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="data-table min-w-[980px]">
                  <thead className="border-b border-line bg-slate-50 text-xs uppercase text-steel"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Width</th><th className="px-4 py-3">Minimum stock</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody>
                    {products.map((product) => (
                      <tr key={product._id} className="border-b border-line text-sm last:border-0">
                        <td className="px-4 py-3"><p className="font-bold">{product.name}</p><p className="text-xs text-steel">{product.brand}</p></td>
                        <td className="px-4 py-3 font-semibold">{product.sku}</td>
                        <td className="px-4 py-3">{product.category}</td>
                        <td className="px-4 py-3">{product.width} mm</td>
                        <td className="px-4 py-3"><span className="font-bold">{product.minStockLevel}</span> m</td>
                        <td className="px-4 py-3"><Badge tone={product.isActive ? 'green' : 'slate'}>{product.isActive ? 'Active' : 'Inactive'}</Badge></td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <Button variant="secondary" size="sm" onClick={() => openProduct(product)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                            <Button variant={product.isActive ? 'danger' : 'secondary'} size="sm" onClick={() => setProductStatus(product)}>{product.isActive ? 'Deactivate' : 'Activate'}</Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            ) : <EmptyState title="No products" />
          ) : (
            vendors.length ? (
              <>
              <div className="space-y-3 md:hidden">
                {vendors.map((vendor) => (
                  <article key={vendor._id} className="rounded-xl border border-line p-4">
                    <div className="flex items-start justify-between gap-3">
                      <button type="button" onClick={() => viewVendor(vendor)} className="text-left font-bold text-ink hover:text-brand">{vendor.name}</button>
                      <Badge tone={vendor.isActive ? 'green' : 'slate'}>{vendor.isActive ? 'Active' : 'Inactive'}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-steel">{vendor.contactPerson || 'No contact'} · {vendor.email || 'No email'} · {vendor.phone || 'No phone'}</p>
                    <div className="mt-3 flex gap-2 border-t border-line pt-3">
                      <Button variant="secondary" size="sm" onClick={() => openVendor(vendor)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                      <Button variant={vendor.isActive ? 'danger' : 'secondary'} size="sm" onClick={() => setVendorStatus(vendor)}>{vendor.isActive ? 'Deactivate' : 'Activate'}</Button>
                    </div>
                  </article>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="data-table min-w-[900px]">
                  <thead className="border-b border-line bg-slate-50 text-xs uppercase text-steel"><tr><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody>
                    {vendors.map((vendor) => (
                      <tr key={vendor._id} className="border-b border-line text-sm last:border-0">
                        <td className="px-4 py-3"><button type="button" onClick={() => viewVendor(vendor)} className="font-bold text-ink hover:text-brand">{vendor.name}</button></td>
                        <td className="px-4 py-3">{vendor.contactPerson || '—'}</td>
                        <td className="px-4 py-3">{vendor.email || '—'}</td>
                        <td className="px-4 py-3">{vendor.phone || '—'}</td>
                        <td className="px-4 py-3"><Badge tone={vendor.isActive ? 'green' : 'slate'}>{vendor.isActive ? 'Active' : 'Inactive'}</Badge></td>
                        <td className="px-4 py-3"><div className="flex gap-2"><Button variant="secondary" size="sm" onClick={() => openVendor(vendor)}><Pencil className="h-3.5 w-3.5" /> Edit</Button><Button variant={vendor.isActive ? 'danger' : 'secondary'} size="sm" onClick={() => setVendorStatus(vendor)}>{vendor.isActive ? 'Deactivate' : 'Activate'}</Button></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            ) : <EmptyState title="No vendors" />
          )}
        <div className="mt-4"><Pagination page={page} pages={pagination.pages} onPageChange={setPage} /></div>
      </Card>

      <Modal open={modalOpen} title={editing ? `Edit ${tab === 'products' ? 'product' : 'vendor'}` : `Add ${tab === 'products' ? 'product' : 'vendor'}`} onClose={() => setModalOpen(false)} size="max-w-3xl">
        <form onSubmit={submit}>
          {tab === 'products' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="product-name" label="Name" value={productForm.name} onChange={(event) => setProductForm((current) => ({ ...current, name: event.target.value }))} required />
              <Input id="product-sku" label="SKU" value={productForm.sku} onChange={(event) => setProductForm((current) => ({ ...current, sku: event.target.value.toUpperCase() }))} required />
              <Input id="product-category" label="Category" value={productForm.category} onChange={(event) => setProductForm((current) => ({ ...current, category: event.target.value }))} required />
              <Input id="product-brand" label="Brand / manufacturer" value={productForm.brand} onChange={(event) => setProductForm((current) => ({ ...current, brand: event.target.value }))} required />
              <Input id="product-width" label="Width (mm)" type="number" min="0.1" step="0.1" value={productForm.width} onChange={(event) => setProductForm((current) => ({ ...current, width: event.target.value }))} required />
              <Input id="product-thickness" label="Thickness (microns)" type="number" min="0.1" step="0.1" value={productForm.thickness} onChange={(event) => setProductForm((current) => ({ ...current, thickness: event.target.value }))} required />
              <Input id="product-length" label="Standard roll length (m)" type="number" min="0.1" step="0.1" value={productForm.standardRollLength} onChange={(event) => setProductForm((current) => ({ ...current, standardRollLength: event.target.value }))} required />
              <Input id="product-min" label="Minimum stock level (m)" type="number" min="0" step="0.1" value={productForm.minStockLevel} onChange={(event) => setProductForm((current) => ({ ...current, minStockLevel: event.target.value }))} required />
              <Input id="product-purchase" label="Purchase price" type="number" min="0" step="0.01" value={productForm.purchasePrice} onChange={(event) => setProductForm((current) => ({ ...current, purchasePrice: event.target.value }))} required />
              <Input id="product-selling" label="Selling price" type="number" min="0" step="0.01" value={productForm.sellingPrice} onChange={(event) => setProductForm((current) => ({ ...current, sellingPrice: event.target.value }))} required />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="vendor-name" label="Name" value={vendorForm.name} onChange={(event) => setVendorForm((current) => ({ ...current, name: event.target.value }))} required />
              <Input id="vendor-contact" label="Contact person" value={vendorForm.contactPerson} onChange={(event) => setVendorForm((current) => ({ ...current, contactPerson: event.target.value }))} />
              <Input id="vendor-email" label="Email" type="email" value={vendorForm.email} onChange={(event) => setVendorForm((current) => ({ ...current, email: event.target.value }))} />
              <Input id="vendor-phone" label="Phone" value={vendorForm.phone} onChange={(event) => setVendorForm((current) => ({ ...current, phone: event.target.value }))} />
              <div className="sm:col-span-2"><Input id="vendor-address" label="Address" value={vendorForm.address} onChange={(event) => setVendorForm((current) => ({ ...current, address: event.target.value }))} /></div>
            </div>
          )}
          <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Save'}</Button></div>
        </form>
      </Modal>

      <Modal open={Boolean(selectedVendor)} title={selectedVendor?.name || 'Vendor purchase history'} onClose={() => setSelectedVendor(null)} size="max-w-4xl">
        {!selectedVendor ? null : vendorPurchaseQuery.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : vendorPurchaseQuery.error ? (
          <ErrorState message={vendorPurchaseQuery.error.message} onRetry={vendorPurchaseQuery.refetch} />
        ) : (
          <>
            <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(220px,1fr)_220px]">
              <SearchBar value={vendorPurchaseSearch} onChange={(value) => { setVendorPurchaseSearch(value); setVendorPurchasePage(1); }} placeholder="Search invoice or product" />
              <Select id="vendor-purchase-sort" value={vendorPurchaseSort} onChange={(event) => { setVendorPurchaseSort(event.target.value); setVendorPurchasePage(1); }} aria-label="Sort vendor purchases">
                <option value="purchaseDate:desc">Newest first</option>
                <option value="purchaseDate:asc">Oldest first</option>
                <option value="quantity:desc">Roll count (high first)</option>
                <option value="purchasePrice:desc">Purchase value (high first)</option>
              </Select>
            </div>
            {vendorPurchases.length ? (
              <>
                <div className="space-y-3 md:hidden">
                  {vendorPurchases.map((purchase) => (
                    <article key={purchase._id} className="rounded-xl border border-line p-4">
                      <p className="font-bold text-ink">{purchase.product?.name || 'Unknown product'}</p>
                      <p className="mt-1 text-xs text-steel">{new Date(purchase.purchaseDate).toLocaleDateString()} · Invoice {purchase.invoiceNumber}</p>
                      <p className="mt-2 text-sm font-semibold">{purchase.rollCount} rolls · {purchase.totalMetres} m</p>
                    </article>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="data-table min-w-[720px]">
                    <thead className="bg-slate-50 text-xs uppercase text-steel"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Rolls</th><th className="px-4 py-3">Quantity</th></tr></thead>
                    <tbody>{vendorPurchases.map((purchase) => <tr key={purchase._id} className="border-t border-line text-sm"><td className="px-4 py-3">{new Date(purchase.purchaseDate).toLocaleDateString()}</td><td className="px-4 py-3 font-bold">{purchase.product?.name || 'Unknown'}</td><td className="px-4 py-3">{purchase.invoiceNumber}</td><td className="px-4 py-3">{purchase.rollCount}</td><td className="px-4 py-3">{purchase.totalMetres} m</td></tr>)}</tbody>
                  </table>
                </div>
                <div className="mt-4"><Pagination page={vendorPurchasePage} pages={vendorPurchasePagination.pages} onPageChange={setVendorPurchasePage} /></div>
              </>
            ) : <EmptyState title="No purchase history" description="No purchases match this vendor and search." />}
          </>
        )}
      </Modal>
    </>
  );
}
