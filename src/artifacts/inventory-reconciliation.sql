-- Three-way stock and billing reconciliation. Synthetic data.
-- Tested in SQLite:  sqlite3 :memory: < inventory-reconciliation.sql
-- A NULL quantity means that system never received the event.

CREATE TABLE item (
  sku TEXT, warehouse TEXT, name TEXT, unit_cost NUMERIC, unit_price NUMERIC,
  PRIMARY KEY (sku, warehouse)
);

CREATE TABLE stock_event (
  event_id TEXT PRIMARY KEY, sku TEXT, warehouse TEXT, event_date DATE,
  event_type TEXT CHECK (event_type IN ('opening', 'receipt', 'shipment', 'return', 'adjustment')),
  erp_qty INTEGER, wms_qty INTEGER, billed_qty INTEGER, note TEXT
);

INSERT INTO item VALUES
  ('HL-204', 'RNO', 'Trail headlamp', 21, 38),
  ('HL-204', 'RTM', 'Trail headlamp', 21, 38),
  ('BT-118', 'RNO', 'Bluetooth speaker', 34, 59),
  ('BT-118', 'MEM', 'Bluetooth speaker', 34, 59),
  ('KT-077', 'MEM', 'Pour-over kettle', 26, 49),
  ('KT-077', 'RTM', 'Pour-over kettle', 26, 49),
  ('PD-331', 'RNO', 'Standing desk mat', 31, 44),
  ('PD-331', 'MEM', 'Standing desk mat', 31, 44),
  ('SW-560', 'RNO', 'Fitness band', 47, 72),
  ('SW-560', 'MEM', 'Fitness band', 47, 72),
  ('SW-560', 'RTM', 'Fitness band', 47, 72),
  ('LN-902', 'RTM', 'Linen throw', 18, 42),
  ('LN-902', 'MEM', 'Linen throw', 18, 42),
  ('CB-415', 'RNO', 'USB-C hub', 14, 32),
  ('CB-415', 'RTM', 'USB-C hub', 14, 32),
  ('DL-260', 'MEM', 'Desk lamp', 23, 46),
  ('DL-260', 'RNO', 'Desk lamp', 23, 46);

