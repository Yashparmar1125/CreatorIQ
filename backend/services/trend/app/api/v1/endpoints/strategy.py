import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.schemas import TOOL_SPECS, ApprovalDecisionRequest
from app.core.db import get_db
from app.core.deps import UserContext, get_user_context
from app.core.observability import get_request_id
from app.services.strategy_service import StrategyService

router = APIRouter()
strategy_service = StrategyService()


class CreateSessionRequest(BaseModel):
    title: str = "New Strategy Chat"


class ChatMessageRequest(BaseModel):
    prompt: str
    session_id: str | None = None
    active_connectors: list[str] | None = None
    trend_context: dict[str, Any] | None = None
    require_approval: bool = False


@router.get("/strategy/sessions")
async def list_sessions(
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    sessions = await strategy_service.list_sessions(db, user.user_id)
    return {"data": sessions, "meta": {"request_id": get_request_id()}}


@router.post("/strategy/sessions")
async def create_session(
    payload: CreateSessionRequest,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    session = await strategy_service.create_session(db, user.user_id, title=payload.title)
    return {"data": session, "meta": {"request_id": get_request_id()}}


@router.get("/strategy/sessions/{session_id}")
async def get_session_messages(
    session_id: str,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        s_id = uuid.UUID(session_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid session ID")

    messages = await strategy_service.get_session_messages(db, user.user_id, s_id)
    return {"data": messages, "meta": {"request_id": get_request_id()}}


@router.delete("/strategy/sessions/{session_id}")
async def delete_session(
    session_id: str,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        s_id = uuid.UUID(session_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid session ID")

    success = await strategy_service.delete_session(db, user.user_id, s_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    return {"data": {"deleted": True, "session_id": session_id}, "meta": {"request_id": get_request_id()}}


@router.post("/strategy/chat/stream")
async def chat_stream(
    payload: ChatMessageRequest,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
):
    if not payload.prompt.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Prompt cannot be empty")

    s_id = None
    if payload.session_id:
        try:
            s_id = uuid.UUID(payload.session_id)
        except ValueError:
            pass

    stream = await strategy_service.chat_stream(
        db,
        user_id=user.user_id,
        session_id=s_id,
        prompt=payload.prompt.strip(),
        active_connectors=payload.active_connectors,
        trend_context=payload.trend_context,
        require_approval=payload.require_approval,
    )

    return StreamingResponse(
        stream,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@router.post("/strategy/chat/approve")
async def approve_chat_action(
    payload: ApprovalDecisionRequest,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
):
    """Resume a LangGraph HITL checkpoint paused at `interrupt()` for a workspace write action."""
    try:
        s_id = uuid.UUID(payload.session_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid session ID")

    stream = await strategy_service.approve_action_stream(
        db,
        user_id=user.user_id,
        session_id=s_id,
        approved=payload.approved,
        edited_arguments=payload.edited_arguments,
        note=payload.note,
    )
    return StreamingResponse(
        stream,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@router.get("/strategy/sessions/{session_id}/pending-approval")
async def get_pending_approval(
    session_id: str,
    user: UserContext = Depends(get_user_context),
) -> dict[str, Any]:
    """Check whether a chat session is currently paused awaiting Human-in-the-Loop approval."""
    pending = await strategy_service.copilot.runtime.get_pending_interrupt(session_id)
    return {
        "data": {"has_pending_approval": pending is not None, "approval": pending},
        "meta": {"request_id": get_request_id()},
    }


@router.get("/strategy/mcp/tools")
async def list_registered_agent_tools(
    user: UserContext = Depends(get_user_context),
) -> dict[str, Any]:
    """Inspect all Pydantic-typed tools, specialist assignments, and HITL write flags."""
    tools = [
        {
            "name": spec.name,
            "description": spec.description,
            "specialist": spec.specialist,
            "connector": spec.connector,
            "requires_hitl_approval": spec.is_side_effect,
            "parameters": spec.to_openai_tool()["function"]["parameters"],
        }
        for spec in TOOL_SPECS.values()
    ]
    return {"data": {"count": len(tools), "tools": tools}, "meta": {"request_id": get_request_id()}}


@router.post("/strategy/chat")
@router.post("/strategy/generate")
async def chat(
    payload: ChatMessageRequest,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    if not payload.prompt.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Prompt cannot be empty")

    s_id = None
    if payload.session_id:
        try:
            s_id = uuid.UUID(payload.session_id)
        except ValueError:
            pass

    result = await strategy_service.chat(
        db,
        user_id=user.user_id,
        session_id=s_id,
        prompt=payload.prompt.strip(),
    )
    return {"data": result, "meta": {"request_id": get_request_id()}}


@router.get("/strategy/memory")
async def get_memories(
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    mems = await strategy_service.copilot.memory_repo.get_user_memories(db, user.user_id)
    return {"data": mems, "meta": {"request_id": get_request_id()}}


@router.delete("/strategy/memory/{memory_id}")
async def delete_memory(
    memory_id: str,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        m_id = uuid.UUID(memory_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid memory ID")
    success = await strategy_service.copilot.semantic_memory.delete_memory(db, user.user_id, m_id)
    await db.commit()
    return {"data": {"deleted": success, "memory_id": memory_id}, "meta": {"request_id": get_request_id()}}
