import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UploadSimple, Bank, CreditCard, Copy, Check } from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { Enrollment, FeeRecord, FeeStatus } from '@/shared/lib/database.types';
import { formatBillingMonth, formatLKR, getCurrentBillingMonth } from '@/config/sriLanka';
import { compressImageFile } from '@/shared/lib/imageCompress';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input, Select } from '@/shared/ui/Input';
import { Badge, type BadgeTone } from '@/shared/ui/Badge';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { BankSlipIllustration } from '@/shared/ui/VectorIllustrations';
import { EmptyState, Skeleton } from '@/shared/ui/States';

const STATUS_TONE: Record<FeeStatus, BadgeTone> = {
  paid: 'success',
  waived: 'accent',
  pending: 'warning',
  rejected: 'danger',
  overdue: 'danger',
};

export function StudentFeesPage() {
  const { t } = useTranslation();
  const { tenant, profile } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [courseId, setCourseId] = useState('');
  const [billingMonth, setBillingMonth] = useState(getCurrentBillingMonth());
  const [slipRef, setSlipRef] = useState('');
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [copiedAcc, setCopiedAcc] = useState(false);

  const { data: enrollments = [] } = useQuery({
    queryKey: ['student-enrollments-fees', profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('enrollments')
        .select('*, courses(*)')
        .eq('student_id', profile!.id)
        .eq('status', 'active');
      return (data ?? []) as unknown as Enrollment[];
    },
  });

  const { data: fees = [], isLoading } = useQuery({
    queryKey: ['student-fees', profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('fees')
        .select('*, courses:course_id(id, title, monthly_fee_lkr)')
        .eq('student_id', profile!.id)
        .order('billing_month', { ascending: false });
      return (data ?? []) as unknown as FeeRecord[];
    },
  });

  const submitSlip = useMutation({
    mutationFn: async () => {
      const targetCourseId = courseId || enrollments[0]?.course_id;
      if (!targetCourseId || !slipFile || !tenant || !profile) {
        throw new Error('Select a course and attach your bank deposit slip photo.');
      }
      const enr = enrollments.find((e) => e.course_id === targetCourseId);
      const amount = enr?.fee_override_lkr ?? enr?.courses?.monthly_fee_lkr ?? 0;

      const compressed = await compressImageFile(slipFile, 1280, 0.78);
      const storagePath = `${tenant.id}/${profile.id}/${billingMonth}-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage
        .from('fee-slips')
        .upload(storagePath, compressed, { upsert: true });
      if (upErr) throw upErr;

      const { error: dbErr } = await supabase.from('fees').upsert(
        {
          tenant_id: tenant.id,
          student_id: profile.id,
          course_id: targetCourseId,
          billing_month: billingMonth,
          amount_lkr: amount,
          status: 'pending',
          payment_method: 'bank_slip',
          slip_storage_path: storagePath,
          slip_reference: slipRef.trim() || null,
          submitted_at: new Date().toISOString(),
          rejection_reason: null,
        },
        { onConflict: 'student_id,course_id,billing_month' }
      );
      if (dbErr) throw dbErr;
    },
    onSuccess: () => {
      toast.success('Bank deposit slip uploaded! Waiting for teacher approval.');
      setUploadOpen(false);
      setSlipFile(null);
      setSlipRef('');
      qc.invalidateQueries({ queryKey: ['student-fees'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Upload failed'),
  });

  const bank = tenant?.bank_details;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">{t('student.feeStatus')}</h1>
          <p className="text-sm text-muted mt-1">
            Upload your monthly bank deposit slip photo for teacher approval.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            leftIcon={<UploadSimple className="w-4 h-4" />}
            onClick={() => {
              setCourseId(enrollments[0]?.course_id ?? '');
              setUploadOpen(true);
            }}
            disabled={enrollments.length === 0}
          >
            {t('student.uploadSlip')}
          </Button>
          <Button variant="secondary" disabled leftIcon={<CreditCard className="w-4 h-4" />}>
            {t('student.payHereSoon')}
          </Button>
        </div>
      </div>

      {/* Teacher Bank Details Card */}
      {bank?.account_number && (
        <Card className="bg-surface-alt/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Bank className="w-6 h-6 text-tea shrink-0 mt-0.5" weight="duotone" />
            <div className="text-sm space-y-0.5">
              <p className="font-semibold">{t('fees.bankDetailsTitle')}</p>
              <p className="text-muted">
                {bank.bank_name} {bank.branch ? `(${bank.branch})` : ''} — {bank.account_name}
              </p>
              <p className="font-mono font-semibold text-base text-ink">{bank.account_number}</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={copiedAcc ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            onClick={() => {
              navigator.clipboard.writeText(bank.account_number ?? '');
              setCopiedAcc(true);
              toast.info('Account number copied.');
              setTimeout(() => setCopiedAcc(false), 2000);
            }}
          >
            {copiedAcc ? 'Copied' : 'Copy Account'}
          </Button>
        </Card>
      )}

      {isLoading ? (
        <Skeleton className="h-36" />
      ) : fees.length === 0 ? (
        <EmptyState
          icon={<BankSlipIllustration className="w-48 h-auto mx-auto" />}
          title="No fee submissions yet"
          description="Deposit your monthly class fee and upload a clear photo of the slip."
        />
      ) : (
        <div className="grid gap-3">
          {fees.map((fee) => (
            <Card key={fee.id} padding="sm" className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold">{formatBillingMonth(fee.billing_month)}</p>
                  <Badge tone={STATUS_TONE[fee.status]}>{t(`fees.${fee.status}`)}</Badge>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  {fee.courses?.title} • {formatLKR(fee.amount_lkr)}
                  {fee.slip_reference ? ` • Ref: ${fee.slip_reference}` : ''}
                </p>
                {fee.rejection_reason && (
                  <p className="text-xs text-terracotta mt-1">
                    Teacher note: {fee.rejection_reason} — please re-upload.
                  </p>
                )}
              </div>
              {fee.status === 'rejected' && (
                <Button
                  size="sm"
                  onClick={() => {
                    setCourseId(fee.course_id);
                    setBillingMonth(fee.billing_month);
                    setUploadOpen(true);
                  }}
                >
                  Re-upload Slip
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title={t('student.uploadSlip')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitSlip.mutate();
          }}
          className="space-y-4"
        >
          <Select label="Course" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            {enrollments.map((enr) => (
              <option key={enr.course_id} value={enr.course_id}>
                {enr.courses?.title} ({formatLKR(enr.fee_override_lkr ?? enr.courses?.monthly_fee_lkr ?? 0)})
              </option>
            ))}
          </Select>
          <Input
            type="month"
            label="Billing Month"
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
            required
          />
          <Input
            label="Bank Reference / Receipt Number (optional)"
            placeholder="e.g. CDM-88412"
            value={slipRef}
            onChange={(e) => setSlipRef(e.target.value)}
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium">Bank Deposit Slip Photo</label>
            <input
              type="file"
              accept="image/*"
              required
              onChange={(e) => setSlipFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm file:mr-3 file:py-2 file:px-3 file:rounded-control file:border file:border-hairline file:bg-surface-alt file:text-ink"
            />
            <p className="text-xs text-muted">
              Large camera photos are automatically compressed to save mobile data.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitSlip.isPending}>
              Submit Slip
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