INSERT INTO stock_event VALUES
  ('HL-204-RNO-01', 'HL-204', 'RNO', '2026-05-02', 'opening', 640, 640, 0, NULL),
  ('HL-204-RNO-02', 'HL-204', 'RNO', '2026-12-02', 'shipment', -59, -59, 59, NULL),
  ('HL-204-RNO-03', 'HL-204', 'RNO', '2026-12-09', 'shipment', -62, -62, 62, NULL),
  ('HL-204-RNO-04', 'HL-204', 'RNO', '2026-12-16', 'shipment', -49, -49, 49, NULL),
  ('HL-204-RNO-06', 'HL-204', 'RNO', '2026-12-20', 'return', 7, 7, -7, NULL),
  ('HL-204-RNO-05', 'HL-204', 'RNO', '2026-12-27', 'shipment', -70, -70, 70, NULL),
  ('HL-204-RTM-01', 'HL-204', 'RTM', '2026-05-02', 'opening', 300, 300, 0, NULL),
  ('HL-204-RTM-02', 'HL-204', 'RTM', '2026-12-02', 'shipment', -45, -45, 45, NULL),
  ('HL-204-RTM-03', 'HL-204', 'RTM', '2026-12-09', 'shipment', -45, -45, 45, NULL),
  ('HL-204-RTM-07', 'HL-204', 'RTM', '2026-12-13', 'receipt', 120, 108, 0, 'Supplier short-shipped 12, ERP booked the full order'),
  ('HL-204-RTM-04', 'HL-204', 'RTM', '2026-12-16', 'shipment', -42, -42, 42, NULL),
  ('HL-204-RTM-06', 'HL-204', 'RTM', '2026-12-20', 'return', 5, 5, -5, NULL),
  ('HL-204-RTM-05', 'HL-204', 'RTM', '2026-12-26', 'shipment', -48, -48, 48, NULL),
  ('BT-118-RNO-01', 'BT-118', 'RNO', '2026-05-02', 'opening', 420, 420, 0, NULL),
  ('BT-118-RNO-02', 'BT-118', 'RNO', '2026-12-02', 'shipment', -34, -34, 34, NULL),
  ('BT-118-RNO-03', 'BT-118', 'RNO', '2026-12-09', 'shipment', -38, -38, 38, NULL),
  ('BT-118-RNO-04', 'BT-118', 'RNO', '2026-12-16', 'shipment', -32, -32, NULL, 'Billing event never arrived'),
  ('BT-118-RNO-06', 'BT-118', 'RNO', '2026-12-20', 'return', 5, 5, -5, NULL),
  ('BT-118-RNO-05', 'BT-118', 'RNO', '2026-12-27', 'shipment', -46, -46, 46, NULL),
  ('BT-118-MEM-01', 'BT-118', 'MEM', '2026-05-02', 'opening', 210, 210, 0, NULL),
  ('BT-118-MEM-02', 'BT-118', 'MEM', '2026-12-02', 'shipment', -40, -40, 40, NULL),
  ('BT-118-MEM-03', 'BT-118', 'MEM', '2026-12-09', 'shipment', -46, -46, 46, NULL),
  ('BT-118-MEM-04', 'BT-118', 'MEM', '2026-12-16', 'shipment', -36, -36, 36, NULL),
  ('BT-118-MEM-06', 'BT-118', 'MEM', '2026-12-20', 'return', 5, 5, -5, NULL),
  ('BT-118-MEM-05', 'BT-118', 'MEM', '2026-12-27', 'shipment', -43, -43, 43, NULL),
  ('KT-077-MEM-01', 'KT-077', 'MEM', '2026-05-02', 'opening', 520, 520, 0, NULL),
  ('KT-077-MEM-02', 'KT-077', 'MEM', '2026-12-02', 'shipment', -22, -22, 22, NULL),
  ('KT-077-MEM-03', 'KT-077', 'MEM', '2026-12-09', 'shipment', -26, -26, 26, NULL),
  ('KT-077-MEM-04', 'KT-077', 'MEM', '2026-12-16', 'shipment', -21, -21, 21, NULL),
  ('KT-077-MEM-06', 'KT-077', 'MEM', '2026-12-20', 'return', 3, 3, -3, NULL),
  ('KT-077-MEM-05', 'KT-077', 'MEM', '2026-12-25', 'shipment', -27, -27, 27, NULL),
  ('KT-077-RTM-01', 'KT-077', 'RTM', '2026-05-02', 'opening', 118, 118, 0, NULL),
  ('KT-077-RTM-02', 'KT-077', 'RTM', '2026-12-02', 'shipment', -20, -20, 20, NULL),
  ('KT-077-RTM-03', 'KT-077', 'RTM', '2026-12-09', 'shipment', -22, -22, 22, NULL),
  ('KT-077-RTM-04', 'KT-077', 'RTM', '2026-12-16', 'shipment', -19, -19, 19, NULL),
  ('KT-077-RTM-06', 'KT-077', 'RTM', '2026-12-20', 'return', NULL, 3, -3, 'Scanned back in at the warehouse, never posted to ERP'),
  ('KT-077-RTM-05', 'KT-077', 'RTM', '2026-12-26', 'shipment', -23, -23, 23, NULL),
  ('PD-331-RNO-01', 'PD-331', 'RNO', '2026-05-02', 'opening', 190, 190, 0, NULL),
  ('PD-331-RNO-02', 'PD-331', 'RNO', '2026-09-15', 'shipment', -8, -8, 8, NULL),
  ('PD-331-RNO-03', 'PD-331', 'RNO', '2026-11-25', 'adjustment', NULL, -17, 0, 'Damaged units written off on the floor only'),
  ('PD-331-MEM-01', 'PD-331', 'MEM', '2026-05-02', 'opening', 145, 145, 0, NULL),
  ('PD-331-MEM-02', 'PD-331', 'MEM', '2026-12-02', 'shipment', -3, -3, 3, NULL),
  ('PD-331-MEM-03', 'PD-331', 'MEM', '2026-12-09', 'shipment', -3, -3, 3, NULL),
  ('PD-331-MEM-04', 'PD-331', 'MEM', '2026-12-16', 'shipment', -2, -2, 2, NULL),
  ('PD-331-MEM-05', 'PD-331', 'MEM', '2026-12-19', 'shipment', -4, -4, 4, NULL),
  ('PD-331-MEM-06', 'PD-331', 'MEM', '2026-12-20', 'return', 2, 2, -2, NULL),
  ('SW-560-RNO-01', 'SW-560', 'RNO', '2026-05-02', 'opening', 560, 560, 0, NULL),
  ('SW-560-RNO-02', 'SW-560', 'RNO', '2026-12-02', 'shipment', -60, -60, 60, NULL),
  ('SW-560-RNO-03', 'SW-560', 'RNO', '2026-12-09', 'shipment', -71, -71, 142, 'Retry billed the same shipment twice'),
  ('SW-560-RNO-04', 'SW-560', 'RNO', '2026-12-16', 'shipment', -62, -62, 62, NULL),
  ('SW-560-RNO-06', 'SW-560', 'RNO', '2026-12-20', 'return', 8, 8, -8, NULL),
  ('SW-560-RNO-05', 'SW-560', 'RNO', '2026-12-27', 'shipment', -77, -77, 77, NULL),
  ('SW-560-MEM-01', 'SW-560', 'MEM', '2026-05-02', 'opening', 240, 240, 0, NULL),
  ('SW-560-MEM-02', 'SW-560', 'MEM', '2026-12-02', 'shipment', -48, -48, 48, NULL),
  ('SW-560-MEM-03', 'SW-560', 'MEM', '2026-12-09', 'shipment', -57, -57, 57, NULL),
  ('SW-560-MEM-04', 'SW-560', 'MEM', '2026-12-16', 'shipment', -42, -42, 42, NULL),
  ('SW-560-MEM-06', 'SW-560', 'MEM', '2026-12-20', 'return', 6, 6, -6, NULL),
  ('SW-560-MEM-05', 'SW-560', 'MEM', '2026-12-27', 'shipment', -63, -63, 63, NULL),
  ('SW-560-RTM-01', 'SW-560', 'RTM', '2026-05-02', 'opening', 480, 480, 0, NULL),
  ('SW-560-RTM-02', 'SW-560', 'RTM', '2026-12-02', 'shipment', -28, -28, 28, NULL),
  ('SW-560-RTM-03', 'SW-560', 'RTM', '2026-12-09', 'shipment', -31, -31, 31, NULL),
  ('SW-560-RTM-04', 'SW-560', 'RTM', '2026-12-16', 'shipment', -26, -26, 26, NULL),
  ('SW-560-RTM-06', 'SW-560', 'RTM', '2026-12-20', 'return', 4, 4, -4, NULL),
  ('SW-560-RTM-05', 'SW-560', 'RTM', '2026-12-26', 'shipment', -41, -41, 41, NULL),
  ('LN-902-RTM-01', 'LN-902', 'RTM', '2026-05-02', 'opening', 260, 260, 0, NULL),
  ('LN-902-RTM-02', 'LN-902', 'RTM', '2026-06-19', 'shipment', -8, -8, 8, NULL),
  ('LN-902-MEM-01', 'LN-902', 'MEM', '2026-05-02', 'opening', 175, 175, 0, NULL),
  ('LN-902-MEM-02', 'LN-902', 'MEM', '2026-10-18', 'shipment', -8, -8, 8, NULL),
  ('CB-415-RNO-01', 'CB-415', 'RNO', '2026-05-02', 'opening', 380, 380, 0, NULL),
  ('CB-415-RNO-02', 'CB-415', 'RNO', '2026-12-02', 'shipment', -77, -77, 77, NULL),
  ('CB-415-RNO-03', 'CB-415', 'RNO', '2026-12-09', 'shipment', -81, -81, 81, NULL),
  ('CB-415-RNO-07', 'CB-415', 'RNO', '2026-12-13', 'receipt', 120, 108, 0, 'Supplier short-shipped 12, ERP booked the full order'),
  ('CB-415-RNO-04', 'CB-415', 'RNO', '2026-12-16', 'shipment', -65, -65, NULL, 'Billing event never arrived'),
  ('CB-415-RNO-06', 'CB-415', 'RNO', '2026-12-20', 'return', 9, 9, -9, NULL),
  ('CB-415-RNO-05', 'CB-415', 'RNO', '2026-12-27', 'shipment', -77, -77, 77, NULL),
  ('CB-415-RTM-01', 'CB-415', 'RTM', '2026-05-02', 'opening', 900, 900, 0, NULL),
  ('CB-415-RTM-02', 'CB-415', 'RTM', '2026-12-02', 'shipment', -46, -46, 46, NULL),
  ('CB-415-RTM-03', 'CB-415', 'RTM', '2026-12-09', 'shipment', -50, -50, 50, NULL),
  ('CB-415-RTM-04', 'CB-415', 'RTM', '2026-12-16', 'shipment', -47, -47, 47, NULL),
  ('CB-415-RTM-06', 'CB-415', 'RTM', '2026-12-20', 'return', 6, 6, -6, NULL),
  ('CB-415-RTM-05', 'CB-415', 'RTM', '2026-12-26', 'shipment', -61, -61, 61, NULL),
  ('DL-260-MEM-01', 'DL-260', 'MEM', '2026-05-02', 'opening', 130, 130, 0, NULL),
  ('DL-260-MEM-02', 'DL-260', 'MEM', '2026-11-10', 'shipment', -8, -8, 8, NULL),
  ('DL-260-RNO-01', 'DL-260', 'RNO', '2026-05-02', 'opening', 310, 310, 0, NULL),
  ('DL-260-RNO-02', 'DL-260', 'RNO', '2026-12-02', 'shipment', -15, -15, 15, NULL),
  ('DL-260-RNO-03', 'DL-260', 'RNO', '2026-12-09', 'shipment', -15, -15, 15, NULL),
  ('DL-260-RNO-04', 'DL-260', 'RNO', '2026-12-16', 'shipment', -12, -12, 12, NULL),
  ('DL-260-RNO-06', 'DL-260', 'RNO', '2026-12-20', 'return', NULL, 2, -2, 'Scanned back in at the warehouse, never posted to ERP'),
  ('DL-260-RNO-05', 'DL-260', 'RNO', '2026-12-22', 'shipment', -18, -18, 18, NULL);

