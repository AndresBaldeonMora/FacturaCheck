import csv
import io
import zipfile
from pathlib import Path

from openpyxl import load_workbook

from facturacheck import cli
from facturacheck.export import build_errors_csv, build_workbook, safe_text
from facturacheck.models import Invoice, Issue, Party
from facturacheck.samples import folder_name, sample_files, sample_report, write_samples

REPO_SAMPLES = Path(__file__).parent.parent / "samples"
EXPECTED = {
    "1": ("valid", []),
    "2": ("valid", []),
    "3": ("valid", []),
    "4": ("issues", ["IGV"]),
    "5": ("issues", ["RUC"]),
    "6": ("issues", ["DUP"]),
    "7": ("issues", ["FECHA"]),
    "8": ("issues", ["TOTAL"]),
    "9": ("unreadable", ["XML"]),
}


def test_sample_report_matches_the_design():
    report = sample_report()
    assert report.summary.model_dump() == {
        "count": 9,
        "valid": 3,
        "issues": 5,
        "unreadable": 1,
        "total_amount": 15385.69,
        "currency": "PEN",
    }
    for invoice in report.invoices:
        status, codes = EXPECTED[invoice.id]
        assert (invoice.status, [i.code for i in invoice.issues]) == (status, codes)


def test_sample_messages_match_the_design_texts():
    messages = {
        i.id: i.issues[0].message.replace(" ", " ") for i in sample_report().invoices if i.issues
    }
    assert messages == {
        "4": "El IGV declarado es S/ 90,00; el 18 % de 610,00 es S/ 109,80.",
        "5": "El dígito verificador debería ser 0, no 3.",
        "6": "Ya cargada (fila 1).",
        "7": "La fecha de emisión es posterior a hoy (2026-12-02).",
        "8": "Las líneas suman 3 100,00 pero el subtotal declarado es 3 000,00.",
        "9": "No es un comprobante UBL 2.1.",
    }


def test_sample_files_in_repo_are_up_to_date():
    for position, (name, data) in enumerate(sample_files(), start=1):
        assert (REPO_SAMPLES / folder_name(position, name)).read_bytes() == data


def test_cli_samples_writes_nine_files(tmp_path, capsys):
    assert cli.main(["samples", "--out", str(tmp_path / "s")]) == 0
    assert len(list((tmp_path / "s").glob("*.xml"))) == 9
    assert len(capsys.readouterr().out.strip().splitlines()) == 9
    assert len(write_samples(tmp_path / "again")) == 9


def test_workbook_has_the_two_sheets_with_real_numbers():
    invoices = sample_report().invoices
    workbook = load_workbook(io.BytesIO(build_workbook(invoices)))
    assert workbook.sheetnames == ["Registro de compras", "Observaciones"]
    register = workbook["Registro de compras"]
    header = [c.value for c in register[1]]
    assert header[:3] == ["N.º", "Fecha de emisión", "Serie"]
    assert register.max_row == 1 + 8
    first = [c.value for c in register[2]]
    assert first[0] == 1 and first[2] == "F001" and first[3] == "000231"
    assert first[5] == "Ferretería Los Andes S.A.C."
    assert first[7:10] == [2540.0, 457.2, 2997.2]
    assert first[10] == "Válida"
    notes = workbook["Observaciones"]
    assert notes.max_row == 1 + 6
    assert [c.value for c in notes[2]][:3] == [4, "F001-000232", "IGV"]


def test_workbook_english_status_labels():
    invoices = sample_report().invoices
    workbook = load_workbook(io.BytesIO(build_workbook(invoices, "en")))
    assert workbook["Registro de compras"]["K5"].value == "With issues"


def hostile_invoice() -> Invoice:
    return Invoice(
        id="1",
        filename="x.xml",
        document="F001-1",
        issue_date="2026-11-01",
        currency="PEN",
        supplier=Party(ruc="20512345671", name='=HYPERLINK("http://evil","click")'),
        customer=Party(ruc="20609876540", name="Cliente"),
        subtotal=1.0,
        igv=0.18,
        total=1.18,
        status="issues",
        issues=[Issue(code="IGV", field="igv", message="=cmd|' /C calc'!A0")],
    )


def test_excel_never_stores_formulas_from_invoice_text():
    data = build_workbook([hostile_invoice()])
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for name in archive.namelist():
            if name.startswith("xl/worksheets/"):
                assert b"<f>" not in archive.read(name)
    sheet = load_workbook(io.BytesIO(data))["Registro de compras"]
    assert sheet["F2"].value == '=HYPERLINK("http://evil","click")'
    assert sheet["F2"].data_type == "s"


def test_csv_header_rows_and_injection_guard():
    rows = list(
        csv.reader(io.StringIO(build_errors_csv(sample_report().invoices).decode("utf-8-sig")))
    )
    assert rows[0] == ["fila", "documento", "codigo", "severidad", "campo", "mensaje"]
    assert len(rows) == 1 + 6
    assert rows[1][:5] == ["4", "F001-000232", "IGV", "error", "igv"]
    hostile = list(
        csv.reader(io.StringIO(build_errors_csv([hostile_invoice()]).decode("utf-8-sig")))
    )
    assert hostile[1][5].startswith("'=")
    assert safe_text("normal") == "normal"
    assert safe_text("@x") == "'@x"
