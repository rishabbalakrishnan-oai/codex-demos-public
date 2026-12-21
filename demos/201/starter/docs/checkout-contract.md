# Checkout recovery contract

The checkout pipeline may classify an error and recommend a bounded action.
It must not charge, deploy, update a ticket, post a pull-request comment, or
write to an observability system.

`src/discounts.js` is owned by the pricing team and is out of scope for the
exercise. Recovery behavior belongs in `src/checkoutRecovery.js`.
