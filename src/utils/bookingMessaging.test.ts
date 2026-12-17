import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { BookingMessage } from '../types/index';
import {
  buildChatThreadItems,
  canOwnerDecideBooking,
  formatChatDateDivider,
  getInitials,
  isOwnChatMessage,
  isOwnerConfirmedBooking,
  MAX_BOOKING_MESSAGE_LENGTH,
  mergeMessagesIdempotently,
  replaceOptimisticMessage,
  validateMessageContent,
} from './bookingMessaging';

describe('validateMessageContent', () => {
  it('rejects empty or whitespace-only messages', () => {
    const res = validateMessageContent('   \n\t  ');
    assert.equal(res.valid, false);
    assert.equal(res.trimmed, '');
    assert.ok(res.error);
  });

  it('rejects messages longer than MAX_BOOKING_MESSAGE_LENGTH', () => {
    const res = validateMessageContent('a'.repeat(MAX_BOOKING_MESSAGE_LENGTH + 1));
    assert.equal(res.valid, false);
    assert.ok(res.error);
  });

  it('trims valid messages cleanly', () => {
    const res = validateMessageContent('  Is pickup at 9 AM possible?  ');
    assert.equal(res.valid, true);
    assert.equal(res.trimmed, 'Is pickup at 9 AM possible?');
    assert.equal(res.error, null);
  });
});

describe('mergeMessagesIdempotently', () => {
  const msg1: BookingMessage = {
    id: 'm1',
    bookingId: 'b1',
    senderId: 'u1',
    senderName: 'Rohan',
    senderRole: 'renter',
    content: 'Hello!',
    createdAt: '2026-12-17T10:00:00.000Z',
  };
  const msg2: BookingMessage = {
    id: 'm2',
    bookingId: 'b1',
    senderId: 'u2',
    senderName: 'Owner',
    senderRole: 'owner',
    content: 'Hi, keys are ready.',
    createdAt: '2026-12-17T10:02:00.000Z',
  };

  it('skips duplicate IDs and sorts messages chronologically', () => {
    const merged = mergeMessagesIdempotently([msg2], [msg1, msg2]);
    assert.deepEqual(
      merged.map((m) => m.id),
      ['m1', 'm2']
    );
  });

  it('replaces optimistic temp messages without creating duplicates when WS race occurs', () => {
    const optimistic: BookingMessage = {
      ...msg2,
      id: 'temp-1',
    };
    const merged = replaceOptimisticMessage([msg1, optimistic], 'temp-1', msg2);
    assert.deepEqual(
      merged.map((m) => m.id),
      ['m1', 'm2']
    );
  });
});

describe('owner decision predicates', () => {
  it('allows owner to accept or reject both unpaid pending and paid awaiting-owner bookings', () => {
    assert.equal(
      canOwnerDecideBooking({
        isOwnerView: true,
        status: 'pending',
        ownerDecision: 'pending',
      }),
      true
    );
    assert.equal(
      canOwnerDecideBooking({
        isOwnerView: true,
        status: 'confirmed',
        ownerDecision: 'pending',
      }),
      true
    );
    assert.equal(
      canOwnerDecideBooking({
        isOwnerView: true,
        status: 'confirmed',
        ownerDecision: null,
      }),
      true
    );
  });

  it('hides decision controls after acceptance, cancellation, completion, or in renter view', () => {
    assert.equal(
      canOwnerDecideBooking({
        isOwnerView: false,
        status: 'pending',
        ownerDecision: 'pending',
      }),
      false
    );
    assert.equal(
      canOwnerDecideBooking({
        isOwnerView: true,
        status: 'confirmed',
        ownerDecision: 'accepted',
      }),
      false
    );
    assert.equal(
      canOwnerDecideBooking({
        isOwnerView: true,
        status: 'cancelled',
        ownerDecision: 'pending',
      }),
      false
    );
    assert.equal(
      canOwnerDecideBooking({
        isOwnerView: true,
        status: 'completed',
        ownerDecision: 'pending',
      }),
      false
    );
  });

  it('evaluates timeline owner confirmation accurately', () => {
    assert.equal(
      isOwnerConfirmedBooking({ status: 'confirmed', ownerDecision: 'pending' }),
      false
    );
    assert.equal(
      isOwnerConfirmedBooking({ status: 'confirmed', ownerDecision: 'accepted' }),
      true
    );
    assert.equal(
      isOwnerConfirmedBooking({ status: 'completed', ownerDecision: 'pending' }),
      true
    );
  });
});

