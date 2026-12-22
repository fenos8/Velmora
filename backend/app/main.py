import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import ForeignKey, String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./velmora.db")
SECRET_KEY = os.getenv("SECRET_KEY", "local-development-key-change-before-deploying")
TOKEN_TTL_SECONDS = 60 * 60 * 24
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class ProductRecord(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    price: Mapped[int] = mapped_column(nullable=False)
    description: Mapped[str] = mapped_column(String(1000), default="", nullable=False)


class UserRecord(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    created_at: Mapped[int] = mapped_column(nullable=False, default=lambda: int(time.time()))
    orders: Mapped[list["OrderRecord"]] = relationship(back_populates="user")


class OrderRecord(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    total: Mapped[int] = mapped_column(nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="created", nullable=False)
    created_at: Mapped[int] = mapped_column(nullable=False, default=lambda: int(time.time()))
    user: Mapped[UserRecord] = relationship(back_populates="orders")
    items: Mapped[list["OrderItemRecord"]] = relationship(back_populates="order", cascade="all, delete-orphan")


class OrderItemRecord(Base):
    __tablename__ = "order_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True, nullable=False)
    product_id: Mapped[int] = mapped_column(nullable=False)
    product_name: Mapped[str] = mapped_column(String(160), nullable=False)
    unit_price: Mapped[int] = mapped_column(nullable=False)
    quantity: Mapped[int] = mapped_column(nullable=False)
    order: Mapped[OrderRecord] = relationship(back_populates="items")


class Product(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    category: str
    price: int
    description: str


class RegisterInput(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=8, max_length=128)


class LoginInput(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=8, max_length=128)


class UserOutput(BaseModel):
    id: int
    name: str
    email: str


class AuthOutput(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOutput


class OrderLineInput(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(ge=1, le=20)


class OrderInput(BaseModel):
    items: list[OrderLineInput] = Field(min_length=1, max_length=30)

    @model_validator(mode="after")
    def reject_duplicate_products(self) -> "OrderInput":
        product_ids = [item.product_id for item in self.items]
        if len(product_ids) != len(set(product_ids)):
            raise ValueError("Каждый товар должен быть указан в заказе только один раз")
        return self


class ProductCreateInput(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    category: str = Field(min_length=2, max_length=80)
    price: int = Field(ge=1, le=10_000_000)
    description: str = Field(default="", max_length=1000)


class ProductUpdateInput(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    category: str | None = Field(default=None, min_length=2, max_length=80)
    price: int | None = Field(default=None, ge=1, le=10_000_000)
    description: str | None = Field(default=None, max_length=1000)


class OrderItemOutput(BaseModel):
    product_id: int
    product_name: str
    unit_price: int
    quantity: int


class OrderOutput(BaseModel):
    id: int
    total: int
    status: str
    created_at: int
    items: list[OrderItemOutput]


SEED_PRODUCTS = [
    {"id": 1, "name": "Керамическая ваза Forma", "category": "Для дома", "price": 3490, "description": "Фактурная керамика и спокойный силуэт."},
    {"id": 2, "name": "Сумка Everyday", "category": "Аксессуары", "price": 5890, "description": "Вместительная сумка на каждый день."},
    {"id": 3, "name": "Настольная лампа Arc", "category": "Для дома", "price": 7290, "description": "Мягкий направленный свет и выразительная геометрия."},
    {"id": 4, "name": "Кофейная пара Sora", "category": "Посуда", "price": 2190, "description": "Две чашки с матовой глазурью."},
]


def initialize_database() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        if session.scalar(select(ProductRecord.id).limit(1)) is None:
            session.add_all(ProductRecord(**item) for item in SEED_PRODUCTS)
            session.commit()


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database()
    yield


app = FastAPI(title="Velmora API", version="0.3.0", description="API интернет-магазина Velmora", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 310_000)
    return f"{base64.urlsafe_b64encode(salt).decode()}:{base64.urlsafe_b64encode(digest).decode()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_text, digest_text = stored.split(":", 1)
        salt = base64.urlsafe_b64decode(salt_text)
        expected = base64.urlsafe_b64decode(digest_text)
    except (ValueError, TypeError):
        return False
    actual = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 310_000)
    return hmac.compare_digest(actual, expected)


def create_token(user_id: int) -> str:
    payload = base64.urlsafe_b64encode(json.dumps({"sub": user_id, "exp": int(time.time()) + TOKEN_TTL_SECONDS}).encode()).decode().rstrip("=")
    signature = hmac.new(SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}.{signature}"


def get_current_user(authorization: str | None = Header(default=None)) -> UserRecord:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Требуется авторизация")
    token = authorization.removeprefix("Bearer ")
    try:
        payload, signature = token.rsplit(".", 1)
        expected = hmac.new(SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, expected):
            raise ValueError("invalid signature")
        data = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
        if int(data["exp"]) <= int(time.time()):
            raise ValueError("expired")
        user_id = int(data["sub"])
    except (ValueError, KeyError, TypeError, json.JSONDecodeError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Недействительный или просроченный токен")
    with SessionLocal() as session:
        user = session.get(UserRecord, user_id)
        if user is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Пользователь не найден")
        session.expunge(user)
        return user


def require_admin(user: UserRecord = Depends(get_current_user)) -> UserRecord:
    allowed = {item.strip().lower() for item in os.getenv("ADMIN_EMAILS", "").split(",") if item.strip()}
    if user.email.lower() not in allowed:
        raise HTTPException(status_code=403, detail="Недостаточно прав")
    return user


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "velmora-api"}


@app.get("/api/products", response_model=list[Product])
def list_products(
    category: str | None = Query(default=None, min_length=1, max_length=80),
    search: str | None = Query(default=None, min_length=1, max_length=120),
    sort: str = Query(default="popular", pattern="^(popular|cheap|expensive)$"),
) -> list[Product]:
    statement = select(ProductRecord)
    if category and category != "Все товары":
        statement = statement.where(ProductRecord.category == category)
    if search:
        statement = statement.where(ProductRecord.name.ilike(f"%{search}%"))
    if sort == "cheap":
        statement = statement.order_by(ProductRecord.price.asc())
    elif sort == "expensive":
        statement = statement.order_by(ProductRecord.price.desc())
    else:
        statement = statement.order_by(ProductRecord.id.asc())
    with SessionLocal() as session:
        return [Product.model_validate(item) for item in session.scalars(statement).all()]


@app.get("/api/products/{product_id}", response_model=Product)
def get_product(product_id: int) -> Product:
    with SessionLocal() as session:
        item = session.get(ProductRecord, product_id)
        if item is None:
            raise HTTPException(status_code=404, detail="Товар не найден")
        return Product.model_validate(item)


@app.post("/api/auth/register", response_model=AuthOutput, status_code=201)
def register(data: RegisterInput) -> AuthOutput:
    email = data.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(status_code=422, detail="Укажите корректный email")
    with SessionLocal() as session:
        if session.scalar(select(UserRecord.id).where(UserRecord.email == email)) is not None:
            raise HTTPException(status_code=409, detail="Этот email уже зарегистрирован")
        name = data.name.strip()
        if len(name) < 2:
            raise HTTPException(status_code=422, detail="Имя должно содержать минимум 2 символа")
        user = UserRecord(email=email, name=name, password_hash=hash_password(data.password))
        session.add(user)
        session.commit()
        session.refresh(user)
        return AuthOutput(access_token=create_token(user.id), user=UserOutput(id=user.id, name=user.name, email=user.email))


@app.post("/api/auth/login", response_model=AuthOutput)
def login(data: LoginInput) -> AuthOutput:
    with SessionLocal() as session:
        user = session.scalar(select(UserRecord).where(UserRecord.email == data.email.strip().lower()))
        if user is None or not verify_password(data.password, user.password_hash):
            raise HTTPException(status_code=401, detail="Неверный email или пароль")
        return AuthOutput(access_token=create_token(user.id), user=UserOutput(id=user.id, name=user.name, email=user.email))


@app.get("/api/auth/me", response_model=UserOutput)
def me(user: UserRecord = Depends(get_current_user)) -> UserOutput:
    return UserOutput(id=user.id, name=user.name, email=user.email)



@app.post("/api/admin/products", response_model=Product, status_code=201)
def admin_create_product(data: ProductCreateInput, _: UserRecord = Depends(require_admin)) -> Product:
    with SessionLocal() as session:
        product = ProductRecord(**data.model_dump())
        session.add(product)
        session.commit()
        session.refresh(product)
        return Product.model_validate(product)


@app.patch("/api/admin/products/{product_id}", response_model=Product)
def admin_update_product(product_id: int, data: ProductUpdateInput, _: UserRecord = Depends(require_admin)) -> Product:
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Нет изменений")
    with SessionLocal() as session:
        product = session.get(ProductRecord, product_id)
        if product is None:
            raise HTTPException(status_code=404, detail="Товар не найден")
        for field, value in changes.items():
            setattr(product, field, value)
        session.commit()
        session.refresh(product)
        return Product.model_validate(product)


@app.delete("/api/admin/products/{product_id}", status_code=204)
def admin_delete_product(product_id: int, _: UserRecord = Depends(require_admin)) -> None:
    with SessionLocal() as session:
        product = session.get(ProductRecord, product_id)
        if product is None:
            raise HTTPException(status_code=404, detail="Товар не найден")
        session.delete(product)
        session.commit()


@app.get("/api/admin/orders", response_model=list[OrderOutput])
def admin_list_orders(_: UserRecord = Depends(require_admin)) -> list[OrderOutput]:
    with SessionLocal() as session:
        orders = session.scalars(select(OrderRecord).order_by(OrderRecord.id.desc())).all()
        return [OrderOutput(id=o.id, total=o.total, status=o.status, created_at=o.created_at,
                            items=[OrderItemOutput(product_id=x.product_id, product_name=x.product_name, unit_price=x.unit_price, quantity=x.quantity) for x in o.items])
                for o in orders]

@app.post("/api/orders", response_model=OrderOutput, status_code=201)
def create_order(data: OrderInput, user: UserRecord = Depends(get_current_user)) -> OrderOutput:
    with SessionLocal() as session:
        lines: list[OrderItemRecord] = []
        total = 0
        for requested in data.items:
            product = session.get(ProductRecord, requested.product_id)
            if product is None:
                raise HTTPException(status_code=404, detail=f"Товар {requested.product_id} не найден")
            total += product.price * requested.quantity
            lines.append(OrderItemRecord(product_id=product.id, product_name=product.name, unit_price=product.price, quantity=requested.quantity))
        order = OrderRecord(user_id=user.id, total=total, items=lines)
        session.add(order)
        session.commit()
        session.refresh(order)
        return OrderOutput(id=order.id, total=order.total, status=order.status, created_at=order.created_at,
                           items=[OrderItemOutput(product_id=x.product_id, product_name=x.product_name, unit_price=x.unit_price, quantity=x.quantity) for x in order.items])


@app.get("/api/orders", response_model=list[OrderOutput])
def list_orders(user: UserRecord = Depends(get_current_user)) -> list[OrderOutput]:
    with SessionLocal() as session:
        orders = session.scalars(select(OrderRecord).where(OrderRecord.user_id == user.id).order_by(OrderRecord.id.desc())).all()
        return [OrderOutput(id=o.id, total=o.total, status=o.status, created_at=o.created_at,
                            items=[OrderItemOutput(product_id=x.product_id, product_name=x.product_name, unit_price=x.unit_price, quantity=x.quantity) for x in o.items])
                for o in orders]
