from dataclasses import dataclass
from datetime import date
from html import escape as html_escape
from pathlib import Path

from facturacheck.models import Report
from facturacheck.service import analyse

SAMPLE_TODAY = date(2026, 12, 2)
CUSTOMER = ("20609876540", "Comercial Quispe E.I.R.L.")
ANDES = ("20512345671", "Ferretería Los Andes S.A.C.")
PACIFICO = ("20544332211", "Servicios Contables Pacífico E.I.R.L.")
SURCO = ("20135792463", "Imprenta Digital Surco S.A.")
SUR = ("20609876543", "Transportes Rápidos del Sur S.R.L.")
PAPELERA = ("20488642091", "Papelera Central S.A.C.")
LUBRICANTES = ("20566778891", "Lubricantes del Centro S.A.C.")
NOT_AN_INVOICE = (
    '<?xml version="1.0" encoding="UTF-8"?>\n'
    '<scan><page number="1">imagen escaneada</page></scan>\n'
)


def xml_text(value: str) -> str:
    return html_escape(value, quote=False)


@dataclass(frozen=True)
class Sample:
    document: str
    issue_date: str
    supplier: tuple[str, str]
    lines: tuple[tuple[str, str, str], ...]
    subtotal: str
    igv: str
    total: str


FIRST_LINES = (
    ("Cemento Sol 42,5 kg", "40", "28.50"),
    ('Fierro corrugado 1/2" x 9 m', "20", "52.00"),
    ("Alambre N.º 16, kg", "8", "45.00"),
)

SAMPLES = (
    Sample("F001-000231", "2026-11-03", ANDES, FIRST_LINES, "2540.00", "457.20", "2997.20"),
    Sample(
        "F004-001872",
        "2026-11-05",
        PACIFICO,
        (
            ("Contabilidad mensual, noviembre", "1", "600.00"),
            ("Declaración PDT 621, noviembre", "1", "250.00"),
        ),
        "850.00",
        "153.00",
        "1003.00",
    ),
    Sample(
        "E001-000045",
        "2026-11-07",
        SURCO,
        (
            ("Talonarios A5, 100 hojas", "25", "28.00"),
            ("Tarjetas de presentación x 500", "3", "120.50"),
            ("Sello automático 4 líneas", "2", "129.50"),
        ),
        "1320.50",
        "237.69",
        "1558.19",
    ),
    Sample(
        "F001-000232",
        "2026-11-10",
        ANDES,
        (
            ("Pintura látex blanco, 4 gal", "5", "62.00"),
            ('Brocha de 4"', "20", "7.50"),
            ("Thinner acrílico, 1 gal", "6", "25.00"),
        ),
        "610.00",
        "90.00",
        "700.00",
    ),
    Sample(
        "F002-004410",
        "2026-11-12",
        SUR,
        (("Flete Lima–Arequipa, 12 t", "1", "1500.00"), ("Seguro de carga", "1", "300.00")),
        "1800.00",
        "324.00",
        "2124.00",
    ),
    Sample("F001-000231", "2026-11-14", ANDES, FIRST_LINES, "2540.00", "457.20", "2997.20"),
    Sample(
        "F003-000987",
        "2026-12-20",
        PAPELERA,
        (("Papel bond A4 75 g, millar", "10", "24.50"), ("Folder manila A4", "100", "1.50")),
        "395.00",
        "71.10",
        "466.10",
    ),
    Sample(
        "F005-002201",
        "2026-11-18",
        LUBRICANTES,
        (
            ("Aceite 15W-40, balde 5 gal", "10", "210.00"),
            ("Grasa multipropósito 1 kg", "20", "35.00"),
            ("Filtro de aceite", "12", "25.00"),
        ),
        "3000.00",
        "540.00",
        "3540.00",
    ),
)


