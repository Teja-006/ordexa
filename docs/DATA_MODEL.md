# Fields the dashboard reads (Phase 5 onward must write these)
- orders: order_number, customer_name, created_at (UTC datetime), expected_delivery_date ("YYYY-MM-DD", India),
  status (stage of the least advanced garment), delivery_method (PICKUP | HOME), total_paise, paid_paise
- order_items: order_id, status, quantity, delivered_at
- payments: amount_paise, paid_at (updated together with orders.paid_paise in one transaction)
