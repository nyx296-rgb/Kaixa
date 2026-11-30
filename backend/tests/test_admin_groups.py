# tests/test_admin_groups.py
# HTTP-level tests for /admin/groups, /admin/users and admin permission rules.

import asyncio
import time
import uuid

import bcrypt
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

import main
from db import queries


def _hash_password(password: str = "secret123") -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


async def _create_user(role: str = "beta") -> dict:
    username = f"user_{uuid.uuid4().hex[:10]}"
    user = await queries.create_user(
        str(uuid.uuid4()), username, _hash_password(), role=role
    )
    assert user, "failed to create test user"
    return user


def _headers(user: dict) -> dict:
    return {"Authorization": f"Bearer {main.create_access_token(user['id'])}"}


async def _superadmin() -> dict:
    user = await queries.get_user_by_username("superadmin")
    assert user, "superadmin test user missing"
    return user


def _unique(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:8]}"


@pytest.fixture(scope="module", autouse=True)
def _database():
    asyncio.run(queries.initialize_db())
    asyncio.run(
        queries.create_user(
            str(uuid.uuid4()),
            "superadmin",
            _hash_password(main.SUPERADMIN_PASSWORD),
            role="superadmin",
        )
    )
    yield


@pytest_asyncio.fixture
async def client():
    async with AsyncClient(
        transport=ASGITransport(app=main.app), base_url="http://test"
    ) as c:
        yield c


