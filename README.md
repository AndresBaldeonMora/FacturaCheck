# FacturaCheck PE

**ES** · [EN](#english)

Revisa facturas electrónicas peruanas (XML de SUNAT, UBL 2.1), te dice cuáles están mal y por qué, y exporta un registro de compras en Excel para el contador.

Las pequeñas empresas y los contadores en el Perú revisan estos archivos a mano cada mes: ¿el RUC es válido?, ¿el IGV cuadra?, ¿esta factura ya se cargó? FacturaCheck hace esas revisiones en segundos y deja un registro claro de cada falla.

## Qué hace

1. **Lee** cada archivo XML (UBL 2.1) con un lector que rechaza DTD y entidades, así un archivo hostil no puede leer archivos locales ni agotar la memoria.
2. **Valida** con ocho reglas (abajo). Cada falla se informa con una frase que usa las cifras de la propia factura.
3. **Muestra** el resultado en una mesa de trabajo web: tabla tipo libro contable, un sello por factura (válida, con observaciones, ilegible) y un panel de detalle con los campos extraídos, las líneas, cada revisión y las líneas relevantes del XML.
4. **Exporta** un libro de Excel (hojas *Registro de compras* y *Observaciones*) y un CSV solo con los errores.

## Reglas

| Código | Revisa | Fórmula |
|---|---|---|
| `RUC` | El RUC del proveedor tiene 11 dígitos, un prefijo válido (10, 15, 16, 17, 20) y el dígito verificador correcto | pesos 5 4 3 2 7 6 5 4 3 2, dígito = (11 − suma mod 11) mod 10 |
| `IGV` | El IGV es el 18 % del subtotal | \|igv − subtotal × 0.18\| ≤ 0.01 |
| `TOTAL` | Las líneas suman el subtotal; total = subtotal + IGV | tolerancia 0.01 |
| `DUP` | El mismo serie-número no se carga dos veces en el lote (se marca la segunda) | |
| `FECHA` | La fecha de emisión no es futura | fecha de emisión ≤ hoy |
| `SERIE` | El documento es `SERIE-NÚMERO`; la serie es F o E más tres dígitos | `^[FE]\d{3}$` |
| `MONEDA` | La moneda es PEN o USD | |
| `XML` | El archivo es UBL 2.1 bien formado con raíz `Invoice` | |

La web tiene una página que explica cada regla con un ejemplo que pasa y otro que falla.

## Lo que no hace

- **No se conecta a SUNAT.** Confirmar que una factura existe en los registros de SUNAT requiere credenciales de una empresa real. La revisión del RUC es **solo matemática**: detecta errores de digitación, no prueba que la empresa exista. La app lo dice en la página de reglas y en el detalle de cada RUC válido.
- No modela descuentos ni cargos globales, notas de crédito y débito, ni boletas. Una factura que los use puede marcarse en `TOTAL` o `SERIE` aunque esté correcta.
- Cuando los archivos cargados mezclan monedas, el total del pie queda vacío en vez de sumar PEN y USD.
- Las facturas de muestra son **inventadas** (empresas ficticias). Sus RUC están construidos para que ocho pasen el dígito verificador y una falle a propósito.

## Probarlo

```
python -m venv .venv
.venv\Scripts\activate
pip install -e ".[dev]"
python -m facturacheck serve
```

Abre http://127.0.0.1:8000/ y pulsa el botón de cargar las 9 facturas de ejemplo, o arrastra los archivos de `samples/` (nueve XML, los mismos que carga el botón; sus nombres empiezan con 01_ a 09_ para que se carguen en orden).

Con Docker:

```
docker compose up -d
```

`python -m facturacheck samples --out mi-carpeta` vuelve a escribir los nueve archivos de muestra.

## API

| Endpoint | Descripción |
|---|---|
| `POST /api/validate` | Multipart, campo `files`, hasta 50 archivos XML de hasta 2 MB cada uno. Devuelve el resumen y una entrada por archivo |
| `GET /api/samples` | Las nueve facturas de muestra, validadas con una fecha fija (2026-12-02) para que el resultado no cambie |
| `GET /api/rules?lang=en\|es` | Las reglas con fórmula y ejemplos |
| `POST /api/export.xlsx` | Cuerpo `{"invoices": [...], "lang": "es"}` (el arreglo `invoices` que devuelve validate). Devuelve el libro |
| `POST /api/export-errors.csv` | Mismo cuerpo. Devuelve el CSV de errores |
| `GET /api/health` | Estado del servicio |

El servidor no guarda nada entre peticiones: los archivos se procesan en memoria y las exportaciones se arman con los datos que el cliente devuelve.

## Notas de seguridad

- Lectura de XML con `defusedxml` y `forbid_dtd`: se rechazan bombas de entidades y entidades externas (probado).
- Los números del XML se leen como `Decimal`; se rechazan `NaN`, infinitos y exponentes enormes.
- Las exportaciones a Excel y CSV neutralizan la inyección de fórmulas: el texto de una factura que empieza con `=`, `+`, `-` o `@` se guarda como texto (probado leyendo el archivo generado).
- `Content-Security-Policy` estricta (scripts solo de la propia app más un bloque en línea con hash), `nosniff`, sin referrer, sin marcos.
- Límites de carga por archivo, por lote y por petición; los nombres de archivo se reducen a su nombre base.
- El contenedor corre con un usuario sin privilegios.

## Controles de calidad

```
ruff check .          # estilo y patrones de error
pytest --cov          # pruebas unitarias y de la API
bandit -r src         # análisis de seguridad
pip-audit             # dependencias con vulnerabilidades conocidas
```

Los mismos controles corren en GitHub Actions en cada push.

## Estructura

```
src/facturacheck/   ubl (lector), rules, service, samples, export, models, api, cli
src/facturacheck/static/   la web (HTML, CSS y JavaScript sin compilación)
samples/            los nueve XML de muestra
tests/              reglas, lector (incluido XML hostil), exportaciones, API, muestras
```

## Licencia

MIT.

---

## English

Checks Peruvian electronic invoices (SUNAT XML, UBL 2.1), tells you which ones are wrong and why, and exports an Excel purchase register for the accountant.

Small businesses and accountants in Peru review these files by hand every month: is the RUC valid, does the IGV add up, is this invoice already loaded. FacturaCheck does those checks in seconds and keeps a clear record of every failure.

### What it does

1. **Read** each XML file (UBL 2.1) with a parser that refuses DTDs and entities, so a hostile file cannot read local files or exhaust memory.
2. **Validate** against eight rules (below). Every failure is reported with a one-sentence explanation using the invoice's own numbers.
3. **Show** the result in a web workbench: a ledger-style table, a stamp per invoice (valid, with issues, unreadable), and a detail panel with the extracted fields, the line items, every check and the relevant XML lines.
4. **Export** an Excel workbook (sheet *Registro de compras* and sheet *Observaciones*) and a CSV with only the errors.

### Rules

| Code | Checks | Formula |
|---|---|---|
| `RUC` | Supplier RUC has 11 digits, a valid prefix (10, 15, 16, 17, 20) and the right check digit | weights 5 4 3 2 7 6 5 4 3 2, digit = (11 − sum mod 11) mod 10 |
| `IGV` | IGV equals 18 % of the subtotal | \|igv − subtotal × 0.18\| ≤ 0.01 |
| `TOTAL` | Lines add up to the subtotal; total = subtotal + IGV | tolerance 0.01 |
| `DUP` | Same serie-number not loaded twice in the batch (the second one is flagged) | |
| `FECHA` | Issue date is not in the future | issue date ≤ today |
| `SERIE` | Document is `SERIE-NUMBER`; serie is F or E plus three digits | `^[FE]\d{3}$` |
| `MONEDA` | Currency is PEN or USD | |
| `XML` | File is well-formed UBL 2.1 with an `Invoice` root | |

The web app has a page that explains each rule with a passing and a failing example.

### What it does not do

- **It does not connect to SUNAT.** Confirming that an invoice exists in SUNAT's records needs credentials from a real company. The RUC check is **mathematical only**: it catches typos, it does not prove that the company exists. The app says this in the rules page and in the detail of every valid RUC.
- Global discounts and charges, credit and debit notes, and boletas are not modelled. An invoice that uses them can be flagged for `TOTAL` or `SERIE` even if it is correct.
- When the loaded files mix currencies, the footer total is left empty instead of adding PEN and USD together.
- The sample invoices are **invented** (fictitious companies). Their RUCs are built so that eight pass the check digit and one fails on purpose.

### Try it

```
python -m venv .venv
.venv\Scripts\activate
pip install -e ".[dev]"
python -m facturacheck serve
```

Open http://127.0.0.1:8000/ and click **Load 9 sample invoices**, or drag in the files from `samples/` (nine XML files, the same ones the button loads; their names start with 01_ to 09_ so they load in order).

With Docker:

```
docker compose up -d
```

`python -m facturacheck samples --out my-folder` writes the nine sample files again.

### API

| Endpoint | Description |
|---|---|
| `POST /api/validate` | Multipart, field `files`, up to 50 XML files of up to 2 MB each. Returns the summary and one entry per file |
| `GET /api/samples` | The nine sample invoices, validated with a fixed date (2026-12-02) so the result never changes |
| `GET /api/rules?lang=en\|es` | The rules with formula and examples |
| `POST /api/export.xlsx` | Body `{"invoices": [...], "lang": "es"}` (the `invoices` array returned by validate). Returns the workbook |
| `POST /api/export-errors.csv` | Same body. Returns the CSV of errors |
| `GET /api/health` | Service status |

The server keeps nothing between requests: files are processed in memory and exports are built from the data the client sends back.

### Security notes

- XML parsing with `defusedxml` and `forbid_dtd`: entity bombs and external entities are rejected (tested).
- Numbers from XML are parsed as `Decimal`; `NaN`, infinities and huge exponents are rejected.
- Excel and CSV exports neutralise formula injection: text from an invoice that starts with `=`, `+`, `-` or `@` is stored as text (tested by reading the generated file).
- Strict `Content-Security-Policy` (scripts only from the app itself plus one hashed inline block), `nosniff`, no referrer, no framing.
- Upload limits per file, per batch and per request; file names are reduced to their base name.
- Container runs as a non-root user.

### Quality checks

```
ruff check .          # style and bug patterns
pytest --cov          # unit and API tests
bandit -r src         # security linter
pip-audit             # known vulnerable dependencies
```

The same checks run in GitHub Actions on every push.

### Layout

```
src/facturacheck/   ubl (parser), rules, service, samples, export, models, api, cli
src/facturacheck/static/   the web app (plain HTML, CSS and JavaScript, no build step)
samples/            the nine sample XML files
tests/              rules, parser (including hostile XML), exports, API, samples
```

### License

MIT.
