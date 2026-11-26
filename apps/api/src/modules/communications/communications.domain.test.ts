import { describe, expect, it } from 'vitest';
import {
  buildNoticeRecipientsReadList,
  canDeleteDraftNotice,
  canEditNotice,
  canPublishNotice,
  canWithdrawNotice,
  isNoticeExpiredAt,
  isNoticeVisibleToResidentAt,
  matchesNoticeTarget,
  sortResidentNoticesNewestFirst,
  summarizeNotices,
  type DirectoryResidentRecord,
} from './communications.domain.js';

const DIRECTORY: DirectoryResidentRecord[] = [
  {
    id: 'res-1',
    userId: 'usr-1',
    fullName: 'Nguyễn Minh Anh',
    roomCode: 'P101',
    floor: 1,
    floorName: 'Tầng 1',
  },
  {
    id: 'res-2',
    userId: 'usr-2',
    fullName: 'Trần Quốc Bảo',
    roomCode: 'P201',
    floor: 2,
    floorName: 'Tầng 2',
  },
];

describe('communications.domain', () => {
  it('matches all_residents, selected_residents, floor, and rooms targets accurately', () => {
    expect(
      matchesNoticeTarget(
        { targetScope: 'all_residents', targetFilter: null, recipientResidentIds: [] },
        { residentId: 'res-1', roomCode: 'P101', floor: 1 },
      ),
    ).toBe(true);

    expect(
      matchesNoticeTarget(
        {
          targetScope: 'selected_residents',
          targetFilter: null,
          recipientResidentIds: ['res-2'],
        },
        { residentId: 'res-1', roomCode: 'P101', floor: 1 },
      ),
    ).toBe(false);

    expect(
      matchesNoticeTarget(
        {
          targetScope: 'selected_residents',
          targetFilter: null,
          recipientResidentIds: ['res-2'],
        },
        { residentId: 'res-2', roomCode: 'P201', floor: 2 },
      ),
    ).toBe(true);

    expect(
      matchesNoticeTarget(
        { targetScope: 'floor', targetFilter: '2, 3', recipientResidentIds: [] },
        { residentId: 'res-2', roomCode: 'P201', floor: 2 },
      ),
    ).toBe(true);

    expect(
      matchesNoticeTarget(
        { targetScope: 'rooms', targetFilter: 'P101, P102', recipientResidentIds: [] },
        { residentId: 'res-1', roomCode: 'P101', floor: 1 },
      ),
    ).toBe(true);

    // M11: Cư dân đã trả phòng / chưa có phòng không được nhận thông báo all_residents
    expect(
      matchesNoticeTarget(
        { targetScope: 'all_residents', targetFilter: null, recipientResidentIds: [] },
        { residentId: 'res-former', roomCode: null, floor: null },
      ),
    ).toBe(false);
  });

  it('enforces notice lifecycle state guards', () => {
    expect(canEditNotice('draft')).toBe(true);
    expect(canEditNotice('published')).toBe(true);
    expect(canEditNotice('withdrawn')).toBe(false);

    expect(canPublishNotice('draft')).toBe(true);
    expect(canPublishNotice('published')).toBe(false);

    expect(canWithdrawNotice('published')).toBe(true);
    expect(canWithdrawNotice('draft')).toBe(false);
    expect(canWithdrawNotice('withdrawn')).toBe(false);

    expect(canDeleteDraftNotice('draft', 0, 0)).toBe(true);
    expect(canDeleteDraftNotice('draft', 1, 0)).toBe(false);
    expect(canDeleteDraftNotice('draft', 0, 1)).toBe(false);
    expect(canDeleteDraftNotice('published', 1, 0)).toBe(false);
    expect(canDeleteDraftNotice('withdrawn', 1, 0)).toBe(false);
  });

  it('builds recipient read list and summarizes metrics', () => {
    const reads = new Map<string, string>([['usr-1', '2026-11-24T08:00:00.000Z']]);
    const recipients = buildNoticeRecipientsReadList(
      { targetScope: 'all_residents', targetFilter: null, recipientResidentIds: [] },
      DIRECTORY,
      reads,
    );
    expect(recipients).toHaveLength(2);
    expect(recipients[0]?.readAt).toBe('2026-11-24T08:00:00.000Z');
    expect(recipients[1]?.readAt).toBeNull();

    const summary = summarizeNotices([
      { status: 'published', importance: 'emergency', recipients },
      { status: 'draft', importance: 'normal', recipients: [] },
      { status: 'withdrawn', importance: 'normal', recipients: [] },
    ]);
    expect(summary).toEqual({
      total: 3,
      published: 1,
      draft: 1,
      withdrawn: 1,
      activeEmergency: 1,
      totalDelivered: 2,
      totalRead: 1,
      readPercent: 50,
    });
  });

  it('sorts resident notices newest-first by publishedAt', () => {
    const sorted = sortResidentNoticesNewestFirst([
      { id: 'n-old', publishedAt: '2026-11-20T08:00:00.000Z' },
      { id: 'n-new', publishedAt: '2026-11-24T09:00:00.000Z' },
      { id: 'n-mid', publishedAt: '2026-11-22T12:00:00.000Z' },
    ]);
    expect(sorted.map((n) => n.id)).toEqual(['n-new', 'n-mid', 'n-old']);
  });

  it('evaluates display schedule window (visibleFrom) and expiration (expiresAt)', () => {
    const now = new Date('2026-11-24T10:00:00.000Z');

    // Scheduled in future -> not visible yet
    expect(
      isNoticeVisibleToResidentAt(
        {
          status: 'published',
          visibleFrom: new Date('2026-11-25T08:00:00.000Z'),
          expiresAt: new Date('2026-11-28T08:00:00.000Z'),
        },
        now,
      ),
    ).toBe(false);

    // Within active window -> visible and not expired
    expect(
      isNoticeVisibleToResidentAt(
        {
          status: 'published',
          visibleFrom: new Date('2026-11-24T08:00:00.000Z'),
          expiresAt: new Date('2026-11-25T08:00:00.000Z'),
        },
        now,
      ),
    ).toBe(true);
    expect(
      isNoticeExpiredAt(
        { status: 'published', expiresAt: new Date('2026-11-25T08:00:00.000Z') },
        now,
      ),
    ).toBe(false);

    // Past expiresAt -> expired & not visible
    expect(
      isNoticeExpiredAt(
        { status: 'published', expiresAt: new Date('2026-11-24T09:59:59.000Z') },
        now,
      ),
    ).toBe(true);
    expect(
      isNoticeVisibleToResidentAt(
        {
          status: 'published',
          visibleFrom: new Date('2026-11-20T08:00:00.000Z'),
          expiresAt: new Date('2026-11-24T09:59:59.000Z'),
        },
        now,
      ),
    ).toBe(false);
  });
});
