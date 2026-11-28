"""Creator, campaign and batch-production endpoints for AutoClips AI."""
from __future__ import annotations

import asyncio
import uuid
from urllib.parse import urlsplit
from typing import Optional, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from .. import platform_store, store, worker
from ..models import AspectRatio, JobCreateRequest, SourcePlatform
from ..readiness import get_readiness

router=APIRouter(prefix="/api/platform",tags=["autoclips-platform"])

class CreatorCreate(BaseModel):
    name:str=Field(min_length=1,max_length=160)
    handle:str=Field(default="",max_length=200)
    platform:str=Field(default="YouTube",max_length=80)
    source_url:str=Field(default="",max_length=2000)
    permission_status:Literal["pending","authorized","restricted"]="pending"
    permission_evidence_url:str=Field(default="",max_length=2000)
    notes:str=Field(default="",max_length=2000)

class CreatorUpdate(BaseModel):
    name:Optional[str]=Field(default=None,min_length=1,max_length=160)
    handle:Optional[str]=Field(default=None,max_length=200)
    platform:Optional[str]=Field(default=None,max_length=80)
    source_url:Optional[str]=Field(default=None,max_length=2000)
    permission_status:Optional[Literal["pending","authorized","restricted"]]=None
    permission_evidence_url:Optional[str]=Field(default=None,max_length=2000)
    notes:Optional[str]=Field(default=None,max_length=2000)

class CampaignCreate(BaseModel):
    name:str=Field(min_length=1,max_length=160)
    creator:str=Field(default="",max_length=160)
    platform:str=Field(default="YouTube",max_length=80)
    payout_type:str=Field(default="CPM",max_length=40)
    rate:float=Field(default=0,ge=0)
    currency:str=Field(default="USD",max_length=8)
    budget:Optional[float]=Field(default=None,ge=0)
    max_per_clip:Optional[float]=Field(default=None,ge=0)
    status:str=Field(default="research",max_length=40)
    brief_url:str=Field(default="",max_length=2000)
    notes:str=Field(default="",max_length=2000)

class CampaignUpdate(BaseModel):
    name:Optional[str]=Field(default=None,min_length=1,max_length=160)
    creator:Optional[str]=Field(default=None,max_length=160)
    platform:Optional[str]=Field(default=None,max_length=80)
    payout_type:Optional[str]=Field(default=None,max_length=40)
    rate:Optional[float]=Field(default=None,ge=0)
    currency:Optional[str]=Field(default=None,max_length=8)
    budget:Optional[float]=Field(default=None,ge=0)
    max_per_clip:Optional[float]=Field(default=None,ge=0)
    status:Optional[str]=Field(default=None,max_length=40)
    brief_url:Optional[str]=Field(default=None,max_length=2000)
    notes:Optional[str]=Field(default=None,max_length=2000)

class BatchCreate(BaseModel):
    creator_id:int=Field(gt=0)
    campaign_id:Optional[int]=Field(default=None,gt=0)
    urls:list[str]=Field(min_length=1,max_length=20)
    source:SourcePlatform=SourcePlatform.YOUTUBE
    clips:int=Field(default=7,ge=1,le=30)
    ratio:AspectRatio=AspectRatio.RATIO_9_16

    @field_validator("urls")
    @classmethod
    def validate_urls(cls, urls):
        cleaned=[]
        seen=set()
        for raw in urls:
            value=raw.strip()
            parsed=urlsplit(value)
            if not value or parsed.scheme not in {"http","https"} or not parsed.netloc:
                raise ValueError("Every source must be a valid http or https URL")
            if value in seen:
                raise ValueError("Duplicate source URLs are not allowed")
            seen.add(value)
            cleaned.append(value)
        return cleaned

@router.get("/overview")
async def overview():
    creators=platform_store.list_records("creators")
    campaigns=platform_store.list_records("campaigns")
    return {"creators_total":len(creators),"creators_authorized":sum(c["permission_status"]=="authorized" and bool(c.get("permission_evidence_url")) for c in creators),"campaigns_total":len(campaigns),"campaigns_active":sum(c["status"]=="active" for c in campaigns),"creators":creators,"campaigns":campaigns}

@router.get("/creators")
async def list_creators(): return {"creators":platform_store.list_records("creators")}

@router.post("/creators",status_code=201)
async def add_creator(payload:CreatorCreate):
    if payload.permission_status=="authorized" and not payload.permission_evidence_url.strip():
        raise HTTPException(status_code=400,detail="An evidence URL is required before authorizing this creator.")
    try: return platform_store.create_record("creators",payload.model_dump())
    except ValueError as exc: raise HTTPException(status_code=400,detail=str(exc)) from exc

@router.put("/creators/{creator_id}")
async def update_creator(creator_id:int,payload:CreatorUpdate):
    existing=platform_store.get_record("creators",creator_id)
    if existing is None: raise HTTPException(status_code=404,detail="Creator not found")
    updates=payload.model_dump(exclude_unset=True,exclude_none=True)
    merged={**existing,**updates}
    if merged.get("permission_status")=="authorized" and not str(merged.get("permission_evidence_url") or "").strip():
        raise HTTPException(status_code=400,detail="An evidence URL is required before authorizing this creator.")
    try: return platform_store.update_record("creators",creator_id,updates)
    except ValueError as exc: raise HTTPException(status_code=400,detail=str(exc)) from exc

