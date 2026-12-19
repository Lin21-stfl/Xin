"""白名单请求体。客户端传入的等级、状态、学生编号等越权字段不会参与提交。"""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class Login(BaseModel):
    account: str = Field(max_length=80)
    password: str = Field(max_length=512)


class Register(Login):
    invitation: str = Field(max_length=512)


class Code(BaseModel):
    invite_code: str = Field(pattern="^[a-zA-Z0-9]{8}$")


class Join(Code):
    name: str = Field(min_length=1, max_length=32)
    client_id: UUID


class Feedback(BaseModel):
    level: Literal["通过", "提醒", "需修改"]
    group: str = Field(max_length=40)
    text: str = Field(max_length=500)
    line: int | None = None


class Submit(BaseModel):
    token: str = Field(max_length=120)
    client_id: UUID
    assignment_id: int = Field(ge=0, le=2**63 - 1)
    html_content: str = Field(min_length=1)
    assets: list[str] = Field(default_factory=list, max_length=20)
    check_result: list[Feedback] = Field(default_factory=list, max_length=150)
    checker_version: str = Field(default="1.0", max_length=32)


class Room(BaseModel):
    name: str = Field(min_length=1, max_length=60)


class Task(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    description: str = Field(min_length=1, max_length=4000)
    due_at: datetime | None = None
    is_active: bool = True

    @field_validator("title", "description")
    @classmethod
    def clean(cls, v):
        if not v.strip():
            raise ValueError("任务标题和要求不能为空")
        return v.strip()


class Review(BaseModel):
    grade: str = ""
    comment: str = Field(default="", max_length=2000)
    return_reason: str = Field(default="", max_length=2000)
    submit_count: int | None = None
