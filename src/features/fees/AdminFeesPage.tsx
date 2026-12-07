import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check, X, Eye, Receipt, WhatsappLogo } from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { FeeRecord, FeeStatus } from '@/shared/lib/database.types';
import {
  formatBillingMonth,
  formatLKR,
  getCurrentBillingMonth,
} from '@/config/sriLanka';
import { buildWhatsAppLink } from '@/shared/lib/whatsapp';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input, Select } from '@/shared/ui/Input';
import { Badge, type BadgeTone } from '@/shared/ui/Badge';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { EmptyState, Skeleton } from '@/shared/ui/States';

const STATUS_TONE: Record<FeeStatus, BadgeTone> = {
  paid: 'success',
  waived: 'accent',
  pending: 'warning',
  rejected: 'danger',
  overdue: 'danger',
};

export function AdminFeesPage() {
  const { t } = useTranslation();
  const { tenant, profile } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();

  const [month, setMonth] = useState(getCurrentBillingMonth());
  const [statusFilter, setStatusFilter] = useState('all');
  const [slipPreviewUrl, setSlipPreviewUrl] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<FeeRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const { data: fees = [], isLoading } = useQuery({
    queryKey: ['admin-fees', tenant?.id, month],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fees')
        .select('*, profiles:student_id(id, full_name, email, phone), courses:course_id(id, title, monthly_fee_lkr)')
        .eq('tenant_id', tenant!.id)
        .eq('billing_month', month)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as FeeRecord[];
    },
  });

  const reviewFee = useMutation({
    mutationFn: async ({
      id,
      status,
      reason,
    }: {
      id: string;
      status: FeeStatus;
      reason?: string;
    }) => {
      const { error } = await supabase
        .from('fees')
        .update({
          status,
          reviewed_by: profile?.id ?? null,
          reviewed_at: new Date().toISOString(),
          rejection_reason: reason ?? null,
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Fee status updated.');
      setRejectTarget(null);
      setRejectReason('');
      qc.invalidateQueries({ queryKey: ['admin-fees'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const openSlip = async (path: string) => {
    const { data, error } = await supabase.functions.invoke('get-signed-resource', {
      body: { bucket: 'fee-slips', path },
    });
    if (error || !data?.url) {
      toast.error('Could not load bank slip image.');
      return;
    }
    setSlipPreviewUrl(data.url);
  };

  const filtered = fees.filter((f) => statusFilter === 'all' || f.status === statusFilter);
  const collectedLkr = fees
    .filter((f) => f.status === 'paid')
    .reduce((sum, f) => sum + f.amount_lkr, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted">{formatBillingMonth(month)}</p>
          <h1 className="font-display text-3xl font-semibold mt-1">{t('nav.fees')}</h1>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-muted">Collected ({month})</p>
          <p className="stat-numeral text-2xl font-semibold text-tea">{formatLKR(collectedLkr)}</p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 max-w-xl">
        <Input type="month" label="Billing Month" value={month} onChange={(e) => setMonth(e.target.value)} />
        <Select label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="pending">Pending Review</option>
          <option value="paid">Paid</option>
          <option value="rejected">Rejected</option>
          <option value="overdue">Overdue</option>
          <option value="waived">Free Card</option>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-10 h-10" />}
          title="No fee records for this filter"
          description="When students upload bank deposit slips, they appear here for one-tap approval."
        />
      ) : (
        <div className="grid gap-3">
          {filtered.map((fee) => {
            const wa = buildWhatsAppLink(
              fee.profiles?.phone,
              `Hi ${fee.profiles?.full_name}, regarding your ${formatBillingMonth(fee.billing_month)} fee for ${fee.courses?.title ?? 'class'}.`
            );
            return (
              <Card key={fee.id} padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold">{fee.profiles?.full_name ?? 'Student'}</p>
                    <Badge tone={STATUS_TONE[fee.status]}>{t(`fees.${fee.status}`)}</Badge>
                    <span className="text-sm font-semibold text-tea">{formatLKR(fee.amount_lkr)}</span>
                  </div>
                  <p className="text-xs text-muted">
                    {fee.courses?.title} • Method: {fee.payment_method}
                    {fee.slip_reference ? ` • Ref: ${fee.slip_reference}` : ''}
                  </p>
                  {fee.rejection_reason && (
                    <p className="text-xs text-terracotta">Rejected: {fee.rejection_reason}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {fee.slip_storage_path && (
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Eye className="w-4 h-4" />}
                      onClick={() => void openSlip(fee.slip_storage_path!)}
                    >
                      View Slip
                    </Button>
                  )}
                  {fee.status !== 'paid' && (
                    <Button
                      size="sm"
                      leftIcon={<Check className="w-4 h-4" />}
                      onClick={() => reviewFee.mutate({ id: fee.id, status: 'paid' })}
                    >
                      {t('admin.approve')}
                    </Button>
                  )}
                  {fee.status === 'pending' && (
                    <Button
                      size="sm"
                      variant="danger"
                      leftIcon={<X className="w-4 h-4" />}
                      onClick={() => setRejectTarget(fee)}
                    >
                      {t('admin.reject')}
                    </Button>
                  )}
                  {fee.status !== 'waived' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => reviewFee.mutate({ id: fee.id, status: 'waived' })}
                    >
                      {t('admin.freeCard')}
                    </Button>
                  )}
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[38px] px-2.5 rounded-control border border-hairline inline-flex items-center"
                      aria-label="WhatsApp student"
                    >
                      <WhatsappLogo className="w-4 h-4 text-tea" weight="fill" />
                    </a>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(slipPreviewUrl)} onClose={() => setSlipPreviewUrl(null)} title="Bank Deposit Slip" size="lg">
        {slipPreviewUrl && (
          <img
            src={slipPreviewUrl}
            alt="Student bank deposit slip"
            className="w-full max-h-[70dvh] object-contain rounded-control border border-hairline"
          />
        )}
      </Modal>

      <Modal open={Boolean(rejectTarget)} onClose={() => setRejectTarget(null)} title="Reject Bank Slip">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!rejectTarget) return;
            reviewFee.mutate({ id: rejectTarget.id, status: 'rejected', reason: rejectReason.trim() });
          }}
          className="space-y-4"
        >
          <Input
            label="Reason for rejection"
            placeholder="e.g. Slip photo is blurry / wrong amount"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={reviewFee.isPending}>
              Reject Slip
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
