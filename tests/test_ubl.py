import pytest
from helpers import BASE, xml_bytes

from facturacheck.samples import invoice_xml
from facturacheck.ubl import Unreadable, parse_invoice

FULL = invoice_xml(BASE)


def message(data: bytes) -> str:
    with pytest.raises(Unreadable) as info:
        parse_invoice(data)
    return str(info.value)


def test_parses_the_sample_invoice():
    parsed = parse_invoice(xml_bytes())
    assert parsed.document == "F001-000231"
    assert parsed.supplier_ruc == "20512345671"
    assert parsed.supplier_name == "Ferretería Los Andes S.A.C."
    assert len(parsed.lines) == 3
    assert str(parsed.total) == "2997.20"


def test_excerpt_keeps_key_lines_only():
    excerpt = parse_invoice(xml_bytes()).excerpt
    lines = excerpt.split("\n")
    assert lines[0] == "<cbc:ID>F001-000231</cbc:ID>"
    assert any("schemeID" in line and "20512345671" in line for line in lines)
    assert not any("20609876540" in line for line in lines)
    assert not any("Cemento" in line for line in lines)
    assert any("PayableAmount" in line for line in lines)


@pytest.mark.parametrize(
    ("data", "expected"),
    [
        (b"", "No es un XML bien formado."),
        (b"not xml at all", "No es un XML bien formado."),
        (b"<scan/>", "No es un comprobante UBL 2.1."),
        (b"\xff\xfe\x00", "No es un XML bien formado."),
    ],
)
def test_unreadable_files(data, expected):
    assert message(data) == expected


def test_wrong_ubl_version():
    assert message(FULL.replace(">2.1<", ">2.0<").encode()) == "No es un comprobante UBL 2.1."


def test_missing_and_invalid_fields():
    assert message(FULL.replace("<cbc:IssueDate>2026-11-03</cbc:IssueDate>", "").encode()) == (
        "Falta el campo IssueDate."
    )
    assert "AAAA-MM-DD" in message(FULL.replace("2026-11-03", "03/11/2026").encode())
    assert "no es un número" in message(FULL.replace(">2997.20<", ">abc<").encode())
    assert "Falta al menos una línea" in message(FULL.replace("InvoiceLine>", "Other>").encode())


@pytest.mark.parametrize("value", ["NaN", "Infinity", "1E+99999", "9" * 40])
def test_hostile_numbers_are_rejected(value):
    assert "fuera de rango" in message(FULL.replace(">2997.20<", f">{value}<").encode()) or (
        "no es un número" in message(FULL.replace(">2997.20<", f">{value}<").encode())
    )


def test_doctype_and_entities_are_rejected():
    bomb = (
        '<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY a "aaaaaaaaaa">'
        '<!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;">]><Invoice>&b;</Invoice>'
    )
    assert "no permitidas" in message(bomb.encode())
    external = (
        '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY e SYSTEM "file:///C:/Windows/win.ini">]>'
        "<Invoice>&e;</Invoice>"
    )
    assert "no permitidas" in message(external.encode())


def test_description_and_names_are_bounded():
    long_name = "N" * 1000
    xml = invoice_xml(BASE).replace("Ferretería Los Andes S.A.C.", long_name)
    assert len(parse_invoice(xml.encode()).supplier_name) == 300
