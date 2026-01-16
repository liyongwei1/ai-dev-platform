from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import create_engine, Column, Integer, String, DateTime, Text, ForeignKey, Boolean, func
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session, relationship
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
from pydantic import BaseModel
from typing import List, Optional
import os
import bcrypt
import docx
from io import BytesIO
import json

# 数据库配置
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://ai:ai@postgres:5432/aidev"
)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# 密码加密
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto", bcrypt__ident="2b")

# JWT 配置
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# OAuth2 配置
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/login")

# FastAPI 应用
app = FastAPI(title="AI Dev Platform API")

# CORS 配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://frontend:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 数据库模型
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    email = Column(String(100))
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    owner = relationship("User")
    members = relationship("ProjectMember", back_populates="project")
    documents = relationship("RequirementDocument", back_populates="project")


class ProjectMember(Base):
    __tablename__ = "project_members"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    role = Column(String(50), default="member")  # owner, member
    created_at = Column(DateTime, default=func.now())

    project = relationship("Project", back_populates="members")
    user = relationship("User")


class RequirementDocument(Base):
    __tablename__ = "requirement_documents"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    title = Column(String(200), nullable=False)
    original_filename = Column(String(255))
    content = Column(Text)  # 解析后的结构化内容（JSON格式）
    parsed_content = Column(Text)  # 大模型解析后的格式化内容
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    project = relationship("Project", back_populates="documents")
    creator = relationship("User")
    history = relationship("DocumentHistory", back_populates="document", cascade="all, delete-orphan")


class DocumentHistory(Base):
    __tablename__ = "document_history"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("requirement_documents.id"), nullable=False)
    action = Column(String(50), nullable=False)  # created, updated, deleted
    old_content = Column(Text)
    new_content = Column(Text)
    changed_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=func.now())

    document = relationship("RequirementDocument", back_populates="history")
    changer = relationship("User")


class AISuggestion(Base):
    __tablename__ = "ai_suggestions"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("requirement_documents.id"), nullable=False)
    suggestion = Column(Text, nullable=False)
    section = Column(String(200))  # 建议针对的文档部分
    created_at = Column(DateTime, default=func.now())

    document = relationship("RequirementDocument")


# Pydantic 模型
class UserLogin(BaseModel):
    username: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str


class UserResponse(BaseModel):
    id: int
    username: str
    email: str | None

    class Config:
        from_attributes = True


class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None


class ProjectResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    owner_id: int
    created_at: datetime

    class Config:
        from_attributes = True


class DocumentCreate(BaseModel):
    project_id: int
    title: str


class DocumentResponse(BaseModel):
    id: int
    project_id: int
    title: str
    original_filename: Optional[str]
    content: Optional[str]
    parsed_content: Optional[str]
    created_by: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentHistoryResponse(BaseModel):
    id: int
    document_id: int
    action: str
    old_content: Optional[str]
    new_content: Optional[str]
    changed_by: int
    created_at: datetime

    class Config:
        from_attributes = True


class AISuggestionResponse(BaseModel):
    id: int
    document_id: int
    suggestion: str
    section: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


# 工具函数
def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        # 确保密码是字符串类型
        if not isinstance(plain_password, str):
            plain_password = str(plain_password)
        # 使用 bcrypt 直接验证，避免 passlib 的初始化问题
        password_bytes = plain_password.encode('utf-8')
        hash_bytes = hashed_password.encode('utf-8')
        return bcrypt.checkpw(password_bytes, hash_bytes)
    except (ValueError, Exception) as e:
        # 如果直接使用 bcrypt 失败，回退到 passlib
        try:
            return pwd_context.verify(plain_password, hashed_password)
        except Exception:
            return False


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict, expires_delta: timedelta | None = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def authenticate_user(db: Session, username: str, password: str):
    user = db.query(User).filter(User.username == username).first()
    if not user:
        return False
    if not verify_password(password, user.password_hash):
        return False
    return user


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    user = db.query(User).filter(User.username == username).first()
    if user is None:
        raise credentials_exception
    return user


# API 路由
@app.post("/api/login", response_model=Token)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}


@app.get("/api/me", response_model=UserResponse)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user


