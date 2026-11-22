import assert from 'node:assert/strict';
import test from 'node:test';
import {
  requestDownloadNotificationPermission,
  sendDownloadNotification,
} from './notifications';

test('notifications helpers fail gracefully without browser globals', async () => {
  const perm = await requestDownloadNotificationPermission();
  assert.equal(perm, 'unsupported');

  const sent = sendDownloadNotification({
    title: 'Bashar Frame Studio',
    body: 'ডাউনলোড সম্পন্ন হয়েছে।',
  });
  assert.equal(sent, false);
});

test('sendDownloadNotification dispatches Notification when granted', () => {
  const created: Array<{ title: string; body?: string }> = [];
  const prevWindow = (globalThis as unknown as Record<string, unknown>).window;
  const prevNotification = (globalThis as unknown as Record<string, unknown>).Notification;

  class MockNotification {
    static permission: NotificationPermission = 'granted';
    constructor(title: string, options?: NotificationOptions) {
      created.push({ title, body: options?.body });
    }
    close() {}
  }

  (globalThis as unknown as Record<string, unknown>).window = {};
  (globalThis as unknown as Record<string, unknown>).Notification = MockNotification;

  try {
    const sent = sendDownloadNotification({
      title: 'Bashar Frame Studio',
      body: 'bashar-frame.webm ডাউনলোড সম্পন্ন',
    });
    assert.equal(sent, true);
    assert.equal(created.length, 1);
    assert.equal(created[0].title, 'Bashar Frame Studio');
    assert.equal(created[0].body, 'bashar-frame.webm ডাউনলোড সম্পন্ন');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as unknown as Record<string, unknown>).window;
    } else {
      (globalThis as unknown as Record<string, unknown>).window = prevWindow;
    }
    if (prevNotification === undefined) {
      delete (globalThis as unknown as Record<string, unknown>).Notification;
    } else {
      (globalThis as unknown as Record<string, unknown>).Notification = prevNotification;
    }
  }
});
