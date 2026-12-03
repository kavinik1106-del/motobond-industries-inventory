import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, CheckCircle2, Clock3, Download, Eye, Inbox, LockKeyhole, Mail, MessageSquareText, Phone, Search } from 'lucide-react';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import Input from '../../components/Input';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import { SkeletonCard } from '../../components/Skeleton';
import { useToast } from '../../context/ToastContext';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { enquiryService } from '../../services/enquiryService';

const statusLabels = {
  NEW: 'New',
  UNDER_REVIEW: 'Under review',
  RESPONDED: 'Responded',
  CLOSED: 'Closed'
};

const statusTones = {
  NEW: 'blue',
  UNDER_REVIEW: 'amber',
  RESPONDED: 'green',
  CLOSED: 'slate'
};

const formatDate = (value) => value ? new Date(value).toLocaleString() : '—';
const formatDateOnly = (value) => value
  ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value))
  : '—';
const formatPhone = (value) => value || '—';
const isFollowUpOverdue = (value) => value
  && new Date(value).toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10);

export default function EnquiriesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [adminKey, setAdminKey] = useState(() => enquiryService.getAdminKey());
  const [accessKeyInput, setAccessKeyInput] = useState('');
  const [accessError, setAccessError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState({ status: 'NEW', adminNotes: '', followUpAt: '' });
  const [draftId, setDraftId] = useState('');

  useEffect(() => setPage(1), [debouncedSearch, status, from, to, sort]);

  const listParams = {
    page,
    limit: 20,
    sort,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(status ? { status } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {})
  };
  const enquiriesQuery = useQuery({
    queryKey: ['enquiries', 'list', listParams],
    enabled: Boolean(adminKey),
    retry: (failureCount, error) => error.status !== 401 && failureCount < 3,
    queryFn: async ({ signal }) => {
      const response = await enquiryService.list(listParams, { signal });
      if (!Array.isArray(response.data.data) || !response.data.pagination) {
        throw new Error('Enquiry data was incomplete. Please retry the request.');
      }
      return response.data;
    }
  });
  const statsQuery = useQuery({
    queryKey: ['enquiry-stats'],
    enabled: Boolean(adminKey),
    retry: (failureCount, error) => error.status !== 401 && failureCount < 3,
    queryFn: async ({ signal }) => (await enquiryService.getStats({ signal })).data.data
  });
  const detailQuery = useQuery({
    queryKey: ['enquiries', 'detail', selectedId],
    enabled: Boolean(adminKey && selectedId),
    retry: (failureCount, error) => error.status !== 401 && failureCount < 3,
    queryFn: async ({ signal }) => (await enquiryService.get(selectedId, { signal })).data.data,
  });

  const clearAdminAccess = useCallback((message) => {
    enquiryService.clearAdminKey();
    setAdminKey('');
    setAccessKeyInput('');
    setAccessError(message);
    setSelectedId('');
    queryClient.removeQueries({ queryKey: ['enquiries'] });
    queryClient.removeQueries({ queryKey: ['enquiry-stats'] });
    queryClient.removeQueries({ queryKey: ['dashboard', 'admin-enquiries'] });
  }, [queryClient]);

  useEffect(() => {
    const unauthorized = [enquiriesQuery.error, statsQuery.error, detailQuery.error]
      .some((error) => error?.status === 401);
    if (unauthorized) clearAdminAccess('That admin access key was not accepted. Please try again.');
  }, [enquiriesQuery.error, statsQuery.error, detailQuery.error, clearAdminAccess]);

  const selectedEnquiry = detailQuery.data;
  useEffect(() => {
    if (!selectedEnquiry || draftId === selectedEnquiry._id) return;
    setDraft({
      status: selectedEnquiry.status,
      adminNotes: selectedEnquiry.adminNotes || '',
      followUpAt: selectedEnquiry.followUpAt ? new Date(selectedEnquiry.followUpAt).toISOString().slice(0, 10) : ''
    });
    setDraftId(selectedEnquiry._id);
  }, [selectedEnquiry, draftId]);

  const refreshEnquiries = () => {
    queryClient.invalidateQueries({ queryKey: ['enquiries'] });
    queryClient.invalidateQueries({ queryKey: ['enquiry-stats'] });
  };
  const handleAdminError = (error) => {
    if (error.status === 401) {
      clearAdminAccess('That admin access key was not accepted. Please try again.');
      return;
    }
    toast.error(error.message);
  };
  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }) => enquiryService.updateStatus(id, nextStatus),
    onSuccess: () => {
      toast.success('Enquiry status updated.');
      refreshEnquiries();
    },
    onError: handleAdminError
  });
  const notesMutation = useMutation({
    mutationFn: ({ id, notes }) => enquiryService.updateNotes(id, notes),
    onSuccess: () => {
      toast.success('Internal notes saved.');
      refreshEnquiries();
    },
    onError: handleAdminError
  });
  const followUpMutation = useMutation({
    mutationFn: ({ id, followUpAt }) => enquiryService.updateFollowUp(id, followUpAt || null),
    onSuccess: () => {
      toast.success('Follow-up date saved.');
      refreshEnquiries();
    },
    onError: handleAdminError
  });

  const exportEnquiries = async () => {
    try {
      const { page: ignoredPage, limit: ignoredLimit, ...filters } = listParams;
      const response = await enquiryService.export(filters);
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'motobond-enquiries.csv';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      toast.success('Enquiry CSV export downloaded.');
    } catch (error) {
      handleAdminError(error);
    }
  };

  const submitAdminKey = (event) => {
    event.preventDefault();
    if (!accessKeyInput.trim()) {
      setAccessError('Enter the admin access key to view enquiries.');
      return;
    }
    enquiryService.setAdminKey(accessKeyInput.trim());
    setAdminKey(accessKeyInput.trim());
    setAccessKeyInput('');
    setAccessError('');
  };

  if (!adminKey) {
    return (
      <>
        <Helmet><title>Enquiries | Motobond Industries</title></Helmet>
        <div className="mx-auto max-w-xl">
          <Card className="p-6 sm:p-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-brand">
              <LockKeyhole className="h-6 w-6" />
            </div>
            <h1 className="page-title">Enquiry management access</h1>
            <p className="muted mt-2">Enter the admin access key to view and manage customer enquiries.</p>
            <form className="mt-6 space-y-4" onSubmit={submitAdminKey}>
              <Input
                id="enquiry-admin-key"
                label="Admin access key"
                type="password"
                autoComplete="current-password"
                value={accessKeyInput}
                onChange={(event) => setAccessKeyInput(event.target.value)}
                required
              />
              {accessError && <p className="text-sm font-medium text-danger" role="alert">{accessError}</p>}
              <Button type="submit"><LockKeyhole className="h-4 w-4" /> Unlock enquiries</Button>
            </form>
          </Card>
        </div>
      </>
    );
  }

  const enquiries = enquiriesQuery.data?.data || [];
  const pagination = enquiriesQuery.data?.pagination;
  const stats = statsQuery.data;
  const summaryCards = [
    { label: 'All enquiries', value: stats?.total, filter: '', icon: MessageSquareText, tone: 'text-blue-700 bg-blue-50' },
    { label: 'New', value: stats?.new, filter: 'NEW', icon: Inbox, tone: 'text-blue-700 bg-blue-50' },
    { label: 'Under review', value: stats?.underReview, filter: 'UNDER_REVIEW', icon: Clock3, tone: 'text-amber-700 bg-amber-50' },
    { label: 'Responded', value: stats?.responded, filter: 'RESPONDED', icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Closed', value: stats?.closed, filter: 'CLOSED', icon: Archive, tone: 'text-slate-700 bg-slate-100' }
  ];

  return (
    <>
      <Helmet><title>Enquiries | Motobond Industries</title></Helmet>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-brand">Customer relationships</p>
          <h1 className="page-title mt-2">Enquiry management</h1>
          <p className="muted mt-1">Review product requests and keep customer responses coordinated.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => clearAdminAccess('')}><LockKeyhole className="h-4 w-4" /> Lock enquiries</Button>
          <Button type="button" variant="secondary" onClick={exportEnquiries} disabled={enquiriesQuery.isLoading}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div><h2 className="text-sm font-bold text-ink">Enquiry pipeline</h2><p className="mt-1 text-xs text-steel">Select a stage to filter the customer queue.</p></div>
        {status && <button type="button" onClick={() => setStatus('')} className="text-xs font-semibold text-brand hover:underline">Clear stage filter</button>}
      </div>
      {statsQuery.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{summaryCards.map(({ label }) => <SkeletonCard key={label} />)}</div>
      ) : statsQuery.error ? (
        <ErrorState message={statsQuery.error.message} onRetry={statsQuery.refetch} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {summaryCards.map(({ label, value, filter, icon: Icon, tone }) => (
            <button
              type="button"
              key={label}
              aria-pressed={status === filter}
              onClick={() => { setStatus((current) => current === filter ? '' : filter); setPage(1); }}
              className={`card w-full p-4 text-left transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-brand ${status === filter ? 'border-brand ring-2 ring-blue-100' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold text-steel">{label}</p>
                <span className={`grid h-9 w-9 place-items-center rounded-lg ${tone}`}><Icon className="h-4 w-4" /></span>
              </div>
              <p className="mt-2 text-2xl font-black text-ink">{Number(value || 0).toLocaleString()}</p>
            </button>
          ))}
        </div>
      )}

      <Card className="mt-6 p-4 md:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_170px_160px_160px_150px_auto] xl:items-end">
          <div className="relative">
            <Input id="enquiry-search" label="Search enquiries" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, company, email or reference" maxLength={120} />
            <Search className="pointer-events-none absolute right-3 top-9 h-4 w-4 text-slate-400" />
          </div>
          <div>
            <label className="label" htmlFor="enquiry-status-filter">Status</label>
            <select id="enquiry-status-filter" className="field" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <Input id="enquiry-from" label="Submitted from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          <Input id="enquiry-to" label="Submitted to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          <div>
            <label className="label" htmlFor="enquiry-sort">Sort by</label>
            <select id="enquiry-sort" className="field" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
          <Button type="button" variant="ghost" onClick={() => { setSearch(''); setStatus(''); setFrom(''); setTo(''); setSort('newest'); }}>Clear filters</Button>
        </div>
        {from && to && from > to && <p className="mt-3 text-xs font-semibold text-red-700" role="alert">The end date must be on or after the start date.</p>}
      </Card>

      <Card className="mt-4 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="font-bold text-ink">Customer enquiries</h2>
            <p className="mt-1 text-xs text-steel">{pagination?.total ?? 0} matching records</p>
          </div>
        </div>
        {enquiriesQuery.isLoading ? (
          <div className="space-y-3 p-5"><div className="h-10 animate-pulse rounded-lg bg-slate-100" /><div className="h-10 animate-pulse rounded-lg bg-slate-100" /><div className="h-10 animate-pulse rounded-lg bg-slate-100" /></div>
        ) : enquiriesQuery.error ? (
          <div className="p-5"><ErrorState message={enquiriesQuery.error.message} onRetry={enquiriesQuery.refetch} /></div>
        ) : enquiries.length ? (
          <>
            <div className="space-y-3 p-4 md:hidden">
              {enquiries.map((item) => (
                <article key={item._id} className="rounded-xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-all text-xs font-bold text-brand">{item.enquiryNumber}</p>
                      <h3 className="mt-1 font-bold text-ink">{item.customerName}</h3>
                      <p className="text-sm text-steel">{item.companyName}</p>
                    </div>
                    <Badge tone={statusTones[item.status]}>{statusLabels[item.status] || item.status}</Badge>
                  </div>
                  <div className="mt-3 grid gap-1 text-xs text-steel">
                    <a className="inline-flex items-center gap-2 break-all hover:text-brand" href={`mailto:${item.email}`}><Mail className="h-3.5 w-3.5 shrink-0" />{item.email}</a>
                    {item.phone && <a className="inline-flex items-center gap-2 hover:text-brand" href={`tel:${item.phone}`}><Phone className="h-3.5 w-3.5" />{item.phone}</a>}
                  </div>
                  <p className="mt-3 text-sm text-ink">{item.product?.name || 'Product unavailable'}{item.requiredQuantity ? ` · ${item.requiredQuantity} requested` : ''}</p>
                  {item.followUpAt && <p className="mt-2 text-xs font-semibold text-amber-800">Follow up by {formatDateOnly(item.followUpAt)}</p>}
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <time className="text-xs text-steel">{formatDate(item.createdAt)}</time>
                    <Button type="button" size="sm" variant="secondary" onClick={() => { setSelectedId(item._id); setDraftId(''); }}>Details <Eye className="h-4 w-4" /></Button>
                  </div>
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="data-table min-w-[1180px]">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-steel">
                  <tr>{['Reference', 'Customer', 'Company', 'Email', 'Phone', 'Product', 'Quantity', 'Status', 'Submitted', 'Follow-up', 'Actions'].map((heading) => <th key={heading} className="px-4 py-3 font-bold">{heading}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {enquiries.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 font-bold text-brand">{item.enquiryNumber}</td>
                      <td className="px-4 py-3 font-semibold text-ink">{item.customerName}</td>
                      <td className="px-4 py-3">{item.companyName}</td>
                      <td className="px-4 py-3"><a className="text-brand hover:underline" href={`mailto:${item.email}`}>{item.email}</a></td>
                      <td className="whitespace-nowrap px-4 py-3">{item.phone ? <a className="text-brand hover:underline" href={`tel:${item.phone}`}>{item.phone}</a> : '—'}</td>
                      <td className="px-4 py-3">{item.product?.name || 'Unavailable'}</td>
                      <td className="whitespace-nowrap px-4 py-3">{item.requiredQuantity || '—'}</td>
                      <td className="px-4 py-3"><Badge tone={statusTones[item.status]}>{statusLabels[item.status] || item.status}</Badge></td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-steel">{formatDate(item.createdAt)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-steel">{formatDateOnly(item.followUpAt)}</td>
                      <td className="px-4 py-3"><Button type="button" size="sm" variant="secondary" onClick={() => { setSelectedId(item._id); setDraftId(''); }}>Open <Eye className="h-4 w-4" /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pagination && <div className="p-4"><Pagination page={pagination.page} pages={pagination.pages} onPageChange={setPage} /></div>}
          </>
        ) : (
          <div className="p-5"><EmptyState title="No enquiries found" description="Try adjusting the filters or check back after a customer contacts Motobond Industries." /></div>
        )}
      </Card>

      <Modal open={Boolean(selectedId)} title={selectedEnquiry?.enquiryNumber || 'Enquiry details'} onClose={() => setSelectedId('')} size="max-w-3xl">
        {detailQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">{[1, 2, 3, 4].map((item) => <SkeletonCard key={item} />)}</div>
        ) : detailQuery.error ? (
          <ErrorState message={detailQuery.error.message} onRetry={detailQuery.refetch} />
        ) : selectedEnquiry ? (
          <div className="space-y-5">
            <div className="flex flex-col justify-between gap-3 rounded-xl bg-surface p-4 sm:flex-row sm:items-start">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-brand">{selectedEnquiry.enquiryNumber}</p>
                <h3 className="mt-1 text-lg font-black text-ink">{selectedEnquiry.customerName}</h3>
                <p className="text-sm font-semibold text-steel">{selectedEnquiry.companyName}</p>
              </div>
              <Badge tone={statusTones[selectedEnquiry.status]}>{statusLabels[selectedEnquiry.status] || selectedEnquiry.status}</Badge>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div><p className="text-xs font-bold uppercase text-steel">Email</p><a className="mt-1 inline-flex items-center gap-2 break-all text-sm font-semibold text-brand hover:underline" href={`mailto:${selectedEnquiry.email}`}><Mail className="h-4 w-4 shrink-0" />{selectedEnquiry.email}</a></div>
              <div><p className="text-xs font-bold uppercase text-steel">Phone</p><a className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline" href={`tel:${selectedEnquiry.phone}`}><Phone className="h-4 w-4" />{formatPhone(selectedEnquiry.phone)}</a></div>
              <div><p className="text-xs font-bold uppercase text-steel">Submitted</p><p className="mt-1 text-sm text-ink">{formatDate(selectedEnquiry.createdAt)}</p></div>
              <div><p className="text-xs font-bold uppercase text-steel">Required quantity</p><p className="mt-1 text-sm text-ink">{selectedEnquiry.requiredQuantity ?? 'Not specified'}</p></div>
            </div>

            <div className="rounded-xl border border-line p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-steel">Product interested in</p>
              <p className="mt-1 font-bold text-ink">{selectedEnquiry.product?.name || 'Product unavailable'}</p>
              {selectedEnquiry.product && <p className="mt-1 text-sm text-steel">{selectedEnquiry.product.sku} · {selectedEnquiry.product.category} · {selectedEnquiry.product.width} mm · {selectedEnquiry.product.thickness} μm · {selectedEnquiry.product.standardRollLength} m standard roll</p>}
            </div>

            <div className="rounded-xl border border-line p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-steel">Customer message</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink">{selectedEnquiry.message}</p>
            </div>

            <div className="rounded-xl border border-line p-4">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-bold text-ink">Follow-up tracking</h3>
                  <p className="mt-1 text-xs text-steel">
                    {selectedEnquiry.followUpAt ? `Currently scheduled for ${formatDateOnly(selectedEnquiry.followUpAt)}` : 'No follow-up date is scheduled.'}
                  </p>
                </div>
                <Badge tone={isFollowUpOverdue(selectedEnquiry.followUpAt) ? 'amber' : 'slate'}>
                  {isFollowUpOverdue(selectedEnquiry.followUpAt) ? 'Follow-up overdue' : 'Follow-up'}
                </Badge>
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="label" htmlFor="enquiry-follow-up">Next follow-up date</label>
                  <input
                    id="enquiry-follow-up"
                    className="field"
                    type="date"
                    value={draft.followUpAt}
                    onChange={(event) => setDraft((current) => ({ ...current, followUpAt: event.target.value }))}
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={followUpMutation.isPending || draft.followUpAt === (selectedEnquiry.followUpAt ? new Date(selectedEnquiry.followUpAt).toISOString().slice(0, 10) : '')}
                  onClick={() => followUpMutation.mutate({ id: selectedEnquiry._id, followUpAt: draft.followUpAt })}
                >
                  {followUpMutation.isPending ? 'Saving...' : draft.followUpAt ? 'Save follow-up' : 'Clear follow-up'}
                </Button>
              </div>
            </div>

            <div className="grid gap-4 border-t border-line pt-5 md:grid-cols-2">
              <div>
                <label className="label" htmlFor="enquiry-edit-status">Update status</label>
                <div className="flex gap-2">
                  <select id="enquiry-edit-status" className="field" value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))}>
                    {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <Button type="button" disabled={statusMutation.isPending || draft.status === selectedEnquiry.status} onClick={() => statusMutation.mutate({ id: selectedEnquiry._id, nextStatus: draft.status })}>
                    {statusMutation.isPending ? 'Saving...' : 'Save'}
                  </Button>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="enquiry-admin-notes">Internal admin notes</label>
                <textarea id="enquiry-admin-notes" className="field min-h-28 resize-y" maxLength={5000} value={draft.adminNotes} onChange={(event) => setDraft((current) => ({ ...current, adminNotes: event.target.value }))} placeholder="Record follow-up details for the Motobond Industries team..." />
                <Button type="button" className="mt-2" variant="secondary" disabled={notesMutation.isPending || draft.adminNotes === (selectedEnquiry.adminNotes || '')} onClick={() => notesMutation.mutate({ id: selectedEnquiry._id, notes: draft.adminNotes })}>
                  <MessageSquareText className="h-4 w-4" /> {notesMutation.isPending ? 'Saving...' : 'Save notes'}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