@app.get("/api/health")
async def health_check():
    return {"status": "ok"}


# 工具函数：解析Word文档
def parse_word_document(file_content: bytes) -> str:
    """解析Word文档内容"""
    try:
        doc = docx.Document(BytesIO(file_content))
        text_content = []
        for paragraph in doc.paragraphs:
            if paragraph.text.strip():
                text_content.append(paragraph.text)
        return "\n".join(text_content)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"文档解析失败: {str(e)}")


# 工具函数：调用AI模型解析文档（模拟，实际应调用真实的AI API）
async def parse_document_with_ai(content: str) -> dict:
    """使用AI解析文档内容，返回结构化数据"""
    # 这里模拟AI解析，实际应该调用真实的大模型API
    # 例如：OpenAI, Claude, 文心一言等
    
    # 模拟返回的结构化格式
    parsed_data = {
        "version": "1.0",
        "title": "",
        "summary": "",
        "sections": [
            {
                "title": "项目概述",
                "content": "",
                "requirements": []
            }
        ],
        "stakeholders": [],
        "timeline": "",
        "status": "draft"
    }
    
    # 简单提取：这里应该使用真实的AI模型
    lines = content.split("\n")
    parsed_data["summary"] = lines[0] if lines else ""
    
    # TODO: 集成真实的大模型API
    # 例如使用OpenAI:
    # response = openai.ChatCompletion.create(...)
    
    return parsed_data


# 工具函数：生成AI建议（模拟）
async def generate_ai_suggestions(document_id: int, content: str) -> List[str]:
    """生成AI建议"""
    # 这里模拟AI建议，实际应该调用真实的大模型API
    suggestions = [
        "建议添加更详细的功能描述",
        "建议明确技术实现方案",
        "建议补充风险评估内容"
    ]
    
    # TODO: 集成真实的大模型API
    return suggestions


# 工具函数：检查用户是否有项目权限
def check_project_access(db: Session, user_id: int, project_id: int) -> bool:
    """检查用户是否有项目访问权限"""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        return False
    # 检查是否是项目所有者
    if project.owner_id == user_id:
        return True
    # 检查是否是项目成员
    member = db.query(ProjectMember).filter(
        ProjectMember.project_id == project_id,
        ProjectMember.user_id == user_id
    ).first()
    return member is not None


