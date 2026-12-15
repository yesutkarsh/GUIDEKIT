"""Private immutable artifact storage with an R2 production backend."""

from __future__ import annotations

import asyncio
from pathlib import Path

from app.core.config import settings


class ObjectStorage:
    def __init__(self) -> None:
        self._client = None
        if settings.r2_endpoint_url:
            import boto3

            self._client = boto3.client(
                "s3",
                endpoint_url=settings.r2_endpoint_url,
                aws_access_key_id=settings.r2_access_key_id,
                aws_secret_access_key=settings.r2_secret_access_key,
                region_name="auto",
            )
        self._local_root = Path(settings.local_storage_dir).resolve()

    async def put(self, key: str, data: bytes, *, content_type: str) -> None:
        if self._client:
            await asyncio.to_thread(
                self._client.put_object,
                Bucket=settings.r2_bucket,
                Key=key,
                Body=data,
                ContentType=content_type,
            )
            return
        if settings.environment in {"staging", "production"}:
            raise RuntimeError("Private R2 object storage is required outside development")
        target = self._local_root / key
        target.parent.mkdir(parents=True, exist_ok=True)
        await asyncio.to_thread(target.write_bytes, data)

    async def get(self, key: str) -> bytes:
        if self._client:
            response = await asyncio.to_thread(
                self._client.get_object,
                Bucket=settings.r2_bucket,
                Key=key,
            )
            return await asyncio.to_thread(response["Body"].read)
        if settings.environment in {"staging", "production"}:
            raise RuntimeError("Private R2 object storage is required outside development")
        return await asyncio.to_thread((self._local_root / key).read_bytes)

    async def delete(self, key: str) -> None:
        if self._client:
            await asyncio.to_thread(self._client.delete_object, Bucket=settings.r2_bucket, Key=key)
            return
        target = self._local_root / key
        if target.exists():
            await asyncio.to_thread(target.unlink)


object_storage = ObjectStorage()
