from app.services import mcp_server as ms


def test_edu_api_base_url_reads_env_at_call_time(monkeypatch):
    monkeypatch.setenv("API_SERVICE_URL", "http://127.0.0.1:8812")
    assert ms._edu_api_base_url() == "http://127.0.0.1:8812"

    monkeypatch.setenv("API_SERVICE_URL", "http://127.0.0.1:9000/")
    assert ms._edu_api_base_url() == "http://127.0.0.1:9000"

    monkeypatch.delenv("API_SERVICE_URL", raising=False)
    assert ms._edu_api_base_url() == "http://localhost:8802"
