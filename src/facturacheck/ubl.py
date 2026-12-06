import re
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Any

import defusedxml.ElementTree as SafeET
from defusedxml.common import DefusedXmlException

UBL = "urn:oasis:names:specification:ubl:schema:xsd:"
NS = {
    "inv": UBL + "Invoice-2",
    "cac": UBL + "CommonAggregateComponents-2",
    "cbc": UBL + "CommonBasicComponents-2",
}
Node = Any
MAX_LINES = 500
MAX_ABS_ADJUSTED = 12
EXCERPT_TAGS = re.compile(
    r"<cbc:(IssueDate|DocumentCurrencyCode|TaxAmount|LineExtensionAmount|PayableAmount)\b"
)
NOT_UBL = "No es un comprobante UBL 2.1."


class Unreadable(Exception):
    pass


@dataclass(frozen=True)
class ParsedLine:
    description: str
    quantity: Decimal
    unit_price: Decimal
    amount: Decimal


@dataclass
class ParsedInvoice:
    document: str
    issue_date: date
    currency: str
    supplier_ruc: str
    supplier_name: str
    customer_ruc: str
    customer_name: str
    subtotal: Decimal
    igv: Decimal
    total: Decimal
    lines: list[ParsedLine] = field(default_factory=list)
    excerpt: str = ""


def read_text(node: Node, path: str, label: str) -> str:
    found = node.find(path, NS)
    value = (found.text or "").strip() if found is not None else ""
    if not value:
        raise Unreadable(f"Falta el campo {label}.")
    return value


def read_amount(node: Node, path: str, label: str) -> Decimal:
    text = read_text(node, path, label)
    try:
        value = Decimal(text)
    except InvalidOperation as error:
        raise Unreadable(f"El campo {label} no es un número.") from error
    if not value.is_finite() or value.adjusted() > MAX_ABS_ADJUSTED:
        raise Unreadable(f"El campo {label} está fuera de rango.")
    return value


def read_party(root: Node, tag: str, label: str) -> tuple[str, str]:
    base = f"cac:{tag}/cac:Party"
    ruc = read_text(root, f"{base}/cac:PartyIdentification/cbc:ID", f"{label} (RUC)")
    name_node = root.find(f"{base}/cac:PartyLegalEntity/cbc:RegistrationName", NS)
    if name_node is None or not (name_node.text or "").strip():
        name_node = root.find(f"{base}/cac:PartyName/cbc:Name", NS)
    name = (name_node.text or "").strip() if name_node is not None else ""
    if not name:
        raise Unreadable(f"Falta el campo {label} (razón social).")
    return ruc[:64], name[:300]


def build_excerpt(text: str) -> str:
    kept: list[str] = []
    in_line = in_supplier = False
    document_seen = False
    for raw in text.splitlines():
        line = raw.strip()
        if "<cac:InvoiceLine" in line:
            in_line = True
        if not in_line:
            if "<cac:AccountingSupplierParty" in line:
                in_supplier = True
            if "</cac:AccountingSupplierParty" in line:
                in_supplier = False
            document_id = "<cbc:ID>" in line and not document_seen
            supplier_id = in_supplier and "<cbc:ID" in line
            if document_id or supplier_id or EXCERPT_TAGS.search(line):
                kept.append(line[:200])
                document_seen = document_seen or document_id
        if "</cac:InvoiceLine" in line:
            in_line = False
    return "\n".join(kept[:30])[:3000]


def parse_lines(root: Node) -> list[ParsedLine]:
    nodes = root.findall("cac:InvoiceLine", NS)
    if not nodes:
        raise Unreadable("Falta al menos una línea (InvoiceLine).")
    if len(nodes) > MAX_LINES:
        raise Unreadable(f"Tiene más de {MAX_LINES} líneas.")
    lines = []
    for index, node in enumerate(nodes, start=1):
        label = f"línea {index}"
        quantity = read_amount(node, "cbc:InvoicedQuantity", f"cantidad de la {label}")
        price = read_amount(node, "cac:Price/cbc:PriceAmount", f"precio de la {label}")
        amount = read_amount(node, "cbc:LineExtensionAmount", f"importe de la {label}")
        description = read_text(node, "cac:Item/cbc:Description", f"descripción de la {label}")
        lines.append(ParsedLine(description[:300], quantity, price, amount))
    return lines


def parse_invoice(data: bytes) -> ParsedInvoice:
    try:
        root = SafeET.fromstring(data, forbid_dtd=True)
    except DefusedXmlException as error:
        raise Unreadable("El XML contiene definiciones no permitidas (DTD o entidades).") from error
    except (SafeET.ParseError, ValueError) as error:
        raise Unreadable("No es un XML bien formado.") from error
    if root.tag != f"{{{NS['inv']}}}Invoice":
        raise Unreadable(NOT_UBL)
    version = root.find("cbc:UBLVersionID", NS)
    if version is None or (version.text or "").strip() != "2.1":
        raise Unreadable(NOT_UBL)
    document = read_text(root, "cbc:ID", "ID (serie y número)")[:64]
    raw_date = read_text(root, "cbc:IssueDate", "IssueDate")
    try:
        issue_date = date.fromisoformat(raw_date)
    except ValueError as error:
        raise Unreadable("La fecha de emisión no tiene el formato AAAA-MM-DD.") from error
    currency = read_text(root, "cbc:DocumentCurrencyCode", "DocumentCurrencyCode")[:16]
    supplier_ruc, supplier_name = read_party(root, "AccountingSupplierParty", "proveedor")
    customer_ruc, customer_name = read_party(root, "AccountingCustomerParty", "cliente")
    igv = read_amount(root, "cac:TaxTotal/cbc:TaxAmount", "TaxAmount")
    subtotal = read_amount(root, "cac:LegalMonetaryTotal/cbc:LineExtensionAmount", "subtotal")
    total = read_amount(root, "cac:LegalMonetaryTotal/cbc:PayableAmount", "total")
    lines = parse_lines(root)
    text = data.decode("utf-8", errors="replace")
    return ParsedInvoice(
        document,
        issue_date,
        currency,
        supplier_ruc,
        supplier_name,
        customer_ruc,
        customer_name,
        subtotal,
        igv,
        total,
        lines,
        build_excerpt(text),
    )
