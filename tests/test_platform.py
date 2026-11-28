from fastapi.testclient import TestClient
from web.api.app import app
from web.api import platform_store
from web.api.routes import platform as platform_routes


def test_creator_and_campaign_registry(tmp_path, monkeypatch):
    monkeypatch.setattr(platform_store, 'DB_PATH', tmp_path / 'registry.sqlite3')
    platform_store.initialize()
    with TestClient(app) as client:
        creator = client.post('/api/platform/creators', json={'name':'Test Streamer','platform':'Twitch','permission_status':'authorized','permission_evidence_url':'https://example.com/permission.pdf'})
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


def test_batch_production_requires_recorded_permission(tmp_path, monkeypatch):
    monkeypatch.setattr(platform_store, 'DB_PATH', tmp_path / 'registry.sqlite3')
    platform_store.initialize()
    creator = platform_store.create_record('creators', {'name':'Pending Creator','permission_status':'pending'})
    with TestClient(app) as client:
        response = client.post('/api/platform/batches', json={
            'creator_id': creator['id'],
            'urls': ['https://www.youtube.com/watch?v=example'],
        })
    assert response.status_code == 403
    assert 'permission' in response.json()['detail'].lower()


def test_batch_production_queues_multiple_sources_for_authorized_creator(tmp_path, monkeypatch):
    monkeypatch.setattr(platform_store, 'DB_PATH', tmp_path / 'registry.sqlite3')
    platform_store.initialize()
    creator = platform_store.create_record('creators', {'name':'Authorized Creator','permission_status':'authorized','permission_evidence_url':'https://example.com/permission.pdf'})
    campaign = platform_store.create_record('campaigns', {'name':'Active Campaign','creator':'Authorized Creator','status':'active'})
    monkeypatch.setattr(platform_routes, 'get_readiness', lambda: {'ready': True})
    queued = []
    monkeypatch.setattr(platform_routes.store, 'create_job', lambda **kwargs: f"job-{len(queued)+1}")

    async def fake_submit(job_id, payload):
        queued.append((job_id, payload))

    monkeypatch.setattr(platform_routes.worker, 'submit_job', fake_submit)
    with TestClient(app) as client:
        response = client.post('/api/platform/batches', json={
            'creator_id': creator['id'],
            'source': 'youtube',
            'campaign_id': campaign['id'],
            'clips': 5,
            'urls': [
                'https://www.youtube.com/watch?v=first',
                'https://www.youtube.com/watch?v=second',
            ],
        })
    assert response.status_code == 202
    body = response.json()
    assert body['total'] == 2
    assert len(queued) == 2
    assert all(item[1]['creator_id'] == creator['id'] for item in queued)
    assert all(item[1]['batch_id'] == body['batch_id'] for item in queued)
    assert all(item[1]['campaign_id'] == campaign['id'] for item in queued)


def test_batch_production_requires_permission_evidence(tmp_path, monkeypatch):
    monkeypatch.setattr(platform_store, 'DB_PATH', tmp_path / 'registry.sqlite3')
    platform_store.initialize()
    creator = platform_store.create_record('creators', {'name':'No Evidence Creator','permission_status':'authorized'})
    with TestClient(app) as client:
        response = client.post('/api/platform/batches', json={
            'creator_id': creator['id'],
            'urls': ['https://www.youtube.com/watch?v=example'],
        })
    assert response.status_code == 403
    assert 'evidence' in response.json()['detail'].lower()


def test_creator_can_be_authorized_after_evidence_is_added(tmp_path, monkeypatch):
    monkeypatch.setattr(platform_store, 'DB_PATH', tmp_path / 'registry.sqlite3')
    platform_store.initialize()
    creator = platform_store.create_record('creators', {'name':'New Creator','permission_status':'pending'})
    with TestClient(app) as client:
        response = client.put(f"/api/platform/creators/{creator['id']}", json={
            'permission_status':'authorized',
            'permission_evidence_url':'https://example.com/consent.pdf',
        })
        assert response.status_code == 200
        assert response.json()['permission_status'] == 'authorized'
        assert response.json()['permission_evidence_url'] == 'https://example.com/consent.pdf'
        assert client.get('/api/platform/overview').json()['creators_authorized'] == 1


def test_creator_cannot_be_authorized_without_evidence(tmp_path, monkeypatch):
    monkeypatch.setattr(platform_store, 'DB_PATH', tmp_path / 'registry.sqlite3')
    platform_store.initialize()
    creator = platform_store.create_record('creators', {'name':'New Creator','permission_status':'pending'})
    with TestClient(app) as client:
        response = client.put(f"/api/platform/creators/{creator['id']}", json={'permission_status':'authorized'})
    assert response.status_code == 400
    assert 'evidence' in response.json()['detail'].lower()