-- 1. Where do the three systems disagree, and what is it worth?
WITH position AS (
  SELECT sku, warehouse,
         SUM(COALESCE(erp_qty, 0)) AS erp_units,
         SUM(wms_qty)              AS counted_units,
         SUM(CASE WHEN event_type IN ('shipment', 'return') THEN -wms_qty ELSE 0 END) AS shipped_units,
         SUM(COALESCE(billed_qty, 0)) AS billed_units
  FROM stock_event
  GROUP BY sku, warehouse
)
SELECT p.sku, p.warehouse,
       p.erp_units - p.counted_units    AS stock_diff,
       p.billed_units - p.shipped_units AS billing_diff,
       ABS(p.erp_units - p.counted_units) * i.unit_cost
         + ABS(p.billed_units - p.shipped_units) * i.unit_price AS drift_value
FROM position p
JOIN item i ON i.sku = p.sku AND i.warehouse = p.warehouse
WHERE p.erp_units <> p.counted_units
   OR p.billed_units <> p.shipped_units
ORDER BY drift_value DESC;

-- 2. Which single events caused it?
SELECT event_id, event_date, event_type, erp_qty, wms_qty, billed_qty, note
FROM stock_event
WHERE COALESCE(erp_qty, 0) <> wms_qty
   OR COALESCE(billed_qty, 0) <>
      CASE WHEN event_type IN ('shipment', 'return') THEN -wms_qty ELSE 0 END
ORDER BY event_date;
