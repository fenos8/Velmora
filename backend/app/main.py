import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict
from sqlalchemy import String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./velmora.db")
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


class Product(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    category: str
    price: int
    description: str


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


app = FastAPI(title="Velmora API", version="0.2.0", description="API интернет-магазина Velmora", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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
