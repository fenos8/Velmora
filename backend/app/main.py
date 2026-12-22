from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="Velmora API", version="0.1.0", description="API интернет-магазина Velmora")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Product(BaseModel):
    id: int
    name: str
    category: str
    price: int
    description: str


PRODUCTS = [
    Product(id=1, name="Керамическая ваза Forma", category="Для дома", price=3490, description="Фактурная керамика и спокойный силуэт."),
    Product(id=2, name="Сумка Everyday", category="Аксессуары", price=5890, description="Вместительная сумка на каждый день."),
    Product(id=3, name="Настольная лампа Arc", category="Для дома", price=7290, description="Мягкий направленный свет и выразительная геометрия."),
    Product(id=4, name="Кофейная пара Sora", category="Посуда", price=2190, description="Две чашки с матовой глазурью."),
]


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "velmora-api"}


@app.get("/api/products", response_model=list[Product])
def list_products() -> list[Product]:
    return PRODUCTS
