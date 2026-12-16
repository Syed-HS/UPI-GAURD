import type { AttributeValue, DynamoDBStreamEvent } from 'aws-lambda';

interface UnmarshalledEvent {
  id: string;
  utr_ref?: string;
  amount: number;
  recipient: string;
  source_app: string;
  status: string;
  limit_applied: number;
  timestamp: string;
}

function getString(image: Record<string, AttributeValue>, key: string): string | undefined {
  return image[key]?.S;
}

function getNumber(image: Record<string, AttributeValue>, key: string): number {
  const raw = image[key]?.N;
  return raw !== undefined ? Number(raw) : 0;
}

function parseNewImage(image: Record<string, AttributeValue>): UnmarshalledEvent {
  return {
    id: getString(image, 'id') ?? '',
    utr_ref: getString(image, 'utr_ref'),
    amount: getNumber(image, 'amount'),
    recipient: getString(image, 'recipient') ?? 'Unknown',
    source_app: getString(image, 'source_app') ?? 'Unknown',
    status: getString(image, 'status') ?? 'UNKNOWN',
    limit_applied: getNumber(image, 'limit_applied'),
    timestamp: getString(image, 'timestamp') ?? '',
  };
}

function formatAlertText(evt: UnmarshalledEvent): string {
  const header = evt.status === 'BLOCKED' ? 'BLOCKED UPI ATTEMPT' : 'APPROVED UPI PAYMENT';
  const lines = [
    `[${header}]`,
    `Amount: ₹${evt.amount}`,
    `Recipient: ${evt.recipient}`,
    `App: ${evt.source_app}`,
    `Limit: ₹${evt.limit_applied}`,
    `Time: ${evt.timestamp}`,
  ];
  if (evt.utr_ref) {
    lines.push(`UTR: ${evt.utr_ref}`);
  }
  return lines.join('\n');
}

async function sendTelegramAlert(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return;

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(`Telegram sendMessage failed (${res.status}): ${body}`);
  }
}

async function sendFcmAlert(evt: UnmarshalledEvent, text: string): Promise<void> {
  const serverKey = process.env.FCM_SERVER_KEY?.trim();
  const deviceToken = process.env.FCM_DEVICE_TOKEN?.trim();
  if (!serverKey || !deviceToken) return;

  const title =
    evt.status === 'BLOCKED'
      ? `Blocked ₹${evt.amount} to ${evt.recipient}`
      : `Approved ₹${evt.amount} to ${evt.recipient}`;

  const res = await fetch('https://fcm.googleapis.com/fcm/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `key=${serverKey}`,
    },
    body: JSON.stringify({
      to: deviceToken,
      notification: { title, body: text },
      data: evt,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(`FCM send failed (${res.status}): ${body}`);
  }
}

export const handler = async (event: DynamoDBStreamEvent): Promise<void> => {
  for (const record of event.Records) {
    if (record.eventName !== 'INSERT' || !record.dynamodb?.NewImage) {
      continue;
    }

    const evt = parseNewImage(record.dynamodb.NewImage);
    const text = formatAlertText(evt);

    await Promise.all([sendTelegramAlert(text), sendFcmAlert(evt, text)]);
  }
};
