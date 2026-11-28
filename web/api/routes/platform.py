"""Creator and campaign registry endpoints for AutoClips AI."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .. import platform_store

router = APIRouter(prefix="/api/platform", tags=["autoclips-platform"])


class CreatorCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    handle: str = Field(default="", max_length=200)
    platform: str = Field(default="YouTube", max_length=80)
    source_url: str = Field(default="", max_length=2000)
    permission_status: str = Field(default="pending", max_length=40)
    notes: str = Field(default="", max_length=2000)


class CampaignCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    creator: str = Field(default="", max_length=160)
    platform: str = Field(default="YouTube", max_length=80)
    payout_type: str = Field(default="CPM", max_length=40)
    rate: float = Field(default=0, ge=0)
    currency: str = Field(default="USD", max_length=8)
    budget: Optional[float] = Field(default=None, ge=0)
    max_per_clip: Optional[float] = Field(default=None, ge=0)
    status: str = Field(default="research", max_length=40)
    brief_url: str = Field(default="", max_length=2000)
    notes: str = Field(default="", max_length=2000)


@router.on_event("startup")
async def startup_registry() -> None:
    platform_store.initialize()


@router.get("/overview")
async def overview():
    creators = platform_store.list_records("creators")
    campaigns = platform_store.list_records("campaigns")
    return {
        "creators_total": len(creators),
        "creators_authorized": sum(c["permission_status"] == "authorized" for c in creators),
        "campaigns_total": len(campaigns),
        "campaigns_active": sum(c["status"] == "active" for c in campaigns),
        "creators": creators,
        "campaigns": campaigns,
    }


@router.get("/creators")
async def list_creators():
    return {"creators": platform_store.list_records("creators")}


@router.post("/creators", status_code=201)
async def add_creator(payload: CreatorCreate):
    try:
        return platform_store.create_record("creators", payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.delete("/creators/{creator_id}")
async def remove_creator(creator_id: int):
    if not platform_store.delete_record("creators", creator_id):
        raise HTTPException(status_code=404, detail="Creator not found")
    return {"deleted": True}


@router.get("/campaigns")
async def list_campaigns():
    return {"campaigns": platform_store.list_records("campaigns")}


@router.post("/campaigns", status_code=201)
async def add_campaign(payload: CampaignCreate):
    try:
        return platform_store.create_record("campaigns", payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.delete("/campaigns/{campaign_id}")
async def remove_campaign(campaign_id: int):
    if not platform_store.delete_record("campaigns", campaign_id):
        raise HTTPException(status_code=404, detail="Campaign not found")
    return {"deleted": True}
