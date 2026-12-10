'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Maximize2,
  MessageCircle,
  Minimize2,
  Paperclip,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  Bubble,
  BubbleContent,
  BubbleGroup,
} from '@/components/ui/bubble';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { Skeleton } from '@/components/ui/skeleton';

type ChatRoom = {
  id: string;
  code: string;
  floor?: number | null;
  lastMessage?: {
    text?: string | null | undefined;
    createdAt?: string | undefined;
  } | null;
};

type ChatMessage = {
  id: string;
  roomId: string;
  senderUserId: string;
  senderName?: string;
  text?: string | null;
  mediaKind?: string | null;
  fileId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  createdAt: string;
};

type MessageCluster = {
  key: string;
  senderUserId: string;
  senderName: string;
  mine: boolean;
  items: ChatMessage[];
};

function groupMessages(
  messages: ChatMessage[],
  userId: string,
  resident: boolean,
): MessageCluster[] {
  const clusters: MessageCluster[] = [];
  for (const m of messages) {
    const mine = m.senderUserId === userId;
    const prev = clusters[clusters.length - 1];
    const prevLast = prev?.items[prev.items.length - 1];
    const sameSender =
      prev &&
      prev.senderUserId === m.senderUserId &&
      prevLast &&
      Math.abs(Date.parse(m.createdAt) - Date.parse(prevLast.createdAt)) <=
        5 * 60 * 1000;

    if (sameSender && prev) {
      prev.items.push(m);
    } else {
      clusters.push({
        key: m.id,
        senderUserId: m.senderUserId,
        senderName:
          m.senderName || (mine ? 'Bạn' : resident ? 'Chủ nhà' : 'Cư dân'),
        mine,
        items: [m],
      });
    }
  }
  return clusters;
}

