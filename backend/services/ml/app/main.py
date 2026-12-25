from fastapi import FastAPI

from app.api.v1.router import api_router
from app.core.observability import install_observability


app = FastAPI(title="CreatorIQ ML Service", version="v1")
install_observability(app, service_name="ml")
app.include_router(api_router)