# 项目相关API
@app.post("/api/projects", response_model=ProjectResponse)
async def create_project(
    project: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """创建项目"""
    db_project = Project(
        name=project.name,
        description=project.description,
        owner_id=current_user.id
    )
    db.add(db_project)
    db.commit()
    db.refresh(db_project)
    
    # 自动添加创建者为项目成员
    member = ProjectMember(project_id=db_project.id, user_id=current_user.id, role="owner")
    db.add(member)
    db.commit()
    
    return db_project


@app.get("/api/projects", response_model=List[ProjectResponse])
async def get_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """获取用户参与的所有项目"""
    # 获取用户是owner的项目
    owned_projects = db.query(Project).filter(Project.owner_id == current_user.id).all()
    
    # 获取用户是成员的项目
    member_projects = db.query(Project).join(ProjectMember).filter(
        ProjectMember.user_id == current_user.id
    ).all()
    
    # 合并并去重
    project_ids = set()
    all_projects = []
    for p in owned_projects + member_projects:
        if p.id not in project_ids:
            project_ids.add(p.id)
            all_projects.append(p)
    
    return all_projects


# 需求文档相关API
@app.post("/api/documents/upload")
async def upload_document(
    file: UploadFile = File(...),
    project_id: int = Form(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """上传需求文档"""
    if not file.filename.endswith(('.doc', '.docx')):
        raise HTTPException(status_code=400, detail="只支持 .doc 或 .docx 格式")
    
    if not project_id:
        raise HTTPException(status_code=400, detail="请指定项目ID")
    
    # 检查项目权限
    if not check_project_access(db, current_user.id, project_id):
        raise HTTPException(status_code=403, detail="无权访问此项目")
    
    # 读取文件内容
    file_content = await file.read()
    
    # 解析文档
    text_content = parse_word_document(file_content)
    
    # 使用AI解析文档
    parsed_data = await parse_document_with_ai(text_content)
    
    # 创建文档记录
    db_document = RequirementDocument(
        project_id=project_id,
        title=file.filename.rsplit('.', 1)[0],
        original_filename=file.filename,
        content=text_content,
        parsed_content=json.dumps(parsed_data, ensure_ascii=False),
        created_by=current_user.id
    )
    db.add(db_document)
    db.commit()
    db.refresh(db_document)
    
    # 创建历史记录
    history = DocumentHistory(
        document_id=db_document.id,
        action="created",
        new_content=text_content,
        changed_by=current_user.id
    )
    db.add(history)
    db.commit()
    
    return {"id": db_document.id, "message": "文档上传成功"}


@app.get("/api/documents", response_model=List[DocumentResponse])
async def get_documents(
    project_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """获取需求文档列表"""
    query = db.query(RequirementDocument)
    
    if project_id:
        # 检查项目权限
        if not check_project_access(db, current_user.id, project_id):
            raise HTTPException(status_code=403, detail="无权访问此项目")
        query = query.filter(RequirementDocument.project_id == project_id)
    else:
        # 获取用户有权限的所有项目的文档
        # 获取用户参与的项目ID列表
        owned_project_ids = db.query(Project.id).filter(Project.owner_id == current_user.id).subquery()
        member_project_ids = db.query(ProjectMember.project_id).filter(
            ProjectMember.user_id == current_user.id
        ).subquery()
        
        query = query.filter(
            (RequirementDocument.project_id.in_(owned_project_ids)) |
            (RequirementDocument.project_id.in_(member_project_ids))
        )
    
    documents = query.order_by(RequirementDocument.created_at.desc()).all()
    return documents


@app.get("/api/documents/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """获取文档详情"""
    document = db.query(RequirementDocument).filter(RequirementDocument.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="文档不存在")
    
    # 检查项目权限
    if not check_project_access(db, current_user.id, document.project_id):
        raise HTTPException(status_code=403, detail="无权访问此文档")
    
    return document


@app.get("/api/documents/{document_id}/history", response_model=List[DocumentHistoryResponse])
async def get_document_history(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """获取文档历史记录"""
    document = db.query(RequirementDocument).filter(RequirementDocument.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="文档不存在")
    
    # 检查项目权限
    if not check_project_access(db, current_user.id, document.project_id):
        raise HTTPException(status_code=403, detail="无权访问此文档")
    
    history = db.query(DocumentHistory).filter(
        DocumentHistory.document_id == document_id
    ).order_by(DocumentHistory.created_at.desc()).all()
    
    return history


@app.post("/api/documents/{document_id}/suggestions")
async def generate_suggestions(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """生成AI建议"""
    document = db.query(RequirementDocument).filter(RequirementDocument.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="文档不存在")
    
    # 检查项目权限
    if not check_project_access(db, current_user.id, document.project_id):
        raise HTTPException(status_code=403, detail="无权访问此文档")
    
    # 生成建议
    suggestions = await generate_ai_suggestions(document_id, document.content or "")
    
    # 保存建议到数据库
    ai_suggestions = []
    for suggestion in suggestions:
        db_suggestion = AISuggestion(
            document_id=document_id,
            suggestion=suggestion,
            section=None
        )
        db.add(db_suggestion)
        ai_suggestions.append(db_suggestion)
    
    db.commit()
    
    return [{"id": s.id, "suggestion": s.suggestion, "section": s.section, "created_at": s.created_at} for s in ai_suggestions]


@app.get("/api/documents/{document_id}/suggestions", response_model=List[AISuggestionResponse])
async def get_document_suggestions(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """获取文档的AI建议"""
    document = db.query(RequirementDocument).filter(RequirementDocument.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="文档不存在")
    
    # 检查项目权限
    if not check_project_access(db, current_user.id, document.project_id):
        raise HTTPException(status_code=403, detail="无权访问此文档")
    
    suggestions = db.query(AISuggestion).filter(
        AISuggestion.document_id == document_id
    ).order_by(AISuggestion.created_at.desc()).all()
    
    return suggestions


# 初始化数据库表
@app.on_event("startup")
async def startup_event():
    Base.metadata.create_all(bind=engine)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
