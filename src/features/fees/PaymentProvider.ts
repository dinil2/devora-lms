import type { FeeStatus } from '@/shared/lib/database.types';

export interface PaymentInitInput {
  tenantId: string;
  courseId: string;
  studentId: string;
  billingMonth: string;
  amountLkr: number;
}

export interface PaymentProvider {
  id: 'bank_slip' | 'payhere';
  labelKey: string;
  isConfigured: boolean;
  startPayment(input: PaymentInitInput): Promise<{ mode: 'manual_slip' | 'redirect'; redirectUrl?: string }>;
}

export const BankSlipPaymentProvider: PaymentProvider = {
  id: 'bank_slip',
  labelKey: 'student.uploadSlip',
  isConfigured: true,
  async startPayment() {
    return { mode: 'manual_slip' };
  },
};

/**
 * PayHere Sri Lanka Online Payment Adapter (stubbed for Post-MVP activation).
 * Wire merchant_id + payhere-webhook Edge Function here without changing UI callers.
 */
export const PayHerePaymentProvider: PaymentProvider = {
  id: 'payhere',
  labelKey: 'student.payHereSoon',
  isConfigured: false,
  async startPayment() {
    throw new Error('PayHere online checkout is not configured for this classroom yet.');
  },
};

/**
 * Pure domain helper used by both UI badges and unit tests to evaluate
 * whether a student has unlocked a billing month.
 */
export function isMonthFeeUnlocked(params: {
  feeLockEnabled: boolean;
  isFreeCard: boolean;
  feeStatus: FeeStatus | null | undefined;
}): boolean {
  if (!params.feeLockEnabled) return true;
  if (params.isFreeCard) return true;
  return params.feeStatus === 'paid' || params.feeStatus === 'waived';
}
