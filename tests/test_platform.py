from fastapi.testclient import TestClient
from web.api.app import app
from web.api import platform_store

def test_creator_and_campaign_registry(tmp_path, monkeypatch):
    monkeypatch.setattr(platform_store, 'DB_PATH', tmp_path / 'registry.sqlite3')
    platform_store.initialize()
    with TestClient(app) as client:
        creator = client.post('/api/platform/creators', json={'name':'Test Streamer','platform':'Twitch','permission_status':'authorized'})
        assert creator.status_code == 201
        assert creator.json()['name'] == 'Test Streamer'
        campaign = client.post('/api/platform/campaigns', json={'name':'Test CPM','creator':'Test Streamer','rate':1.5,'budget':400,'status':'active'})
        assert campaign.status_code == 201
        overview = client.get('/api/platform/overview').json()
        assert overview['creators_total'] == 1
        assert overview['creators_authorized'] == 1
        assert overview['campaigns_active'] == 1
        assert client.delete(f"/api/platform/campaigns/{campaign.json()['id']}").status_code == 200
        assert client.delete(f"/api/platform/creators/{creator.json()['id']}").status_code == 200

def test_registry_rejects_invalid_campaign_values(tmp_path, monkeypatch):
    monkeypatch.setattr(platform_store, 'DB_PATH', tmp_path / 'registry.sqlite3')
    platform_store.initialize()
    with TestClient(app) as client:
        response = client.post('/api/platform/campaigns', json={'name':'Invalid','rate':-1})
        assert response.status_code == 422
