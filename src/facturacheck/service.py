from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from pathlib import PurePosixPath, PureWindowsPath

from facturacheck.models import Invoice, Issue, Line, Party, Report, Summary
from facturacheck.rules import validate
from facturacheck.ubl import ParsedInvoice, Unreadable, parse_invoice

CENT = Decimal("0.01")


def cents(value: Decimal) -> float:
    return float(value.quantize(CENT, ROUND_HALF_UP))


def clean_filename(name: str) -> str:
    base = PureWindowsPath(PurePosixPath(name).name).name
    return (base or "archivo.xml")[:120]


def unreadable(index: int, filename: str, message: str) -> Invoice:
    return Invoice(
        id=str(index),
        filename=filename,
        status="unreadable",
        issues=[Issue(code="XML", field="file", message=message)],
    )


def readable(index: int, filename: str, parsed: ParsedInvoice, issues: list[Issue]) -> Invoice:
    return Invoice(
        id=str(index),
        filename=filename,
        document=parsed.document,
        issue_date=parsed.issue_date.isoformat(),
        currency=parsed.currency,
        supplier=Party(ruc=parsed.supplier_ruc, name=parsed.supplier_name),
        customer=Party(ruc=parsed.customer_ruc, name=parsed.customer_name),
        subtotal=cents(parsed.subtotal),
        igv=cents(parsed.igv),
        total=cents(parsed.total),
        lines=[
            Line(
                description=line.description,
                quantity=float(line.quantity),
                unit_price=float(line.unit_price),
                amount=cents(line.amount),
            )
            for line in parsed.lines
        ],
        status="issues" if issues else "valid",
        issues=issues,
        xml_excerpt=parsed.excerpt or None,
    )


def summarise(invoices: list[Invoice]) -> Summary:
    legible = [item for item in invoices if item.status != "unreadable"]
    currencies = {item.currency for item in legible}
    single = len(currencies) == 1
    total = round(sum(item.total or 0 for item in legible), 2) if single else None
    return Summary(
        count=len(invoices),
        valid=sum(item.status == "valid" for item in invoices),
        issues=sum(item.status == "issues" for item in invoices),
        unreadable=sum(item.status == "unreadable" for item in invoices),
        total_amount=total if legible else 0.0,
        currency=currencies.pop() if single else None,
    )


def analyse(files: list[tuple[str, bytes]], today: date) -> Report:
    invoices: list[Invoice] = []
    seen: dict[str, int] = {}
    for index, (name, data) in enumerate(files, start=1):
        filename = clean_filename(name)
        try:
            parsed = parse_invoice(data)
        except Unreadable as error:
            invoices.append(unreadable(index, filename, str(error)))
            continue
        key = parsed.document.upper()
        issues = validate(parsed, today, seen.get(key))
        seen.setdefault(key, index)
        invoices.append(readable(index, filename, parsed, issues))
    return Report(summary=summarise(invoices), invoices=invoices)
