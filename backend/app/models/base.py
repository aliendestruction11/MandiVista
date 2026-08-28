"""Mongo document base. ObjectId is never leaked as a BSON type — always coerced to str."""

from datetime import datetime, timezone
from typing import Annotated, Any, Optional, TypeVar

from bson import ObjectId
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field


def _coerce_object_id(value: Any) -> Any:
    if isinstance(value, ObjectId):
        return str(value)
    return value


PyObjectId = Annotated[str, BeforeValidator(_coerce_object_id)]

T = TypeVar("T", bound="BaseDocument")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class BaseDocument(BaseModel):
    model_config = ConfigDict(populate_by_name=True, arbitrary_types_allowed=True)

    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)

    def to_mongo(self, exclude_none_id: bool = True) -> dict[str, Any]:
        data = self.model_dump(by_alias=True, exclude_none=False)
        if exclude_none_id and data.get("_id") is None:
            data.pop("_id", None)
        elif data.get("_id") is not None:
            data["_id"] = ObjectId(data["_id"])
        return data

    @classmethod
    def from_mongo(cls: type[T], doc: Optional[dict[str, Any]]) -> Optional[T]:
        if not doc:
            return None
        return cls.model_validate(doc)
