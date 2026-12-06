import csv
import io

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from facturacheck.models import Invoice

STATUS = {
    "es": {"valid": "Válida", "issues": "Con observaciones", "unreadable": "Ilegible"},
    "en": {"valid": "Valid", "issues": "With issues", "unreadable": "Unreadable"},
}
SHEET_1 = (
    "N.º",
    "Fecha de emisión",
    "Serie",
    "Número",
    "RUC proveedor",
    "Razón social",
    "Moneda",
    "Base imponible",
    "IGV",
    "Total",
    "Estado",
)
SHEET_2 = ("Fila", "Documento", "Código", "Campo", "Descripción")
CSV_HEADER = ("fila", "documento", "codigo", "severidad", "campo", "mensaje")
DANGEROUS_START = ("=", "+", "-", "@", "\t", "\r")
MONEY_FORMAT = "#,##0.00"


def safe_text(value: str) -> str:
    return "'" + value if value.startswith(DANGEROUS_START) else value


def put_text(sheet, row: int, column: int, value: str):
    cell = sheet.cell(row=row, column=column)
    cell.value = value
    cell.data_type = "s"
    return cell


def style_header(sheet, widths: list[int]) -> None:
    fill = PatternFill("solid", fgColor="1F3A44")
    for cell in sheet[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = fill
        cell.alignment = Alignment(vertical="center", wrap_text=True)
    for index, width in enumerate(widths, start=1):
        sheet.column_dimensions[get_column_letter(index)].width = width
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = sheet.dimensions


def build_workbook(invoices: list[Invoice], lang: str = "es") -> bytes:
    labels = STATUS[lang]
    workbook = Workbook()
    register = workbook.active
    register.title = "Registro de compras"
    register.append(list(SHEET_1))
    notes = workbook.create_sheet("Observaciones")
    notes.append(list(SHEET_2))
    for position, invoice in enumerate(invoices, start=1):
        for issue in invoice.issues:
            row = notes.max_row + 1
            notes.cell(row=row, column=1, value=position)
            put_text(notes, row, 2, invoice.document or invoice.filename)
            put_text(notes, row, 3, issue.code)
            put_text(notes, row, 4, issue.field)
            put_text(notes, row, 5, issue.message)
        if invoice.status == "unreadable" or not invoice.supplier:
            continue
        series, _, number = (invoice.document or "").partition("-")
        row = register.max_row + 1
        register.cell(row=row, column=1, value=position)
        put_text(register, row, 2, invoice.issue_date or "")
        put_text(register, row, 3, series)
        put_text(register, row, 4, number)
        put_text(register, row, 5, invoice.supplier.ruc)
        put_text(register, row, 6, invoice.supplier.name)
        put_text(register, row, 7, invoice.currency or "")
        for column, value in ((8, invoice.subtotal), (9, invoice.igv), (10, invoice.total)):
            cell = register.cell(row=row, column=column, value=value)
            cell.number_format = MONEY_FORMAT
        put_text(register, row, 11, labels[invoice.status])
    style_header(register, [6, 16, 8, 12, 15, 40, 9, 15, 12, 12, 18])
    style_header(notes, [6, 22, 10, 16, 90])
    buffer = io.BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def build_errors_csv(invoices: list[Invoice]) -> bytes:
    buffer = io.StringIO()
    buffer.write("﻿")
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(CSV_HEADER)
    for position, invoice in enumerate(invoices, start=1):
        for issue in invoice.issues:
            writer.writerow(
                [
                    position,
                    safe_text(invoice.document or invoice.filename),
                    issue.code,
                    issue.severity,
                    issue.field,
                    safe_text(issue.message),
                ]
            )
    return buffer.getvalue().encode("utf-8")
