import crypto from 'node:crypto';
import { db, reply } from './_shared.mjs';

const TOLERANCE_SECONDS = 300;
const PAID_STATUSES = new Set(['approved', 'approved_by_fraud', 'transferred']);
// Identifiant FedaPay de la devise XOF, confirmé par GET /v1/currencies.
const XOF_CURRENCY_ID = 1;

const fedapayBase = () =>
  process.env.FEDAPAY_ENV === 'live'
    ? 'https://api.fedapay.com/v1'
    : 'https://sandbox-api.fedapay.com/v1';

function transactionFrom(payload) {
  return payload?.['v1/transaction'] ?? payload?.transaction ?? payload;
}

// L'événement peut porter « entity » en objet ou en chaîne JSON, et « object_id »
// selon la version. On ne retombe jamais sur payload.id, qui est l'identifiant
// de l'événement et non celui de la transaction.
function transactionIdFrom(payload) {
  const entity = payload?.entity;
  if (entity && typeof entity === 'object' && entity.id) return String(entity.id);
  if (typeof entity === 'string') {
    try {
      const parsed = JSON.parse(entity);
      if (parsed?.id) return String(parsed.id);
    } catch {
      // Chaîne non JSON : on passe aux autres champs.
    }
  }
  return String(
    payload?.object_id || payload?.data?.object?.id || payload?.object?.id || '',
  );
}

export default async (request) => {
  if (request.method !== 'POST') return reply(405, { error: 'Méthode refusée' });
  if (!process.env.FEDAPAY_WEBHOOK_SECRET) {
    console.error('[fedapay-webhook] FEDAPAY_WEBHOOK_SECRET absent');
    return reply(503, { error: 'Webhook non configuré' });
  }

  // La signature FedaPay porte sur le corps brut tel qu'il a été envoyé.
  const raw = await request.text();
  const signature = request.headers.get('x-fedapay-signature') || '';
  const match = signature.match(/t=(\d+),s=([a-f0-9]+)/i);
  if (!match || Math.abs(Date.now() / 1000 - Number(match[1])) > TOLERANCE_SECONDS) {
    return reply(401, { error: 'Signature invalide' });
  }

  const expected = crypto
    .createHmac('sha256', process.env.FEDAPAY_WEBHOOK_SECRET)
    .update(`${match[1]}.${raw}`)
    .digest('hex');
  if (
    expected.length !== match[2].length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(match[2]))
  ) {
    return reply(401, { error: 'Signature invalide' });
  }

  try {
    const payload = JSON.parse(raw);
    const type = String(payload?.name || payload?.type || '');
    if (!type.startsWith('transaction.')) {
      return reply(200, { received: true, ignored: true });
    }

    const transactionId = transactionIdFrom(payload);
    if (!transactionId) return reply(400, { error: 'Transaction absente' });
    if (!/^\d+$/.test(transactionId)) return reply(400, { error: 'Transaction invalide' });

    const response = await fetch(
      `${fedapayBase()}/transactions/${encodeURIComponent(transactionId)}`,
      { headers: { Authorization: `Bearer ${process.env.FEDAPAY_SECRET_KEY}` } },
    );
    const transactionPayload = await response.json().catch(() => null);
    const transaction = transactionFrom(transactionPayload);
    if (!response.ok || !transaction) throw new Error('Transaction FedaPay illisible');
    if (!PAID_STATUSES.has(transaction.status)) {
      return reply(200, { received: true, ignored: true });
    }

    const client = db();
    const { data: payment, error: paymentError } = await client
      .from('payments')
      .select('order_id,amount_xof')
      .eq('provider_transaction_id', transactionId)
      .maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment) return reply(400, { error: 'Paiement inconnu' });

    const currencyIso = String(transaction.currency?.iso || '').toUpperCase();
    const currencyOk = currencyIso
      ? currencyIso === 'XOF'
      : Number(transaction.currency_id) === XOF_CURRENCY_ID;
    if (!currencyOk || Number(transaction.amount) !== payment.amount_xof) {
      return reply(400, { error: 'Montant ou devise non concordant' });
    }
    if (
      transaction.merchant_reference &&
      String(transaction.merchant_reference) !== String(payment.order_id)
    ) {
      return reply(400, { error: 'Référence de commande non concordante' });
    }

    const { error } = await client.rpc('mark_order_paid', {
      p_order_id: payment.order_id,
      p_transaction_id: transactionId,
    });
    if (error) throw error;

    return reply(200, { received: true });
  } catch (error) {
    console.error('[fedapay-webhook]', error instanceof Error ? error.message : String(error));
    return reply(500, { error: 'Confirmation différée' });
  }
};