@pytest.mark.asyncio
async def test_group_crud_membership_and_deletion(client):
    headers = _headers(await _superadmin())

    group_name = _unique("grupo")
    res = await client.post(
        "/admin/groups",
        json={"name": group_name, "description": "Time A"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    group_id = res.json()["id"]
    assert res.json()["name"] == group_name

    # Duplicated group name is rejected.
    res = await client.post("/admin/groups", json={"name": group_name}, headers=headers)
    assert res.status_code == 400

    res = await client.get("/admin/groups", headers=headers)
    assert res.status_code == 200
    group = next(g for g in res.json() if g["id"] == group_id)
    assert group["member_count"] == 0

    # Create a user already assigned to the group.
    res = await client.post(
        "/admin/users",
        json={
            "username": _unique("beta"),
            "password": "secret123",
            "expires_at": None,
            "group_id": group_id,
        },
        headers=headers,
    )
    assert res.status_code == 200, res.text
    user_id = res.json()["id"]
    assert res.json()["group_id"] == group_id

    res = await client.get("/admin/groups", headers=headers)
    group = next(g for g in res.json() if g["id"] == group_id)
    assert group["member_count"] == 1

    # Remove from group through PUT with null.
    res = await client.put(
        f"/admin/users/{user_id}", json={"group_id": None}, headers=headers
    )
    assert res.status_code == 200, res.text
    assert res.json()["group_id"] is None

    # Assign again through the dedicated endpoint.
    res = await client.post(
        f"/admin/users/{user_id}/group", json={"group_id": group_id}, headers=headers
    )
    assert res.status_code == 200

    # Deleting the group unassigns its members.
    res = await client.delete(f"/admin/groups/{group_id}", headers=headers)
    assert res.status_code == 200

    res = await client.get("/admin/users", headers=headers)
    user = next(u for u in res.json() if u["id"] == user_id)
    assert user["group_id"] is None

    res = await client.delete(f"/admin/groups/{group_id}", headers=headers)
    assert res.status_code == 404


@pytest.mark.asyncio
async def test_unknown_group_is_rejected(client):
    headers = _headers(await _superadmin())

    res = await client.post(
        "/admin/users",
        json={
            "username": _unique("beta"),
            "password": "secret123",
            "group_id": "does-not-exist",
        },
        headers=headers,
    )
    assert res.status_code == 400

    user = await _create_user("beta")
    res = await client.put(
        f"/admin/users/{user['id']}",
        json={"group_id": "does-not-exist"},
        headers=headers,
    )
    assert res.status_code == 400

    res = await client.post(
        f"/admin/users/{user['id']}/group",
        json={"group_id": "does-not-exist"},
        headers=headers,
    )
    assert res.status_code == 400


@pytest.mark.asyncio
async def test_beta_user_has_no_admin_access(client):
    beta = await _create_user("beta")
    headers = _headers(beta)
    other = await _create_user("beta")

    assert (await client.get("/admin/users", headers=headers)).status_code == 403
    assert (await client.get("/admin/groups", headers=headers)).status_code == 403
    assert (
        await client.post("/admin/groups", json={"name": _unique("nope")}, headers=headers)
    ).status_code == 403
    assert (
        await client.put(
            f"/admin/users/{other['id']}",
            json={"expires_at": int(time.time()) + 3600},
            headers=headers,
        )
    ).status_code == 403
    assert (
        await client.delete(f"/admin/users/{other['id']}", headers=headers)
    ).status_code == 403


@pytest.mark.asyncio
async def test_admin_endpoints_require_authentication(client):
    assert (await client.get("/admin/users")).status_code == 401
    assert (await client.get("/admin/groups")).status_code == 401


@pytest.mark.asyncio
async def test_admin_can_manage_but_cannot_change_roles(client):
    admin = await _create_user("beta")
    superadmin_headers = _headers(await _superadmin())

    # Promotion is done by the superadmin.
    res = await client.put(
        f"/admin/users/{admin['id']}", json={"role": "admin"}, headers=superadmin_headers
    )
    assert res.status_code == 200
    assert res.json()["role"] == "admin"

    admin_headers = _headers(admin)

    # Promoted user can use the panel.
    assert (await client.get("/admin/users", headers=admin_headers)).status_code == 200
    res = await client.post(
        "/admin/groups", json={"name": _unique("grupo")}, headers=admin_headers
    )
    assert res.status_code == 200

    # But cannot grant admin itself.
    target = await _create_user("beta")
    res = await client.put(
        f"/admin/users/{target['id']}", json={"role": "admin"}, headers=admin_headers
    )
    assert res.status_code == 403

    # Expiry updates (no role field) are allowed.
    expiry = int(time.time()) + 86400
    res = await client.put(
        f"/admin/users/{target['id']}", json={"expires_at": expiry}, headers=admin_headers
    )
    assert res.status_code == 200
    assert res.json()["expires_at"] == expiry

    # And null clears the expiry.
    res = await client.put(
        f"/admin/users/{target['id']}", json={"expires_at": None}, headers=admin_headers
    )
    assert res.status_code == 200
    assert res.json()["expires_at"] is None

    # An admin cannot delete another admin...
    another_admin = await _create_user("admin")
    res = await client.delete(
        f"/admin/users/{another_admin['id']}", headers=admin_headers
    )
    assert res.status_code == 403

    # ...but can delete a beta user.
    assert (
        await client.delete(f"/admin/users/{target['id']}", headers=admin_headers)
    ).status_code == 200


@pytest.mark.asyncio
async def test_superadmin_grants_panel_access_reflected_in_me(client):
    user = await _create_user("beta")
    user_headers = _headers(user)
    superadmin_headers = _headers(await _superadmin())

    res = await client.get("/auth/me", headers=user_headers)
    assert res.status_code == 200
    assert res.json()["role"] == "beta"

    # Superadmin grants access through the panel.
    res = await client.put(
        f"/admin/users/{user['id']}", json={"role": "admin"}, headers=superadmin_headers
    )
    assert res.status_code == 200
    assert res.json()["role"] == "admin"

    # /auth/me is what makes the Admin button appear for the user.
    res = await client.get("/auth/me", headers=user_headers)
    assert res.status_code == 200
    assert res.json()["role"] == "admin"

    # Superadmin is the only role assignable above beta/admin.
    for invalid_role in ("superadmin", "root"):
        res = await client.put(
            f"/admin/users/{user['id']}",
            json={"role": invalid_role},
            headers=superadmin_headers,
        )
        assert res.status_code == 400

    # Revoking access returns the user to a plain beta tester.
    res = await client.put(
        f"/admin/users/{user['id']}", json={"role": "beta"}, headers=superadmin_headers
    )
    assert res.status_code == 200
    assert res.json()["role"] == "beta"

    res = await client.get("/auth/me", headers=user_headers)
    assert res.json()["role"] == "beta"


@pytest.mark.asyncio
async def test_superadmin_account_is_protected(client):
    superadmin = await _superadmin()
    headers = _headers(superadmin)

    res = await client.put(
        f"/admin/users/{superadmin['id']}", json={"role": "beta"}, headers=headers
    )
    assert res.status_code == 400

    res = await client.delete(f"/admin/users/{superadmin['id']}", headers=headers)
    assert res.status_code == 400
