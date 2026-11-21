import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sendNotification, setVapidDetails, WebPushError } from 'web-push';

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export type SendResult = 'sent' | 'gone' | 'failed';

/** Thin wrapper around `web-push`, replaceable in tests. */
@Injectable()
export class WebPushSender {
  readonly publicKey: string | null;

  constructor(config: ConfigService) {
    const publicKey = config.get<string>('VAPID_PUBLIC_KEY');
    const privateKey = config.get<string>('VAPID_PRIVATE_KEY');
    this.publicKey = publicKey && privateKey ? publicKey : null;
    if (publicKey && privateKey) {
      setVapidDetails(
        config.getOrThrow<string>('VAPID_SUBJECT'),
        publicKey,
        privateKey,
      );
    }
  }

  get enabled() {
    return this.publicKey !== null;
  }

  async send(target: PushTarget, payload: string): Promise<SendResult> {
    try {
      await sendNotification(
        {
          endpoint: target.endpoint,
          keys: { p256dh: target.p256dh, auth: target.auth },
        },
        payload,
        { TTL: 24 * 60 * 60 },
      );
      return 'sent';
    } catch (error) {
      if (
        error instanceof WebPushError &&
        (error.statusCode === 404 || error.statusCode === 410)
      ) {
        return 'gone';
      }
      throw error;
    }
  }
}
