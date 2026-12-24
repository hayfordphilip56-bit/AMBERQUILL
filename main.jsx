import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
    ShoppingBag, Search, Heart, Plus, Minus, X
} from "lucide-react";
import "./styles.css";
import productData from "./products.json";
import Checkout from "./checkout.jsx";

// Products live in products.json. Creators add products there (see ADDING-PRODUCTS.md).
// Entries missing a name, price or image are skipped so one mistake can't break the shop.
const products = productData
    .filter(p => p && p.name && p.image && !isNaN(Number(p.price)))
    .map((p, index) => ({
        ...p,
        id: p.id ?? `item-${index}`,
        brand: p.brand || "AMBERQUILL",
        category: p.category || "Other",
        price: Number(p.price)
    }));

// Category buttons are built from the products, so a new category shows up by itself.
const categories = ["All", ...new Set(products.map(p => p.category))];

// Your contact details: change these to your own.
// WhatsApp: country code + number, digits only (e.g. 0241234567 in Ghana -> "233241234567").
const contact = {
    instagram: "amberquill_clothing",
    whatsapp: "233595433177",
    email: "amberquill38@gmail.com"
};

// The bag is remembered in the customer's browser, so it survives a page refresh.
// Saved items are matched against products.json so prices are always current.
function loadSavedCart() {
    try {
        const saved = JSON.parse(localStorage.getItem("amberquill-cart") || "[]");
        return saved
            .map(item => {
                const product = products.find(p => p.id === item.id);
                return product && item.qty > 0 ? { ...product, qty: item.qty } : null;
            })
            .filter(Boolean);
    } catch {
        return [];
    }
}

