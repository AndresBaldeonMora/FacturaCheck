/* Datos de ejemplo: EMPRESAS FICTICIAS. Mismo formato que GET /api/samples y GET /api/rules. */
(function (root) {
  const C = { ruc: '20609876540', name: 'Comercial Quispe E.I.R.L.' };
  const S = {
    andes: { ruc: '20512345671', name: 'Ferretería Los Andes S.A.C.' },
    pacifico: { ruc: '20544332211', name: 'Servicios Contables Pacífico E.I.R.L.' },
    surco: { ruc: '20135792463', name: 'Imprenta Digital Surco S.A.' },
    sur: { ruc: '20609876543', name: 'Transportes Rápidos del Sur S.R.L.' },
    papelera: { ruc: '20488642091', name: 'Papelera Central S.A.C.' },
    lub: { ruc: '20566778891', name: 'Lubricantes del Centro S.A.C.' },
  };
  const L = (d, q, p) => ({ description: d, quantity: q, unit_price: p, amount: Math.round(q * p * 100) / 100 });
  const xml = (id, date, ruc, igv, sub, tot) =>
    '<cbc:ID>' + id + '</cbc:ID>\n<cbc:IssueDate>' + date + '</cbc:IssueDate>\n<cbc:DocumentCurrencyCode>PEN</cbc:DocumentCurrencyCode>\n' +
    '<cac:AccountingSupplierParty> … <cbc:ID schemeID="6">' + ruc + '</cbc:ID>\n' +
    '<cac:TaxTotal>\n  <cbc:TaxAmount currencyID="PEN">' + igv + '</cbc:TaxAmount>\n</cac:TaxTotal>\n' +
    '<cac:LegalMonetaryTotal>\n  <cbc:LineExtensionAmount currencyID="PEN">' + sub + '</cbc:LineExtensionAmount>\n  <cbc:PayableAmount currencyID="PEN">' + tot + '</cbc:PayableAmount>\n</cac:LegalMonetaryTotal>';
  const inv = (id, doc, date, sup, sub, igv, tot, lines, status, issues, extra) =>
    Object.assign({ id: String(id), filename: doc + '.xml', document: doc, issue_date: date, currency: 'PEN', supplier: sup, customer: C,
      subtotal: sub, igv: igv, total: tot, lines: lines, status: status, issues: issues || [] }, extra || {});
  const l1 = [L('Cemento Sol 42,5 kg', 40, 28.5), L('Fierro corrugado 1/2" x 9 m', 20, 52), L('Alambre N.º 16, kg', 8, 45)];
  const invoices = [
    inv(1, 'F001-000231', '2026-11-03', S.andes, 2540, 457.2, 2997.2, l1, 'valid', [], { xml_excerpt: xml('F001-000231', '2026-11-03', S.andes.ruc, '457.20', '2540.00', '2997.20') }),
    inv(2, 'F004-001872', '2026-11-05', S.pacifico, 850, 153, 1003, [L('Contabilidad mensual, noviembre', 1, 600), L('Declaración PDT 621, noviembre', 1, 250)], 'valid'),
    inv(3, 'E001-000045', '2026-11-07', S.surco, 1320.5, 237.69, 1558.19, [L('Talonarios A5, 100 hojas', 25, 28), L('Tarjetas de presentación x 500', 3, 120.5), L('Sello automático 4 líneas', 2, 129.5)], 'valid'),
    inv(4, 'F001-000232', '2026-11-10', S.andes, 610, 90, 700, [L('Pintura látex blanco, 4 gal', 5, 62), L('Brocha de 4"', 20, 7.5), L('Thinner acrílico, 1 gal', 6, 25)], 'issues',
      [{ code: 'IGV', severity: 'error', field: 'igv', message: 'El IGV declarado es S/ 90,00; el 18 % de 610,00 es S/ 109,80.' }],
      { xml_excerpt: xml('F001-000232', '2026-11-10', S.andes.ruc, '90.00', '610.00', '700.00') }),
    inv(5, 'F002-004410', '2026-11-12', S.sur, 1800, 324, 2124, [L('Flete Lima–Arequipa, 12 t', 1, 1500), L('Seguro de carga', 1, 300)], 'issues',
      [{ code: 'RUC', severity: 'error', field: 'supplier.ruc', message: 'El dígito verificador debería ser 0, no 3.' }]),
    inv(6, 'F001-000231', '2026-11-14', S.andes, 2540, 457.2, 2997.2, l1, 'issues',
      [{ code: 'DUP', severity: 'error', field: 'document', message: 'Ya cargada (fila 1).' }]),
    inv(7, 'F003-000987', '2026-12-20', S.papelera, 395, 71.1, 466.1, [L('Papel bond A4 75 g, millar', 10, 24.5), L('Folder manila A4', 100, 1.5)], 'issues',
      [{ code: 'FECHA', severity: 'error', field: 'issue_date', message: 'La fecha de emisión es posterior a hoy (2026-12-02).' }]),
    inv(8, 'F005-002201', '2026-11-18', S.lub, 3000, 540, 3540, [L('Aceite 15W-40, balde 5 gal', 10, 210), L('Grasa multipropósito 1 kg', 20, 35), L('Filtro de aceite', 12, 25)], 'issues',
      [{ code: 'TOTAL', severity: 'error', field: 'subtotal', message: 'Las líneas suman 3 100,00 pero el subtotal declarado es 3 000,00.' }]),
    { id: '9', filename: 'factura_escaneada.xml', document: null, issue_date: null, currency: null, supplier: null, customer: null,
      subtotal: null, igv: null, total: null, lines: [], status: 'unreadable',
      issues: [{ code: 'XML', severity: 'error', field: 'file', message: 'No es un comprobante UBL 2.1.' }] },
  ];
  const samples = { summary: { count: 9, valid: 3, issues: 5, unreadable: 1, total_amount: 15385.69, currency: 'PEN' }, invoices: invoices };

  const rules = {
    es: [
      ['RUC', 'RUC con dígito verificador correcto', 'El RUC tiene 11 dígitos. El último se calcula a partir de los diez primeros con módulo 11.',
        'suma = d1×5 + d2×4 + d3×3 + d4×2 + d5×7 + d6×6 + d7×5 + d8×4 + d9×3 + d10×2\ndígito = (11 − suma mod 11) mod 10\nválido si dígito = d11',
        '20512345671 → suma 131; 131 mod 11 = 10; 11 − 10 = 1. El último dígito es 1.', '20609876543 → suma 221; 221 mod 11 = 1; 11 − 1 = 10, que cuenta como 0. El último dígito es 3, debería ser 0.'],
      ['IGV', 'IGV igual al 18 % del subtotal', 'Se admite una diferencia de hasta S/ 0,01 por redondeo.',
        '|igv − subtotal × 0,18| ≤ 0,01', 'Subtotal 2 540,00 × 0,18 = 457,20. Declarado 457,20. Diferencia 0,00.', 'Subtotal 610,00 × 0,18 = 109,80. Declarado 90,00. Diferencia 19,80.'],
      ['TOTAL', 'Los totales cuadran', 'El subtotal debe ser la suma de las líneas y el total, subtotal más IGV.',
        'subtotal = Σ (cantidad × precio unitario)\ntotal = subtotal + igv', 'Líneas 600,00 + 250,00 = 850,00. Total 850,00 + 153,00 = 1 003,00.', 'Líneas 2 100,00 + 700,00 + 300,00 = 3 100,00. Subtotal declarado 3 000,00.'],
      ['DUP', 'Sin facturas duplicadas', 'La misma serie y número no puede aparecer dos veces entre los archivos cargados. Se marca la segunda.',
        'serie-número no repetido en el lote', 'F004-001872 aparece una sola vez.', 'F001-000231 está en las filas 1 y 6. Se marca la fila 6.'],
      ['FECHA', 'Fecha de emisión no posterior a hoy', 'Una factura no puede estar emitida en el futuro.',
        'fecha de emisión ≤ hoy', '2026-11-03 ≤ 2026-12-02', '2026-12-20 > 2026-12-02'],
      ['SERIE', 'Serie con formato válido', 'Cuatro caracteres: F y tres dígitos para facturas, E y tres dígitos para electrónicas.',
        'F### · E###   (4 caracteres)', 'F001 y E001 cumplen.', 'F01 tiene 3 caracteres; se esperan 4.'],
      ['MONEDA', 'Moneda admitida', 'Solo se aceptan soles y dólares.',
        'moneda ∈ { PEN, USD }', 'PEN', 'EUR no está admitida.'],
      ['XML', 'Comprobante UBL 2.1 legible', 'El archivo debe ser XML bien formado, con raíz Invoice, en formato UBL 2.1 de SUNAT.',
        'XML bien formado · raíz Invoice · UBL 2.1', 'F001-000231.xml: raíz Invoice, UBL 2.1.', 'factura_escaneada.xml: no es un comprobante UBL 2.1.'],
    ],
    en: [
      ['RUC', 'RUC with a correct check digit', 'A RUC has 11 digits. The last one is calculated from the first ten using módulo 11.',
        'sum = d1×5 + d2×4 + d3×3 + d4×2 + d5×7 + d6×6 + d7×5 + d8×4 + d9×3 + d10×2\ndigit = (11 − sum mod 11) mod 10\nvalid if digit = d11',
        '20512345671 → sum 131; 131 mod 11 = 10; 11 − 10 = 1. The last digit is 1.', '20609876543 → sum 221; 221 mod 11 = 1; 11 − 1 = 10, which counts as 0. The last digit is 3, it should be 0.'],
      ['IGV', 'IGV equal to 18 % of the subtotal', 'A difference of up to S/ 0,01 is allowed for rounding.',
        '|igv − subtotal × 0,18| ≤ 0,01', 'Subtotal 2 540,00 × 0,18 = 457,20. Declared 457,20. Difference 0,00.', 'Subtotal 610,00 × 0,18 = 109,80. Declared 90,00. Difference 19,80.'],
      ['TOTAL', 'Totals add up', 'The subtotal must equal the sum of the lines, and the total must equal subtotal plus IGV.',
        'subtotal = Σ (quantity × unit price)\ntotal = subtotal + igv', 'Lines 600,00 + 250,00 = 850,00. Total 850,00 + 153,00 = 1 003,00.', 'Lines 2 100,00 + 700,00 + 300,00 = 3 100,00. Declared subtotal 3 000,00.'],
      ['DUP', 'No duplicate invoices', 'The same serie and número cannot appear twice among the loaded files. The second one is flagged.',
        'serie-número not repeated in the batch', 'F004-001872 appears once.', 'F001-000231 is in rows 1 and 6. Row 6 is flagged.'],
      ['FECHA', 'Issue date not after today', 'An invoice cannot be issued in the future.',
        'issue date ≤ today', '2026-11-03 ≤ 2026-12-02', '2026-12-20 > 2026-12-02'],
      ['SERIE', 'Valid serie format', 'Four characters: F plus three digits for facturas, E plus three digits for electrónicas.',
        'F### · E###   (4 characters)', 'F001 and E001 pass.', 'F01 has 3 characters; 4 are expected.'],
      ['MONEDA', 'Accepted currency', 'Only soles and US dollars are accepted.',
        'currency ∈ { PEN, USD }', 'PEN', 'EUR is not accepted.'],
      ['XML', 'Readable UBL 2.1 document', 'The file must be well-formed XML, with an Invoice root, in SUNAT’s UBL 2.1 format.',
        'well-formed XML · Invoice root · UBL 2.1', 'F001-000231.xml: Invoice root, UBL 2.1.', 'factura_escaneada.xml: not a UBL 2.1 document.'],
    ],
  };
  const toObj = (a) => a.map((r) => ({ code: r[0], title: r[1], description: r[2], formula: r[3], example_ok: r[4], example_bad: r[5] }));
  const out = { samples: samples, rules: { es: toObj(rules.es), en: toObj(rules.en) } };
  if (typeof module !== 'undefined') module.exports = out; else root.FC_DEMO = out;
})(typeof window !== 'undefined' ? window : globalThis);
