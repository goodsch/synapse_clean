"""
Standalone Neural Processing API
Simple FastAPI server for neural text processing without database dependencies
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.routes.neural import router as neural_router

app = FastAPI(
    title="Neural Processing API",
    description="Lightweight neural text processing API",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include neural routes at root level
app.include_router(neural_router, prefix="")

# Health check
@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "neural_engine": True,
        "pathway_manager": True,
        "knowledge_graph": True,
        "mode": "simplified"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
