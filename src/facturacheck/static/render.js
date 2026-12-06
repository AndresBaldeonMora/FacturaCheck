/* FacturaCheck PE — render.js
   Funciones puras que devuelven HTML. Las usa la app (app.js) y el generador de artboards,
   así que lo que ves en el lienzo es exactamente lo que se sirve. */
(function (root) {
  const FC = {};

  /* ---------- textos ---------- */
  const plural = (n, one, many) => (n === 1 ? one : many);
  FC.I18N = {
    en: {
      nav: { workbench: 'Workbench', rules: 'Validation rules', export: 'Export', built: 'How it’s built', case: 'Case study' },
      navShort: { workbench: 'Workbench', rules: 'Rules', export: 'Export', built: 'Built', case: 'Case' },
      sub: 'UBL 2.1 · SUNAT',
      lang: 'Language', theme: 'Theme', light: 'Light', dark: 'Dark',
      wb_title: 'Workbench', wb_folio: (d) => 'Control date ' + d,
      wb_lede: 'Load electronic invoices from SUNAT (XML, UBL 2.1). Each file is read and checked against eight rules.',
      drop_t: 'Drop XML files here, or choose files',
      drop_h: 'Expected: factura electrónica in UBL 2.1 (SUNAT), .xml. Up to 50 files, 2 MB each.',
      sample: (n) => 'Load ' + n + ' sample invoices',
      sample_n: 'Sample data, fictitious companies.',
      f_all: 'All', f_valid: 'Valid', f_issues: 'With issues', f_unread: 'Unreadable',
      a_xlsx: 'Download Excel', a_csv: 'Download errors (CSV)', a_clear: 'Clear',
      th: { doc: 'Document', date: 'Issued', sup: 'Supplier', sub: 'Subtotal', igv: 'IGV', tot: 'Total', st: 'Status' },
      st: { valid: 'Valid', issues: 'With issues', unreadable: 'Unreadable' },
      totals: (n, v, i, u) => n + ' ' + plural(n, 'file', 'files') + ' · ' + v + ' valid · ' + i + ' with issues · ' + u + ' unreadable',
      cap: (r, dup) => 'Sum of the ' + r + ' readable ' + plural(r, 'invoice', 'invoices') + (dup ? ', duplicates included.' : '.'),
      d_empty: 'Select a row to see its fields, lines and checks.',
      d_fields: 'Extracted fields', d_lines: 'Lines', d_checks: 'Checks', d_close: 'Close',
      f: { issued: 'Issued', cur: 'Currency', sup: 'Supplier', ruc: 'RUC', cust: 'Customer', cruc: 'RUC', sub: 'Subtotal', igv: 'IGV', tot: 'Total' },
      l_total: 'Subtotal of the lines',
      res: { pass: 'Pass', fail: 'Fail', na: 'Not run' },
      verdict: { valid: (n) => ['Valid', ' — ' + n + ' of ' + n + ' checks passed.'], issues: (f, n) => ['With issues', ' — ' + f + ' of ' + n + ' checks failed.'], unreadable: () => ['Unreadable', ' — no figures could be extracted.'] },
      ruc_note: 'Checked mathematically (módulo 11). This does not confirm that the company exists or that the invoice is registered with SUNAT.',
      xml_show: 'View original XML', xml_hide: 'Hide XML', xml_none: 'Original XML not available',
      rn: { RUC: 'RUC check digit', IGV: 'IGV at 18 %', TOTAL: 'Totals add up', DUP: 'Not a duplicate', FECHA: 'Date not after today', SERIE: 'Serie format', MONEDA: 'Currency PEN or USD', XML: 'Readable UBL 2.1' },
      empty_t: 'No files loaded.', empty_s: 'Drop XML files above, or load the sample batch to see how the checks read.',
      prog_h: (n) => 'Reading ' + n + ' ' + plural(n, 'file', 'files') + '…',
      prog_s: { wait: 'Waiting', up: 'Sending', sent: 'Sent', read: 'Validating', done: 'Done' },
      ban: { error: 'Error',
        toomany: (n) => n + ' files selected. The limit is 50. Choose up to 50 and try again.',
        toolarge: (f, mb) => f + ' is ' + mb + ' MB. The limit is 2 MB per file. The other files were not affected.',
        api: (e) => 'The server did not respond (' + e + '). Your files are still here; nothing was lost.', retry: 'Retry' },
      goto: 'Go to row', unread_hint: 'Check that the file is the XML issued by the supplier, not a scan or a PDF renamed to .xml.',
      // reglas
      ru_title: 'Validation rules', ru_lede: 'Eight checks, applied to every file in this order. Each one has a code, a formula and two real examples.',
      ru_n: 'Rule', ru_f: 'Formula', ru_ok: 'Passes', ru_bad: 'Fails',
      not: 'RUC validation is mathematical (check digit, módulo 11). It does not confirm that the company exists or that the invoice is registered with SUNAT.',
      // export
      ex_title: 'Export', ex_lede: 'What the accountant receives: one Excel workbook with two sheets, and a CSV with only the errors.',
      ex_btn_x: 'Download Excel (.xlsx)', ex_btn_c: 'Download errors (.csv)',
      ex_scope: (n, r) => 'Exports the ' + n + ' loaded ' + plural(n, 'file', 'files') + ' (' + r + ' readable). Filters on the table do not change the export.',
      ex_s1: 'Sheet 1 · Registro de compras', ex_s2: 'Sheet 2 · Observaciones', ex_cols: 'What each column holds', ex_csv: 'CSV of errors, first lines',
      ex_load: 'Load invoices in the workbench to see the preview with your own data.',
      ex_c1: ['N.º', 'Fecha de emisión', 'Serie', 'Número', 'RUC proveedor', 'Razón social', 'Moneda', 'Base imponible', 'IGV', 'Total', 'Estado'],
      ex_c2: ['Fila', 'Documento', 'Código', 'Campo', 'Descripción'],
      ex_desc: [
        ['A', 'N.º', 'Order in which the file was loaded.', ''],
        ['B', 'Fecha de emisión', 'Issue date, as written in the invoice.', 'cbc:IssueDate'],
        ['C·D', 'Serie · Número', 'The document identifier, split at the hyphen.', 'cbc:ID'],
        ['E', 'RUC proveedor', 'Supplier’s 11-digit tax number.', 'cac:AccountingSupplierParty / cbc:ID'],
        ['F', 'Razón social', 'Supplier’s registered name.', 'cac:PartyLegalEntity / cbc:RegistrationName'],
        ['G', 'Moneda', 'PEN or USD.', 'cbc:DocumentCurrencyCode'],
        ['H', 'Base imponible', 'Subtotal declared in the invoice.', 'cac:LegalMonetaryTotal / cbc:LineExtensionAmount'],
        ['I', 'IGV', 'Tax declared in the invoice.', 'cac:TaxTotal / cbc:TaxAmount'],
        ['J', 'Total', 'Amount payable.', 'cac:LegalMonetaryTotal / cbc:PayableAmount'],
        ['K', 'Estado', 'Result of the eight checks. Duplicates are kept and flagged, not dropped.', 'computed'],
      ],
      // cómo está hecho
      bu_title: 'How it’s built', bu_lede: 'One FastAPI service, one static page, eight small rules.',
      bu_flow: 'Flow', bu_q: 'Quality', bu_stack: 'Stack', bu_api: 'Endpoints', bu_links: 'Links',
      flow: [['XML', 'up to 50 files · UBL 2.1'], ['Reading', 'lxml · cbc / cac tree'], ['Validation', '8 rules · RUC IGV TOTAL DUP FECHA SERIE MONEDA XML'], ['Table', 'JSON from /api/validate'], ['Excel / CSV', 'openpyxl · csv']],
      badges: ['[N] automated tests', 'CI on Python 3.11 and 3.12', 'Docker image', 'Security scan: clean'],
      stack: [['Python', 'language'], ['FastAPI', 'HTTP API'], ['lxml', 'UBL 2.1 parsing'], ['openpyxl', 'Excel output'], ['SQLite', '[describe its use]'], ['Docker', 'container image'], ['GitHub Actions', 'CI']],
      api: [['POST', '/api/validate', 'multipart, field files, up to 50 XML'], ['GET', '/api/samples', 'the 9 sample invoices'], ['GET', '/api/rules', 'the eight rules'], ['POST', '/api/export.xlsx', 'JSON with ids → Excel'], ['POST', '/api/export-errors.csv', 'JSON with ids → CSV']],
      links: [['GitHub', '[repository URL]'], ['LinkedIn', '[profile URL]'], ['CV', '[CV URL]']],
      who: ['Miguel Andrés Baldeón Mora', 'Junior Developer (Data & Automation)', 'Perú · available for remote work'],
      // caso
      ca_title: 'Case study', ca_lede: 'A small tool that reads Peruvian electronic invoices and says, in plain sentences, which ones are fine and which are not.',
      ca: [
        ['The problem', ['Picture a small accounting practice in Lima. Suppliers send their facturas electrónicas as XML files, a few dozen a week. Someone opens each one, copies serie, número, RUC, subtotal, IGV and total into a spreadsheet, and checks the IGV with a calculator. A mistyped RUC or an invoice loaded twice usually shows up at month-end, if it shows up.', 'I built this scenario from how purchase ledgers are kept. I have not interviewed an accountant for it, and I would rather say so.']],
        ['What it does', ['You drop the XML files in. For each one FacturaCheck extracts the fields a purchase ledger needs, runs eight checks and lists exactly which ones failed, with the numbers: the declared IGV is S/ 90,00; 18 % of 610,00 is S/ 109,80. When you are done it writes an Excel file with the purchase register and a CSV with the errors.']],
        ['How it works', ['A FastAPI endpoint receives the files and hands each one to lxml, which walks the UBL 2.1 tree: cbc:ID, cbc:IssueDate, cac:LegalMonetaryTotal and the rest. Each rule is its own small Python function that takes the parsed invoice and returns zero or more issues. openpyxl writes the workbook. The page you are looking at is plain HTML, CSS and JavaScript served by the same app, with no build step.']],
        ['What it checks', ['Eight things: the RUC check digit (módulo 11); that IGV is 18 % of the subtotal within S/ 0,01; that the totals add up; that the same serie and número were not loaded twice; that the issue date is not after today; the format of the serie; that the currency is PEN or USD; and that the file is a readable UBL 2.1 invoice. The formulas and examples are on the rules page.']],
      ],
      ca_lim: 'Honest limits',
      ca_limits: ['The RUC check is arithmetic. It does not confirm that the company exists or that the invoice is registered with SUNAT.', 'Only UBL 2.1 XML is read. A scan, a PDF or a renamed file comes back as unreadable.', 'IGV is compared with a flat 18 %, tolerance S/ 0,01. Currency must be PEN or USD.', 'At most 50 files per batch.', 'Every invoice on this site is invented, with fictitious companies.'],
      ca_links: 'Links', ca_rules: 'Read the rules',
    },
    es: {
      nav: { workbench: 'Mesa de trabajo', rules: 'Reglas de validación', export: 'Exportación', built: 'Cómo está hecho', case: 'Caso de estudio' },
      navShort: { workbench: 'Mesa', rules: 'Reglas', export: 'Exportar', built: 'Stack', case: 'Caso' },
      sub: 'UBL 2.1 · SUNAT',
      lang: 'Idioma', theme: 'Tema', light: 'Claro', dark: 'Oscuro',
      wb_title: 'Mesa de trabajo', wb_folio: (d) => 'Fecha de control ' + d,
      wb_lede: 'Carga facturas electrónicas de SUNAT (XML, UBL 2.1). Cada archivo se lee y se comprueba contra ocho reglas.',
      drop_t: 'Suelta archivos XML aquí, o elige archivos',
      drop_h: 'Se espera: factura electrónica en UBL 2.1 (SUNAT), .xml. Hasta 50 archivos de 2 MB cada uno.',
      sample: (n) => 'Cargar ' + n + ' facturas de ejemplo',
      sample_n: 'Datos de ejemplo, empresas ficticias.',
      f_all: 'Todas', f_valid: 'Válidas', f_issues: 'Con observaciones', f_unread: 'Ilegibles',
      a_xlsx: 'Descargar Excel', a_csv: 'Descargar errores (CSV)', a_clear: 'Limpiar',
      th: { doc: 'Documento', date: 'Emisión', sup: 'Proveedor', sub: 'Subtotal', igv: 'IGV', tot: 'Total', st: 'Estado' },
      st: { valid: 'Válida', issues: 'Con observaciones', unreadable: 'Ilegible' },
      totals: (n, v, i, u) => n + ' ' + plural(n, 'archivo', 'archivos') + ' · ' + v + ' ' + plural(v, 'válida', 'válidas') + ' · ' + i + ' con ' + plural(i, 'observación', 'observaciones') + ' · ' + u + ' ' + plural(u, 'ilegible', 'ilegibles'),
      cap: (r, dup) => 'Suma de ' + plural(r, 'la factura legible', 'las ' + r + ' facturas legibles') + (dup ? ', duplicadas incluidas.' : '.'),
      d_empty: 'Elige una fila para ver sus campos, líneas y verificaciones.',
      d_fields: 'Campos extraídos', d_lines: 'Líneas', d_checks: 'Verificaciones', d_close: 'Cerrar',
      f: { issued: 'Emisión', cur: 'Moneda', sup: 'Proveedor', ruc: 'RUC', cust: 'Cliente', cruc: 'RUC', sub: 'Subtotal', igv: 'IGV', tot: 'Total' },
      l_total: 'Subtotal de las líneas',
      res: { pass: 'Cumple', fail: 'Falla', na: 'No evaluada' },
      verdict: { valid: (n) => ['Válida', ' — cumple ' + n + ' de ' + n + ' comprobaciones.'], issues: (f, n) => ['Con observaciones', ' — falla ' + f + ' de ' + n + ' comprobaciones.'], unreadable: () => ['Ilegible', ' — no se pudo extraer ninguna cifra.'] },
      ruc_note: 'Comprobación matemática (módulo 11). No confirma que la empresa exista ni que la factura esté registrada en SUNAT.',
      xml_show: 'Ver XML original', xml_hide: 'Ocultar XML', xml_none: 'XML original no disponible',
      rn: { RUC: 'Dígito verificador del RUC', IGV: 'IGV al 18 %', TOTAL: 'Los totales cuadran', DUP: 'Sin duplicado', FECHA: 'Fecha no posterior a hoy', SERIE: 'Formato de serie', MONEDA: 'Moneda PEN o USD', XML: 'UBL 2.1 legible' },
      empty_t: 'Sin archivos cargados.', empty_s: 'Suelta archivos XML arriba, o carga el lote de ejemplo para ver cómo se leen las comprobaciones.',
      prog_h: (n) => 'Leyendo ' + n + ' ' + plural(n, 'archivo', 'archivos') + '…',
      prog_s: { wait: 'En espera', up: 'Enviando', sent: 'Enviado', read: 'Validando', done: 'Listo' },
      ban: { error: 'Error',
        toomany: (n) => 'Seleccionaste ' + n + ' archivos. El máximo es 50. Elige hasta 50 e inténtalo de nuevo.',
        toolarge: (f, mb) => f + ' pesa ' + mb + ' MB. El máximo es 2 MB por archivo. Los demás archivos no se vieron afectados.',
        api: (e) => 'El servidor no respondió (' + e + '). Tus archivos siguen aquí; no se perdió nada.', retry: 'Reintentar' },
      goto: 'Ir a la fila', unread_hint: 'Comprueba que sea el XML emitido por el proveedor, y no un escaneo ni un PDF renombrado a .xml.',
      ru_title: 'Reglas de validación', ru_lede: 'Ocho comprobaciones, aplicadas a cada archivo en este orden. Cada una tiene código, fórmula y dos ejemplos con cifras reales.',
      ru_n: 'Regla', ru_f: 'Fórmula', ru_ok: 'Cumple', ru_bad: 'Falla',
      not: 'La validación del RUC es matemática (dígito verificador, módulo 11). No confirma que la empresa exista ni que la factura esté registrada en SUNAT.',
      ex_title: 'Exportación', ex_lede: 'Lo que recibe el contador: un libro de Excel con dos hojas y un CSV solo con los errores.',
      ex_btn_x: 'Descargar Excel (.xlsx)', ex_btn_c: 'Descargar errores (.csv)',
      ex_scope: (n, r) => 'Exporta ' + plural(n, 'el archivo cargado', 'los ' + n + ' archivos cargados') + ' (' + r + ' ' + plural(r, 'legible', 'legibles') + '). Los filtros de la tabla no cambian la exportación.',
      ex_s1: 'Hoja 1 · Registro de compras', ex_s2: 'Hoja 2 · Observaciones', ex_cols: 'Qué contiene cada columna', ex_csv: 'CSV de errores, primeras líneas',
      ex_load: 'Carga facturas en la mesa de trabajo para ver la vista previa con tus propios datos.',
      ex_c1: ['N.º', 'Fecha de emisión', 'Serie', 'Número', 'RUC proveedor', 'Razón social', 'Moneda', 'Base imponible', 'IGV', 'Total', 'Estado'],
      ex_c2: ['Fila', 'Documento', 'Código', 'Campo', 'Descripción'],
      ex_desc: [
        ['A', 'N.º', 'Orden en que se cargó el archivo.', ''],
        ['B', 'Fecha de emisión', 'Fecha de emisión, tal como figura en la factura.', 'cbc:IssueDate'],
        ['C·D', 'Serie · Número', 'El identificador del documento, separado en el guion.', 'cbc:ID'],
        ['E', 'RUC proveedor', 'RUC de 11 dígitos del proveedor.', 'cac:AccountingSupplierParty / cbc:ID'],
        ['F', 'Razón social', 'Razón social del proveedor.', 'cac:PartyLegalEntity / cbc:RegistrationName'],
        ['G', 'Moneda', 'PEN o USD.', 'cbc:DocumentCurrencyCode'],
        ['H', 'Base imponible', 'Subtotal declarado en la factura.', 'cac:LegalMonetaryTotal / cbc:LineExtensionAmount'],
        ['I', 'IGV', 'Impuesto declarado en la factura.', 'cac:TaxTotal / cbc:TaxAmount'],
        ['J', 'Total', 'Importe a pagar.', 'cac:LegalMonetaryTotal / cbc:PayableAmount'],
        ['K', 'Estado', 'Resultado de las ocho comprobaciones. Las duplicadas se conservan y se marcan, no se descartan.', 'calculado'],
      ],
      bu_title: 'Cómo está hecho', bu_lede: 'Un servicio FastAPI, una página estática y ocho reglas pequeñas.',
      bu_flow: 'Flujo', bu_q: 'Calidad', bu_stack: 'Stack', bu_api: 'Endpoints', bu_links: 'Enlaces',
      flow: [['XML', 'hasta 50 archivos · UBL 2.1'], ['Lectura', 'lxml · árbol cbc / cac'], ['Validaciones', '8 reglas · RUC IGV TOTAL DUP FECHA SERIE MONEDA XML'], ['Tabla', 'JSON de /api/validate'], ['Excel / CSV', 'openpyxl · csv']],
      badges: ['[N] pruebas automáticas', 'CI en Python 3.11 y 3.12', 'Imagen Docker', 'Análisis de seguridad limpio'],
      stack: [['Python', 'lenguaje'], ['FastAPI', 'API HTTP'], ['lxml', 'lectura de UBL 2.1'], ['openpyxl', 'salida a Excel'], ['SQLite', '[describir su uso]'], ['Docker', 'imagen de contenedor'], ['GitHub Actions', 'CI']],
      api: [['POST', '/api/validate', 'multipart, campo files, hasta 50 XML'], ['GET', '/api/samples', 'las 9 facturas de ejemplo'], ['GET', '/api/rules', 'las ocho reglas'], ['POST', '/api/export.xlsx', 'JSON con ids → Excel'], ['POST', '/api/export-errors.csv', 'JSON con ids → CSV']],
      links: [['GitHub', '[URL del repositorio]'], ['LinkedIn', '[URL del perfil]'], ['CV', '[URL del CV]']],
      who: ['Miguel Andrés Baldeón Mora', 'Junior Developer (Data & Automation)', 'Perú · disponible para trabajo remoto'],
      ca_title: 'Caso de estudio', ca_lede: 'Una herramienta pequeña que lee facturas electrónicas peruanas y dice, en frases claras, cuáles están bien y cuáles no.',
      ca: [
        ['El problema', ['Imagina un estudio contable pequeño en Lima. Los proveedores mandan sus facturas electrónicas en XML, unas decenas por semana. Alguien abre cada una, copia serie, número, RUC, subtotal, IGV y total a una hoja de cálculo, y revisa el IGV con la calculadora. Un RUC mal tipeado o una factura cargada dos veces suele aparecer a fin de mes, si aparece.', 'Armé este escenario a partir de cómo se llevan los registros de compras. No entrevisté a ningún contador para esto, y prefiero decirlo.']],
        ['Qué hace', ['Subes los XML. Por cada uno, FacturaCheck extrae los campos que pide un registro de compras, aplica ocho comprobaciones y lista exactamente cuáles fallaron, con las cifras: el IGV declarado es S/ 90,00; el 18 % de 610,00 es S/ 109,80. Al terminar genera un Excel con el registro de compras y un CSV con los errores.']],
        ['Cómo funciona', ['Un endpoint de FastAPI recibe los archivos y pasa cada uno a lxml, que recorre el árbol UBL 2.1: cbc:ID, cbc:IssueDate, cac:LegalMonetaryTotal y el resto. Cada regla es una función pequeña de Python que recibe la factura leída y devuelve cero o más observaciones. openpyxl escribe el libro. La página que estás viendo es HTML, CSS y JavaScript sin compilar, servida por la misma aplicación.']],
        ['Qué comprueba', ['Ocho cosas: el dígito verificador del RUC (módulo 11); que el IGV sea el 18 % del subtotal con tolerancia de S/ 0,01; que los totales cuadren; que no se haya cargado dos veces la misma serie y número; que la fecha de emisión no sea posterior a hoy; el formato de la serie; que la moneda sea PEN o USD; y que el archivo sea una factura UBL 2.1 legible. Las fórmulas y los ejemplos están en la página de reglas.']],
      ],
      ca_lim: 'Límites honestos',
      ca_limits: ['La comprobación del RUC es aritmética. No confirma que la empresa exista ni que la factura esté registrada en SUNAT.', 'Solo se leen XML UBL 2.1. Un escaneo, un PDF o un archivo renombrado sale como ilegible.', 'El IGV se compara con un 18 % fijo, con tolerancia de S/ 0,01. La moneda debe ser PEN o USD.', 'Máximo 50 archivos por lote.', 'Todas las facturas de este sitio son inventadas, con empresas ficticias.'],
      ca_links: 'Enlaces', ca_rules: 'Leer las reglas',
    },
  };

  /* ---------- utilidades ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  FC.esc = esc;
  const NB = ' ';
  FC.num = (n) => {
    if (n == null) return '—';
    const neg = n < 0; const s = Math.abs(n).toFixed(2); const p = s.split('.');
    return (neg ? '−' : '') + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, NB) + ',' + p[1];
  };
  FC.money = (n, cur) => (cur === 'USD' ? 'US$' : 'S/') + NB + FC.num(n);
  FC.qty = (q) => String(q).replace('.', ',');
  const T = (lang) => FC.I18N[lang] || FC.I18N.en;
  const RULES = ['RUC', 'IGV', 'TOTAL', 'DUP', 'FECHA', 'SERIE', 'MONEDA', 'XML'];
  FC.RULES = RULES;
  const ROT = [-1.5, 1.2, -1, 1.8, -1.8, 1.4, -1.2, 1.6, -0.8];
  const rotOf = (i) => ROT[((i % ROT.length) + ROT.length) % ROT.length];
  const I = {
    doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    no: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    na: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
  };
  FC.icons = I;

  /* ---------- sello y códigos ---------- */
  FC.stamp = (lang, status, i) =>
    '<span class="stamp ' + status + '" style="--rot:' + rotOf(i || 0) + 'deg">' + esc(T(lang).st[status]) + '</span>';
  FC.codes = (inv) => (inv.issues && inv.issues.length
    ? '<span class="codes" aria-label="' + esc(inv.issues.map((x) => x.code).join(', ')) + '">' + inv.issues.map((x) => '<span class="code">' + esc(x.code) + '</span>').join('') + '</span>' : '');

  /* ---------- filtro / orden ---------- */
  FC.view = (invoices, filter, sort) => {
    let v = invoices.slice();
    if (filter && filter !== 'all') v = v.filter((x) => x.status === filter);
    if (sort && sort.key) {
      const g = { doc: (x) => x.document || x.filename, date: (x) => x.issue_date || '', sup: (x) => (x.supplier ? x.supplier.name : ''), sub: (x) => x.subtotal, igv: (x) => x.igv, tot: (x) => x.total, st: (x) => ['valid', 'issues', 'unreadable'].indexOf(x.status) }[sort.key];
      const d = sort.dir === 'desc' ? -1 : 1;
      v.sort((a, b) => {
        const A = g(a), B = g(b);
        if (A == null && B == null) return 0; if (A == null) return 1; if (B == null) return -1;
        return (A < B ? -1 : A > B ? 1 : 0) * d;
      });
    }
    return v;
  };

  /* ---------- armazón ---------- */
  const NAVK = ['workbench', 'rules', 'export', 'built', 'case'];
  FC.toggles = (lang, theme) => {
    const t = T(lang);
    return '<div class="tog"><span class="l">' + esc(t.lang) + '</span>' +
      ['en', 'es'].map((l) => '<button type="button" data-action="lang" data-v="' + l + '" aria-pressed="' + (l === lang) + '">' + l.toUpperCase() + '</button>').join('') + '</div>' +
      '<div class="tog"><span class="l">' + esc(t.theme) + '</span>' +
      ['light', 'dark'].map((m) => '<button type="button" data-action="theme" data-v="' + m + '" aria-pressed="' + (m === theme) + '">' + esc(t[m]) + '</button>').join('') + '</div>';
  };
  FC.shell = (o, content, extra) => {
    const t = T(o.lang);
    const nav = NAVK.map((k, i) => '<a href="#/' + k + '" data-nav="' + k + '"' + (o.page === k ? ' aria-current="page"' : '') + '><span class="n">' + (i + 1) + '</span>' + esc(o.mob ? t.navShort[k] : t.nav[k]) + '</a>').join('');
    return '<div class="shell">' +
      '<header class="topbar"><a class="brand" href="#/workbench">FacturaCheck <span class="mono" style="font-size:.62em">PE</span></a>' + '<div style="display:flex;gap:12px">' + '<div class="tog">' + ['en', 'es'].map((l) => '<button type="button" data-action="lang" data-v="' + l + '" aria-pressed="' + (l === o.lang) + '">' + l.toUpperCase() + '</button>').join('') + '</div><div class="tog">' + ['light', 'dark'].map((m) => '<button type="button" data-action="theme" data-v="' + m + '" aria-pressed="' + (m === o.theme) + '">' + esc(t[m]) + '</button>').join('') + '</div></div></header>' +
      '<aside class="side"><a class="brand" href="#/workbench">FacturaCheck <span class="mono" style="font-size:.62em">PE</span><small>' + esc(t.sub) + '</small></a>' +
      '<nav class="nav" aria-label="FacturaCheck">' + nav + '</nav><div class="side-foot">' + FC.toggles(o.lang, o.theme) + '</div></aside>' +
      '<main class="main">' + content + '</main></div>' + (extra || '');
  };
  FC.root = (o, inner, style) =>
    '<div class="fc' + (o.mob ? ' mob' : '') + '" data-theme="' + o.theme + '" lang="' + o.lang + '"' + (style ? ' style="' + style + '"' : '') + '>' + inner + '</div>';
  FC.head = (title, folio) => '<div class="ph"><h1>' + esc(title) + '</h1>' + (folio ? '<span class="folio">' + esc(folio) + '</span>' : '') + '</div>';

  /* ---------- mesa de trabajo ---------- */
  FC.upload = (lang, banner, nSamples) => {
    const t = T(lang);
    let b = '';
    if (banner) {
      const msg = banner.kind === 'toomany' ? t.ban.toomany(banner.n) : banner.kind === 'toolarge' ? t.ban.toolarge(banner.file, banner.mb) : t.ban.api(banner.err);
      b = '<div class="banner" role="alert"><b>' + esc(t.ban.error) + '</b><span>' + esc(msg) + '</span>' + (banner.kind === 'api' ? '<button type="button" class="lnk" data-action="retry">' + esc(t.ban.retry) + '</button>' : '') + '</div>';
    }
    return '<div class="up"><label class="drop" data-drop>' + I.doc +
      '<b>' + esc(t.drop_t) + '</b><span class="h">' + esc(t.drop_h) + '</span>' +
      '<input type="file" multiple accept=".xml,text/xml,application/xml" data-file aria-label="' + esc(t.drop_t) + '"></label>' +
      '<div class="up-side"><button type="button" class="lnk" data-action="samples" style="align-self:flex-start">' + esc(t.sample(nSamples || 9)) + '</button><span>' + esc(t.sample_n) + '</span></div></div>' + b;
  };
  FC.bar = (lang, data, filter) => {
    const t = T(lang); const s = data ? data.summary : { count: 0, valid: 0, issues: 0, unreadable: 0 };
    const fl = [['all', t.f_all, s.count], ['valid', t.f_valid, s.valid], ['issues', t.f_issues, s.issues], ['unreadable', t.f_unread, s.unreadable]]
      .map((f) => '<button type="button" data-action="filter" data-v="' + f[0] + '" aria-pressed="' + ((filter || 'all') === f[0]) + '">' + esc(f[1]) + '<span class="c">' + f[2] + '</span></button>').join('');
    const dis = data ? '' : ' disabled';
    return '<div class="bar"><div class="flt" role="group" aria-label="' + esc(t.th.st) + '">' + fl + '</div>' +
      '<div class="acts"><button type="button" class="btn" data-action="xlsx"' + dis + '>' + esc(t.a_xlsx) + '</button>' +
      '<button type="button" class="lnk" data-action="csv"' + dis + '>' + esc(t.a_csv) + '</button>' +
      '<button type="button" class="lnk" data-action="clear"' + dis + '>' + esc(t.a_clear) + '</button></div></div>';
  };
  FC.row = (lang, inv, i, sel) => {
    const t = T(lang); const un = inv.status === 'unreadable'; const dash = '<span class="none">—</span>';
    const n = (v, c, l) => '<td class="num ' + c + '" data-l="' + esc(l) + '">' + (v == null ? dash : FC.num(v)) + '</td>';
    return '<tr class="r' + (sel ? ' sel' : '') + '" tabindex="0" data-id="' + esc(inv.id) + '"' + (sel ? ' aria-current="true"' : '') + '>' +
      '<td class="doc">' + esc(inv.document || inv.filename) + '</td>' +
      '<td class="dt">' + (inv.issue_date ? esc(inv.issue_date) : dash) + '</td>' +
      '<td class="sup">' + (inv.supplier ? '<span class="nm" title="' + esc(inv.supplier.name) + '">' + esc(inv.supplier.name) + '</span><span class="ruc">' + esc(inv.supplier.ruc) + '</span>' : dash) + '</td>' +
      n(inv.subtotal, 'c-sb', t.th.sub) + n(inv.igv, 'c-ig', t.th.igv) + n(inv.total, 'c-tt', t.th.tot) +
      '<td class="st"><div class="stc">' + FC.stamp(lang, inv.status, i) + FC.codes(inv) + '</div></td></tr>';
  };
  FC.table = (lang, data, view, sel, sort) => {
    const t = T(lang); const s = data.summary;
    const cols = [['doc', ''], ['date', ''], ['sup', ''], ['sub', 'num'], ['igv', 'num'], ['tot', 'num'], ['st', '']];
    const th = cols.map((c) => {
      const on = sort && sort.key === c[0];
      return '<th scope="col" class="' + c[1] + '"' + (on ? ' aria-sort="' + (sort.dir === 'desc' ? 'descending' : 'ascending') + '"' : '') + '><button type="button" data-action="sort" data-v="' + c[0] + '">' + esc(t.th[c[0]]) + (on ? '<span class="ar" aria-hidden="true">' + (sort.dir === 'desc' ? '↓' : '↑') + '</span>' : '') + '</button></th>';
    }).join('');
    const rows = view.map((inv) => FC.row(lang, inv, data.invoices.indexOf(inv), sel === inv.id)).join('');
    const readable = s.count - s.unreadable; const dup = data.invoices.some((x) => (x.issues || []).some((q) => q.code === 'DUP'));
    return '<div class="tw"><table class="tbl"><thead><tr>' + th + '</tr></thead><tbody>' + rows + '</tbody>' +
      '<tfoot><tr><td colspan="5" class="sm">' + esc(t.totals(s.count, s.valid, s.issues, s.unreadable)) + '</td><td class="num">' + FC.money(s.total_amount, s.currency) + '</td><td></td></tr></tfoot></table></div>' +
      '<p class="cap">' + esc(t.cap(readable, dup)) + '</p>';
  };
  FC.ledger = (lang) => {
    const t = T(lang);
    return '<div class="ledger"><div class="msg"><b>' + esc(t.empty_t) + '</b><span>' + esc(t.empty_s) + '</span></div>' + '<div class="rule"></div>'.repeat(6) + '</div>';
  };
  FC.progress = (lang, files) => {
    const t = T(lang);
    const li = files.map((f) => {
      const w = f.phase === 'done' ? 100 : f.phase === 'wait' ? 0 : f.pct != null ? f.pct : 100;
      const ind = (f.phase === 'read') ? ' ind' : '';
      return '<li class="' + (f.phase === 'wait' ? 'wait' : '') + '"><span class="f">' + esc(f.name) + '</span><span class="z">' + esc(f.size) + '</span><span class="s ' + (f.phase === 'done' ? 'done' : '') + '">' + esc(t.prog_s[f.phase]) + '</span><span class="bar2"><i class="' + ind.trim() + '" style="width:' + w + '%"></i></span></li>';
    }).join('');
    return '<div class="prog-h" role="status"><span>' + esc(t.prog_h(files.length)) + '</span></div><ul class="prog">' + li + '</ul>';
  };

  /* ---------- detalle ---------- */
  const MARK = { IGV: 'TaxAmount', TOTAL: 'LineExtensionAmount', FECHA: 'IssueDate', MONEDA: 'DocumentCurrencyCode', RUC: 'schemeID', SERIE: '<cbc:ID>', DUP: '<cbc:ID>' };
  FC.checks = (inv) => RULES.map((code) => {
    if (inv.status === 'unreadable') return { code: code, state: code === 'XML' ? 'fail' : 'na', msg: code === 'XML' ? (inv.issues.find((x) => x.code === 'XML') || {}).message : '' };
    const is = (inv.issues || []).find((x) => x.code === code);
    return { code: code, state: is ? 'fail' : 'pass', msg: is ? is.message : '' };
  });
  FC.detail = (lang, inv, o) => {
    o = o || {}; const t = T(lang);
    if (!inv) return '<aside class="det empty" data-det>' + esc(t.d_empty) + '</aside>';
    const ck = FC.checks(inv); const fails = ck.filter((c) => c.state === 'fail').length;
    const un = inv.status === 'unreadable';
    const vd = un ? t.verdict.unreadable() : inv.status === 'valid' ? t.verdict.valid(ck.length) : t.verdict.issues(fails, ck.length);
    const bad = (code) => (inv.issues || []).some((x) => x.code === code);
    const m = (v, cls) => '<dd class="am ' + (cls || '') + '">' + FC.money(v, inv.currency) + '</dd>';
    let fields = '';
    if (!un && !o.compact) {
      fields = '<div class="sec"><h3>' + esc(t.d_fields) + '</h3><dl class="f">' +
        '<dt>' + esc(t.f.issued) + '</dt><dd class="m">' + esc(inv.issue_date) + '</dd>' +
        '<dt>' + esc(t.f.cur) + '</dt><dd class="m">' + esc(inv.currency) + '</dd>' +
        '<dt>' + esc(t.f.sup) + '</dt><dd>' + esc(inv.supplier.name) + '</dd>' +
        '<dt>' + esc(t.f.ruc) + '</dt><dd class="m">' + esc(inv.supplier.ruc) + '</dd>' +
        '<dt>' + esc(t.f.cust) + '</dt><dd>' + esc(inv.customer.name) + '</dd>' +
        '<dt>' + esc(t.f.cruc) + '</dt><dd class="m">' + esc(inv.customer.ruc) + '</dd>' +
        '<dt>' + esc(t.f.sub) + '</dt>' + m(inv.subtotal, bad('TOTAL') ? 'bad' : '') +
        '<dt>' + esc(t.f.igv) + '</dt>' + m(inv.igv, bad('IGV') ? 'bad' : '') +
        '<dt>' + esc(t.f.tot) + '</dt>' + m(inv.total) + '</dl></div>';
    }
    let lines = '';
    if (!un && !o.compact && inv.lines && inv.lines.length) {
      const sum = inv.lines.reduce((a, l) => a + l.amount, 0);
      lines = '<div class="sec"><h3>' + esc(t.d_lines) + '</h3><table class="ln"><tbody>' +
        inv.lines.map((l) => '<tr><td>' + esc(l.description) + '</td><td class="q">' + FC.qty(l.quantity) + ' × ' + FC.num(l.unit_price) + '</td><td class="a">' + FC.num(l.amount) + '</td></tr>').join('') +
        '<tr class="sum"><td colspan="2">' + esc(t.l_total) + '</td><td class="a">' + FC.num(Math.round(sum * 100) / 100) + '</td></tr></tbody></table></div>';
    }
    const rn = (c) => (o.rules && o.rules[c] && o.rules[c].title) || t.rn[c];
    const chk = '<div class="sec"><h3>' + esc(t.d_checks) + '<span class="mono" style="letter-spacing:0">' + (ck.length - fails - ck.filter((c) => c.state === 'na').length) + '/' + ck.length + '</span></h3><ul class="chk">' +
      ck.map((c) => {
        const icon = c.state === 'pass' ? I.ok : c.state === 'fail' ? I.no : I.na;
        let extra = '';
        if (c.state === 'fail') {
          extra = '<span class="why err">' + esc(c.msg) + (c.code === 'DUP' && o.dupRow ? ' <button type="button" class="lnk" data-action="goto" data-v="' + esc(o.dupRow) + '">' + esc(t.goto) + ' ' + esc(o.dupRow) + '</button>' : '') + '</span>';
          if (c.code === 'XML' && un) extra += '<span class="why note">' + esc(t.unread_hint) + '</span>';
        } else if (c.code === 'RUC' && c.state === 'pass') extra = '<span class="why note">' + esc(t.ruc_note) + '</span>';
        return '<li><span class="code n">' + c.code + '</span><span class="nm">' + esc(rn(c.code)) + '</span><span class="res ' + c.state + '">' + icon + esc(t.res[c.state]) + '</span>' + extra + '</li>';
      }).join('') + '</ul></div>';
    let xml = '';
    if (o.compact) xml = '';
    else if (inv.xml_excerpt) {
      const marks = (inv.issues || []).map((x) => MARK[x.code]).filter(Boolean);
      const body = inv.xml_excerpt.split('\n').map((ln) => { const e = esc(ln); return marks.some((k) => ln.indexOf(k) >= 0) ? '<mark>' + e + '</mark>' : e; }).join('\n');
      xml = '<div class="sec"><button type="button" class="lnk" data-action="xml" aria-expanded="' + !!o.xmlOpen + '">' + esc(o.xmlOpen ? t.xml_hide : t.xml_show) + '</button>' + (o.xmlOpen ? '<pre class="xml" tabindex="0">' + body + '</pre>' : '') + '</div>';
    } else xml = '<div class="sec"><button type="button" class="lnk" disabled>' + esc(t.xml_none) + '</button></div>';
    return '<aside class="det' + (o.stat ? ' static' : '') + '" data-det role="' + (o.mob ? 'dialog' : 'region') + '" aria-label="' + esc(inv.document || inv.filename) + '"' + (o.hidden ? ' hidden' : '') + '>' +
      '<div class="det-h"><div><h2>' + esc(un ? inv.filename : (inv.supplier ? inv.supplier.name : '')) + '</h2>' + (un ? '' : '<div class="docno">' + esc(inv.document) + '</div>') + '</div><button type="button" class="x" data-action="close">' + esc(t.d_close) + '</button></div>' +
      '<p class="verdict ' + inv.status + '"><b>' + esc(vd[0]) + '</b>' + esc(vd[1]) + '</p>' + fields + lines + chk + xml + '</aside>';
  };
  FC.body = (s) => {
    const lang = s.lang; const data = s.data;
    if (s.loading) return FC.progress(lang, s.files || []);
    if (!data) return FC.bar(lang, null, 'all') + FC.ledger(lang);
    const view = FC.view(data.invoices, s.filter, s.sort);
    const sel = data.invoices.find((x) => x.id === s.selected);
    let dupRow = null;
    if (sel && sel.issues.some((q) => q.code === 'DUP')) { const f = data.invoices.findIndex((x) => x.document === sel.document); dupRow = f >= 0 && data.invoices[f] !== sel ? String(f + 1) : null; }
    const det = FC.detail(lang, sel, { xmlOpen: s.xmlOpen, mob: s.mob, hidden: s.mob && !s.sheetOpen, rules: s.rules, dupRow: dupRow, compact: s.compact, stat: s.static });
    return FC.bar(lang, data, s.filter) + '<div class="work"><div>' + FC.table(lang, data, view, s.selected, s.sort) + '</div>' + (s.mob ? '' : det) + '</div>' +
      (s.mob && s.sheetOpen && sel ? '<div class="scrim' + (s.static ? ' static' : '') + '" data-action="close"></div>' + det : '');
  };
  FC.workbench = (s) => {
    const t = T(s.lang);
    return FC.head(t.wb_title, t.wb_folio(s.today || '2026-12-02')) + '<p class="lede">' + esc(t.wb_lede) + '</p>' + FC.upload(s.lang, s.banner, 9) + FC.body(s);
  };

  /* ---------- reglas ---------- */
  FC.rulesPage = (lang, rules) => {
    const t = T(lang);
    const items = (rules || []).map((r, i) =>
      '<article class="rule" id="r-' + esc(r.code) + '"><div><div class="no">' + esc(t.ru_n) + ' ' + (i + 1) + '</div><div class="cd">' + esc(r.code) + '</div></div><div>' +
      '<h2>' + esc(r.title) + '</h2><p>' + esc(r.description) + '</p><div class="fm-l">' + esc(t.ru_f) + '</div><div class="fm">' + esc(r.formula) + '</div>' +
      '<div class="exs"><div class="ex ok"><span class="t">' + esc(t.ru_ok) + '</span><span class="m">' + esc(r.example_ok) + '</span></div><div class="ex bad"><span class="t">' + esc(t.ru_bad) + '</span><span class="m">' + esc(r.example_bad) + '</span></div></div></div></article>').join('');
    return FC.head(t.ru_title) + '<p class="lede">' + esc(t.ru_lede) + '</p><div class="rules">' + items + '</div><p class="not">' + esc(t.not) + '</p>';
  };

  /* ---------- exportación ---------- */
  const COLL = 'ABCDEFGHIJK';
  const xlTable = (cols, rows, right) => {
    const letters = '<tr><td class="g"></td>' + cols.map((c, i) => '<th>' + COLL[i] + '</th>').join('') + '</tr>';
    const head = '<tr class="hd"><td class="g">1</td>' + cols.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>';
    const body = rows.map((r, i) => '<tr><td class="g">' + (i + 2) + '</td>' + r.map((c, j) => '<td class="' + ((right || []).indexOf(j) >= 0 ? 'r' : '') + '">' + esc(c) + '</td>').join('') + '</tr>').join('');
    return '<table><thead>' + letters + '</thead><tbody>' + head + body + '</tbody></table>';
  };
  FC.errorRows = (data) => {
    const out = [];
    data.invoices.forEach((inv, i) => (inv.issues || []).forEach((q) => out.push([String(i + 1), inv.document || inv.filename, q.code, q.severity, q.field, q.message])));
    return out;
  };
  FC.exportRows = (lang, data) => {
    const t = T(lang); const r1 = [];
    data.invoices.forEach((inv, i) => {
      if (inv.status === 'unreadable') return;
      const p = inv.document.split('-');
      r1.push([String(i + 1), inv.issue_date, p[0], p[1], inv.supplier.ruc, inv.supplier.name, inv.currency, FC.num(inv.subtotal), FC.num(inv.igv), FC.num(inv.total), t.st[inv.status]]);
    });
    const er = FC.errorRows(data);
    return { r1: r1, r2: er.map((r) => [r[0], r[1], r[2], r[4], r[5]]), csv: er };
  };
  FC.exportPage = (lang, data) => {
    const t = T(lang);
    const cols = t.ex_desc.map((c) => '<div class="col"><span class="k">' + esc(c[0]) + '</span><div><b style="font-weight:600">' + esc(c[1]) + '</b> — ' + esc(c[2]) + (c[3] ? '<div class="p">' + esc(c[3]) + '</div>' : '') + '</div></div>').join('');
    let prev = '<p class="lede">' + esc(t.ex_load) + '</p>';
    let scope = '';
    if (data) {
      const x = FC.exportRows(lang, data); const s = data.summary;
      scope = '<p class="cap" style="margin:0 0 4px">' + esc(t.ex_scope(s.count, s.count - s.unreadable)) + '</p>';
      const csv = ['fila,documento,codigo,severidad,campo,mensaje'].concat(x.csv.slice(0, 4).map((r) => r.slice(0, 5).join(',') + ',"' + r[5] + '"')).join('\n');
      prev = '<h2 class="h2s" style="margin-top:26px">' + esc(t.ex_s1) + '</h2><div class="xl"><div style="overflow:auto">' + xlTable(t.ex_c1, x.r1, [7, 8, 9]) + '</div><div class="tab"><span class="on">Registro de compras</span><span>Observaciones</span></div></div>' +
        '<h2 class="h2s">' + esc(t.ex_s2) + '</h2><div class="xl"><div style="overflow:auto">' + xlTable(t.ex_c2, x.r2, []) + '</div><div class="tab"><span>Registro de compras</span><span class="on">Observaciones</span></div></div>' +
        '<h2 class="h2s">' + esc(t.ex_csv) + '</h2><pre class="fm" style="overflow:auto;white-space:pre">' + esc(csv) + '</pre>';
    }
    return FC.head(t.ex_title) + '<p class="lede">' + esc(t.ex_lede) + '</p>' +
      '<div class="dl-row"><button type="button" class="btn" data-action="xlsx"' + (data ? '' : ' disabled') + '>' + esc(t.ex_btn_x) + '</button><button type="button" class="btn" data-action="csv"' + (data ? '' : ' disabled') + '>' + esc(t.ex_btn_c) + '</button></div>' + scope + prev +
      '<h2 class="h2s">' + esc(t.ex_cols) + '</h2><div class="cols">' + cols + '</div>';
  };

  /* ---------- cómo está hecho ---------- */
  FC.builtPage = (lang) => {
    const t = T(lang);
    const flow = t.flow.map((f, i) => '<div class="s"><span class="nn">0' + (i + 1) + '</span><b>' + esc(f[0]) + '</b><span>' + esc(f[1]) + '</span></div>').join('');
    const mk = (s) => (/^\[.*\]$/.test(s) ? '<span class="ph-mark">' + esc(s) + '</span>' : esc(s));
    const badges = t.badges.map((b) => '<span class="badge">' + b.replace(/\[N\]/, '<span class="ph-mark" style="padding:0 3px">[N]</span>') + '</span>').join('');
    const stack = t.stack.map((s) => '<div><b style="font-weight:600">' + esc(s[0]) + '</b><span>' + (/^\[/.test(s[1]) ? '<span class="ph-mark">' + esc(s[1]) + '</span>' : esc(s[1])) + '</span></div>').join('');
    const api = t.api.map((a) => '<div><span style="color:var(--ink);font-weight:600;text-align:left">' + a[0] + ' ' + a[1] + '</span><span>' + esc(a[2]) + '</span></div>').join('');
    const links = t.links.map((l) => '<li><b>' + esc(l[0]) + '</b><span>' + mk(l[1]) + '</span></li>').join('');
    return FC.head(t.bu_title) + '<p class="lede">' + esc(t.bu_lede) + '</p>' +
      '<h2 class="h2s" style="margin-top:8px">' + esc(t.bu_flow) + '</h2><div class="flow">' + flow + '</div>' +
      '<h2 class="h2s">' + esc(t.bu_q) + '</h2><div class="badges">' + badges + '</div>' +
      '<h2 class="h2s">' + esc(t.bu_stack) + '</h2><div class="stack">' + stack + '</div>' +
      '<h2 class="h2s">' + esc(t.bu_api) + '</h2><div class="stack" style="max-width:880px;grid-template-columns:1fr">' + api + '</div>' +
      '<h2 class="h2s">' + esc(t.bu_links) + '</h2><ul class="links">' + links + '</ul>' +
      '<div class="who"><div><b>' + esc(t.who[0]) + '</b><span>' + esc(t.who[1]) + '</span></div><span>' + esc(t.who[2]) + '</span></div>';
  };

  /* ---------- caso de estudio ---------- */
  FC.casePage = (lang) => {
    const t = T(lang);
    const secs = t.ca.map((s, i) => '<h2><span class="no">0' + (i + 1) + '</span>' + esc(s[0]) + '</h2>' + s[1].map((p, j) => '<p' + (j ? ' class="dim"' : '') + '>' + esc(p) + '</p>').join('')).join('');
    const lim = '<h2><span class="no">05</span>' + esc(t.ca_lim) + '</h2><ul>' + t.ca_limits.map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul>';
    const links = '<h2><span class="no">06</span>' + esc(t.ca_links) + '</h2><ul class="links" style="max-width:none">' + t.links.map((l) => '<li><b>' + esc(l[0]) + '</b><span><span class="ph-mark">' + esc(l[1]) + '</span></span></li>').join('') + '<li><b>' + esc(t.nav.rules) + '</b><span><a href="#/rules" data-nav="rules">' + esc(t.ca_rules) + '</a></span></li></ul>';
    return FC.head(t.ca_title, 'FacturaCheck PE') + '<p class="lede">' + esc(t.ca_lede) + '</p><div class="prose">' + secs + lim + links + '</div>' +
      '<div class="who"><div><b>' + esc(t.who[0]) + '</b><span>' + esc(t.who[1]) + '</span></div><span>' + esc(t.who[2]) + '</span></div>';
  };

  if (typeof module !== 'undefined') module.exports = FC; else root.FC = FC;
})(typeof window !== 'undefined' ? window : globalThis);
