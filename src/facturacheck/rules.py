import json
import re
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from importlib import resources

from facturacheck.models import Issue, Rule
from facturacheck.ubl import ParsedInvoice

IGV_RATE = Decimal("0.18")
TOLERANCE = Decimal("0.01")
RUC_WEIGHTS = (5, 4, 3, 2, 7, 6, 5, 4, 3, 2)
RUC_PREFIXES = ("10", "15", "16", "17", "20")
CURRENCIES = {"PEN": "S/", "USD": "US$"}
NBSP = " "
DOCUMENT_FORMAT = re.compile(r"^[A-Z0-9]{4}-\d{1,8}$")
SERIES_FORMAT = re.compile(r"^[FE]\d{3}$")


def ruc_check_digit(first_ten: str) -> int:
    total = sum(int(digit) * weight for digit, weight in zip(first_ten, RUC_WEIGHTS, strict=True))
    return (11 - total % 11) % 10


def money(value: Decimal) -> str:
    text = f"{value.quantize(Decimal('0.01'), ROUND_HALF_UP):,.2f}"
    return text.replace(",", NBSP).replace(".", ",")


def symbol(currency: str) -> str:
    return CURRENCIES.get(currency, currency)


def check_ruc(invoice: ParsedInvoice) -> list[Issue]:
    ruc = invoice.supplier_ruc
    field_name = "supplier.ruc"
    if not (len(ruc) == 11 and ruc.isascii() and ruc.isdigit()):
        return [
            Issue(code="RUC", field=field_name, message="El RUC debe tener 11 dígitos numéricos.")
        ]
    if not ruc.startswith(RUC_PREFIXES):
        return [
            Issue(code="RUC", field=field_name, message="Un RUC empieza con 10, 15, 16, 17 o 20.")
        ]
    expected = ruc_check_digit(ruc[:10])
    if expected != int(ruc[10]):
        message = f"El dígito verificador debería ser {expected}, no {ruc[10]}."
        return [Issue(code="RUC", field=field_name, message=message)]
    return []


def check_igv(invoice: ParsedInvoice) -> list[Issue]:
    if abs(invoice.igv - invoice.subtotal * IGV_RATE) <= TOLERANCE:
        return []
    sym = symbol(invoice.currency)
    expected = money(invoice.subtotal * IGV_RATE)
    message = (
        f"El IGV declarado es {sym} {money(invoice.igv)}; "
        f"el 18 % de {money(invoice.subtotal)} es {sym} {expected}."
    )
    return [Issue(code="IGV", field="igv", message=message)]


def check_total(invoice: ParsedInvoice) -> list[Issue]:
    messages = []
    field_name = "subtotal"
    lines_sum = sum((line.amount for line in invoice.lines), Decimal(0))
    if abs(lines_sum - invoice.subtotal) > TOLERANCE:
        messages.append(
            f"Las líneas suman {money(lines_sum)} pero el subtotal declarado es "
            f"{money(invoice.subtotal)}."
        )
    declared_total = invoice.subtotal + invoice.igv
    if abs(declared_total - invoice.total) > TOLERANCE:
        field_name = "total" if not messages else field_name
        messages.append(
            f"El total declarado es {money(invoice.total)} pero subtotal más IGV suman "
            f"{money(declared_total)}."
        )
    if not messages:
        return []
    return [Issue(code="TOTAL", field=field_name, message=" ".join(messages))]


def check_duplicate(invoice: ParsedInvoice, first_row: int | None) -> list[Issue]:
    if first_row is None:
        return []
    return [Issue(code="DUP", field="document", message=f"Ya cargada (fila {first_row}).")]


def check_date(invoice: ParsedInvoice, today: date) -> list[Issue]:
    if invoice.issue_date <= today:
        return []
    message = f"La fecha de emisión es posterior a hoy ({today.isoformat()})."
    return [Issue(code="FECHA", field="issue_date", message=message)]


def check_series(invoice: ParsedInvoice) -> list[Issue]:
    document = invoice.document
    if not DOCUMENT_FORMAT.match(document):
        message = (
            "El número de comprobante no tiene el formato SERIE-NÚMERO (por ejemplo F001-000231)."
        )
        return [Issue(code="SERIE", field="document", message=message)]
    series = document.split("-")[0]
    if not SERIES_FORMAT.match(series):
        message = f"La serie {series} no es válida; se esperan 4 caracteres: F o E y tres dígitos."
        return [Issue(code="SERIE", field="document", message=message)]
    return []


def check_currency(invoice: ParsedInvoice) -> list[Issue]:
    if invoice.currency in CURRENCIES:
        return []
    message = f"La moneda {invoice.currency} no está admitida; solo PEN y USD."
    return [Issue(code="MONEDA", field="currency", message=message)]


def validate(invoice: ParsedInvoice, today: date, first_row: int | None) -> list[Issue]:
    return [
        *check_ruc(invoice),
        *check_igv(invoice),
        *check_total(invoice),
        *check_duplicate(invoice, first_row),
        *check_date(invoice, today),
        *check_series(invoice),
        *check_currency(invoice),
    ]


def load_rules(lang: str) -> list[Rule]:
    text = resources.files("facturacheck").joinpath("rules.json").read_text(encoding="utf-8")
    return [Rule(**item) for item in json.loads(text)[lang]]
