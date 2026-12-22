import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Check, ChevronDown, Heart, Menu, Minus, Plus, Search, ShoppingBag, SlidersHorizontal, X } from 'lucide-react';

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  oldPrice?: number;
  description: string;
  image: string;
  tag?: string;
  tone: string;
};

const fallbackProducts: Product[] = [
  { id: 1, name: 'Керамическая ваза Forma', category: 'Для дома', price: 3490, oldPrice: 4290, description: 'Фактурная керамика и спокойный силуэт. Подходит для сухоцветов и как самостоятельный объект.', image: 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=85', tag: 'Бестселлер', tone: 'sand' },
  { id: 2, name: 'Сумка Everyday', category: 'Аксессуары', price: 5890, description: 'Вместительная сумка на каждый день из плотного текстиля с лаконичной фурнитурой.', image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=85', tag: 'Новинка', tone: 'clay' },
  { id: 3, name: 'Настольная лампа Arc', category: 'Для дома', price: 7290, description: 'Мягкий направленный свет и выразительная геометрия для уютного вечера.', image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85', tone: 'olive' },
  { id: 4, name: 'Кофейная пара Sora', category: 'Посуда', price: 2190, description: 'Две чашки ручной работы с приятной матовой глазурью.', image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=85', tone: 'cream' },
  { id: 5, name: 'Плед Sunday', category: 'Для дома', price: 4690, description: 'Мягкий фактурный плед для неспешных выходных и прохладных вечеров.', image: 'https://images.unsplash.com/photo-1600369671236-e74521d4b6ad?auto=format&fit=crop&w=900&q=85', tone: 'sand' },
  { id: 6, name: 'Рюкзак City', category: 'Аксессуары', price: 6490, description: 'Функциональный городской рюкзак с продуманными отделениями.', image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85', tone: 'clay' },
  { id: 7, name: 'Поднос Terra', category: 'Посуда', price: 2790, description: 'Универсальный поднос с натуральной текстурой для сервировки и хранения.', image: 'https://images.unsplash.com/photo-1603199506016-b9a594b593c0?auto=format&fit=crop&w=900&q=85', tone: 'olive' },
  { id: 8, name: 'Блокнот Notes', category: 'Канцелярия', price: 990, description: 'Минималистичный блокнот для идей, планов и заметок.', image: 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=900&q=85', tone: 'cream' },
];

const categories = ['Все товары', 'Для дома', 'Аксессуары', 'Посуда', 'Канцелярия'];
const money = (value: number) => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';

function readStoredCart(): Record<number, number> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('velmora_cart') || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([id, quantity]) =>
      /^\d+$/.test(id) && Number.isInteger(quantity) && Number(quantity) >= 1 && Number(quantity) <= 20
    ).map(([id, quantity]) => [Number(id), quantity as number]));
  } catch {
    return {};
  }
}

function readStoredFavorites(): number[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('velmora_favorites') || '[]');
    return Array.isArray(value) ? value.filter((id): id is number => Number.isInteger(id) && id > 0) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  const [apiStatus, setApiStatus] = useState<'loading' | 'connected' | 'fallback'>('loading');
  const [category, setCategory] = useState('Все товары');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('popular');
  const [cart, setCart] = useState<Record<number, number>>(readStoredCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [favorites, setFavorites] = useState<number[]>(readStoredFavorites);
  const [selected, setSelected] = useState<Product | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('velmora_token') || '');
  const [accountName, setAccountName] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [adminOrders, setAdminOrders] = useState<Array<{id:number;total:number;status:string;created_at:number;items:Array<{product_name:string;quantity:number}>}>>([]);
  const [newProductName, setNewProductName] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('Для дома');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductDescription, setNewProductDescription] = useState('');
  const [editingProductId, setEditingProductId] = useState('1');
  const [editingName, setEditingName] = useState(fallbackProducts[0].name);
  const [editingCategory, setEditingCategory] = useState(fallbackProducts[0].category);
  const [editingPrice, setEditingPrice] = useState(String(fallbackProducts[0].price));
  const [editingDescription, setEditingDescription] = useState(fallbackProducts[0].description);
  const [accountMessage, setAccountMessage] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [orders, setOrders] = useState<Array<{id:number;total:number;status:string;created_at:number;items:Array<{product_name:string;quantity:number}>}>>([]);
  const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  const expireSession = () => {
    localStorage.removeItem('velmora_token');
    setAuthToken('');
    setAccountName('');
    setAccountEmail('');
    setOrders([]);
    setAdminOrders([]);
    setAccountMessage('Сессия истекла. Войдите в аккаунт повторно.');
  };

  useEffect(() => {
    localStorage.setItem('velmora_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('velmora_favorites', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    if (!authToken) return;
    let active = true;
    fetch(`${apiBase}/api/auth/me`, { headers: { Authorization: `Bearer ${authToken}` } })
      .then((response) => {
        if (response.status === 401) throw new Error('AUTH_EXPIRED');
        if (!response.ok) throw new Error('PROFILE_UNAVAILABLE');
        return response.json();
      })
      .then((user: {name:string;email:string}) => {
        if (!active) return;
        setAccountName(user.name);
        setAccountEmail(user.email);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof Error && error.message === 'AUTH_EXPIRED') {
          expireSession();
        } else {
          setAccountMessage('Не удалось проверить сессию. Проверьте соединение и повторите попытку.');
        }
      });
    return () => { active = false; };
  }, [authToken, apiBase]);

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAccountMessage('');
    try {
      const response = await fetch(`${apiBase}/api/auth/${authMode === 'register' ? 'register' : 'login'}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authMode === 'register'
          ? { name: authName, email: authEmail, password: authPassword }
          : { email: authEmail, password: authPassword }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || 'Не удалось войти');
      localStorage.setItem('velmora_token', result.access_token);
      setAuthToken(result.access_token);
      setAccountName(result.user.name);
      setAccountEmail(result.user.email);
      setAccountMessage('Вы вошли в аккаунт.');
      setAuthPassword('');
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Ошибка соединения с API');
    } finally {
      setAuthBusy(false);
    }
  };

  const loadOrders = async () => {
    if (!authToken) return;
    try {
      const response = await fetch(`${apiBase}/api/orders`, { headers: { Authorization: `Bearer ${authToken}` } });
      if (response.status === 401) { expireSession(); return; }
      if (!response.ok) throw new Error('Не удалось загрузить заказы');
      setOrders(await response.json());
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Ошибка загрузки');
    }
  };

  const isAdmin = (import.meta.env.VITE_ADMIN_EMAILS || '').split(',').map((email: string) => email.trim().toLowerCase()).includes(accountEmail.toLowerCase());

  const loadAdminOrders = async () => {
    if (!authToken || !isAdmin || adminBusy) return;
    setAdminBusy(true);
    try {
      const response = await fetch(`${apiBase}/api/admin/orders`, { headers: { Authorization: `Bearer ${authToken}` } });
      if (response.status === 401) { expireSession(); return; }
      if (!response.ok) throw new Error('Не удалось загрузить заказы');
      setAdminOrders(await response.json());
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Ошибка загрузки панели');
    } finally {
      setAdminBusy(false);
    }
  };

  const createAdminProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (adminBusy) return;
    setAdminBusy(true);
    try {
      const response = await fetch(`${apiBase}/api/admin/products`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ name: newProductName, category: newProductCategory, price: Number(newProductPrice), description: newProductDescription }),
      });
      if (response.status === 401) { expireSession(); return; }
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || 'Не удалось создать товар');
      setNewProductName(''); setNewProductPrice(''); setNewProductDescription('');
      setAccountMessage('Товар добавлен в каталог.');
      const catalog = await fetch(`${apiBase}/api/products`);
      if (catalog.ok) {
        const items = await catalog.json();
        setProducts(items.map((item: {id:number;name:string;category:string;price:number;description:string}) => {
          const fallback = fallbackProducts.find((product) => product.id === item.id);
          return { ...fallback, ...item, image: fallback?.image || fallbackProducts[0].image, tone: fallback?.tone || 'sand' } as Product;
        }));
      }
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Ошибка создания товара');
    } finally {
      setAdminBusy(false);
    }
  };

  const updateAdminProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (adminBusy || !editingProductId) return;
    setAdminBusy(true);
    try {
      const response = await fetch(`${apiBase}/api/admin/products/${editingProductId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ name: editingName, category: editingCategory, price: Number(editingPrice), description: editingDescription }),
      });
      if (response.status === 401) { expireSession(); return; }
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || 'Не удалось обновить товар');
      setProducts((current) => current.map((product) => product.id === result.id ? { ...product, ...result } : product));
      setAccountMessage('Изменения товара сохранены.');
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Ошибка обновления товара');
    } finally {
      setAdminBusy(false);
    }
  };

  const deleteAdminProduct = async () => {
    if (adminBusy || !editingProductId || !window.confirm('Удалить выбранный товар из каталога?')) return;
    setAdminBusy(true);
    try {
      const response = await fetch(`${apiBase}/api/admin/products/${editingProductId}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${authToken}` },
      });
      if (response.status === 401) { expireSession(); return; }
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.detail || 'Не удалось удалить товар');
      }
      const deletedId = Number(editingProductId);
      const remaining = products.filter((product) => product.id !== deletedId);
      setProducts(remaining);
      setCart((current) => {
        const updated = { ...current };
        delete updated[deletedId];
        return updated;
      });
      setFavorites((current) => current.filter((id) => id !== deletedId));
      setSelected((current) => current?.id === deletedId ? null : current);
      if (remaining.length > 0) {
        const nextProduct = remaining[0];
        setEditingProductId(String(nextProduct.id));
        setEditingName(nextProduct.name);
        setEditingCategory(nextProduct.category);
        setEditingPrice(String(nextProduct.price));
        setEditingDescription(nextProduct.description);
      } else {
        setEditingProductId('');
        setEditingName('');
        setEditingCategory('Для дома');
        setEditingPrice('');
        setEditingDescription('');
      }
      setAccountMessage('Товар удалён из каталога.');
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Ошибка удаления товара');
    } finally {
      setAdminBusy(false);
    }
  };

  const checkout = async () => {
    if (checkoutBusy || cartCount === 0) return;
    if (!authToken) {
      setCartOpen(false);
      setAccountOpen(true);
      setAccountMessage('Войдите или зарегистрируйтесь, чтобы оформить демонстрационный заказ.');
      return;
    }
    setCheckoutBusy(true);
    try {
      const response = await fetch(`${apiBase}/api/orders`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ items: Object.entries(cart).filter(([, quantity]) => quantity > 0).map(([product_id, quantity]) => ({ product_id: Number(product_id), quantity })) }),
      });
      if (response.status === 401) { expireSession(); return; }
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || 'Не удалось оформить заказ');
      setCart({});
      setCartOpen(false);
      setAccountOpen(true);
      setAccountMessage(`Заказ №${result.id} сохранён. Это демонстрационный заказ без оплаты.`);
      await loadOrders();
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Ошибка оформления заказа');
    } finally {
      setCheckoutBusy(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
    fetch(`${baseUrl}/api/products`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('API unavailable');
        return response.json();
      })
      .then((items: Array<{ id: number; name: string; category: string; price: number; description: string }>) => {
        if (!Array.isArray(items)) throw new Error('Invalid API response');
        const mapped = items.map((item) => {
          const fallback = fallbackProducts.find((product) => product.id === item.id);
          return { ...fallback, ...item, image: fallback?.image || fallbackProducts[0].image, tone: fallback?.tone || 'sand' } as Product;
        });
        setProducts(mapped);
        setApiStatus('connected');
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') return;
        setApiStatus('fallback');
      });
    return () => controller.abort();
  }, []);

  const visible = useMemo(() => {
    const filtered = products.filter((p) => (category === 'Все товары' || p.category === category) && (p.name + ' ' + p.category).toLowerCase().includes(query.toLowerCase()));
    if (sort === 'cheap') return [...filtered].sort((a, b) => a.price - b.price);
    if (sort === 'expensive') return [...filtered].sort((a, b) => b.price - a.price);
    return filtered;
  }, [products, category, query, sort]);

  const cartCount = Object.values(cart).reduce((sum, count) => sum + count, 0);
  const cartTotal = products.reduce((sum, p) => sum + p.price * (cart[p.id] || 0), 0);
  const add = (id: number) => setCart((current) => ({ ...current, [id]: Math.min(20, (current[id] || 0) + 1) }));
  const change = (id: number, delta: number) => setCart((current) => {
    const next = { ...current, [id]: Math.min(20, Math.max(0, (current[id] || 0) + delta)) };
    if (!next[id]) delete next[id];
    return next;
  });

  return (
    <div className="site-shell">
      <div className="announcement">Новая коллекция уже здесь <span>·</span> Доставка от 5 000 ₽ бесплатно</div>
      <header className="header">
        <button className="icon-button mobile-only" aria-label="Открыть меню" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={21} /></button>
        <a className="wordmark" href="#top">velmora<span>.</span></a>
        <nav className={mobileMenu ? 'nav nav-open' : 'nav'}>
          <a href="#catalog" onClick={() => setMobileMenu(false)}>Каталог</a>
          <a href="#story" onClick={() => setMobileMenu(false)}>О бренде</a>
          <a href="#footer" onClick={() => setMobileMenu(false)}>Контакты</a>
        </nav>
        <div className="header-actions">
          <label className="search-box"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти что-то..." aria-label="Поиск товаров" /></label>
          <button className="icon-button" aria-label="Личный кабинет" onClick={() => { setAccountOpen(true); setAccountMessage(''); if (authToken) { void loadOrders(); if (isAdmin) void loadAdminOrders(); } }}><span className="account-label">{authToken ? 'Профиль' : 'Войти'}</span></button>
          <button className="icon-button bag-button" aria-label="Корзина" onClick={() => setCartOpen(true)}><ShoppingBag size={20} /><span className="cart-count">{cartCount}</span></button>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> ВЕЩИ, КОТОРЫЕ ОСТАЮТСЯ</div>
            <h1>Меньше,<br /><em>но лучше.</em></h1>
            <p>Подбираем предметы для повседневной жизни, в которых сочетаются простота, качество и характер.</p>
            <a className="primary-button" href="#catalog">Открыть каталог <ArrowRight size={17} /></a>
            <div className="hero-note"><span>01 / 03</span><span className="note-line" /> Коллекция повседневности</div>
          </div>
          <div className="hero-visual">
            <img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1500&q=90" alt="Спокойный современный интерьер с предметами декора" />
            <div className="hero-stamp"><span>CURATED</span><strong>for living</strong><span>EST. 2026</span></div>
            <div className="hero-caption">Пространство для своего ритма</div>
          </div>
        </section>

        <section className="intro-strip" id="story">
          <span>ПОДХОД VELMORA</span>
          <p>Мы верим, что хорошие вещи не требуют лишних слов. Только продуманный дизайн, честные материалы и место в вашей жизни.</p>
          <a href="#catalog">Подробнее о нас <ArrowRight size={15} /></a>
        </section>

        <section className="catalog-section" id="catalog">
          <div className="section-heading">
            <div><div className="eyebrow">НАША ПОДБОРКА</div><h2>Выбрано с <em>вниманием.</em></h2></div>
            <span className="product-total">{visible.length.toString().padStart(2, '0')} ПРЕДМЕТА</span>
          </div>
          <div className="catalog-toolbar">
            <span className="api-status" aria-live="polite">{apiStatus === 'connected' ? 'Каталог синхронизирован' : apiStatus === 'loading' ? 'Загружаем каталог…' : 'Демо-каталог · API недоступен'}</span>
            <div className="category-list">{categories.map((item) => <button key={item} className={category === item ? 'category active' : 'category'} onClick={() => setCategory(item)}>{item}</button>)}</div>
            <label className="sort-control"><SlidersHorizontal size={15} /><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Сортировка"><option value="popular">По популярности</option><option value="cheap">Сначала дешевле</option><option value="expensive">Сначала дороже</option></select><ChevronDown size={14} /></label>
          </div>
          <div className="product-grid">
            {visible.map((product) => <article className="product-card" key={product.id}>
              <div className={'product-image ' + product.tone} onClick={() => setSelected(product)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSelected(product)}>
                <img src={product.image} alt={product.name} loading="lazy" />
                {product.tag && <span className="product-tag">{product.tag}</span>}
                <button className={favorites.includes(product.id) ? 'favorite-button is-favorite' : 'favorite-button'} aria-label={favorites.includes(product.id) ? "Убрать из избранного" : "Добавить в избранное"} onClick={(e) => { e.stopPropagation(); setFavorites((current) => current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id]); }}><Heart size={17} fill={favorites.includes(product.id) ? 'currentColor' : 'none'} /></button>
                <span className="quick-view">Быстрый просмотр <ArrowRight size={14} /></span>
              </div>
              <div className="product-info"><div><span className="product-category">{product.category}</span><h3>{product.name}</h3></div><div className="price-block"><strong>{money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</div></div>
              <button className="add-button" onClick={() => add(product.id)}>{cart[product.id] ? <><Check size={15} /> В корзине · {cart[product.id]}</> : <><Plus size={15} /> Добавить в корзину</>}</button>
            </article>)}
          </div>
          {visible.length === 0 && <div className="empty-state">Ничего не найдено. Попробуйте изменить запрос.</div>}
        </section>

        <section className="manifesto">
          <div className="manifesto-image"><img src="https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=85" alt="Детали уютного интерьера" /></div>
          <div className="manifesto-copy"><div className="eyebrow">НЕ ПРОСТО ПОКУПКИ</div><h2>Хороший выбор<br />чувствуется <em>долго.</em></h2><p>Оставляем только то, что действительно хочется использовать каждый день. Без случайных деталей и лишнего шума.</p><a href="#catalog" className="text-link">Найти своё <ArrowRight size={16} /></a></div>
        </section>
      </main>

      <footer id="footer"><a className="wordmark" href="#top">velmora<span>.</span></a><p>Вещи со смыслом. Пространство для жизни.</p><span>© 2026 VELMORA</span></footer>

      {cartOpen && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setCartOpen(false)}><aside className="cart-drawer"><div className="drawer-heading"><div><span className="eyebrow">ВАШ ВЫБОР</span><h2>Корзина <span>({cartCount})</span></h2></div><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Закрыть"><X /></button></div>
        {cartCount === 0 ? <div className="cart-empty"><ShoppingBag size={35} /><p>Пока здесь пусто</p><button className="text-link" onClick={() => setCartOpen(false)}>Перейти к покупкам <ArrowRight size={15} /></button></div> : <><div className="cart-items">{products.filter((p) => cart[p.id]).map((p) => <div className="cart-item" key={p.id}><img src={p.image} alt="" /><div className="cart-item-info"><strong>{p.name}</strong><span>{money(p.price)}</span><div className="quantity"><button onClick={() => change(p.id, -1)} aria-label="Уменьшить"><Minus size={13} /></button><span>{cart[p.id]}</span><button onClick={() => change(p.id, 1)} aria-label="Увеличить"><Plus size={13} /></button></div></div><strong>{money(p.price * cart[p.id])}</strong></div>)}</div><div className="cart-summary"><div><span>Итого</span><strong>{money(cartTotal)}</strong></div><button className="primary-button checkout-button" onClick={() => void checkout()} disabled={checkoutBusy || cartCount === 0}>Перейти к оформлению <ArrowRight size={16} /></button><small>Оплата не подключена — это демонстрационный проект.</small></div></>}
      </aside></div>}

      {accountOpen && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setAccountOpen(false)}><section className="account-panel">
        <div className="drawer-heading"><div><span className="eyebrow">VELMORA ACCOUNT</span><h2>{authToken ? `Здравствуйте, ${accountName || 'покупатель'}` : 'Личный кабинет'}</h2></div><button className="icon-button" onClick={() => setAccountOpen(false)} aria-label="Закрыть"><X /></button></div>
        {accountMessage && <p className="account-message" role="status">{accountMessage}</p>}
        {!authToken ? <><div className="auth-tabs"><button className={authMode === 'login' ? 'active' : ''} onClick={() => setAuthMode('login')}>Вход</button><button className={authMode === 'register' ? 'active' : ''} onClick={() => setAuthMode('register')}>Регистрация</button></div>
          <form className="auth-form" onSubmit={(event) => void submitAuth(event)}>
            {authMode === 'register' && <label>Ваше имя<input required minLength={2} maxLength={80} value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder="Имя" /></label>}
            <label>Email<input required type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="name@example.com" /></label>
            <label>Пароль<input required minLength={8} type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Не менее 8 символов" /></label>
            <button className="primary-button" type="submit" disabled={authBusy}>{authBusy ? 'Подождите…' : authMode === 'register' ? 'Создать аккаунт' : 'Войти'} <ArrowRight size={16} /></button>
          </form>
        </> : <><div className="account-actions"><button className="text-link" onClick={() => void loadOrders()}>Обновить историю заказов <ArrowRight size={15} /></button><button className="text-link" onClick={() => { localStorage.removeItem('velmora_token'); setAuthToken(''); setAccountName(''); setAccountEmail(''); setOrders([]); setAdminOrders([]); setAccountMessage('Вы вышли из аккаунта.'); }}>Выйти</button></div>
          {isAdmin && <section className="admin-section"><div className="admin-heading"><span className="eyebrow">УПРАВЛЕНИЕ МАГАЗИНОМ</span><h3>Панель администратора</h3></div>
            <form className="admin-product-form" onSubmit={(event) => void createAdminProduct(event)}>
              <strong>Добавить товар</strong>
              <input required minLength={2} maxLength={160} value={newProductName} onChange={(e) => setNewProductName(e.target.value)} placeholder="Название товара" />
              <select value={newProductCategory} onChange={(e) => setNewProductCategory(e.target.value)}><option>Для дома</option><option>Аксессуары</option><option>Посуда</option><option>Канцелярия</option></select>
              <input required type="number" min="1" max="10000000" value={newProductPrice} onChange={(e) => setNewProductPrice(e.target.value)} placeholder="Цена, ₽" />
              <textarea value={newProductDescription} onChange={(e) => setNewProductDescription(e.target.value)} placeholder="Описание" rows={2} />
              <button className="primary-button" type="submit" disabled={adminBusy}>{adminBusy ? "Сохраняем…" : "Добавить товар"} <Plus size={15} /></button>
            </form>
            <form className="admin-product-form" onSubmit={(event) => void updateAdminProduct(event)}>
              <strong>Редактировать товар</strong>
              <select value={editingProductId} disabled={adminBusy || products.length === 0} onChange={(e) => {
                const id = e.target.value;
                const product = products.find((item) => String(item.id) === id);
                setEditingProductId(id);
                if (product) { setEditingName(product.name); setEditingCategory(product.category); setEditingPrice(String(product.price)); setEditingDescription(product.description); }
              }}>{products.length === 0 && <option value="">Нет товаров для редактирования</option>}{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select>
              <input required minLength={2} maxLength={160} value={editingName} onChange={(e) => setEditingName(e.target.value)} placeholder="Название" />
              <select value={editingCategory} onChange={(e) => setEditingCategory(e.target.value)}><option>Для дома</option><option>Аксессуары</option><option>Посуда</option><option>Канцелярия</option></select>
              <input required type="number" min="1" max="10000000" value={editingPrice} onChange={(e) => setEditingPrice(e.target.value)} placeholder="Цена, ₽" />
              <textarea value={editingDescription} onChange={(e) => setEditingDescription(e.target.value)} placeholder="Описание" rows={2} />
              <div className="admin-form-actions"><button className="primary-button" type="submit" disabled={adminBusy || !editingProductId}>{adminBusy ? "Сохраняем…" : "Сохранить изменения"} <Check size={15} /></button><button className="admin-delete-button" type="button" disabled={adminBusy || !editingProductId} onClick={() => void deleteAdminProduct()}>{adminBusy ? "Подождите…" : "Удалить товар"}</button></div>
            </form>
            <div className="admin-heading"><h3>Все заказы</h3><button className="text-link" disabled={adminBusy} onClick={() => void loadAdminOrders()}>{adminBusy ? "Загрузка…" : "Обновить"}</button></div>
            {adminOrders.length ? adminOrders.map((order) => <article className="order-card" key={order.id}><div><strong>Заказ №{order.id}</strong><strong>{money(order.total)}</strong></div><p>{order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(' · ')}</p></article>) : <p className="orders-empty">Нажмите «Обновить», чтобы загрузить все заказы.</p>}
          </section>}
          <h3 className="orders-title">История заказов</h3>
          {orders.length ? <div className="orders-list">{orders.map((order) => <article className="order-card" key={order.id}><div><strong>Заказ №{order.id}</strong><span>{new Date(order.created_at * 1000).toLocaleDateString('ru-RU')}</span></div><strong>{money(order.total)}</strong><p>{order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(' · ')}</p><small>Статус: {order.status === 'created' ? 'Создан' : order.status}</small></article>)}</div> : <p className="orders-empty">Заказов пока нет.</p>}
        </>}
        <p className="account-note">Демонстрационный аккаунт. Реальная оплата и отправка заказов не выполняются.</p>
      </section></div>}

      {selected && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}><div className="product-modal"><button className="icon-button modal-close" onClick={() => setSelected(null)} aria-label="Закрыть"><X /></button><img src={selected.image} alt={selected.name} /><div className="modal-copy"><span className="product-category">{selected.category}</span><h2>{selected.name}</h2><strong>{money(selected.price)}</strong><p>{selected.description}</p><button className="primary-button" onClick={() => { add(selected.id); setSelected(null); setCartOpen(true); }}>Добавить в корзину <ArrowRight size={16} /></button></div></div></div>}
    </div>
  );
}