def party_xml(tag: str, party: tuple[str, str]) -> str:
    ruc, name = party
    return (
        f"  <cac:{tag}>\n    <cac:Party>\n"
        f'      <cac:PartyIdentification><cbc:ID schemeID="6">{ruc}</cbc:ID>'
        "</cac:PartyIdentification>\n"
        f"      <cac:PartyLegalEntity><cbc:RegistrationName>{xml_text(name)}"
        f"</cbc:RegistrationName></cac:PartyLegalEntity>\n"
        f"    </cac:Party>\n  </cac:{tag}>\n"
    )


def line_xml(number: int, line: tuple[str, str, str]) -> str:
    description, quantity, price = line
    amount = f"{float(quantity) * float(price):.2f}"
    return (
        f"  <cac:InvoiceLine>\n    <cbc:ID>{number}</cbc:ID>\n"
        f'    <cbc:InvoicedQuantity unitCode="NIU">{quantity}</cbc:InvoicedQuantity>\n'
        f'    <cbc:LineExtensionAmount currencyID="PEN">{amount}</cbc:LineExtensionAmount>\n'
        f"    <cac:Item><cbc:Description>{xml_text(description)}</cbc:Description></cac:Item>\n"
        f'    <cac:Price><cbc:PriceAmount currencyID="PEN">{price}</cbc:PriceAmount></cac:Price>\n'
        f"  </cac:InvoiceLine>\n"
    )


def invoice_xml(sample: Sample) -> str:
    lines = "".join(line_xml(n, line) for n, line in enumerate(sample.lines, start=1))
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"\n'
        '  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"\n'
        '  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">\n'
        "  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>\n"
        "  <cbc:CustomizationID>2.0</cbc:CustomizationID>\n"
        f"  <cbc:ID>{sample.document}</cbc:ID>\n"
        f"  <cbc:IssueDate>{sample.issue_date}</cbc:IssueDate>\n"
        '  <cbc:InvoiceTypeCode listID="0101">01</cbc:InvoiceTypeCode>\n'
        "  <cbc:DocumentCurrencyCode>PEN</cbc:DocumentCurrencyCode>\n"
        + party_xml("AccountingSupplierParty", sample.supplier)
        + party_xml("AccountingCustomerParty", CUSTOMER)
        + "  <cac:TaxTotal>\n"
        f'    <cbc:TaxAmount currencyID="PEN">{sample.igv}</cbc:TaxAmount>\n'
        "    <cac:TaxSubtotal>\n"
        f'      <cbc:TaxAmount currencyID="PEN">{sample.igv}</cbc:TaxAmount>\n'
        "      <cac:TaxCategory><cac:TaxScheme><cbc:ID>1000</cbc:ID><cbc:Name>IGV</cbc:Name>"
        "</cac:TaxScheme></cac:TaxCategory>\n"
        "    </cac:TaxSubtotal>\n  </cac:TaxTotal>\n"
        "  <cac:LegalMonetaryTotal>\n"
        f'    <cbc:LineExtensionAmount currencyID="PEN">{sample.subtotal}'
        "</cbc:LineExtensionAmount>\n"
        f'    <cbc:PayableAmount currencyID="PEN">{sample.total}</cbc:PayableAmount>\n'
        "  </cac:LegalMonetaryTotal>\n" + lines + "</Invoice>\n"
    )


def sample_files() -> list[tuple[str, bytes]]:
    files = [(f"{item.document}.xml", invoice_xml(item).encode("utf-8")) for item in SAMPLES]
    files.append(("factura_escaneada.xml", NOT_AN_INVOICE.encode("utf-8")))
    return files


def folder_name(position: int, name: str) -> str:
    return f"{position:02d}_{name}"


def sample_report() -> Report:
    return analyse(sample_files(), SAMPLE_TODAY)


def write_samples(folder: Path) -> list[Path]:
    folder.mkdir(parents=True, exist_ok=True)
    written = []
    for position, (name, data) in enumerate(sample_files(), start=1):
        path = folder / folder_name(position, name)
        path.write_bytes(data)
        written.append(path)
    return written
