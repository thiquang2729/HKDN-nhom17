import { describe, expect, it } from 'vitest';
import {
  buildTicketEtag,
  buildTicketNumber,
  canOperatorTransition,
  canResidentAcceptOrReopen,
  checkTicketVersionMatch,
  isEligibleOccupancyContractStatus,
  summarizeTickets,
  validateCostUpdate,
  validateTicketAttachments,
} from './tickets.domain.js';

describe('tickets.domain', () => {
  it('builds and verifies ETag / expectedVersion accurately', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const etag = buildTicketEtag(id, 3);
    expect(etag).toBe(`W/"ticket-${id}-v3"`);

    expect(
      checkTicketVersionMatch({
        currentVersion: 3,
        ifMatchHeader: etag,
        expectedVersion: 3,
        ticketId: id,
      }),
    ).toEqual({ ok: true });

    expect(
      checkTicketVersionMatch({
        currentVersion: 3,
        ifMatchHeader: `W/"ticket-${id}-v2"`,
        ticketId: id,
      }),
    ).toMatchObject({ ok: false, status: 412 });

    expect(
      checkTicketVersionMatch({
        currentVersion: 3,
        expectedVersion: 2,
        ticketId: id,
      }),
    ).toMatchObject({ ok: false, status: 409 });
  });

  it('enforces operator transition rules and blocks completed/reopened', () => {
    expect(canOperatorTransition('new', 'assigned')).toEqual({ ok: true });
    expect(canOperatorTransition('reopened', 'in_progress')).toEqual({ ok: true });
    expect(canOperatorTransition('in_progress', 'awaiting_acceptance')).toEqual({ ok: true });
    expect(canOperatorTransition('assigned', 'cancelled')).toEqual({ ok: true });

    // Operator cannot self-complete or reopen on behalf of resident
    expect(canOperatorTransition('awaiting_acceptance', 'completed').ok).toBe(false);
    expect(canOperatorTransition('awaiting_acceptance', 'reopened').ok).toBe(false);

    // Terminal states are immutable
    expect(canOperatorTransition('completed', 'in_progress').ok).toBe(false);
    expect(canOperatorTransition('cancelled', 'in_progress').ok).toBe(false);
  });

  it('allows resident acceptance/reopen only when awaiting_acceptance', () => {
    expect(canResidentAcceptOrReopen('awaiting_acceptance')).toEqual({ ok: true });
    expect(canResidentAcceptOrReopen('in_progress').ok).toBe(false);
    expect(canResidentAcceptOrReopen('completed').ok).toBe(false);
  });

  it('validates media limits: max 5 images, max 1 video <= 30s', () => {
    const okList = [
      ...Array.from({ length: 5 }, () => ({
        mediaKind: 'image' as const,
        mimeType: 'image/png',
      })),
      {
        mediaKind: 'video' as const,
        mimeType: 'video/mp4',
        durationSeconds: 30,
      },
    ];
    expect(validateTicketAttachments(okList)).toEqual({ ok: true });

    // 6 images -> rejected
    expect(
      validateTicketAttachments(
        Array.from({ length: 6 }, () => ({
          mediaKind: 'image' as const,
          mimeType: 'image/jpeg',
        })),
      ).ok,
    ).toBe(false);

    // 2 videos -> rejected
    expect(
      validateTicketAttachments([
        { mediaKind: 'video', mimeType: 'video/mp4', durationSeconds: 10 },
        { mediaKind: 'video', mimeType: 'video/webm', durationSeconds: 10 },
      ]).ok,
    ).toBe(false);

    // Video > 30s -> rejected
    expect(
      validateTicketAttachments([
        { mediaKind: 'video', mimeType: 'video/mp4', durationSeconds: 31 },
      ]).ok,
    ).toBe(false);

    // Video missing durationSeconds -> rejected (H16)
    expect(
      validateTicketAttachments([
        { mediaKind: 'video', mimeType: 'video/mp4', durationSeconds: null },
      ]).ok,
    ).toBe(false);

    // Spoofed magic bytes in image dataUrl -> rejected (H16)
    expect(
      validateTicketAttachments([
        {
          mediaKind: 'image',
          mimeType: 'image/png',
          dataUrl: 'data:image/png;base64,SGVsbG8gV29ybGQ=',
        },
      ]).ok,
    ).toBe(false);
  });

  it('validates repair cost allocation, signals ledger offset on expense change (H15), and protects billed surcharges', () => {
    // Expense > 0 -> valid
    expect(
      validateCostUpdate({
        existingAllocation: 'none',
        existingCostVnd: 0,
        existingSurchargeStatus: 'none',
        alreadyPostedToLedger: false,
        nextAllocation: 'expense',
        nextCostVnd: 250_000,
        hasContract: false,
      }),
    ).toEqual({ ok: true, nextSurchargeStatus: 'none', shouldOffsetExistingLedger: false });

    // Surcharge with contract -> unbilled
    expect(
      validateCostUpdate({
        existingAllocation: 'none',
        existingCostVnd: 0,
        existingSurchargeStatus: 'none',
        alreadyPostedToLedger: false,
        nextAllocation: 'surcharge',
        nextCostVnd: 180_000,
        hasContract: true,
      }),
    ).toEqual({ ok: true, nextSurchargeStatus: 'unbilled', shouldOffsetExistingLedger: false });

    // Surcharge without contract -> 409
    expect(
      validateCostUpdate({
        existingAllocation: 'none',
        existingCostVnd: 0,
        existingSurchargeStatus: 'none',
        alreadyPostedToLedger: false,
        nextAllocation: 'surcharge',
        nextCostVnd: 180_000,
        hasContract: false,
      }),
    ).toMatchObject({ ok: false, status: 409 });

    // Already posted to ledger -> triggers append-only offset (H15)
    expect(
      validateCostUpdate({
        existingAllocation: 'expense',
        existingCostVnd: 250_000,
        existingSurchargeStatus: 'none',
        alreadyPostedToLedger: true,
        nextAllocation: 'expense',
        nextCostVnd: 300_000,
        hasContract: true,
      }),
    ).toEqual({ ok: true, nextSurchargeStatus: 'none', shouldOffsetExistingLedger: true });

    // Already billed surcharge -> cannot overwrite
    expect(
      validateCostUpdate({
        existingAllocation: 'surcharge',
        existingCostVnd: 180_000,
        existingSurchargeStatus: 'billed',
        alreadyPostedToLedger: false,
        nextAllocation: 'none',
        nextCostVnd: 0,
        hasContract: true,
      }),
    ).toMatchObject({ ok: false, status: 409 });
  });

  it('computes operational summary without leaking facility financial totals', () => {
    const summary = summarizeTickets([
      { status: 'new', priority: 'urgent', rating: null },
      { status: 'reopened', priority: 'high', rating: null },
      { status: 'in_progress', priority: 'urgent', rating: null },
      { status: 'awaiting_acceptance', priority: 'normal', rating: null },
      { status: 'completed', priority: 'urgent', rating: 5 },
      { status: 'completed', priority: 'low', rating: 4 },
      { status: 'cancelled', priority: 'urgent', rating: null },
    ]);

    expect(summary).toEqual({
      total: 7,
      incomingCount: 2,
      activeCount: 1,
      awaitingAcceptanceCount: 1,
      completedCount: 2,
      cancelledCount: 1,
      urgentOpenCount: 2,
      averageRating: 4.5,
    });
    expect('totalCostVnd' in summary).toBe(false);
  });

  it('checks eligible occupancy contract statuses and formats ticket numbers', () => {
    expect(isEligibleOccupancyContractStatus('active')).toBe(true);
    expect(isEligibleOccupancyContractStatus('expired')).toBe(true);
    expect(isEligibleOccupancyContractStatus('settling')).toBe(true);
    expect(isEligibleOccupancyContractStatus('terminated')).toBe(false);
    expect(buildTicketNumber(new Date('2026-11-24T00:00:00Z'), 7)).toBe('SC-202611-0007');
  });
});
