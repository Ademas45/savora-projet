import { db, rawBody, reply, userFrom } from './_shared.mjs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAID_STATUSES = new Set(['approved', 'approved_by_fraud', 'transferred']);
const FAILED_STATUSES = new Set(['declined', 'canceled', 'expired']);
// Identifiant FedaPay de la devise XOF, confirmé par GET /v1/currencies.
const XOF_CURRENCY_ID = 1;
// FedaPay expire une collecte non finalisée après 24 h.
const MAX_ORDER_AGE_MS = 24 * 60 * 60 * 1000;

const fedapayBase = () =>
  process.env.FEDAPAY_ENV === 'live'
    ? 'https://api.fedapay.com/v1'
    : 'https://sandbox-api.fedapay.com/v1';

function transactionFrom(payload) {
  return payload?.['v1/transaction'] ?? payload?.transaction ?? payload;
}

export default async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Méthode refusée' });
  if (!process.env.FEDAPAY_SECRET_KEY) return reply(503, { error: 'Paiement non configuré' });

  const client = db();
  const user = await userFrom(event, client);
  if (!user) return reply(401, { error: 'Connexion requise' });

  try {
    const body = JSON.parse(rawBody(event) || '{}');
    const orderId = String(body.orderId || '');
    if (!UUID_RE.test(orderId)) return reply(400, { error: 'Commande invalide' });

    const { data: order, error: orderError } = await client
      .from('orders')
      .select('id,status,amount_xof,created_at')
      .eq('id', orderId)
      .eq('customer_id', user.id)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) return reply(404, { error: 'Commande introuvable' });
    if (order.status === 'paid') return reply(200, { status: 'paid' });
    if (order.status === 'failed' || order.status === 'refunded') {
      return reply(200, { status: 'failed' });
    }
    if (Date.now() - new Date(order.created_at).getTime() > MAX_ORDER_AGE_MS) {
      return reply(200, { status: 'pending' });
    }

    const { data: payment, error: paymentError } = await client
      .from('payments')
      .select('provider_transaction_id')
      .eq('order_id', order.id)
      .maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment?.provider_transaction_id) return reply(200, { status: 'pending' });
    if (!/^\d+$/.test(String(payment.provider_transaction_id))) {
      throw new Error('Identifiant de transaction FedaPay invalide');
    }

    const response = await fetch(
      `${fedapayBase()}/transactions/${encodeURIComponent(payment.provider_transaction_id)}`,
      { headers: { Authorization: `Bearer ${process.env.FEDAPAY_SECRET_KEY}` } },
    );
    const payload = await response.json().catch(() => null);
    const transaction = transactionFrom(payload);
    if (!response.ok || !transaction) return reply(502, { error: 'Vérification indisponible' });

    if (FAILED_STATUSES.has(transaction.status)) {
      await client.from('payments').update({ status: 'failed' }).eq('order_id', order.id);
      await client
        .from('orders')
        .update({ status: 'failed' })
        .eq('id', order.id)
        .eq('status', 'pending');
      return reply(200, { status: 'failed' });
    }
    if (!PAID_STATUSES.has(transaction.status)) return reply(200, { status: 'pending' });

    const currencyIso = String(transaction.currency?.iso || '').toUpperCase();
    const currencyOk = currencyIso
      ? currencyIso === 'XOF'
      : Number(transaction.currency_id) === XOF_CURRENCY_ID;
    if (!currencyOk || Number(transaction.amount) !== order.amount_xof) {
      return reply(409, { error: 'Montant ou devise non concordant' });
    }
    if (
      transaction.merchant_reference &&
      String(transaction.merchant_reference) !== String(order.id)
    ) {
      return reply(409, { error: 'Référence de commande non concordante' });
    }

    const { error: rpcError } = await client.rpc('mark_order_paid', {
      p_order_id: order.id,
      p_transaction_id: payment.provider_transaction_id,
    });
    if (rpcError) throw rpcError;

    return reply(200, { status: 'paid' });
  } catch (error) {
    console.error('[verify-payment]', error instanceof Error ? error.message : String(error));
    return reply(502, { error: 'Vérification indisponible' });
  }
};
