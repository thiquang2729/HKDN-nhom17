export interface PaymentAllocationResult {
  allocatedVnd: number;
  excessVnd: number;
  newOutstandingVnd: number;
  nextStatus: 'paid' | 'partially_paid';
}

export function allocatePayment(
  currentOutstandingVnd: number,
  paymentAmountVnd: number,
): PaymentAllocationResult {
  if (currentOutstandingVnd <= 0) {
    return {
      allocatedVnd: 0,
      excessVnd: Math.max(0, Math.round(paymentAmountVnd)),
      newOutstandingVnd: 0,
      nextStatus: 'paid',
    };
  }
  const amount = Math.max(0, Math.round(paymentAmountVnd));
  const allocatedVnd = Math.min(currentOutstandingVnd, amount);
  const excessVnd = Math.max(0, amount - allocatedVnd);
  const newOutstandingVnd = Math.max(0, currentOutstandingVnd - allocatedVnd);

  return {
    allocatedVnd,
    excessVnd,
    newOutstandingVnd,
    nextStatus: newOutstandingVnd === 0 ? 'paid' : 'partially_paid',
  };
}
