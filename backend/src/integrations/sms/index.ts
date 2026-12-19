import { logger } from '@/core/logger';

/** Anything that can deliver a text message (SMS / WhatsApp). Real providers plug in here. */
export interface SmsSender {
  send(to: string, text: string): Promise<void>;
}

/** Development driver: prints the message to the log instead of sending it. */
export const consoleSms: SmsSender = {
  async send(to, text) {
    logger().info({ to, text }, '[sms:console] message (not actually sent)');
  },
};

let sender: SmsSender = consoleSms;

export const getSmsSender = (): SmsSender => sender;
/** Swap the driver (tests capture messages; production wires a real provider). */
export const setSmsSender = (next: SmsSender): void => {
  sender = next;
};
