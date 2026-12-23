from datetime import date
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)
    role: str = Field(pattern="^(farmer|buyer)$")
    phone: str | None = Field(default=None, max_length=30)
    preferred_language: str = Field(default="kn", pattern="^(en|kn)$")


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class FarmIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    district: str = Field(min_length=1, max_length=120)
    taluk: str | None = None
    village: str | None = None
    area_acres: float = Field(gt=0)
    soil_type: str | None = None
    irrigation_type: str | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class ProductIn(BaseModel):
    farm_id: int
    name: str = Field(min_length=1, max_length=160)
    category: str = Field(min_length=1, max_length=100)
    location: str = Field(min_length=1, max_length=200)
    quantity: float = Field(gt=0)
    unit: str = Field(default="kg", max_length=24)
    price_per_unit: float = Field(gt=0)
    harvest_date: date | None = None
    quality: str | None = None
    description: str | None = None
    production_method: str = Field(default="conventional", pattern="^(conventional|organic)$")


class OrderLineIn(BaseModel):
    product_id: int
    quantity: float = Field(gt=0)


class OrderIn(BaseModel):
    fulfillment: str = Field(default="pickup", pattern="^(pickup|delivery)$")
    items: list[OrderLineIn] = Field(min_length=1, max_length=30)


class FarmOut(FarmIn):
    id: int
    model_config = ConfigDict(from_attributes=True)


class ProductOut(BaseModel):
    id: int
    farmer_id: int
    farm_id: int
    name: str
    category: str
    location: str
    quantity: float
    unit: str
    price_per_unit: float
    harvest_date: date | None
    quality: str | None
    description: str | None
    production_method: str
    status: str
    image_url: str | None = None
    farmer_name: str | None = None
    farmer_verified: bool = False
    avg_rating: float | None = None
    review_count: int = 0
    model_config = ConfigDict(from_attributes=True)
