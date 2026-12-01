# Intégration FedaPay

La transaction est créée côté serveur par `POST /v1/transactions`, avec devise `XOF`, montant recalculé depuis le catalogue, identifiant de commande en `custom_metadata` et méthode de paiement autorisée. Le navigateur n’envoie jamais de prix faisant autorité. La réponse est suivie de la génération du lien de paiement par `POST /v1/transactions/{id}/token`; le lien transmis au navigateur est fourni par FedaPay.

Le webhook doit recevoir le corps JSON brut et l’en-tête `X-FEDAPAY-SIGNATURE`. FedaPay décrit la signature de schéma `s` comme HMAC-SHA256 du texte `${timestamp}.${rawBody}` avec le secret de l’endpoint webhook. Le serveur compare la signature en temps constant, limite l’âge de l’horodatage, puis vérifie côté API FedaPay l’état approuvé, l’identifiant, le montant, la devise et la commande avant de marquer l’achat payé. Les événements dupliqués doivent être idempotents.

Le mode d’essai utilise `https://sandbox-api.fedapay.com/v1`; le mode réel utilise `https://api.fedapay.com/v1`. Les clés serveur et secrets webhook sont uniquement configurés dans les variables d’environnement serveur.

Sources officielles : [création de transaction](https://docs.fedapay.com/api-reference/transactions/create), [webhooks et signatures](https://docs.fedapay.com/en/integration-api/webhooks).