export default function RoomChatWidget({
  resident = false,
  initialTenantId = '',
  onUnreadChange,
  hideLauncher = false,
}: {
  resident?: boolean;
  hideLauncher?: boolean;
  initialTenantId?: string;
  onUnreadChange?: (count: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showConversation, setShowConversation] = useState(false);
  const [query, setQuery] = useState('');
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [tenantId, setTenantId] = useState(initialTenantId);
  const [userId, setUserId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [loadedMessagesRoomId, setLoadedMessagesRoomId] = useState('');
  const chatLoading = resident && (!roomsLoaded || Boolean(roomId && loadedMessagesRoomId !== roomId));
  const [text, setText] = useState('');
  const [draftImage, setDraftImage] = useState<{
    roomId: string;
    file: File;
    previewUrl: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const pendingImage = draftImage?.roomId === roomId ? draftImage : null;
  useEffect(() => {
    return () => {
      if (draftImage) URL.revokeObjectURL(draftImage.previewUrl);
    };
  }, [draftImage]);
  const [error, setError] = useState('');
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [imagePreview, setImagePreview] = useState<{ url: string; name: string } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const readKey =
    tenantId && userId && roomId
      ? `hkdn:chat-read:${tenantId}:${userId}:${roomId}`
      : '';
  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === roomId),
    [rooms, roomId],
  );
  const headers = useMemo<Record<string, string>>(
    () => (tenantId ? { 'X-Tenant-Id': tenantId } : {}),
    [tenantId],
  );

  const loadRooms = useCallback(async () => {
    try {
      const r = await fetch('/api/v1/mc/chat/rooms', {
        credentials: 'include',
        headers: initialTenantId ? { 'X-Tenant-Id': initialTenantId } : {},
      });
      const d = (await r.json()) as {
        rooms?: ChatRoom[];
        tenantId?: string;
        userId?: string;
        error?: string;
      };
      if (!r.ok) {
        throw new Error(d.error || 'Không tải được danh sách phòng chat.');
      }
      setRooms(d.rooms ?? []);
      if (d.tenantId) setTenantId(d.tenantId);
      if (d.userId) setUserId(d.userId);
      setRoomId((cur) =>
        cur && d.rooms?.some((x) => x.id === cur)
          ? cur
          : resident
            ? (d.rooms?.[0]?.id ?? '')
            : cur || d.rooms?.[0]?.id || '',
      );
      setError('');
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Không tải được danh sách phòng chat.',
      );
    } finally {
      setRoomsLoaded(true);
    }
  }, [initialTenantId, resident]);

  const loadMessages = useCallback(
    async (id: string) => {
      if (!id) {
        setMessages([]);
        return;
      }
      try {
        const r = await fetch(
          `/api/v1/mc/chat/rooms/${encodeURIComponent(id)}/messages`,
          { credentials: 'include', headers },
        );
        const d = (await r.json()) as {
          messages?: ChatMessage[];
          error?: string;
        };
        if (!r.ok) throw new Error(d.error || 'Không tải được tin nhắn.');
        setMessages(d.messages ?? []);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : 'Không tải được tin nhắn.',
        );
      } finally {
        setLoadedMessagesRoomId(id);
      }
    },
    [headers],
  );

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    const openChat = () => {
      setOpen(true);
      void loadRooms();
    };
    window.addEventListener('hkdn:open-room-chat', openChat);
    return () => window.removeEventListener('hkdn:open-room-chat', openChat);
  }, [loadRooms]);

  useEffect(() => {
    if (roomId && tenantId) void loadMessages(roomId);
  }, [roomId, tenantId, loadMessages]);

  // Only open a single SSE connection for the currently active room when the chat panel is open
  // to avoid exhausting the browser's 6-connection-per-origin HTTP/1.1 limit.
  const roomStreamKey = open && roomId ? roomId : '';

  useEffect(() => {
    if (!tenantId || !roomStreamKey) return;
    const streams = roomStreamKey
      .split(',')
      .filter(Boolean)
      .map((id) => {
        const es = new EventSource(
          `/api/v1/mc/chat/rooms/${encodeURIComponent(id)}/events?tenantId=${encodeURIComponent(tenantId)}`,
          { withCredentials: true },
        );
        es.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data) as
              | ChatMessage
              | { message: ChatMessage };
            const m = 'message' in payload ? payload.message : payload;
            if (!m?.id) return;
            if (m.roomId === roomId) {
              setMessages((cur) =>
                cur.some((x) => x.id === m.id) ? cur : [...cur, m],
              );
            }
            setRooms((cur) =>
              cur.map((room) =>
                room.id === m.roomId
                  ? {
                      ...room,
                      lastMessage: {
                        text: m.text ?? null,
                        createdAt: m.createdAt,
                      },
                    }
                  : room,
              ),
            );
          } catch {
            // ignore malformed SSE event
          }
        };
        return es;
      });
    return () => streams.forEach((es) => es.close());
  }, [roomId, roomStreamKey, tenantId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const missingIds = [
        ...new Set(
          messages
            .filter((m) => m.fileId && !mediaUrls[m.fileId])
            .map((m) => m.fileId!),
        ),
      ];
      for (const id of missingIds) {
        try {
          const r = await fetch(
            `/api/v1/me/files/${encodeURIComponent(id)}/url`,
            { credentials: 'include', headers },
          );
          const d = (await r.json()) as { url?: string };
          if (r.ok && d.url && !cancelled) {
            setMediaUrls((cur) => ({ ...cur, [id]: d.url! }));
          }
        } catch {
          // ignore media fetch error
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [messages, headers, mediaUrls]);

  // Read only incoming messages actually loaded in the visible conversation.
  const [readRevision, setReadRevision] = useState(0);
  useEffect(() => {
    if (!resident || !open || !readKey) return;
    const mark = () => {
      if (document.hidden) return;
      const latest = messages
        .filter((m) => m.roomId === roomId)
        .reduce((a, m) => (m.createdAt > a ? m.createdAt : a), '');
      if (latest && latest > (localStorage.getItem(readKey) ?? '')) {
        localStorage.setItem(readKey, latest);
        setReadRevision((n) => n + 1);
      }
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, [resident, open, readKey, messages, roomId]);

  useEffect(() => {
    if (!resident || !onUnreadChange) return;
    if (!readKey) {
      onUnreadChange(0);
      return;
    }
    let active = true;
    let running = false;
    const controller = new AbortController();
    const refresh = async () => {
      if (running) return;
      running = true;
      try {
        const params = new URLSearchParams();
        const after = localStorage.getItem(readKey);
        if (after) params.set('after', after);
        const res = await fetch(
          `/api/v1/mc/chat/rooms/${encodeURIComponent(roomId)}/unread?${params}`,
          { credentials: 'include', headers, signal: controller.signal },
        );
        if (res.ok) {
          const result = (await res.json()) as { unreadCount?: number };
          if (active) onUnreadChange(Number(result.unreadCount) || 0);
        }
      } catch {
        // ignore transient error
      } finally {
        running = false;
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [resident, readKey, roomId, headers, onUnreadChange, readRevision, messages]);

  useEffect(() => {
    if (!resident || !open || !roomId || !tenantId) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadMessages(roomId);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [resident, open, roomId, tenantId, loadMessages]);

  const send = async (file?: File) => {
    if ((!text.trim() && !file) || !roomId || busy) return;
    setBusy(true);
    setError('');
    try {
      let fileId: string | undefined;
      let mediaKind: string | undefined;
      if (file) {
        if (
          !file.type.startsWith('image/') &&
          !file.type.startsWith('video/')
        ) {
          throw new Error('Chỉ hỗ trợ gửi ảnh hoặc video.');
        }
        if (file.size > 15 * 1024 * 1024) {
          throw new Error('Ảnh/video phải nhỏ hơn 15 MB.');
        }
        const form = new FormData();
        form.append('file', file);
        form.append('purpose', 'ticket_attachment');
        if (tenantId) form.append('tenantId', tenantId);
        const up = await fetch('/api/v1/me/files/upload', {
          method: 'POST',
          body: form,
          credentials: 'include',
          headers,
        });
        const ud = (await up.json()) as { id?: string; error?: string };
        if (!up.ok) throw new Error(ud.error || 'Tải tệp lên thất bại.');
        fileId = ud.id;
        mediaKind = file.type.startsWith('image/') ? 'image' : 'video';
      }
      const r = await fetch(
        `/api/v1/mc/chat/rooms/${encodeURIComponent(roomId)}/messages`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: text.trim(), fileId, mediaKind }),
        },
      );
      const d = (await r.json()) as { message?: ChatMessage; error?: string };
      if (!r.ok) throw new Error(d.error || 'Gửi tin nhắn thất bại.');
      if (d.message) {
        setMessages((cur) =>
          cur.some((m) => m.id === d.message!.id) ? cur : [...cur, d.message!],
        );
      }
      setText('');
      if (file === pendingImage?.file) setDraftImage(null);
      void loadRooms();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gửi tin nhắn thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const clusters = useMemo(
    () => groupMessages(messages, userId, resident),
    [messages, userId, resident],
  );

  const filteredRooms = useMemo(
    () =>
      rooms.filter((room) =>
        `Phòng ${room.code} ${room.lastMessage?.text || ''}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [rooms, query],
  );

  const roomList = filteredRooms.map((room) => (
    <button
      key={room.id}
      type="button"
      onClick={() => {
        setRoomId(room.id);
        setShowConversation(true);
      }}
      className={`w-full border-b border-border px-4 py-3 text-left transition-colors ${
        roomId === room.id
          ? 'bg-accent text-accent-foreground'
          : 'bg-card hover:bg-muted/60'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">
          Phòng {room.code}
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
          {room.lastMessage?.createdAt
            ? new Date(room.lastMessage.createdAt).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : ''}
        </span>
      </div>
      <span className="mt-1 block truncate text-xs text-muted-foreground">
        {room.lastMessage?.text || 'Bắt đầu cuộc trò chuyện'}
      </span>
    </button>
  ));

  const messageList = (
    <div className="flex-1 space-y-4 overflow-y-auto bg-background px-3 py-3.5">
      {chatLoading ? (
        <div role="status" aria-label="Đang tải tin nhắn" className="space-y-5 p-2">{[0, 1, 2, 3, 4].map((i) => <div key={i} className={`flex flex-col gap-2 ${i % 2 ? 'items-end' : 'items-start'}`}><Skeleton className="h-3 w-20" /><Skeleton className={i % 2 ? "h-12 w-2/3 rounded-2xl" : "h-10 w-2/5 rounded-2xl"} /></div>)}</div>
      ) : !roomId ? (
        <p className="pt-10 text-center text-sm text-muted-foreground">
          Chọn một phòng để xem tin nhắn.
        </p>
      ) : clusters.length === 0 ? (
        <p className="pt-10 text-center text-sm text-muted-foreground">
          Chưa có tin nhắn nào. Hãy bắt đầu cuộc trò chuyện.
        </p>
      ) : (
        clusters.map((cluster) => {
          const lastItem = cluster.items[cluster.items.length - 1]!;
          return (
            <div
              key={cluster.key}
              className={`flex flex-col gap-1 ${
                cluster.mine ? 'items-end' : 'items-start'
              }`}
            >
              <span className="px-1 text-[11px] font-medium text-muted-foreground">
                {cluster.senderName}
                {cluster.mine ? ' (Bạn)' : ''}
              </span>

              <BubbleGroup className="w-full gap-1.5">
                {cluster.items.map((m) => {
                  const url = m.fileId ? mediaUrls[m.fileId] : undefined;
                  const hasMedia = Boolean(m.fileId);
                  return (
                    <Bubble
                      key={m.id}
                      variant={cluster.mine ? 'default' : 'outline'}
                      align={cluster.mine ? 'end' : 'start'}
                    >
                      <BubbleContent
                        className={
                          cluster.mine
                            ? 'rounded-2xl rounded-br-sm'
                            : 'rounded-2xl rounded-bl-sm bg-card text-foreground shadow-2xs'
                        }
                      >
                        {m.text && (
                          <p className="whitespace-pre-wrap break-words">
                            {m.text}
                          </p>
                        )}
                        {url && m.mediaKind === 'image' && (
                          <button
                            type="button"
                            onClick={() => setImagePreview({ url, name: m.fileName || "Ảnh" })}
                            aria-label="Mở ảnh phóng lớn"
                            className="mt-1.5 block cursor-zoom-in overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
                          >
                            <img
                              src={url}
                              alt={m.fileName || 'Ảnh'}
                              className="max-h-56 max-w-full rounded-lg object-cover"
                            />
                          </button>
                        )}
                        {url && m.mediaKind === 'video' && (
                          <video
                            src={url}
                            controls
                            className="mt-1.5 max-h-56 max-w-full rounded-lg"
                          />
                        )}
                        {!url && hasMedia && resident && <Skeleton className="mt-1 h-36 w-48 max-w-full rounded-lg" aria-label="Đang tải tệp" />}
                        {!url && hasMedia && !resident && (
                          <span className="mt-1 block text-xs opacity-75">
                            Đang tải tệp…
                          </span>
                        )}
                      </BubbleContent>
                    </Bubble>
                  );
                })}
              </BubbleGroup>

              <time
                dateTime={lastItem.createdAt}
                className="px-1 text-[10px] text-muted-foreground tabular-nums"
              >
                {new Date(lastItem.createdAt).toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            </div>
          );
        })
      )}
      <div ref={bottomRef} />
    </div>
  );

  const composer = roomId ? (
    <>
      {error && (
        <p className="border-t border-border bg-red-50 px-3 py-1.5 text-xs text-destructive">
          {error}
        </p>
      )}
      {pendingImage && (
        <div className="flex items-center gap-3 border-t border-border bg-card px-3 py-2">
          <img
            src={pendingImage.previewUrl}
            alt="Ảnh đang chờ gửi"
            className="h-16 w-16 shrink-0 rounded-lg border border-border object-contain"
          />
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {pendingImage.file.name || 'Ảnh đã dán'}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => setDraftImage(null)}
            aria-label="Bỏ ảnh đính kèm"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <form
        className="flex items-center gap-2 border-t border-border bg-card p-2.5"
        onPaste={(e) => {
          const image =
            Array.from(e.clipboardData.files).find((file) =>
              file.type.startsWith('image/'),
            ) ??
            Array.from(e.clipboardData.items)
              .find((item) => item.kind === 'file' && item.type.startsWith('image/'))
              ?.getAsFile();
          if (!image) return; // Preserve ordinary text paste.
          e.preventDefault();
          if (busy) return;
          if (image.size > 15 * 1024 * 1024) {
            setError('Ảnh/video phải nhỏ hơn 15 MB.');
            return;
          }
          setError('');
          setDraftImage({
            roomId,
            file: image,
            previewUrl: URL.createObjectURL(image),
          });
        }}
        onSubmit={(e) => {
          e.preventDefault();
          void send(pendingImage?.file);
        }}
      >
        <label
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          title="Gửi ảnh hoặc video"
          aria-label="Gửi ảnh hoặc video"
        >
          <Paperclip className="h-4 w-4" />
          <input
            className="hidden"
            type="file"
            accept="image/*,video/*"
            disabled={busy || !!pendingImage}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void send(f);
              e.currentTarget.value = '';
            }}
          />
        </label>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nhập tin nhắn…"
          disabled={busy}
          className="h-9 min-w-0 flex-1 rounded-full border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-ring"
        />
        <Button
          type="submit"
          size="icon-sm"
          className="h-9 w-9 shrink-0 rounded-full"
          isDisabled={busy || (!text.trim() && !pendingImage)}
          aria-label="Gửi tin nhắn"
        >
          {busy ? <Spinner /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </>
  ) : null;

  return (
    <div
      className={
        resident && open
          ? 'fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3'
          : 'fixed right-5 bottom-5 z-50 flex flex-col items-end'
      }
    >
      {/* Mobile / Resident chat dialog */}
      {open && resident && (
        <section className="flex h-[min(760px,86dvh)] w-[min(420px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          <header className="flex items-center justify-between bg-primary px-4 py-3 text-primary-foreground">
            <div className="min-w-0">
              <strong className="block truncate text-sm font-semibold">
                Chat với chủ nhà
              </strong>
              <div className="truncate text-xs opacity-80">
                {activeRoom ? `Phòng ${activeRoom.code}` : 'Chọn phòng chat'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng chat"
              className="flex h-8 w-8 items-center justify-center rounded-full text-primary-foreground/90 transition-colors hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </header>
          {!chatLoading && !roomId && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              Chưa có phòng đang thuê để chat.
            </p>
          )}
          {messageList}
          {chatLoading ? <div className="flex items-center gap-2 border-t border-border p-3"><Skeleton className="h-9 w-9 rounded-full" /><Skeleton className="h-9 flex-1 rounded-full" /><Skeleton className="h-9 w-9 rounded-full" /></div> : composer}
        </section>
      )}

      {/* Admin compact room list */}
      {open && !resident && !expanded && !showConversation && (
        <section className="mb-3 flex h-[min(600px,80vh)] w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <strong className="text-base font-semibold text-foreground">
              Đoạn chat
            </strong>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                title="Xem toàn màn hình"
                aria-label="Xem toàn màn hình"
                onClick={() => setExpanded(true)}
              >
                <Maximize2 className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                title="Đóng"
                aria-label="Đóng"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </header>
          <div className="border-b border-border px-3 py-2.5">
            <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-sm text-muted-foreground">
              <Search className="h-4 w-4 shrink-0" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm kiếm đoạn chat..."
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {rooms.length ? (
              roomList
            ) : (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Chưa có phòng đang thuê để chat.
              </p>
            )}
            {error && (
              <p className="px-4 py-2 text-xs text-destructive">{error}</p>
            )}
          </div>
        </section>
      )}

      {/* Admin compact conversation */}
      {open && !resident && !expanded && showConversation && (
        <section className="mb-3 flex h-[min(600px,80vh)] w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          <header className="flex items-center gap-2 border-b border-border px-3 py-2.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Danh sách chat"
              aria-label="Quay lại danh sách chat"
              onClick={() => setShowConversation(false)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0 flex-1">
              <strong className="block truncate text-sm font-semibold text-foreground">
                Phòng {activeRoom?.code || ''}
              </strong>
              <span className="block text-xs text-muted-foreground">
                Chat với cư dân
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Xem toàn màn hình"
              aria-label="Xem toàn màn hình"
              onClick={() => setExpanded(true)}
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Đóng"
              aria-label="Đóng"
              onClick={() => setOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </header>
          {messageList}
          {composer}
        </section>
      )}

      {/* Admin expanded full-screen chat */}
      {open && !resident && expanded && (
        <section className="fixed inset-0 z-[60] flex flex-col bg-card">
          <header className="flex items-center justify-between border-b border-border px-6 py-3.5">
            <strong className="text-lg font-semibold text-foreground">
              Đoạn chat cư dân
            </strong>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setExpanded(false)}
              >
                <Minimize2 className="h-4 w-4" data-icon="inline-start" />
                Thu nhỏ
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Đóng"
                onClick={() => {
                  setOpen(false);
                  setExpanded(false);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </header>
          <div className="flex min-h-0 flex-1">
            <aside className="flex w-[min(340px,35vw)] flex-col border-r border-border">
              <div className="border-b border-border p-3">
                <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-sm text-muted-foreground">
                  <Search className="h-4 w-4 shrink-0" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm kiếm đoạn chat..."
                    className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                  />
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {rooms.length ? (
                  roomList
                ) : (
                  <p className="p-6 text-center text-sm text-muted-foreground">
                    Chưa có phòng chat.
                  </p>
                )}
              </div>
            </aside>
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="border-b border-border px-5 py-3">
                <strong className="text-sm font-semibold text-foreground">
                  Phòng {activeRoom?.code || 'chat'}
                </strong>
                <div className="text-xs text-muted-foreground">
                  Chat với cư dân
                </div>
              </header>
              {messageList}
              {composer}
            </div>
          </div>
        </section>
      )}

      <Dialog
        open={imagePreview !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setImagePreview(null);
        }}
        showCloseButton={false}
        aria-label="Xem ảnh phóng lớn"
        className="w-auto max-w-[96vw] overflow-hidden border-0 bg-black text-white shadow-xl"
      >
        {imagePreview && (
          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => setImagePreview(null)}
              aria-label="Đóng ảnh"
              title="Đóng ảnh (Esc)"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="h-6 w-6" />
            </button>
            <img
              src={imagePreview.url}
              alt={imagePreview.name}
              className="max-h-[78dvh] max-w-full rounded-md object-contain"
            />
          </div>
        )}
      </Dialog>

      {!hideLauncher && (
        <button
          onClick={() => {
            if (!open) {
              setExpanded(false);
              setShowConversation(false);
              setQuery('');
              void loadRooms();
            }
            setOpen((v) => !v);
          }}
          type="button"
          aria-label="Chat cư dân"
          title="Chat cư dân"
          aria-expanded={open}
          className={
            resident
              ? 'hidden'
              : 'flex h-13 w-13 items-center justify-center rounded-full border border-primary/20 bg-primary text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
          }
        >
          <MessageCircle aria-hidden="true" className="h-6 w-6" strokeWidth={2} />
        </button>
      )}
    </div>
  );
}
