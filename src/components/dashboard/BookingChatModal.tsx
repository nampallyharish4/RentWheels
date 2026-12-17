import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCheck,
  Clock,
  Lock,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import type { Booking, BookingMessage } from '../../types/index';
import type { BookingWithVehicleDetails } from '../../store/bookingStore';
import {
  fetchBookingMessages,
  getSessionUserAndToken,
  realtimeClient,
  sendBookingMessageRest,
} from '../../lib/realtimeClient';
import {
  buildChatThreadItems,
  formatChatMessageTime,
  getInitials,
  mergeMessagesIdempotently,
  replaceOptimisticMessage,
  validateMessageContent,
} from '../../utils/bookingMessaging';

interface BookingChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | BookingWithVehicleDetails | null;
  currentUserId: string;
  currentUserName: string;
  isOwnerView: boolean;
  isSelfBooking?: boolean;
}

const BookingChatModal: React.FC<BookingChatModalProps> = ({
  isOpen,
  onClose,
  booking,
  currentUserId,
  currentUserName,
  isOwnerView,
  isSelfBooking: isSelfBookingProp,
}) => {
  const [messages, setMessages] = useState<BookingMessage[]>([]);
  const [sessionUserId, setSessionUserId] = useState<string>(currentUserId);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<
    'connecting' | 'connected' | 'disconnected'
  >('disconnected');
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [isPeerTyping, setIsPeerTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const sessionUserIdRef = useRef<string>(currentUserId);

  const bookingId = booking?.id ?? null;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isPeerTyping]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  useEffect(() => {
    setSessionUserId(currentUserId);
    sessionUserIdRef.current = currentUserId;
  }, [currentUserId]);

  useEffect(() => {
    if (!isOpen || !bookingId) {
      setMessages([]);
      setOnlineUserIds([]);
      setIsPeerTyping(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setIsLoadingHistory(true);
    setError(null);

    getSessionUserAndToken()
      .then(({ userId }) => {
        if (!cancelled && userId) {
          sessionUserIdRef.current = userId;
          setSessionUserId(userId);
          const wsUserId = realtimeClient.getAuthenticatedUserId();
          if (wsUserId && wsUserId !== userId) {
            void realtimeClient.refreshAuth();
          }
        }
      })
      .catch(() => {
        // Ignore session check failure and rely on currentUserId prop
      });

    fetchBookingMessages(bookingId)
      .then((initialMessages) => {
        if (!cancelled) {
          setMessages((prev) => mergeMessagesIdempotently(prev, initialMessages));
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            (err as Error).message || 'Unable to load conversation history.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });

    const unsubscribeStatus = realtimeClient.subscribeStatus(setConnectionStatus);
    const unsubscribeEvents = realtimeClient.subscribe((event) => {
      if (event.type === 'authenticated') {
        sessionUserIdRef.current = event.userId;
        setSessionUserId(event.userId);
      } else if (event.type === 'room:history' && event.bookingId === bookingId) {
        setMessages((prev) => mergeMessagesIdempotently(prev, event.messages));
        setOnlineUserIds(event.onlineUserIds);
      } else if (
        event.type === 'message:created' &&
        event.bookingId === bookingId
      ) {
        setMessages((prev) =>
          event.clientTempId
            ? replaceOptimisticMessage(prev, event.clientTempId, event.message)
            : mergeMessagesIdempotently(prev, [event.message])
        );
        if (event.message.senderId !== sessionUserIdRef.current) {
          setIsPeerTyping(false);
        }
      } else if (
        event.type === 'presence:update' &&
        event.bookingId === bookingId
      ) {
        setOnlineUserIds(event.onlineUserIds);
      } else if (
        event.type === 'typing:update' &&
        event.bookingId === bookingId &&
        event.userId !== sessionUserIdRef.current
      ) {
        setIsPeerTyping(event.isTyping);
      } else if (event.type === 'error' && event.bookingId === bookingId) {
        setError(event.message);
      }
    });

    realtimeClient.joinBooking(bookingId);

    return () => {
      cancelled = true;
      if (typingTimeoutRef.current !== null) {
        window.clearTimeout(typingTimeoutRef.current);
      }
      realtimeClient.sendTyping(bookingId, false);
      realtimeClient.leaveBooking(bookingId);
      unsubscribeEvents();
      unsubscribeStatus();
    };
  }, [isOpen, bookingId]);

  const effectiveUserId = sessionUserId || currentUserId;
  const bookingOwnerId =
    booking &&
    booking.vehicle &&
    'ownerId' in booking.vehicle &&
    typeof booking.vehicle.ownerId === 'string'
      ? booking.vehicle.ownerId
      : null;
  const isSelfBooking = Boolean(
    isSelfBookingProp ||
      (bookingOwnerId && booking?.userId && bookingOwnerId === booking.userId)
  );

  const threadItems = useMemo(
    () =>
      buildChatThreadItems(messages, {
        currentUserId: effectiveUserId,
        isOwnerView,
        isSelfBooking,
      }),
    [messages, effectiveUserId, isOwnerView, isSelfBooking]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setMessageText(value);
    if (error) setError(null);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        96
      )}px`;
    }

    if (!bookingId) return;

    realtimeClient.sendTyping(bookingId, value.trim().length > 0);
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => {
      realtimeClient.sendTyping(bookingId, false);
    }, 1800);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!bookingId || isSending) return;

    const validation = validateMessageContent(messageText);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    const sessionCheck = await getSessionUserAndToken();
    const activeSenderId = sessionCheck.userId || effectiveUserId;
    if (sessionCheck.userId && sessionCheck.userId !== sessionUserId) {
      setSessionUserId(sessionCheck.userId);
    }

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const senderRole: 'owner' | 'renter' = isOwnerView ? 'owner' : 'renter';
    const optimisticMessage: BookingMessage = {
      id: tempId,
      bookingId,
      senderId: activeSenderId,
      senderName: currentUserName,
      senderRole,
      content: validation.trimmed,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => mergeMessagesIdempotently(prev, [optimisticMessage]));
    setMessageText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setError(null);
    realtimeClient.sendTyping(bookingId, false);

    // Prefer live WebSocket frame when authenticated as the exact active session user; fallback to REST POST
    const sentViaWs = realtimeClient.sendMessage(
      bookingId,
      validation.trimmed,
      tempId,
      senderRole,
      activeSenderId
    );
    if (sentViaWs) {
      return;
    }

    setIsSending(true);
    try {
      const confirmed = await sendBookingMessageRest({
        bookingId,
        content: validation.trimmed,
        senderId: activeSenderId,
        senderName: currentUserName,
        senderRole,
      });
      setMessages((prev) => replaceOptimisticMessage(prev, tempId, confirmed));
    } catch (err: unknown) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setMessageText(validation.trimmed);
      setError((err as Error).message || 'Failed to send message.');
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  if (!isOpen) return null;

  const isCounterpartOnline = onlineUserIds.some((id) => id !== effectiveUserId);
  const counterpartFallbackRole = isOwnerView ? 'Renter' : 'Vehicle Owner';

  const customerProfile =
    booking && 'customer' in booking ? booking.customer : undefined;
  const joinedCustomerName = [
    customerProfile?.firstName,
    customerProfile?.lastName,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();
  const incomingSenderName = messages.find((m) =>
    isSelfBooking
      ? m.senderRole !== (isOwnerView ? 'owner' : 'renter')
      : m.senderId !== effectiveUserId
  )?.senderName;

  const counterpartDisplayName =
    (isOwnerView ? joinedCustomerName : undefined) ||
    incomingSenderName ||
    (isOwnerView ? customerProfile?.email?.split('@')[0] : undefined) ||
    counterpartFallbackRole;

  const vehicleTitle = booking?.vehicle
    ? `${booking.vehicle.make || ''} ${booking.vehicle.model || ''}`.trim()
    : 'Booking Chat';
  const shortRef = booking?.id ? booking.id.slice(0, 8) : '';

  const headerSubtitle = isPeerTyping
    ? 'typing...'
    : connectionStatus === 'connected' && isCounterpartOnline
      ? `online · ${vehicleTitle}`
      : connectionStatus === 'connecting'
        ? `connecting... · ${vehicleTitle}`
        : `${vehicleTitle}${shortRef ? ` · #${shortRef}` : ''}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div
        className="fixed inset-0 bg-secondary-950/60 backdrop-blur-xs transition-opacity"
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="whatsapp-chat-title"
        className="relative z-10 w-full max-w-[460px] h-[min(640px,88vh)] flex flex-col rounded-xl overflow-hidden shadow-2xl border border-black/15 bg-[#EFEAE2] animate-fade-in"
      >
        {/* WhatsApp-style Top Header Bar */}
        <header className="bg-[#008069] text-white px-3.5 py-2.5 flex items-center justify-between gap-3 flex-shrink-0 shadow-sm">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="relative flex-shrink-0">
              <div className="w-10 h-10 rounded-full bg-white/15 border border-white/25 text-white font-semibold text-sm flex items-center justify-center select-none">
                {getInitials(counterpartDisplayName, isOwnerView ? 'R' : 'O')}
              </div>
              {connectionStatus === 'connected' && isCounterpartOnline && (
                <span
                  title={`${counterpartFallbackRole} online`}
                  className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#25D366] ring-2 ring-[#008069]"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h3
                id="whatsapp-chat-title"
                className="text-[15px] font-semibold text-white truncate leading-tight"
              >
                {counterpartDisplayName}
              </h3>
              <p
                className={`text-[12px] truncate leading-tight mt-0.5 ${
                  isPeerTyping
                    ? 'text-[#D9FDD3] font-medium'
                    : 'text-white/85'
                }`}
              >
                {headerSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/85 hover:text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 transition-colors flex-shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* WhatsApp Warm Sand Wallpaper & Message Thread */}
        <div
          data-testid="booking-chat-thread"
          className="whatsapp-chat-bg flex-1 overflow-y-auto px-3 sm:px-4 py-3 space-y-1"
        >
          {booking && (
            <div className="flex justify-center mb-2.5">
              <div className="inline-flex items-center gap-1.5 max-w-[92%] rounded-lg bg-[#FFF5C4]/95 px-3 py-1.5 text-center text-[11px] text-[#54656F] shadow-[0_1px_0.5px_rgba(11,20,26,0.08)]">
                <Lock className="w-3 h-3 flex-shrink-0 text-[#667781]" />
                <span className="truncate">
                  {vehicleTitle} · Ref #{shortRef} — Coordinate pickup and handoff here.
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-start gap-2 mb-2 shadow-xs">
              <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isLoadingHistory && messages.length === 0 ? (
            <div className="h-48 flex items-center justify-center">
              <span className="rounded-lg bg-white/90 px-3.5 py-1.5 text-xs text-[#54656F] shadow-xs">
                Loading messages...
              </span>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-52 flex flex-col items-center justify-center text-center px-4">
              <div className="max-w-xs rounded-xl bg-white/95 px-5 py-4 shadow-[0_1px_1px_rgba(11,20,26,0.1)]">
                <MessageCircle className="w-7 h-7 text-[#00A884] mx-auto mb-2" />
                <p className="text-sm font-semibold text-[#111B21]">
                  Say hello to {counterpartDisplayName}
                </p>
                <p className="text-xs text-[#667781] mt-1">
                  Send pickup instructions, timing updates, or any booking question.
                </p>
              </div>
            </div>
          ) : (
            threadItems.map((item) => {
              if (item.kind === 'divider') {
                return (
                  <div key={item.id} className="flex justify-center py-2">
                    <span className="rounded-lg bg-white/95 px-3 py-1 text-[11px] font-medium text-[#54656F] shadow-[0_1px_0.5px_rgba(11,20,26,0.1)]">
                      {item.label}
                    </span>
                  </div>
                );
              }

              const { message: msg, isOwnMessage, isFirstInGroup } = item;
              const isPendingTemp = msg.id.startsWith('temp-');

              return (
                <div
                  key={msg.id}
                  data-testid="chat-message-item"
                  className={`flex items-start ${
                    isOwnMessage ? 'justify-end' : 'justify-start'
                  } ${isFirstInGroup ? 'mt-2' : 'mt-0.5'}`}
                >
                  {/* Incoming top-left WhatsApp speech tail */}
                  {!isOwnMessage && isFirstInGroup && (
                    <svg
                      viewBox="0 0 8 13"
                      width="8"
                      height="13"
                      aria-hidden="true"
                      className="text-white fill-current flex-shrink-0 -mr-[1px]"
                    >
                      <path d="M1.533 3.568L8 12.193V1H2.812C1.042 1 .474 2.156 1.533 3.568z" />
                    </svg>
                  )}

                  <div
                    className={`relative max-w-[82%] sm:max-w-[78%] px-2.5 pt-1.5 pb-1.5 text-[14px] leading-[19px] text-[#111B21] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] flow-root ${
                      isOwnMessage
                        ? `bg-[#D9FDD3] ${
                            isFirstInGroup
                              ? 'rounded-lg rounded-tr-none'
                              : 'rounded-lg mr-2'
                          }`
                        : `bg-white ${
                            isFirstInGroup
                              ? 'rounded-lg rounded-tl-none'
                              : 'rounded-lg ml-2'
                          }`
                    } ${isPendingTemp ? 'opacity-80' : ''}`}
                  >
                    {!isOwnMessage && isFirstInGroup && (
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-[11.5px] font-semibold text-[#008069] leading-tight">
                          {msg.senderName}
                        </span>
                        <span className="text-[10px] text-[#667781] capitalize">
                          {msg.senderRole}
                        </span>
                      </div>
                    )}

                    <span className="whitespace-pre-wrap break-words">
                      {msg.content}
                    </span>

                    <span className="float-right ml-2.5 mt-1.5 inline-flex items-center gap-1 text-[10.5px] leading-none text-[#667781] tabular-nums select-none">
                      <span>{formatChatMessageTime(msg.createdAt)}</span>
                      {isOwnMessage &&
                        (isPendingTemp ? (
                          <Clock
                            size={12}
                            className="text-[#667781]"
                            aria-label="Sending"
                          />
                        ) : (
                          <CheckCheck
                            size={14}
                            className={
                              isCounterpartOnline
                                ? 'text-[#53BDEB]'
                                : 'text-[#667781]'
                            }
                            aria-label="Delivered"
                          />
                        ))}
                    </span>
                  </div>

                  {/* Outgoing top-right WhatsApp speech tail */}
                  {isOwnMessage && isFirstInGroup && (
                    <svg
                      viewBox="0 0 8 13"
                      width="8"
                      height="13"
                      aria-hidden="true"
                      className="text-[#D9FDD3] fill-current flex-shrink-0 -ml-[1px]"
                    >
                      <path d="M5.188 1H0v11.193l6.467-8.625C7.526 2.156 6.958 1 5.188 1z" />
                    </svg>
                  )}
                </div>
              );
            })
          )}

          {isPeerTyping && (
            <div className="flex items-start justify-start mt-2">
              <svg
                viewBox="0 0 8 13"
                width="8"
                height="13"
                aria-hidden="true"
                className="text-white fill-current flex-shrink-0 -mr-[1px]"
              >
                <path d="M1.533 3.568L8 12.193V1H2.812C1.042 1 .474 2.156 1.533 3.568z" />
              </svg>
              <div className="rounded-lg rounded-tl-none bg-white px-3.5 py-2.5 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] flex items-center gap-1">
                <span className="sr-only">{counterpartDisplayName} is typing</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#667781] animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#667781] animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#667781] animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* WhatsApp Bottom Composer Bar */}
        <form
          onSubmit={handleSend}
          className="bg-[#F0F2F5] px-3 py-2.5 border-t border-black/5 flex items-end gap-2 flex-shrink-0"
        >
          <div className="flex-1 bg-white rounded-3xl border border-black/5 px-4 py-2.5 shadow-[0_1px_1px_rgba(11,20,26,0.06)] flex items-center">
            <label htmlFor="bookingMessageText" className="sr-only">
              Type a message
            </label>
            <textarea
              ref={textareaRef}
              id="bookingMessageText"
              rows={1}
              value={messageText}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Type a message"
              className="w-full bg-transparent text-[14px] text-[#111B21] placeholder:text-[#667781] focus:outline-none resize-none max-h-24 leading-5"
            />
          </div>

          <button
            type="submit"
            disabled={!messageText.trim() || isSending}
            aria-label="Send message"
            className="w-11 h-11 rounded-full bg-[#00A884] hover:bg-[#008F6F] disabled:bg-[#B8C4CC] disabled:cursor-not-allowed text-white flex items-center justify-center flex-shrink-0 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008069] focus-visible:ring-offset-2"
          >
            <Send size={18} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
};

export default BookingChatModal;
