import { db, reply, userFrom } from './_shared.mjs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAYMENT_METHODS = new Set(['mtn', 'moov', 'card']);

const fedapayBase = () =>
  process.env.FEDAPAY_ENV === 'live'
    ? 'https://api.fedapay.com/v1'
    : 'https://sandbox-api.fedapay.com/v1';

// FedaPay renvoie les ressources sous la clé littérale « v1/transaction ».
function transactionFrom(payload) {
  return payload?.['v1/transaction'] ?? payload?.transaction ?? payload;
}

function paymentUrlFrom(payload) {
  return payload?.['v1/token']?.url ?? payload?.url ?? '';
}

export default async (request) => {
  if (request.method !== 'POST') return reply(405, { error: 'Méthode refusée' });
  if (!process.env.FEDAPAY_SECRET_KEY) return reply(503, { error: 'Paiement non configuré' });

  const client = db();
  const user = await userFrom(request, client);
  if (!user) return reply(401, { error: 'Connexion client requise' });

  try {
    const body = JSON.parse((await request.text()) || '{}');
    const method = String(body.method || '');
    const phone = String(body.phone || '').replace(/\s/g, '');
    const email = String(body.email || user.email || '');

    if (!PAYMENT_METHODS.has(method) || !/^\+?[0-9]{8,15}$/.test(phone) || !/^\S+@\S+\.\S+$/.test(email)) {
      return reply(400, { error: 'Coordonnées ou moyen de paiement invalides' });
    }
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 20) {
      return reply(400, { error: 'Panier invalide' });
    }

    const keys = body.items.map((item) => item?.productId);
    if (keys.some((key, index) => typeof key !== 'string' || keys.indexOf(key) !== index)) {
      return reply(400, { error: 'Articles dupliqués' });
    }

    const column = keys.every((key) => UUID_RE.test(key)) ? 'id' : 'slug';
    const { data: products, error: productsError } = await client
      .from('products')
      .select(`id,title,price_xof,product_type,${column}`)
      .in(column, keys)
      .eq('status', 'published');
    if (productsError || products.length !== keys.length) {
      return reply(400, { error: 'Un produit n’est plus disponible' });
    }

    let amount = 0;
    const items = [];
    for (const product of products) {
      const quantity = Number(body.items.find((item) => item.productId === product[column])?.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return reply(400, { error: 'Quantité invalide' });
      }
      amount += product.price_xof * quantity;
      items.push({
        product_id: product.id,
        title_snapshot: product.title,
        unit_price_xof: product.price_xof,
        quantity,
      });
    }
    if (amount < 1) return reply(400, { error: 'Montant invalide' });

    const { data: order, error: orderError } = await client
      .from('orders')
      .insert({
        customer_id: user.id,
        status: 'pending',
        amount_xof: amount,
        currency: 'XOF',
        customer_email: email,
        customer_phone: phone,
      })
      .select()
      .single();
    if (orderError) throw orderError;

    const { error: itemsError } = await client
      .from('order_items')
      .insert(items.map((item) => ({ ...item, order_id: order.id })));
    if (itemsError) throw itemsError;

    const { data: payment, error: paymentError } = await client
      .from('payments')
      .insert({
        order_id: order.id,
        provider: 'fedapay',
        status: 'pending',
        method,
        amount_xof: amount,
      })
      .select()
      .single();
    if (paymentError) throw paymentError;

    const siteUrl = (
      process.env.SITE_URL ||
      process.env.URL ||
      process.env.DEPLOY_PRIME_URL ||
      'http://127.0.0.1:3000'
    ).replace(/\/$/, '');
    const callbackUrl = `${siteUrl}/paiement/retour?order=${order.id}`;

    const transactionResponse = await fetch(`${fedapayBase()}/transactions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.FEDAPAY_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        description: `Commande SAVORA ${order.id}`,
        amount,
        currency: { iso: 'XOF' },
        callback_url: callbackUrl,
        merchant_reference: order.id,
        custom_metadata: { order_id: order.id },
        // Pas d'objet « customer » : en sandbox, un client avec phone_number fait
        // décliner la transaction (vérifié). Le checkout FedaPay collecte le payeur.
      }),
    });
    const transactionPayload = await transactionResponse.json().catch(() => null);
    const transaction = transactionFrom(transactionPayload);
    if (!transactionResponse.ok || !transaction?.id) {
      console.error('[create-payment] transaction FedaPay refusée, statut', transactionResponse.status);
      throw new Error('FedaPay n’a pas créé la transaction');
    }

    await client
      .from('payments')
      .update({ provider_transaction_id: String(transaction.id) })
      .eq('id', payment.id);

    // La réponse de création contient déjà payment_url ; le jeton reste le repli documenté.
    let paymentUrl = typeof transaction.payment_url === 'string' ? transaction.payment_url : '';
    if (!paymentUrl) {
      const tokenResponse = await fetch(`${fedapayBase()}/transactions/${encodeURIComponent(transaction.id)}/token`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.FEDAPAY_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      const tokenPayload = await tokenResponse.json().catch(() => null);
      paymentUrl = paymentUrlFrom(tokenPayload);
      if (!tokenResponse.ok || !paymentUrl) {
        console.error('[create-payment] lien FedaPay indisponible, statut', tokenResponse.status);
        throw new Error('Lien FedaPay indisponible');
      }
    }

    return reply(200, { orderId: order.id, paymentUrl });
  } catch (error) {
    console.error('[create-payment]', error instanceof Error ? error.message : String(error));
    return reply(502, { error: 'Initialisation du paiement impossible' });
  }
};