function App() {
    const [cart, setCart] = useState(loadSavedCart);
    const [checkingOut, setCheckingOut] = useState(false);

    useEffect(() => {
        try {
            localStorage.setItem("amberquill-cart", JSON.stringify(cart.map(({ id, qty }) => ({ id, qty }))));
        } catch {
            // Storage unavailable (e.g. private browsing): the bag just won't be remembered.
        }
    }, [cart]);

    function closeCart() {
        setCartOpen(false);
        setCheckingOut(false);
    }
    const [category, setCategory] = useState("All");
    const [search, setSearch] = useState("");
    const [cartOpen, setCartOpen] = useState(false);
    const [wishlist, setWishlist] = useState([]);

    const filteredProducts = products.filter(product => {
    const categoryMatch =
        category === "All" || product.category === category;
    const searchMatch =
        product.name.toLowerCase().includes(search.toLowerCase());
    return categoryMatch && searchMatch;
    });

    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalPrice = cart.reduce(
    (sum, item) => sum + item.price * item.qty, 0
    );

    function addToCart(product) {
    setCart(current => {
        const existing = current.find(item => item.id === product.id);
        if (existing) {
        return current.map(item =>
            item.id === product.id
            ? { ...item, qty: item.qty + 1 }
            : item
        );
        }
        return [...current, { ...product, qty: 1 }];
    });
    }

    function changeQuantity(id, amount) {
    setCart(current =>
        current.map(item =>
        item.id === id
            ? { ...item, qty: item.qty + amount }
            : item
        ).filter(item => item.qty > 0)
    );
    }

    function toggleWishlist(id) {
    setWishlist(current =>
        current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id]
    );
    }

    return (
    <div>
        <div className="announcement">
        PAY WITH GHANAPAY • ACCRA, GHANA
        </div>

        <header className="header">
        <a href="#" className="logo">AMBERQUILL<span>®</span></a>

        <nav>
            <a href="#home">HOME</a>
            <a href="#shop">SHOP</a>
            <a href="#story">OUR STORY</a>
        </nav>

        <button className="bag-button" onClick={() => setCartOpen(true)}>
            <ShoppingBag size={18} />
            BAG ({totalItems})
        </button>
        </header>

        <section className="hero" id="home">
        <div className="hero-content">
            <p>THE NEW WAY TO EXPRESS YOURSELF</p>
            <h1>STYLE IS<br /><i>PERSONAL.</i></h1>
            <p>Discover independent labels and everyday essentials.</p>
            <a href="#shop" className="hero-button">EXPLORE COLLECTION →</a>
        </div>
        </section>

        <section className="shop" id="shop">
        <p className="eyebrow">CURATED FOR YOUR EVERYDAY</p>
        <h2>THE COLLECTION.</h2>

        <div className="shop-tools">
            <div className="categories">
            {categories.map(item => (
                <button
                key={item}
                className={category === item ? "active" : ""}
                onClick={() => setCategory(item)}
                >
                {item}
                </button>
            ))}
            </div>

            <div className="search">
            <Search size={18} />
            <input
                placeholder="Search clothes..."
                value={search}
                onChange={e => setSearch(e.target.value)}
            />
            </div>
        </div>

        <div className="product-grid">
            {filteredProducts.map(product => (
            <article className="product" key={product.id}>
                <div className="product-image">
                <img src={product.image} alt={product.name} />

                <button
                    className="wishlist"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label="Add to wishlist"
                >
                    <Heart
                    size={20}
                    fill={wishlist.includes(product.id) ? "currentColor" : "none"}
                    />
                </button>

                <button
                    className="add-button"
                    onClick={() => addToCart(product)}
                >
                    ADD TO BAG <Plus size={16} />
                </button>
                </div>

                <p className="brand">{product.brand}</p>
                <div className="product-details">
                <h3>{product.name}</h3>
                <strong>GH₵{product.price.toFixed(2)}</strong>
                </div>
            </article>
            ))}
        </div>

        {filteredProducts.length === 0 && (
            <p className="empty">No products found. Try another search.</p>
        )}
        </section>

        <section className="story" id="story">
        <p className="eyebrow">MORE THAN A LABEL</p>
        <h2>GOOD STYLE.<br /><i>GOOD FINDS.</i></h2>
        <p>
            AMBERQUILL brings our own pieces together with
            independent fashion brands. One destination,
            more ways to find your style.
        </p>
        <a href="#shop">DISCOVER THE COLLECTION →</a>
        </section>

        <footer>
        <h2>AMBERQUILL</h2>
        <p>STYLE IS PERSONAL. FIND YOURS.</p>
        <div className="contact-links">
            <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noopener noreferrer">INSTAGRAM</a>
            <a href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noopener noreferrer">WHATSAPP</a>
            <a href={`mailto:${contact.email}`}>EMAIL US</a>
        </div>
        <p>© 2026 AMBERQUILL • ACCRA, GHANA</p>
        </footer>

        {cartOpen && (
        <div className="overlay" onClick={e => e.target === e.currentTarget && closeCart()}>
            <div className="cart-panel">
            {checkingOut ? (
            <Checkout
                cart={cart}
                subtotal={totalPrice}
                whatsapp={contact.whatsapp}
                onBack={() => setCheckingOut(false)}
                onClose={closeCart}
                onComplete={() => setCart([])}
            />
            ) : (
            <>
            <div className="cart-heading">
                <h2>YOUR BAG ({totalItems})</h2>
                <button onClick={closeCart} aria-label="Close">
                <X />
                </button>
            </div>

            {cart.length === 0 ? (
                <p>Your shopping bag is empty.</p>
            ) : (
                <>
                {cart.map(item => (
                    <div className="cart-item" key={item.id}>
                    <img src={item.image} alt={item.name} />
                    <div>
                        <h3>{item.name}</h3>
                        <p>GH₵{item.price.toFixed(2)}</p>
                        <div className="quantity">
                        <button onClick={() => changeQuantity(item.id, -1)}>
                            <Minus size={14} />
                        </button>
                        {item.qty}
                        <button onClick={() => changeQuantity(item.id, 1)}>
                            <Plus size={14} />
                        </button>
                        </div>
                    </div>
                    </div>
                ))}

                <h3 className="total">
                    TOTAL: GH₵{totalPrice.toFixed(2)}
                </h3>

                <button
                    className="checkout"
                    onClick={() => setCheckingOut(true)}
                >
                    PROCEED TO CHECKOUT
                </button>
                </>
            )}
            </>
            )}
            </div>
        </div>
        )}
    </div>
    );
}

createRoot(document.getElementById("root")).render(
    <React.StrictMode>
    <App />
    </React.StrictMode>
);