@router.delete("/creators/{creator_id}")
async def remove_creator(creator_id:int):
    if not platform_store.delete_record("creators",creator_id): raise HTTPException(status_code=404,detail="Creator not found")
    return {"deleted":True}

@router.get("/campaigns")
async def list_campaigns(): return {"campaigns":platform_store.list_records("campaigns")}

@router.post("/campaigns",status_code=201)
async def add_campaign(payload:CampaignCreate):
    try: return platform_store.create_record("campaigns",payload.model_dump())
    except ValueError as exc: raise HTTPException(status_code=400,detail=str(exc)) from exc

@router.put("/campaigns/{campaign_id}")
async def update_campaign(campaign_id:int,payload:CampaignUpdate):
    if platform_store.get_record("campaigns",campaign_id) is None:
        raise HTTPException(status_code=404,detail="Campaign not found")
    try: return platform_store.update_record("campaigns",campaign_id,payload.model_dump(exclude_unset=True))
    except ValueError as exc: raise HTTPException(status_code=400,detail=str(exc)) from exc

@router.delete("/campaigns/{campaign_id}")
async def remove_campaign(campaign_id:int):
    if not platform_store.delete_record("campaigns",campaign_id): raise HTTPException(status_code=404,detail="Campaign not found")
    return {"deleted":True}

@router.post("/batches",status_code=202)
async def create_batch(payload:BatchCreate):
    creator=platform_store.get_record("creators",payload.creator_id)
    if creator is None:
        raise HTTPException(status_code=404,detail="Creator not found")
    if creator.get("permission_status")!="authorized":
        raise HTTPException(status_code=403,detail="Production blocked: explicit clipping permission must be recorded as authorized first.")
    if not creator.get("permission_evidence_url","").strip():
        raise HTTPException(status_code=403,detail="Production blocked: add a permission evidence URL before queueing this creator.")

    campaign=None
    if payload.campaign_id is not None:
        campaign=platform_store.get_record("campaigns",payload.campaign_id)
        if campaign is None:
            raise HTTPException(status_code=404,detail="Campaign not found")
        if campaign.get("status")!="active":
            raise HTTPException(status_code=409,detail="Only active campaigns can be attached to a production batch.")
        if campaign.get("creator","").strip() and campaign["creator"].strip().casefold()!=creator["name"].strip().casefold():
            raise HTTPException(status_code=409,detail="The selected campaign is registered to a different creator.")

    readiness=await asyncio.to_thread(get_readiness)
    if not readiness.get("ready"):
        raise HTTPException(status_code=503,detail="Clipping renderer is not ready. Check /api/ready before starting production.")

    batch_id=uuid.uuid4().hex[:12]
    created=[]
    for url in payload.urls:
        job_payload=JobCreateRequest(
            url=url,source=payload.source,clips=payload.clips,ratio=payload.ratio
        ).model_dump(mode="json")
        job_payload.update({
            "batch_id":batch_id,
            "creator_id":creator["id"],
            "creator_name":creator["name"],
        })
        if campaign:
            job_payload.update({"campaign_id":campaign["id"],"campaign_name":campaign["name"]})
        job_id=store.create_job(url=url,source=payload.source.value,config=job_payload)
        try:
            await worker.submit_job(job_id,job_payload)
        except Exception as exc:
            store.finish_job(job_id,error=f"Batch dispatch failed: {type(exc).__name__}")
            created.append({"id":job_id,"url":url,"status":"failed"})
            continue
        created.append({"id":job_id,"url":url,"status":"queued"})

    return {
        "batch_id":batch_id,
        "creator_id":creator["id"],
        "creator_name":creator["name"],
        "total":len(created),
        "queued":sum(item["status"]=="queued" for item in created),
        "failed":sum(item["status"]=="failed" for item in created),
        "jobs":created,
    }

@router.get("/batches")
async def list_batches():
    grouped={}
    for job in store.list_jobs():
        config=job.get("config") or {}
        batch_id=config.get("batch_id")
        if not batch_id:
            continue
        batch=grouped.setdefault(batch_id,{
            "batch_id":batch_id,
            "creator_id":config.get("creator_id"),
            "creator_name":config.get("creator_name",""),
            "campaign_id":config.get("campaign_id"),
            "campaign_name":config.get("campaign_name",""),
            "created_at":job.get("created_at"),
            "jobs":[],
        })
        batch["jobs"].append({
            "id":job["id"],
            "url":job.get("url"),
            "status":job.get("status","queued"),
            "clips_created":len(job.get("clips") or []),
            "error":job.get("error"),
        })
    batches=list(grouped.values())
    for batch in batches:
        statuses=[item["status"] for item in batch["jobs"]]
        batch["total"]=len(statuses)
        batch["completed"]=statuses.count("completed")
        batch["failed"]=statuses.count("failed")
        batch["queued"]=statuses.count("queued")
        batch["running"]=sum(status not in {"queued","completed","failed","cancelled"} for status in statuses)
    batches.sort(key=lambda item:str(item.get("created_at") or ""),reverse=True)
    return {"batches":batches}
