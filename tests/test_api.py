import pytest
from fastapi.testclient import TestClient
from helpers import xml_bytes

from facturacheck import api as api_module
from facturacheck.api import MAX_FILE_BYTES, MAX_FILES, app
from facturacheck.samples import SAMPLES, invoice_xml, sample_files

client = TestClient(app)


def upload(files):
    return client.post("/api/validate", files=[("files", (n, d, "text/xml")) for n, d in files])


def test_health_and_static_ui():
    assert client.get("/api/health").json()["status"] == "ok"
    page = client.get("/")
    assert page.status_code == 200
    assert "FacturaCheck PE" in page.text
    assert client.get("/app.js").status_code == 200
    assert client.get("/styles.css").status_code == 200


def test_security_headers_and_csp():
    headers = client.get("/").headers
    assert headers["x-content-type-options"] == "nosniff"
    policy = headers["content-security-policy"]
    assert "default-src 'self'" in policy
    assert "frame-ancestors 'none'" in policy
    assert "'sha256-" in policy
    assert "unsafe-eval" not in policy


def test_samples_endpoint_matches_the_sample_files():
    report = client.get("/api/samples").json()
    assert report["summary"]["count"] == 9
    again = upload(sample_files()).json()
    assert [i["status"] for i in again["invoices"]] != []
    assert report["invoices"][3]["issues"][0]["code"] == "IGV"
    assert report["invoices"][0]["xml_excerpt"].startswith("<cbc:ID>F001-000231")


def test_validate_uploaded_files():
    response = upload([("a.xml", xml_bytes()), ("b.xml", xml_bytes()), ("c.xml", b"<x/>")])
    body = response.json()
    assert response.status_code == 200
    assert body["summary"]["count"] == 3
    assert [i["status"] for i in body["invoices"]] == ["valid", "issues", "unreadable"]
    assert body["invoices"][1]["issues"][0]["message"] == "Ya cargada (fila 1)."


def test_path_in_filename_is_removed():
    body = upload([("..\\..\\secret\\x.xml", b"<x/>"), ("/etc/passwd.xml", b"<x/>")]).json()
    assert [i["filename"] for i in body["invoices"]] == ["x.xml", "passwd.xml"]


def test_too_many_files_are_refused():
    files = [(f"{i}.xml", b"<x/>") for i in range(MAX_FILES + 1)]
    assert upload(files).status_code == 413


def test_oversized_file_is_reported_and_others_survive():
    big = b"<a>" + b"x" * (MAX_FILE_BYTES + 10) + b"</a>"
    body = upload([("big.xml", big), ("ok.xml", xml_bytes())]).json()
    assert body["invoices"][0]["status"] == "unreadable"
    assert "supera 2 MB" in body["invoices"][0]["issues"][0]["message"]
    assert body["invoices"][1]["status"] == "valid"
    assert body["summary"]["unreadable"] == 1


def test_validate_requires_files():
    assert client.post("/api/validate").status_code == 422


def test_request_size_limit(monkeypatch):
    monkeypatch.setattr(api_module, "MAX_REQUEST_BYTES", 10)
    assert (
        client.post(
            "/api/validate",
            content=b"x" * 50,
            headers={"content-type": "multipart/form-data; boundary=a"},
        ).status_code
        == 413
    )


def test_rules_in_both_languages():
    es = client.get("/api/rules").json()
    en = client.get("/api/rules", params={"lang": "en"}).json()
    assert [r["code"] for r in es] == [
        "RUC",
        "IGV",
        "TOTAL",
        "DUP",
        "FECHA",
        "SERIE",
        "MONEDA",
        "XML",
    ]
    assert es[0]["title"] != en[0]["title"]
    assert client.get("/api/rules", params={"lang": "fr"}).status_code == 422


def test_export_xlsx_and_csv_roundtrip():
    report = client.get("/api/samples").json()
    xlsx = client.post("/api/export.xlsx", json={"invoices": report["invoices"]})
    assert xlsx.status_code == 200
    assert xlsx.headers["content-type"].startswith("application/vnd.openxmlformats")
    assert xlsx.content[:2] == b"PK"
    assert "registro-de-compras.xlsx" in xlsx.headers["content-disposition"]
    csv_response = client.post("/api/export-errors.csv", json={"invoices": report["invoices"]})
    text = csv_response.content.decode("utf-8-sig")
    assert text.splitlines()[0] == "fila,documento,codigo,severidad,campo,mensaje"
    assert len(text.strip().splitlines()) == 7


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"invoices": "x"},
        {"invoices": [{"id": "1"}]},
        {"invoices": [{"id": "1", "filename": "a", "status": "weird"}]},
        {"invoices": [{"id": "1", "filename": "a" * 400, "status": "valid"}]},
        {"invoices": [], "lang": "fr"},
    ],
)
def test_export_validates_its_input(payload):
    assert client.post("/api/export.xlsx", json=payload).status_code == 422


def test_export_limits_the_number_of_invoices():
    one = {"id": "1", "filename": "a.xml", "status": "valid"}
    assert client.post("/api/export.xlsx", json={"invoices": [one] * 51}).status_code == 422
    assert client.post("/api/export.xlsx", json={"invoices": [one] * 50}).status_code == 200


def test_every_sample_xml_is_valid_xml_for_other_tools():
    from defusedxml import minidom

    for sample in SAMPLES:
        minidom.parseString(invoice_xml(sample).encode("utf-8"))