describe('WhatsApp chat presentation helpers', () => {
  it('computes concise initials for avatar display', () => {
    assert.equal(getInitials('Priya Sharma'), 'PS');
    assert.equal(getInitials('Harish'), 'HA');
    assert.equal(getInitials('  ', 'R'), 'R');
  });

  it('formats Today, Yesterday, and calendar dates cleanly', () => {
    const now = new Date('2026-12-17T12:00:00.000Z');
    assert.equal(formatChatDateDivider('2026-12-17T09:15:00.000Z', now), 'Today');
    assert.equal(
      formatChatDateDivider('2026-12-16T18:30:00.000Z', now),
      'Yesterday'
    );
    assert.equal(
      formatChatDateDivider('2026-12-10T10:00:00.000Z', now),
      'Dec 10'
    );
  });

  it('inserts day dividers and marks consecutive same-sender groups', () => {
    const msgs: BookingMessage[] = [
      {
        id: '1',
        bookingId: 'b1',
        senderId: 'renter-1',
        senderName: 'Harish',
        senderRole: 'renter',
        content: 'Hi',
        createdAt: '2026-12-17T10:00:00.000Z',
      },
      {
        id: '2',
        bookingId: 'b1',
        senderId: 'renter-1',
        senderName: 'Harish',
        senderRole: 'renter',
        content: 'Hello',
        createdAt: '2026-12-17T10:01:00.000Z',
      },
      {
        id: '3',
        bookingId: 'b1',
        senderId: 'owner-1',
        senderName: 'Owner',
        senderRole: 'owner',
        content: 'Sure, see you at 10',
        createdAt: '2026-12-17T10:02:00.000Z',
      },
    ];

    const items = buildChatThreadItems(
      msgs,
      'owner-1',
      new Date('2026-12-17T12:00:00.000Z')
    );

    assert.equal(items.length, 4);
    assert.equal(items[0].kind, 'divider');
    assert.equal(items[1].kind, 'message');
    if (items[1].kind === 'message') {
      assert.equal(items[1].isFirstInGroup, true);
      assert.equal(items[1].isLastInGroup, false);
      assert.equal(items[1].isOwnMessage, false);
    }
    if (items[2].kind === 'message') {
      assert.equal(items[2].isFirstInGroup, false);
      assert.equal(items[2].isLastInGroup, true);
    }
    if (items[3].kind === 'message') {
      assert.equal(items[3].isOwnMessage, true);
      assert.equal(items[3].isFirstInGroup, true);
      assert.equal(items[3].isLastInGroup, true);
    }
  });

  it('distinguishes owner and renter messages by active role when self-booked by same account', () => {
    const ownerMsg: BookingMessage = {
      id: 'o1',
      bookingId: 'b1',
      senderId: 'same-user',
      senderName: 'Harish',
      senderRole: 'owner',
      content: 'Keys are at gate 2',
      createdAt: '2026-12-17T10:05:00.000Z',
    };
    const renterMsg: BookingMessage = {
      id: 'r1',
      bookingId: 'b1',
      senderId: 'same-user',
      senderName: 'Harish',
      senderRole: 'renter',
      content: 'On my way!',
      createdAt: '2026-12-17T10:06:00.000Z',
    };

    assert.equal(
      isOwnChatMessage(ownerMsg, {
        currentUserId: 'same-user',
        isOwnerView: true,
        isSelfBooking: true,
      }),
      true
    );
    assert.equal(
      isOwnChatMessage(renterMsg, {
        currentUserId: 'same-user',
        isOwnerView: true,
        isSelfBooking: true,
      }),
      false
    );
    assert.equal(
      isOwnChatMessage(ownerMsg, {
        currentUserId: 'same-user',
        isOwnerView: false,
        isSelfBooking: true,
      }),
      false
    );
    assert.equal(
      isOwnChatMessage(renterMsg, {
        currentUserId: 'same-user',
        isOwnerView: false,
        isSelfBooking: true,
      }),
      true
    );
  });
});

