from fastapi import APIRouter
from app.routes.farmer import router as farmer_router
from app.routes.ai import router as ai_router
from app.routes.marketplace import router as marketplace_router
from app.routes.admin import router as admin_router
from app.routes.apmc import router as apmc_router

router = APIRouter(prefix="/api")
router.include_router(farmer_router)
router.include_router(ai_router)
router.include_router(marketplace_router)
router.include_router(admin_router)
router.include_router(apmc_router)
