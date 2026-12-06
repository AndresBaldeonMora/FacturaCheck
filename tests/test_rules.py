from datetime import date
from decimal import Decimal

import pytest
from helpers import make, tweak, xml_bytes

from facturacheck.rules import money, ruc_check_digit
from facturacheck.samples import ANDES, SAMPLES, invoice_xml
from facturacheck.service import analyse

TODAY = date(2026, 12, 2)


def run(*files):
    return analyse([(f"{i}.xml", data) for i, data in enumerate(files, 1)], TODAY)


def codes(invoice):
    return [issue.code for issue in invoice.issues]


def test_valid_invoice_has_no_issues():
    report = run(xml_bytes())
    assert report.invoices[0].status == "valid"
    assert report.summary.valid == 1


@pytest.mark.parametrize(
    ("first_ten", "digit"),
    [("2051234567", 1), ("2060987654", 0), ("2054433221", 1), ("2013579246", 3)],
)
def test_ruc_check_digit(first_ten, digit):
    assert ruc_check_digit(first_ten) == digit


def test_ruc_documented_examples():
    assert (
        sum(int(d) * w for d, w in zip("2051234567", (5, 4, 3, 2, 7, 6, 5, 4, 3, 2), strict=True))
        == 131
    )
    assert (
        sum(int(d) * w for d, w in zip("2060987654", (5, 4, 3, 2, 7, 6, 5, 4, 3, 2), strict=True))
        == 221
    )


@pytest.mark.parametrize(
    ("ruc", "message"),
    [
        ("20609876543", "El dígito verificador debería ser 0, no 3."),
        ("2060987654", "El RUC debe tener 11 dígitos numéricos."),
        ("2060987654A", "El RUC debe tener 11 dígitos numéricos."),
        ("30609876540", "Un RUC empieza con 10, 15, 16, 17 o 20."),
    ],
)
def test_ruc_failures(ruc, message):
    xml = invoice_xml(make(supplier=(ruc, ANDES[1])))
    invoice = run(xml.encode("utf-8")).invoices[0]
    assert codes(invoice) == ["RUC"]
    assert invoice.issues[0].message == message


def test_igv_tolerance_and_failure():
    ok = run(xml_bytes(make(igv="457.21", total="2997.21"))).invoices[0]
    assert ok.status == "valid"
    bad = run(xml_bytes(make(igv="457.22", total="2997.22"))).invoices[0]
    assert codes(bad) == ["IGV"]
    assert "457,20" in bad.issues[0].message.replace(" ", " ")


def test_total_fails_when_lines_do_not_add_up():
    invoice = run(xml_bytes(make(subtotal="2500.00", igv="450.00", total="2950.00"))).invoices[0]
    assert codes(invoice) == ["TOTAL"]
    message = invoice.issues[0].message.replace(" ", " ")
    assert message == "Las líneas suman 2 540,00 pero el subtotal declarado es 2 500,00."


def test_total_fails_when_total_is_not_subtotal_plus_igv():
    invoice = run(xml_bytes(make(total="3000.00"))).invoices[0]
    assert codes(invoice) == ["TOTAL"]
    assert invoice.issues[0].field == "total"


def test_total_reports_both_problems_in_one_issue():
    invoice = run(xml_bytes(make(subtotal="2500.00", igv="450.00", total="9.00"))).invoices[0]
    assert codes(invoice) == ["TOTAL"]
    assert invoice.issues[0].message.count(".") >= 2


def test_duplicates_flag_the_second_only():
    report = run(xml_bytes(), xml_bytes(), xml_bytes(SAMPLES[1]))
    assert [codes(i) for i in report.invoices] == [[], ["DUP"], []]
    assert report.invoices[1].issues[0].message == "Ya cargada (fila 1)."


def test_duplicate_row_counts_unreadable_files():
    report = run(b"<x/>", xml_bytes(), xml_bytes())
    assert report.invoices[2].issues[0].message == "Ya cargada (fila 2)."


def test_future_date():
    invoice = run(xml_bytes(make(issue_date="2026-12-03"))).invoices[0]
    assert codes(invoice) == ["FECHA"]
    assert invoice.issues[0].message == "La fecha de emisión es posterior a hoy (2026-12-02)."
    assert run(xml_bytes(make(issue_date="2026-12-02"))).invoices[0].status == "valid"


@pytest.mark.parametrize(
    ("document", "fragment"),
    [
        ("F01-000231", "SERIE-NÚMERO"),
        ("B001-000231", "La serie B001 no es válida"),
        ("F001-", "SERIE-NÚMERO"),
        ("F001-123456789", "SERIE-NÚMERO"),
    ],
)
def test_series_format(document, fragment):
    invoice = run(xml_bytes(make(document=document))).invoices[0]
    assert codes(invoice) == ["SERIE"]
    assert fragment in invoice.issues[0].message


def test_currency():
    xml = invoice_xml(make()).replace(
        "<cbc:DocumentCurrencyCode>PEN", "<cbc:DocumentCurrencyCode>EUR"
    )
    invoice = run(xml.encode()).invoices[0]
    assert codes(invoice) == ["MONEDA"]
    assert invoice.issues[0].message == "La moneda EUR no está admitida; solo PEN y USD."


def test_usd_uses_dollar_symbol_in_messages():
    xml = invoice_xml(make(igv="1.00", total="2541.00")).replace(
        "<cbc:DocumentCurrencyCode>PEN", "<cbc:DocumentCurrencyCode>USD"
    )
    invoice = run(xml.encode()).invoices[0]
    assert codes(invoice) == ["IGV"]
    assert "US$ 1,00" in invoice.issues[0].message.replace(" ", " ")


def test_several_problems_are_all_reported_in_rule_order():
    sample = make(
        supplier=("20609876543", "X"),
        document="F01-1",
        igv="1.00",
        total="2541.00",
        issue_date="2027-01-01",
    )
    invoice = run(xml_bytes(sample)).invoices[0]
    assert codes(invoice) == ["RUC", "IGV", "FECHA", "SERIE"]
    assert invoice.status == "issues"


def test_money_format():
    assert money(Decimal("3100")) == "3 100,00"
    assert money(Decimal("109.8")) == "109,80"
    assert money(Decimal("1234567.5")) == "1 234 567,50"


def test_helper_tweak_requires_match():
    with pytest.raises(AssertionError):
        tweak("abc", "zzz", "y")
