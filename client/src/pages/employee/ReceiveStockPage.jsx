import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { PackagePlus, Scissors } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Input from '../../components/Input';
import Select from '../../components/Select';
import SearchBar from '../../components/SearchBar';
import Modal from '../../components/Modal';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { useToast } from '../../context/ToastContext';
import { inventoryService } from '../../services/inventoryService';
import { productService } from '../../services/productService';
import { vendorService } from '../../services/vendorService';

export default function ReceiveStockPage() {
  const location = useLocation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(location.state?.operation === 'cut' ? 'cut' : 'receipt');
  const [productSearch, setProductSearch] = useState('');
  const debouncedProductSearch = useDebouncedValue(productSearch);
  const [rollSearch, setRollSearch] = useState('');
  const debouncedRollSearch = useDebouncedValue(rollSearch);
  const [receiving, setReceiving] = useState(false);
  const [cutting, setCutting] = useState(false);
  const [confirmCut, setConfirmCut] = useState(false);
  const [receipt, setReceipt] = useState({
    product: '', vendor: '', numberOfRolls: 1, lengthPerRoll: 100,
    purchaseDate: new Date().toISOString().slice(0, 10), invoiceNumber: '', purchasePrice: '', notes: ''
  });
  const [cut, setCut] = useState({ product: '', roll: '', cutLength: '', notes: '' });

  const productsQuery = useQuery({
    queryKey: ['products', 'receiving', debouncedProductSearch],
    queryFn: async ({ signal }) => (await productService.list(
      { limit: 100, active: 'true', search: debouncedProductSearch },
      { signal }
    )).data.data
  });
  const vendorsQuery = useQuery({
    queryKey: ['vendors', 'receiving'],
    queryFn: async ({ signal }) => (await vendorService.list({ limit: 100, active: 'true' }, { signal })).data.data
  });
  const rollQuery = useQuery({
    queryKey: ['product-inventory', cut.product, { limit: 100 }],
    queryFn: async ({ signal }) => (await inventoryService.product(
      cut.product,
      { limit: 100 },
      { signal }
    )).data.data.rolls.filter((roll) => roll.status === 'AVAILABLE'),
    enabled: Boolean(cut.product)
  });
  const products = productsQuery.data || [];
  const vendors = vendorsQuery.data || [];
  const rollOptions = rollQuery.data || [];

  const setReceiptField = (field) => (event) => setReceipt((current) => ({ ...current, [field]: event.target.value }));

  const submitReceipt = async (event) => {
    event.preventDefault();
    setReceiving(true);
    try {
      const payload = {
        ...receipt,
        numberOfRolls: Number(receipt.numberOfRolls),
        lengthPerRoll: Number(receipt.lengthPerRoll),
        purchasePrice: Number(receipt.purchasePrice)
      };
      const response = await inventoryService.receive(payload);
      toast.success(response.data.message);
      setReceipt((current) => ({ ...current, numberOfRolls: 1, lengthPerRoll: 100, invoiceNumber: '', purchasePrice: '', notes: '' }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['inventory'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['low-stock'] })
      ]);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setReceiving(false);
    }
  };

  const submitCut = (event) => {
    event.preventDefault();
    setConfirmCut(true);
  };

  const saveCut = async () => {
    if (!selectedRoll || Number(cut.cutLength) > selectedRoll.remainingLength) {
      toast.error('The selected roll no longer has enough available tape. Refresh and choose again.');
      setConfirmCut(false);
      return;
    }
    setCutting(true);
    try {
      const response = await inventoryService.cut({
        roll: cut.roll,
        cutLength: Number(cut.cutLength),
        notes: cut.notes
      });
      toast.success(response.data.message);
      setConfirmCut(false);
      setCut((current) => ({ ...current, cutLength: '', notes: '' }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product-inventory', cut.product] }),
        queryClient.invalidateQueries({ queryKey: ['inventory'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['low-stock'] })
      ]);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setCutting(false);
    }
  };

  const selectedRoll = rollOptions.find((roll) => roll._id === cut.roll);
  const remainingPreview = selectedRoll && cut.cutLength
    ? Math.max(0, selectedRoll.remainingLength - Number(cut.cutLength))
    : null;

  return (
    <>
      <Helmet><title>Receive & Cut Stock | Motobond Industries</title></Helmet>
      <div className="mb-6">
        <h1 className="page-title">Stock Operations</h1>
        <p className="muted mt-1">Receive new rolls or record tape consumption</p>
      </div>

      <div className="mb-4 inline-flex rounded-xl border border-line bg-white p-1">
        <button type="button" onClick={() => setTab('receipt')} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${tab === 'receipt' ? 'bg-ink text-white' : 'text-steel'}`}><PackagePlus className="h-4 w-4" /> Receive stock</button>
        <button type="button" onClick={() => setTab('cut')} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${tab === 'cut' ? 'bg-ink text-white' : 'text-steel'}`}><Scissors className="h-4 w-4" /> Cut tape</button>
      </div>

      {tab === 'receipt' ? (
        <Card className="max-w-4xl p-5 md:p-7">
          <form onSubmit={submitReceipt}>
            <div className="mb-5">
              <SearchBar value={productSearch} onChange={setProductSearch} placeholder="Search product to receive" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Select id="receipt-product" label="Product" value={receipt.product} onChange={setReceiptField('product')} required>
                <option value="">Select product</option>
                {products.map((product) => <option key={product._id} value={product._id}>{product.name} ({product.sku})</option>)}
              </Select>
              <Select id="receipt-vendor" label="Vendor" value={receipt.vendor} onChange={setReceiptField('vendor')} required>
                <option value="">Select vendor</option>
                {vendors.map((vendor) => <option key={vendor._id} value={vendor._id}>{vendor.name}</option>)}
              </Select>
              <Input id="roll-count" label="Number of rolls" type="number" min="1" max="1000" value={receipt.numberOfRolls} onChange={setReceiptField('numberOfRolls')} required />
              <Input id="roll-length" label="Length per roll (metres)" type="number" min="0.1" step="0.01" value={receipt.lengthPerRoll} onChange={setReceiptField('lengthPerRoll')} required />
              <Input id="purchase-date" label="Purchase date" type="date" value={receipt.purchaseDate} onChange={setReceiptField('purchaseDate')} required />
              <Input id="invoice" label="Invoice number" value={receipt.invoiceNumber} onChange={setReceiptField('invoiceNumber')} required />
              <Input id="purchase-price" label="Total purchase price" type="number" min="0" step="0.01" value={receipt.purchasePrice} onChange={setReceiptField('purchasePrice')} required />
              <Input id="receipt-notes" label="Notes" value={receipt.notes} onChange={setReceiptField('notes')} />
            </div>
            {(productsQuery.error || vendorsQuery.error) && <p className="mt-4 text-sm font-semibold text-red-700">{productsQuery.error?.message || vendorsQuery.error?.message}</p>}
            {receipt.numberOfRolls && receipt.lengthPerRoll && (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
                Total received: {(Number(receipt.numberOfRolls) * Number(receipt.lengthPerRoll)).toFixed(2)} metres
              </div>
            )}
            <Button type="submit" size="lg" disabled={receiving} className="mt-5">{receiving ? 'Recording...' : 'Record stock receipt'}</Button>
          </form>
        </Card>
      ) : (
        <Card className="max-w-3xl p-5 md:p-7">
          <form onSubmit={submitCut}>
            <div className="mb-5"><SearchBar value={rollSearch} onChange={setRollSearch} placeholder="Search product" /></div>
            <div className="grid gap-4 md:grid-cols-2">
              <Select id="cut-product" label="Product" value={cut.product} onChange={(event) => setCut({ product: event.target.value, roll: '', cutLength: '', notes: '' })} required>
                <option value="">Select product</option>
                {products.filter((product) => product.name.toLowerCase().includes(debouncedRollSearch.toLowerCase()) || product.sku.toLowerCase().includes(debouncedRollSearch.toLowerCase())).map((product) => (
                  <option key={product._id} value={product._id}>{product.name} ({product.sku})</option>
                ))}
              </Select>
              <Select id="cut-roll" label="Available roll" value={cut.roll} onChange={(event) => setCut((current) => ({ ...current, roll: event.target.value }))} required>
                <option value="">Select roll</option>
                {rollOptions.map((roll) => <option key={roll._id} value={roll._id}>{roll.rollId} · {roll.remainingLength} m</option>)}
              </Select>
              <Input id="cut-length" label="Required cut length (metres)" type="number" min="0.01" step="0.01" value={cut.cutLength} onChange={(event) => setCut((current) => ({ ...current, cutLength: event.target.value }))} required />
              <Input id="cut-notes" label="Job / order reference" value={cut.notes} onChange={(event) => setCut((current) => ({ ...current, notes: event.target.value }))} />
            </div>
            {rollQuery.error && <p className="mt-4 text-sm font-semibold text-red-700">{rollQuery.error.message}</p>}
            {selectedRoll && (
              <div className="mt-5 rounded-xl bg-slate-50 p-4">
                <div className="grid grid-cols-2 gap-3">
                  <div><p className="text-xs text-steel">Before cutting</p><p className="mt-1 text-lg font-black">{selectedRoll.remainingLength} m</p></div>
                  <div><p className="text-xs text-steel">After cutting</p><p className="mt-1 text-lg font-black text-brand">{remainingPreview === null ? '—' : `${remainingPreview.toFixed(2)} m`}</p></div>
                </div>
                <p className="mt-3 border-t border-line pt-3 text-xs leading-5 text-steel">Any unused length stays attached to this roll ID and remains available for the next job.</p>
              </div>
            )}
            <Button type="submit" size="lg" disabled={cutting || !selectedRoll || Number(cut.cutLength) <= 0 || Number(cut.cutLength) > selectedRoll.remainingLength} className="mt-5">{cutting ? 'Saving...' : 'Review cut'}</Button>
          </form>
        </Card>
      )}
      <Modal open={confirmCut} title="Confirm tape cut" onClose={() => setConfirmCut(false)}>
        {selectedRoll && (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="font-bold text-ink">{selectedRoll.rollId}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                <div><p className="text-xs text-steel">Current</p><p className="mt-1 font-black">{selectedRoll.remainingLength} m</p></div>
                <div><p className="text-xs text-steel">Cut</p><p className="mt-1 font-black text-brand">{Number(cut.cutLength).toFixed(2)} m</p></div>
                <div><p className="text-xs text-steel">Remaining</p><p className="mt-1 font-black">{remainingPreview?.toFixed(2)} m</p></div>
              </div>
            </div>
            <p className="text-sm text-steel">This will permanently update the roll and add a CUT transaction.</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={cutting} onClick={() => setConfirmCut(false)}>Cancel</Button>
              <Button disabled={cutting} onClick={saveCut}>{cutting ? 'Saving...' : 'Confirm and cut'}</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
