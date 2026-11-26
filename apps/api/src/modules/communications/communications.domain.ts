export type NoticeImportance = 'normal' | 'emergency';
export type NoticeTargetScope = 'all_residents' | 'selected_residents' | 'floor' | 'rooms';
export type NoticeStatus = 'draft' | 'published' | 'withdrawn';

export interface ResidentTargetContext {
  residentId: string | null;
  roomCode: string | null;
  floor: number | null;
}

export interface NoticeTargetRule {
  targetScope: string;
  targetFilter: string | null;
  recipientResidentIds: readonly string[];
}

export interface DirectoryResidentRecord {
  id: string;
  userId: string;
  fullName: string;
  roomCode: string;
  floor: number | null;
  floorName: string;
}

export interface NoticeRecipientReadStatus {
  residentId: string;
  roomCode: string;
  residentName: string;
  readAt: string | null;
}

export interface NoticeSummaryMetrics {
  total: number;
  published: number;
  draft: number;
  withdrawn: number;
  activeEmergency: number;
  totalDelivered: number;
  totalRead: number;
  readPercent: number;
}

export interface SnapshottedNoticeRecipient {
  residentId: string;
  userId?: string | null;
  residentName?: string | null;
  roomCode?: string | null;
  floor?: number | null;
}

export function buildNoticeEtag(id: string, lockVersion: number): string {
  return `W/"ntc-${id}-v${lockVersion}"`;
}

export function matchesNoticeIfMatch(
  expectedEtag: string,
  ifMatchHeader?: string | null,
): boolean {
  if (!ifMatchHeader) return true;
  const trimmed = ifMatchHeader.trim();
  if (!trimmed || trimmed === '*') return false;
  return trimmed === expectedEtag;
}

export function matchesNoticeTarget(
  notice: NoticeTargetRule,
  resident: ResidentTargetContext,
): boolean {
  if (!resident.residentId || !resident.roomCode) {
    return false;
  }

  if (notice.targetScope === 'all_residents') {
    return true;
  }

  if (notice.targetScope === 'selected_residents') {
    return notice.recipientResidentIds.includes(resident.residentId);
  }

  if (!notice.targetFilter) {
    return false;
  }

  const tokens = notice.targetFilter
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (notice.targetScope === 'floor' && resident.floor !== null) {
    return tokens.includes(String(resident.floor));
  }

  if (notice.targetScope === 'rooms') {
    return tokens.includes(resident.roomCode.toLowerCase());
  }

  return false;
}

export function canEditNotice(status: string): boolean {
  return status === 'draft' || status === 'published';
}

export function canPublishNotice(status: string): boolean {
  return status === 'draft';
}

export function canWithdrawNotice(status: string): boolean {
  return status === 'published';
}

export function canDeleteDraftNotice(
  status: string,
  revisionCount: number,
  readCount: number,
): boolean {
  return status === 'draft' && revisionCount === 0 && readCount === 0;
}

export function isNoticeExpiredAt(
  notice: { status: string; expiresAt: Date | null },
  now: Date = new Date(),
): boolean {
  return (
    notice.status === 'published' &&
    notice.expiresAt !== null &&
    notice.expiresAt.getTime() <= now.getTime()
  );
}

export function isNoticeVisibleToResidentAt(
  notice: { status: string; visibleFrom: Date | null; expiresAt: Date | null },
  now: Date = new Date(),
): boolean {
  if (notice.status !== 'published') return false;
  if (notice.visibleFrom !== null && notice.visibleFrom.getTime() > now.getTime()) {
    return false;
  }
  if (notice.expiresAt !== null && notice.expiresAt.getTime() <= now.getTime()) {
    return false;
  }
  return true;
}

export function resolveTargetedDirectoryResidents(
  notice: NoticeTargetRule,
  directory: readonly DirectoryResidentRecord[],
): DirectoryResidentRecord[] {
  return directory.filter((resident) =>
    matchesNoticeTarget(notice, {
      residentId: resident.id,
      roomCode: resident.roomCode === 'Chưa gán phòng' ? null : resident.roomCode,
      floor: resident.floor,
    }),
  );
}

export function buildNoticeRecipientsReadList(
  notice: NoticeTargetRule,
  directory: readonly DirectoryResidentRecord[],
  readsByUserId: ReadonlyMap<string, string>,
): NoticeRecipientReadStatus[] {
  const targeted = resolveTargetedDirectoryResidents(notice, directory);

  return targeted.map((resident) => ({
    residentId: resident.id,
    roomCode: resident.roomCode,
    residentName: resident.fullName,
    readAt: readsByUserId.get(resident.userId) ?? null,
  }));
}

export function buildSnapshottedRecipientsReadList(
  snapshot: readonly SnapshottedNoticeRecipient[],
  directory: readonly DirectoryResidentRecord[],
  readsByUserId: ReadonlyMap<string, string>,
): NoticeRecipientReadStatus[] {
  const directoryById = new Map(directory.map((d) => [d.id, d]));
  return snapshot.map((item) => {
    const fallback = directoryById.get(item.residentId);
    const userId = item.userId ?? fallback?.userId ?? null;
    return {
      residentId: item.residentId,
      roomCode: item.roomCode ?? fallback?.roomCode ?? 'Đã trả phòng',
      residentName: item.residentName ?? fallback?.fullName ?? 'Cư dân cũ',
      readAt: userId ? (readsByUserId.get(userId) ?? null) : null,
    };
  });
}

export function summarizeNotices(
  notices: readonly {
    status: string;
    importance: string;
    recipients: readonly { readAt: string | null }[];
  }[],
): NoticeSummaryMetrics {
  let published = 0;
  let draft = 0;
  let withdrawn = 0;
  let activeEmergency = 0;
  let totalDelivered = 0;
  let totalRead = 0;

  for (const notice of notices) {
    if (notice.status === 'published') {
      published += 1;
      if (notice.importance === 'emergency') {
        activeEmergency += 1;
      }
      totalDelivered += notice.recipients.length;
      for (const r of notice.recipients) {
        if (r.readAt !== null) {
          totalRead += 1;
        }
      }
    } else if (notice.status === 'draft') {
      draft += 1;
    } else if (notice.status === 'withdrawn') {
      withdrawn += 1;
    }
  }

  const readPercent =
    totalDelivered > 0 ? Math.round((totalRead / totalDelivered) * 100) : 0;

  return {
    total: notices.length,
    published,
    draft,
    withdrawn,
    activeEmergency,
    totalDelivered,
    totalRead,
    readPercent,
  };
}

export function sortResidentNoticesNewestFirst<
  T extends { publishedAt: string | null; id: string },
>(notices: readonly T[]): T[] {
  return [...notices].sort((a, b) => {
    const timeA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const timeB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    if (timeB !== timeA) return timeB - timeA;
    return b.id.localeCompare(a.id);
  });
}
