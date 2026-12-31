import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
    ShoppingBag, Search, Heart, Plus, Minus, X, Menu, MessageCircle, Clock, Folder, FolderOpen, ChevronDown, Instagram, Mail, UserRound, ShoppingCart, Truck
} from "lucide-react";
import "./styles.css";
import productData from "./products.json";
import Checkout from "./checkout.jsx";
import ProductPage, { money, priceLabel } from "./productPage.jsx";
import CategoryIsland from "./categoryIsland.jsx";
import UpdatePrompt from "./updatePrompt.jsx";
import ConnectionStatus from "./connection.jsx";
import HumanCheck from "./humanCheck.jsx";
import { AppRatingBadge, RatePrompt } from "./appRating.jsx";
import NotifyInvite from "./notifyInvite.jsx";

/* global __BUILD_ID__ */
// Save a copy of the shop on the device so the app keeps working on weak or no internet.
if ("serviceWorker" in navigator && typeof __BUILD_ID__ !== "undefined" && __BUILD_ID__ !== "dev") {
    window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));

    // Once the shop has loaded and the phone is idle, quietly save every product photo and the
    // extra screens, so browsing other categories is instant and works without internet.
    // Skipped on data-saver or very slow (2G) connections, to save the customer's data.
    const net = navigator.connection;
    const saveData = net && (net.saveData || /2g/.test(net.effectiveType || ""));
    if (!saveData) {
        navigator.serviceWorker.ready.then(reg => {
            const idle = window.requestIdleCallback || (cb => setTimeout(cb, 3000));
            idle(() => {
                reg.active?.postMessage({ type: "warm-images", urls: cardUrls(catalogue) });
                import("./help.jsx");
                import("./feedback.jsx");
            }, { timeout: 8000 });
        });
    }
}
// Visitor stats: counts page views and visitors in the Vercel dashboard (Project → Analytics).
import { Analytics } from "@vercel/analytics/react";
import { photo as pic, cardUrls } from "./images.js";
import SearchPage from "./search.jsx";
import { useAccount, SignInPanel } from "./auth.jsx";
import AccountPage from "./accountPage.jsx";
import BackToTop from "./backToTop.jsx";
import { track, trackVisit } from "./track.js";
import { t, plural, LangRoot, LanguagePicker } from "./i18n.jsx";
import { NotificationSwitch } from "./notify.jsx";
import CategoryHero, { categoryVideo } from "./genderHero.jsx";
import OrdersPanel, { loadOrders, saveOrders } from "./orders.jsx";
import { reportOrder, reportSent, reportPaid } from "./orderSync.js";
import { startOutbox } from "./orderOutbox.js";
import { useLiveOrders } from "./orderLive.js";
import { useStock, unitsFor, LOW_STOCK, DEFAULT_SIZES } from "./stock.js";
import HistoryPanel, { loadHistory, saveHistory, addToHistory } from "./history.jsx";
import { useTheme, ThemeToggle } from "./theme.jsx";
import { FilterButton, FilterPanel, ActiveFilters, matchesFilters, activeCount, emptyFilters } from "./filters.jsx";

// Screens most visitors never open are downloaded only when needed, so the shop opens faster.
// If the site was updated while this page was open, the old screen files are gone: refresh once to get the new ones.
function lazyScreen(load) {
    return lazy(() => load().catch(err => {
        if (sessionStorage.getItem("amberquill-chunk-reload")) throw err;
        sessionStorage.setItem("amberquill-chunk-reload", "1");
        location.reload();
        return new Promise(() => {});
    }));
}
const HelpPanel = lazyScreen(() => import("./help.jsx"));
const FeedbackPanel = lazyScreen(() => import("./feedback.jsx"));
const AdminDashboard = lazyScreen(() => import("./admin.jsx"));
const PrivacyPage = lazyScreen(() => import("./privacy.jsx"));

setTimeout(() => sessionStorage.removeItem("amberquill-chunk-reload"), 10000);

// Loads the owner dashboard only at /owner (the AQ Owner app). /#admin moves there.
function AdminGate() {
    const [isAdmin] = useState(() => location.pathname === "/owner");
    useEffect(() => {
        const onHash = () => { if (location.hash === "#admin") location.replace("/owner"); };
        window.addEventListener("hashchange", onHash);
        return () => window.removeEventListener("hashchange", onHash);
    }, []);
    return isAdmin ? <Suspense fallback={null}><AdminDashboard /></Suspense> : null;
}

// Products live in products.json. Creators add products there (see ADDING-PRODUCTS.md).
// Entries missing a name or image are skipped so one mistake can't break the shop.
// A price of 0 (or no price) shows "Price coming soon" and can't be ordered.
const catalogue = productData
    .filter(p => p && p.name && p.image)
    .map((p, index) => {
        const price = Number(p.price) || 0;
        return {
            ...p,
            id: p.id ?? `item-${index}`,
            brand: p.brand || "AMBERQUILL",
            category: p.category || "Other",
            // Who it's for: "Men", "Women" or "Unisex" (no gender = Unisex, shown under both Men and Women).
            gender: ({ men: "Men", man: "Men", women: "Women", woman: "Women" })[String(p.gender || "").trim().toLowerCase()] || "Unisex",
            price,
            description: p.description || "",
            images: [p.image, ...(Array.isArray(p.images) ? p.images : [])].filter(Boolean),
            sizes: Array.isArray(p.sizes) ? p.sizes : DEFAULT_SIZES,
            colors: Array.isArray(p.colors) ? p.colors.map(c => String(c).trim()).filter(Boolean) : [],
            soldOutSizes: Array.isArray(p.soldOutSizes) ? p.soldOutSizes : [],
            soldOut: Boolean(p.soldOut),
            comingSoon: price <= 0
        };
    });

const canBuy = product => product && !product.soldOut && !product.comingSoon;

// Category buttons are built from the products, so a new category shows up by itself.
// Listed categories come first in this order; any new one is added after them.
const CATEGORY_ORDER = ["Tops", "Hoodies", "Joggers"];
const categories = [
    "All",
    ...[...new Set(catalogue.map(p => p.category))].sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a), ib = CATEGORY_ORDER.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
];

const inCategory = (product, cat) => cat === "All" || product.category === cat;

// Category pages that get "All / Men / Women" chips. Men shows men's and unisex pieces; Women shows women's and unisex.
const GENDER_PAGES = ["Tops"];
const GENDERS = ["Men", "Women"];
const forGender = (product, gender) => !gender || product.gender === gender || product.gender === "Unisex";

// Your contact details.
// WhatsApp: country code + number, digits only (e.g. 0241234567 in Ghana -> "233241234567").
const contact = {
    instagram: "amberquill_clothing",
    whatsapp: "233595433177",
    email: "amberquill38@gmail.com"
};

const lineKey = (id, size) => `${id}__${size || "one"}`;

// The cart is remembered in the customer's browser, so it survives a page refresh.
// Saved items are matched against products.json so prices and availability are always current.
function loadSavedCart() {
    try {
        const saved = JSON.parse(localStorage.getItem("amberquill-cart") || "[]");
        return saved
            .map(item => {
                const product = catalogue.find(p => p.id === item.id);
                if (!canBuy(product) || !(item.qty > 0)) return null;
                if (item.size && product.soldOutSizes.includes(item.size)) return null;
                return { ...product, size: item.size || null, qty: item.qty, key: lineKey(product.id, item.size) };
            })
            .filter(Boolean);
    } catch {
        return [];
    }
}

// Hearted (saved) items are remembered in the customer's browser too.
function loadSavedWishlist() {
    try {
        const saved = JSON.parse(localStorage.getItem("amberquill-saved") || "[]");
        return Array.isArray(saved) ? saved.filter(id => catalogue.some(p => p.id === id)) : [];
    } catch {
        return [];
    }
}

// Recently viewed products (newest first), remembered in the customer's browser.
const RECENT_MAX = 10;
function loadRecent() {
    try {
        const saved = JSON.parse(localStorage.getItem("amberquill-recent") || "[]");
        return Array.isArray(saved) ? saved.filter(id => catalogue.some(p => p.id === id)).slice(0, RECENT_MAX) : [];
    } catch {
        return [];
    }
}

// Product pages have their own link (e.g. amberquill.vercel.app/#product-3), so they can be shared.
function productFromHash() {
    const match = window.location.hash.match(/^#product-(.+)$/);
    if (!match) return null;
    return catalogue.find(p => String(p.id) === decodeURIComponent(match[1])) || null;
}

// Each category has its own page and link, e.g. amberquill.vercel.app/#tops or /#joggers.
const categorySlug = name => name.toLowerCase().replace(/\s+/g, "-");
function pageFromHash() {
    const slug = window.location.hash.slice(1);
    return categories.find(c => c !== "All" && categorySlug(c) === slug) || null;
}

function App() {
    // The products with their live stock (units left, out of stock).
    const { products, refresh: refreshStock } = useStock(catalogue);
    const [cart, setCart] = useState(loadSavedCart);
    const [checkingOut, setCheckingOut] = useState(false);
    // null = the home page; otherwise the category page being shown (e.g. "Tops").
    const [page, setPage] = useState(pageFromHash);
    const category = page || "All";
    // On the Tops page, an optional Men / Women narrowing.
    const [gender, setGender] = useState(null);
    useEffect(() => { setGender(null); }, [page]);
    const [search, setSearch] = useState("");
    const [searchOpen, setSearchOpen] = useState(() => window.location.hash === "#search");
    const searchOpenedInApp = useRef(false);
    const [filters, setFilters] = useState(emptyFilters);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);
    const [wishlist, setWishlist] = useState(loadSavedWishlist);
    const [recent, setRecent] = useState(loadRecent);
    const [history, setHistory] = useState(loadHistory);
    const [orders, setOrders] = useState(loadOrders);
    const [ordersOpen, setOrdersOpen] = useState(false);
    // Customer accounts: anyone can browse, but placing an order needs an account (once accounts are switched on).
    const account = useAccount();
    const [signIn, setSignIn] = useState(null); // null, or { reason, then } while the sign-in sheet is open
    // The account page (#account) opens on top of whatever page you're on, like search.
    const [accountPage, setAccountPage] = useState(() => window.location.hash === "#account");
    const accountOpenedInApp = useRef(false);
    // The privacy policy (#privacy) opens on top too.
    const [privacyPage, setPrivacyPage] = useState(() => window.location.hash === "#privacy");
    const privacyOpenedInApp = useRef(false);
    const [savedOpen, setSavedOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [storyOpen, setStoryOpen] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);
    const [justOrdered, setJustOrdered] = useState(false); // invites the customer to switch notifications on
    const [shareNote, setShareNote] = useState("");
    const [theme, toggleTheme] = useTheme();
    const [recentOpen, setRecentOpen] = useState(false);
    const [feedbackOpen, setFeedbackOpen] = useState(false);
    const [startRating, setStartRating] = useState(0);
    const [contactOpen, setContactOpen] = useState(false);
    // Chrome / Edge / Android offer a one-tap install; keep it for the Help panel's button.
    const [installPrompt, setInstallPrompt] = useState(null);
    const [openProduct, setOpenProduct] = useState(productFromHash);
    const openedInApp = useRef(false);

    // The search bar and the header search button open the search page (#search), so the phone's back button closes it.
    function goToSearch() {
        setMenuOpen(false);
        searchOpenedInApp.current = true;
        setSearch(""); // a fresh tap starts empty; coming back from a product keeps the words
        window.location.hash = "search";
    }

    const closeSearch = useCallback(() => {
        if (searchOpenedInApp.current) {
            searchOpenedInApp.current = false;
            window.history.back();
        } else {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
            setSearchOpen(false);
        }
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem("amberquill-cart", JSON.stringify(cart.map(({ id, size, qty }) => ({ id, size, qty }))));
        } catch {
            // Storage unavailable (e.g. private browsing): the cart just won't be remembered.
        }
    }, [cart]);

    useEffect(() => {
        try {
            localStorage.setItem("amberquill-saved", JSON.stringify(wishlist));
        } catch {
            // Storage unavailable: saved items just won't be remembered.
        }
    }, [wishlist]);

    // Count the visit for the owner dashboard (once per tab).
    useEffect(() => { trackVisit(); }, []);

    // Opening a category page counts for the dashboard.
    useEffect(() => { if (page) track("category", { page }); }, [page]);

    // Opening a product adds it to the front of "Recently viewed".
    useEffect(() => {
        if (!openProduct) return;
        track("view", { product: openProduct.id, productName: openProduct.name });
        setRecent(current => [openProduct.id, ...current.filter(id => id !== openProduct.id)].slice(0, RECENT_MAX));
        setHistory(h => addToHistory(h, { type: "product", id: openProduct.id }));
    }, [openProduct]);

    // Browsing history: also remember the Tops / Joggers pages visited (searches are added by the search page).
    useEffect(() => {
        if (page) setHistory(h => addToHistory(h, { type: "page", page }));
    }, [page]);

    useEffect(() => { saveHistory(history); }, [history]);
    useEffect(() => { saveOrders(orders); }, [orders]);
    // Payment confirmations and delivery steps from the shop show up by themselves, on any screen.
    useLiveOrders(orders, setOrders);
    // Orders that couldn't reach the shop are sent again until they arrive.
    useEffect(() => startOutbox(), []);

    useEffect(() => {
        try {
            localStorage.setItem("amberquill-recent", JSON.stringify(recent));
        } catch {
            // Storage unavailable: recently viewed just won't be remembered.
        }
    }, [recent]);

    useEffect(() => {
        const onHash = () => {
            // The search page opens on top of whatever page you're on.
            const onSearch = window.location.hash === "#search";
            setSearchOpen(onSearch);
            if (onSearch) { setOpenProduct(null); return; }
            const onAccount = window.location.hash === "#account";
            setAccountPage(onAccount);
            if (onAccount) { setOpenProduct(null); return; }
            const onPrivacy = window.location.hash === "#privacy";
            setPrivacyPage(onPrivacy);
            if (onPrivacy) { setOpenProduct(null); return; }
            const product = productFromHash();
            if (!product) openedInApp.current = false;
            setOpenProduct(product);
            // A product opens on top of whatever page you're on; any other link picks the page.
            if (!product) setPage(pageFromHash());
        };
        window.addEventListener("hashchange", onHash);
        return () => window.removeEventListener("hashchange", onHash);
    }, []);

    // Changing page: start at the top of a category page, or go to the section a home link points at.
    const firstPage = useRef(true);
    useEffect(() => {
        if (firstPage.current) { firstPage.current = false; return; }
        const target = !page && document.getElementById(window.location.hash.slice(1));
        if (target) target.scrollIntoView({ behavior: "smooth" });
        else window.scrollTo({ top: 0, behavior: "instant" });
    }, [page]);

    // Fade elements marked "reveal" in as they scroll into view.
    useEffect(() => {
        const items = document.querySelectorAll(".reveal:not(.visible)");
        if (!("IntersectionObserver" in window)) {
            items.forEach(el => el.classList.add("visible"));
            return;
        }
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
        items.forEach(el => observer.observe(el));
        return () => observer.disconnect();
    }, [page]);

    // Stop the page behind scrolling while a panel is open.
    useEffect(() => {
        document.body.style.overflow = cartOpen || openProduct || storyOpen || savedOpen || helpOpen || recentOpen || feedbackOpen || ordersOpen || signIn || accountPage || privacyPage ? "hidden" : "";
    }, [cartOpen, openProduct, storyOpen, savedOpen, helpOpen, recentOpen, feedbackOpen, ordersOpen, signIn, accountPage, privacyPage]);

    useEffect(() => {
        if (!storyOpen && !savedOpen && !helpOpen && !recentOpen && !feedbackOpen && !ordersOpen && !ordersOpen) return;
        const onKey = e => {
            if (e.key === "Escape") { setStoryOpen(false); setSavedOpen(false); setHelpOpen(false); setRecentOpen(false); setFeedbackOpen(false); setOrdersOpen(false); }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [storyOpen, savedOpen, helpOpen, recentOpen, feedbackOpen, ordersOpen]);

    useEffect(() => {
        const onPrompt = e => { e.preventDefault(); setInstallPrompt(e); };
        const onInstalled = () => setInstallPrompt(null);
        window.addEventListener("beforeinstallprompt", onPrompt);
        window.addEventListener("appinstalled", onInstalled);
        return () => {
            window.removeEventListener("beforeinstallprompt", onPrompt);
            window.removeEventListener("appinstalled", onInstalled);
        };
    }, []);

    async function installApp() {
        if (!installPrompt) return;
        installPrompt.prompt();
        await installPrompt.userChoice.catch(() => {});
        setInstallPrompt(null);
    }

    // From the floating bar: Tops / Joggers open their own page, Home goes to the top of the home page.
    function pickCategory(item) {
        if (item === category) {
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
        }
        window.location.hash = item === "All" ? "home" : categorySlug(item);
    }

    function openHelp(e) {
        e?.preventDefault();
        setMenuOpen(false);
        setHelpOpen(true);
    }

    function openFeedback(e) {
        e?.preventDefault();
        setMenuOpen(false);
        setStartRating(0);
        setFeedbackOpen(true);
    }

    // The menu's CONTACT link opens the Contact us folder at the bottom of the page.
    function openContact(e) {
        e?.preventDefault();
        setMenuOpen(false);
        setContactOpen(true);
        setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    }

    // Menu → SHARE: the phone's own share sheet (WhatsApp, Instagram, SMS…); on computers, copy the link.
    async function shareApp(e) {
        track("share");
        e?.preventDefault();
        setMenuOpen(false);
        const data = {
            title: "AMBERQUILL",
            text: t("Check out AMBERQUILL: tops and joggers from Accra, delivered across Ghana."),
            url: "https://amberquill.vercel.app/"
        };
        if (navigator.share) {
            try { await navigator.share(data); } catch { /* closed the share sheet */ }
            return;
        }
        try {
            await navigator.clipboard.writeText(data.url);
            setShareNote(t("Link copied. Paste it anywhere to share AMBERQUILL."));
        } catch {
            window.open(`https://wa.me/?text=${encodeURIComponent(`${data.text} ${data.url}`)}`, "_blank", "noopener");
        }
    }

    function rateApp(stars) {
        setMenuOpen(false);
        setStartRating(stars || 0);
        setFeedbackOpen(true);
    }

    function openRecent(e) {
        e?.preventDefault();
        setMenuOpen(false);
        setRecentOpen(true);
    }

    // Runs `next` straight away if the customer may continue, otherwise asks them to sign in first.
    function requireAccount(next, reason) {
        if (!account.enabled || account.user) return next();
        setSignIn({ reason, then: next });
    }

    // Once signed in, close the sheet and carry on with what they were doing (e.g. checkout).
    useEffect(() => {
        if (!account.user || !signIn) return;
        const next = signIn.then;
        setSignIn(null);
        next?.();
    }, [account.user]); // eslint-disable-line react-hooks/exhaustive-deps

    function openAccount(e) {
        e?.preventDefault();
        setMenuOpen(false);
        if (window.location.hash === "#account") return;
        accountOpenedInApp.current = true;
        window.location.hash = "account";
    }

    function closeAccount() {
        if (accountOpenedInApp.current) {
            accountOpenedInApp.current = false;
            window.history.back();
        } else {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
            setAccountPage(false);
        }
    }

    function openPrivacy(e) {
        e?.preventDefault();
        setMenuOpen(false);
        if (window.location.hash === "#privacy") return;
        privacyOpenedInApp.current = true;
        window.location.hash = "privacy";
    }

    function closePrivacy() {
        if (privacyOpenedInApp.current) {
            privacyOpenedInApp.current = false;
            window.history.back();
        } else {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
            setPrivacyPage(false);
        }
    }

    function openSearchFromMenu(e) {
        e?.preventDefault();
        goToSearch();
    }

    function openOrders(e) {
        e?.preventDefault();
        setMenuOpen(false);
        setOrdersOpen(true);
    }

    // "Order again" from My orders: put the same pieces back in the cart (if they're still for sale).
    function reorder(order) {
        let added = 0;
        setCart(current => {
            let next = [...current];
            for (const item of order.items) {
                const product = products.find(p => p.id === item.id);
                if (!product || !canBuy(product) || (item.size && product.soldOutSizes.includes(item.size))) continue;
                const key = lineKey(product.id, item.size);
                const existing = next.find(i => i.key === key);
                next = existing
                    ? next.map(i => (i.key === key ? { ...i, qty: i.qty + item.qty } : i))
                    : [...next, { ...product, size: item.size, qty: item.qty, key }];
                added++;
            }
            return next;
        });
        setOrdersOpen(false);
        setCheckingOut(false);
        setCartOpen(true);
        if (!added) setShareNote(t("Those pieces aren't available right now."));
    }

    function openSaved(e) {
        e?.preventDefault();
        setMenuOpen(false);
        setSavedOpen(true);
    }

    const savedProducts = wishlist.map(id => products.find(p => p.id === id)).filter(Boolean);
    const recentProducts = recent.map(id => products.find(p => p.id === id)).filter(Boolean);

    // "Our story" isn't on the page itself; it opens from the menu.
    function openStory(e) {
        e.preventDefault();
        setMenuOpen(false);
        setStoryOpen(true);
    }

    function showProduct(product) {
        openedInApp.current = true;
        window.location.hash = `product-${product.id}`;
    }

    const closeProduct = useCallback(() => {
        if (openedInApp.current) {
            openedInApp.current = false;
            window.history.back();
        } else {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
            setOpenProduct(null);
        }
    }, []);

    // A placed order must be sent on WhatsApp before the cart can close (see Checkout).
    const orderLock = useRef(false);
    const [sendNudge, setSendNudge] = useState(0);
    const lockOrder = useCallback(locked => { orderLock.current = locked; }, []);
    function closeCart() {
        if (orderLock.current) { setSendNudge(n => n + 1); return; }
        setCartOpen(false);
        setCheckingOut(false);
    }

    const filteredProducts = products.filter(product => {
        return inCategory(product, category) && forGender(product, gender) && matchesFilters(product, filters);
    });

    // Every size and colour used by the products in view, for the filter choices.
    const inView = products.filter(p => inCategory(p, category) && forGender(p, gender));
    const showGenders = GENDER_PAGES.includes(category);
    const headVideo = page ? categoryVideo(page, showGenders ? gender : null) : null;
    const allSizes = [...new Set(inView.flatMap(p => p.sizes))];
    const allColors = [...new Set(inView.flatMap(p => p.colors.map(c => c[0].toUpperCase() + c.slice(1).toLowerCase())))];

    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    // How many of this piece are in the cart, against the units left: of its size, or of the whole
    // product (all sizes together) when it isn't counted by size.
    const liveProduct = id => products.find(p => p.id === id);
    const bySize = id => Object.keys(liveProduct(id)?.sizeLeft || {}).length > 0;
    const inCart = (id, size) => cart.reduce((sum, item) => sum + (item.id === id && (!bySize(id) || item.size === size) ? item.qty : 0), 0);
    const leftOf = (id, size) => { const live = liveProduct(id); return live ? unitsFor(live, size) : null; };
    const canAddMore = (id, size) => { const left = leftOf(id, size); return left === null || inCart(id, size) < left; };
    // Why a cart line can't be ordered right now, or "".
    function stockProblem(item) {
        const live = liveProduct(item.id);
        if (!live || live.soldOut || (item.size && live.soldOutSizes.includes(item.size))) return t("Out of stock. Please remove it to continue.");
        const left = leftOf(item.id, item.size);
        if (left !== null && inCart(item.id, item.size) > left) return t("Only {n} left. Please lower the quantity.", { n: left });
        return "";
    }
    const cartBlocked = cart.some(stockProblem);

    // The cart and the checkout always open with the latest stock.
    useEffect(() => { if (cartOpen) refreshStock(); }, [cartOpen, checkingOut, refreshStock]);

    // Returns false when there are no more units to add.
    function addToCart(product, size) {
        if (!canBuy(product) || !canAddMore(product.id, size)) return false;
        track("add", { product: product.id, productName: product.name, size });
        const key = lineKey(product.id, size);
        setCart(current => {
            const existing = current.find(item => item.key === key);
            if (existing) {
                return current.map(item => (item.key === key ? { ...item, qty: item.qty + 1 } : item));
            }
            return [...current, { ...product, size, qty: 1, key }];
        });
        return true;
    }

    function changeQuantity(key, amount) {
        setCart(current =>
            current
                .map(item => (item.key === key ? { ...item, qty: item.qty + amount } : item))
                .filter(item => item.qty > 0)
        );
    }

    function toggleWishlist(id) {
        if (!wishlist.includes(id)) {
            const product = products.find(p => p.id === id);
            track("save", { product: id, productName: product?.name });
        }
        setWishlist(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));
    }

    function cardButtonText(product) {
        if (product.soldOut) return t("OUT OF STOCK");
        if (product.comingSoon) return t("COMING SOON");
        return t("CHOOSE SIZE");
    }

    const navLinks = [
        ["#home", t("HOME")],
        ["#shop", t("SHOP")],
        ["#search", t("SEARCH")],
        ["#orders", t("MY ORDERS")],
        ["#story", t("OUR STORY")],
        ["#contact", t("CONTACT")],
        ["#history", t("HISTORY")],
        ["#feedback", t("FEEDBACK")],
        ["#share", t("SHARE")],
        ["#help", t("HELP")],
        ["#privacy", t("PRIVACY")],
        ...(account.enabled ? [["#account", account.user ? t("MY ACCOUNT") : t("SIGN IN")]] : [])
    ];
    // Panels that open from the menu instead of scrolling the page.
    const panelOpeners = { "#story": openStory, "#help": openHelp, "#recent": openRecent, "#history": openRecent, "#orders": openOrders, "#account": openAccount, "#search": openSearchFromMenu, "#privacy": openPrivacy, "#feedback": openFeedback, "#contact": openContact, "#share": shareApp };

    return (
        <div>
            <div className="announcement">
                <b className="announcement-free">{t("FREE DELIVERY TO KNUST CAMPUS")}</b> • {t("DELIVERY NATIONWIDE ACROSS GHANA • PAY WITH MTN MOMO OR TELECEL CASH")}
            </div>

            <header className="header">
                <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? t("Close menu") : t("Open menu")} aria-expanded={menuOpen}>
                    {menuOpen ? <X size={22} /> : <Menu size={22} />}
                </button>

                <a href="#home" className="logo">AMBERQUILL<span>™</span></a>

                <nav>
                    {navLinks.map(([href, label]) => (
                        <a key={href} href={href} onClick={panelOpeners[href]}>{label}</a>
                    ))}
                </nav>

                <div className="header-actions">
                    <ThemeToggle mode={theme} onToggle={toggleTheme} />
                    <button className="search-button header-cart" onClick={() => setCartOpen(true)} aria-label={`${t("Cart")}, ${plural(totalItems, "{n} item", "{n} items")}`}>
                        <ShoppingCart size={20} />
                        {totalItems > 0 && <b className="header-cart-badge" key={totalItems}>{totalItems}</b>}
                    </button>
                    {/* Search opens from the shop's search bar and the menu; Saved and Account live in the bottom bar */}
                </div>

                {menuOpen && (
                    <div className="mobile-menu">
                        {navLinks.map(([href, label]) => (
                            <a key={href} href={href} onClick={panelOpeners[href] || (() => setMenuOpen(false))} className={href === "#share" ? "menu-share" : undefined}>
                                {label}
                                {href === "#share" && <small>amberquill.vercel.app</small>}
                            </a>
                        ))}
                        <a href="#saved" onClick={openSaved}>{t("SAVED")} ({wishlist.length})</a>                        <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noopener noreferrer">INSTAGRAM</a>
                        <a href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noopener noreferrer">WHATSAPP</a>
                        <NotificationSwitch variant="menu" />
                        <div className="menu-lang">
                            <span>{t("LANGUAGE")}</span>
                            <LanguagePicker />
                        </div>
                    </div>
                )}
            </header>

            {!page && (
            <section className="hero" id="home">
                <div className="hero-content">
                    {account.enabled && account.ready && (
                        <button className="hero-account" onClick={openAccount}>
                            <UserRound size={15} />
                            {account.user ? t("HI, {name}", { name: (account.user.name || t("THERE")).split(" ")[0].toUpperCase() }) : t("SIGN IN / CREATE ACCOUNT")}
                        </button>
                    )}
                    <p>{t("ORIGINAL PIECES FROM ACCRA, GHANA")}</p>
                    <h1>{t("STYLE IS")}<br /><i>{t("PERSONAL.")}</i></h1>
                    <p>{t("AMBERQUILL tops and joggers for everyday wear, delivered nationwide across Ghana.")}</p>
                    <a href="#shop" className="hero-button">{t("EXPLORE COLLECTION →")}</a>
                </div>
            </section>
            )}

            <section className={`shop ${page ? "category-page" : ""}`} id="shop" key={page || "home"}>
                {page ? (
                    <div className={`category-head ${headVideo ? "with-video" : ""}`}>
                        {headVideo && <CategoryHero key={headVideo} video={headVideo} />}
                        <a href="#shop" className="category-back">{t("← ALL PIECES")}</a>
                        <p className="eyebrow">AMBERQUILL {t(page).toUpperCase()}</p>
                        <h2 className="category-title" aria-label={t(page)}>
                            {[...`${t(page).toUpperCase()}.`].map((ch, i) => (
                                <span key={i} aria-hidden="true" style={{ "--i": i }}>{ch}</span>
                            ))}
                        </h2>
                        <span className="category-rule" />
                        <p className="category-count">
                            {t("{n} pieces · Sizes M, L and XL · Delivered nationwide across Ghana", { n: products.filter(p => inCategory(p, page)).length })}
                        </p>
                        {showGenders && (
                            <div className="sub-categories" role="group" aria-label={t(page)}>
                                {[null, ...GENDERS].map(g => (
                                    <button key={g || "all"} className={gender === g ? "on" : ""} aria-pressed={gender === g} onClick={() => setGender(g)}>
                                        {g ? t(g) : t("All {category}", { category: t(page).toLowerCase() })}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    <>
                        <p className="eyebrow reveal">{t("CURATED FOR YOU")}</p>
                        <h2 className="reveal">{t("THE COLLECTION.")}</h2>
                    </>
                )}

                <div className="shop-tools reveal">
                    {!page && <p className="shop-showing">{t("Showing")} <b>{t("all pieces")}</b></p>}

                    <button className="search search-open" onClick={goToSearch} aria-label={t("Search products")}>
                        <Search size={18} />
                        <span>{t("Search shirts, brands, categories...")}</span>
                    </button>
                    <FilterButton open={filtersOpen} count={activeCount(filters)} onClick={() => setFiltersOpen(o => !o)} />
                </div>

                {filtersOpen && (
                    <FilterPanel
                        filters={filters}
                        setFilters={setFilters}
                        allSizes={allSizes}
                        allColors={allColors}
                        anyPrices={products.some(p => !p.comingSoon)}
                        resultCount={filteredProducts.length}
                        onClose={() => setFiltersOpen(false)}
                    />
                )}
                <ActiveFilters filters={filters} setFilters={setFilters} />

                <div className="product-grid">
                    {filteredProducts.map((product, index) => (
                        <article
                            className={`product ${page ? "cat-card" : "reveal"} ${product.soldOut ? "is-sold-out" : ""}`}
                            key={product.id}
                            style={page ? { "--i": Math.min(index, 9) } : { transitionDelay: `${(index % 4) * 90}ms` }}
                        >
                            <div className="product-image" onClick={() => showProduct(product)}>
                                <img {...pic(product.image, "card")} alt={product.name} loading="lazy" />
                                {product.soldOut && <span className="badge">{t("OUT OF STOCK")}</span>}
                                {!product.soldOut && product.comingSoon && <span className="badge light">{t("COMING SOON")}</span>}

                                <button
                                    className={`wishlist ${wishlist.includes(product.id) ? "saved" : ""}`}
                                    onClick={e => { e.stopPropagation(); toggleWishlist(product.id); }}
                                    aria-label={wishlist.includes(product.id) ? t("Remove from saved") : t("Save this item")}
                                    aria-pressed={wishlist.includes(product.id)}
                                >
                                    <Heart size={20} fill={wishlist.includes(product.id) ? "currentColor" : "none"} />
                                </button>

                                <button className="add-button" onClick={e => { e.stopPropagation(); showProduct(product); }}>
                                    {cardButtonText(product)} {canBuy(product) && <Plus size={16} />}
                                </button>
                            </div>

                            <p className="brand">{product.brand}</p>
                            <div className="product-details">
                                <h3><a href={`#product-${product.id}`} onClick={e => { e.preventDefault(); showProduct(product); }}>{product.name}</a></h3>
                                <strong className={product.comingSoon ? "soon" : ""}>{priceLabel(product)}</strong>
                            </div>
                            {product.left > 0 && !product.soldOut && <p className={`units-left ${product.left <= LOW_STOCK ? "low" : ""}`}>{product.left <= LOW_STOCK ? t("Only {n} left", { n: product.left }) : t("{n} in stock", { n: product.left })}</p>}
                        </article>
                    ))}
                </div>

                {filteredProducts.length === 0 && (
                    <div className="empty">
                        <p>{activeCount(filters) ? t("No products found with these filters.") : t("No products found.")}</p>
                        <button className="text-button" onClick={() => { setFilters(emptyFilters); if (page) window.location.hash = "shop"; }}>{t("SHOW ALL PRODUCTS")}</button>
                    </div>
                )}
            </section>

            {recentProducts.length > 0 && (
                <section className="recent" aria-label={t("Recently viewed")}>
                    <div className="recent-heading">
                        <div>
                            <p className="eyebrow">{t("PICK UP WHERE YOU LEFT OFF")}</p>
                            <h2>{t("RECENTLY")} <i>{t("VIEWED.")}</i></h2>
                        </div>
                        <button className="text-button" onClick={() => setRecent([])}>{t("CLEAR")}</button>
                    </div>
                    <div className="recent-row">
                        {recentProducts.map(product => (
                            <button key={product.id} className="recent-card" onClick={() => showProduct(product)}>
                                <span className="recent-image">
                                    <img {...pic(product.image, "recent")} alt="" loading="lazy" />
                                    {wishlist.includes(product.id) && <Heart size={14} fill="currentColor" className="recent-heart" />}
                                </span>
                                <span className="recent-name">{product.name}</span>
                                <span className={`recent-price ${product.comingSoon ? "soon" : ""}`}>
                                    {product.soldOut ? t("Out of stock") : priceLabel(product)}
                                </span>
                            </button>
                        ))}
                    </div>
                </section>
            )}

            <footer id="contact" className="reveal">
                <h2>AMBERQUILL</h2>
                <p>{t("STYLE IS PERSONAL. FIND YOURS.")}</p>
                <div className={`contact-folder ${contactOpen ? "open" : ""}`}>
                    <button className="contact-folder-toggle" onClick={() => setContactOpen(o => !o)} aria-expanded={contactOpen} aria-controls="contact-folder-links">
                        {contactOpen ? <FolderOpen size={18} strokeWidth={1.6} /> : <Folder size={18} strokeWidth={1.6} />}
                        <span>{t("CONTACT US")}</span>
                        <ChevronDown size={16} className="contact-chevron" />
                    </button>
                    <div id="contact-folder-links" className="contact-links" hidden={!contactOpen}>
                        <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noopener noreferrer"><Instagram size={16} strokeWidth={1.6} /><span>INSTAGRAM<small>@{contact.instagram}</small></span></a>
                        <a href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} strokeWidth={1.6} /><span>WHATSAPP<small>{t("Chat or order with us")}</small></span></a>
                        <a href={`mailto:${contact.email}`}><Mail size={16} strokeWidth={1.6} /><span>{t("EMAIL US")}<small>{contact.email}</small></span></a>
                    </div>
                </div>
                <p><b className="footer-free">{t("FREE DELIVERY TO KNUST CAMPUS")}</b> • {t("DELIVERY NATIONWIDE ACROSS GHANA • FEE AND TIME VARY BY LOCATION • PAY WITH MTN MOMO OR TELECEL CASH")}</p>
                <p>© 2026 AMBERQUILL • ACCRA, GHANA • <a href="#privacy" className="footer-privacy" onClick={openPrivacy}>{t("PRIVACY POLICY")}</a></p>
                <LanguagePicker className="footer-lang" />
                <AppRatingBadge onRate={rateApp} />
                <p className="site-credit">{t("Website created by Philip Hayford")}</p>
            </footer>

            {storyOpen && (
            <div className="overlay story-overlay" onClick={e => e.target === e.currentTarget && setStoryOpen(false)}>
            <section className="story story-panel" role="dialog" aria-label={t("Our story")}>
                <button className="product-close" onClick={() => setStoryOpen(false)} aria-label={t("Close")}><X /></button>
                <p className="eyebrow">{t("OUR STORY")}</p>
                <h2>{t("FOUR FRIENDS.")}<br /><i>{t("ONE DREAM.")}</i></h2>
                <p>{t("AMBERQUILL began with four friends and a shared desire to make something happen. No shortcuts, no guarantees. Just a vision, long nights, and a belief that style should feel personal.")}</p>
                <p>{t("The road wasn't easy. There were setbacks, doubts, and moments when giving up seemed simpler. But through perseverance, and by the grace of God, what started as a conversation between friends became AMBERQUILL: a dream come true.")}</p>
                <p>{t("Every piece we share carries that story. Thank you for being part of it.")}</p>
                <a href="#shop" onClick={() => setStoryOpen(false)}>{t("DISCOVER THE COLLECTION →")}</a>
            </section>
            </div>
            )}

            {helpOpen && (
                <Suspense fallback={null}>
                    <HelpPanel
                        onClose={() => setHelpOpen(false)}
                        installPrompt={installPrompt}
                        onInstall={installApp}
                        whatsapp={contact.whatsapp}
                    />
                </Suspense>
            )}

            {searchOpen && (
                <SearchPage
                    products={products}
                    categories={categories.filter(c => c !== "All")}
                    query={search}
                    setQuery={setSearch}
                    onClose={closeSearch}
                    onPick={showProduct}
                    onCategory={c => { searchOpenedInApp.current = false; window.location.replace("#" + categorySlug(c)); }}
                    onSearched={term => { setHistory(h => addToHistory(h, { type: "search", term })); track("search", { term }); }}
                />
            )}
            {shareNote && <p className="share-note" role="status" onAnimationEnd={() => setShareNote("")}>{shareNote}</p>}
            {feedbackOpen && <Suspense fallback={null}><FeedbackPanel onClose={() => setFeedbackOpen(false)} whatsapp={contact.whatsapp} startRating={startRating} /></Suspense>}

            {!cartOpen && !openProduct && !storyOpen && !savedOpen && !helpOpen && !recentOpen && !feedbackOpen && !ordersOpen && !menuOpen && (
                <RatePrompt ready={recent.length >= 3} onRate={rateApp} />
            )}
            <NotifyInvite ordered={justOrdered} paused={cartOpen || Boolean(openProduct) || storyOpen || savedOpen || helpOpen || recentOpen || feedbackOpen || ordersOpen || menuOpen || Boolean(signIn)} />

            {signIn && (
                <SignInPanel
                    reason={signIn.reason}
                    onClose={() => setSignIn(null)}
                />
            )}

            {accountPage && (
                <AccountPage
                    account={account}
                    orders={orders}
                    products={products}
                    historyCount={history.length}
                    contact={contact}
                    onClose={closeAccount}
                    onSignIn={reason => setSignIn({ reason })}
                    onOrders={() => setOrdersOpen(true)}
                    onHistory={() => setRecentOpen(true)}
                    onProduct={showProduct}
                    onPrivacy={openPrivacy}
                    onHelp={e => { e.preventDefault(); setHelpOpen(true); }}
                />
            )}

            {privacyPage && <Suspense fallback={null}><PrivacyPage contact={contact} onClose={closePrivacy} /></Suspense>}

            {ordersOpen && (
                <OrdersPanel
                    orders={orders}
                    setOrders={setOrders}
                    whatsapp={contact.whatsapp}
                    onClose={() => setOrdersOpen(false)}
                    onReorder={reorder}
                    onBrowse={() => { setOrdersOpen(false); document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }); }}
                />
            )}

            {recentOpen && (
                <HistoryPanel
                    history={history}
                    setHistory={setHistory}
                    products={products}
                    wishlist={wishlist}
                    onClose={() => setRecentOpen(false)}
                    onProduct={product => { setRecentOpen(false); showProduct(product); }}
                    onSearch={term => { setRecentOpen(false); searchOpenedInApp.current = true; setSearch(term); window.location.hash = "search"; }}
                    onPage={name => { setRecentOpen(false); window.location.hash = categorySlug(name); }}
                    onBrowse={() => { setRecentOpen(false); document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }); }}
                    onClearAll={() => setRecent([])}
                />
            )}

            {savedOpen && (
                <div className="overlay" onClick={e => e.target === e.currentTarget && setSavedOpen(false)}>
                    <div className="cart-panel saved-panel">
                        <div className="cart-heading">
                            <h2>{t("SAVED")} ({savedProducts.length})</h2>
                            <button onClick={() => setSavedOpen(false)} aria-label={t("Close")}><X /></button>
                        </div>

                        {savedProducts.length === 0 ? (
                            <div className="saved-empty">
                                <Heart size={36} strokeWidth={1.3} />
                                <p>{t("No saved items yet.")}</p>
                                <p>{t("Tap the ♡ on any product to save it for later.")}</p>
                                <button className="checkout" onClick={() => { setSavedOpen(false); document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }); }}>
                                    {t("BROWSE THE COLLECTION")}
                                </button>
                            </div>
                        ) : (
                            savedProducts.map(product => (
                                <div className="cart-item saved-item" key={product.id}>
                                    <img {...pic(product.image, "thumb")} alt={product.name} />
                                    <div>
                                        <h3>{product.name}</h3>
                                        <p className={product.comingSoon ? "soon" : ""}>{product.soldOut ? t("Out of stock") : priceLabel(product)}</p>
                                        <div className="saved-actions">
                                            <button className="text-button" onClick={() => { setSavedOpen(false); showProduct(product); }}>{t("VIEW")}</button>
                                            <button className="text-button" onClick={() => toggleWishlist(product.id)}>{t("REMOVE")}</button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {!cartOpen && !openProduct && !storyOpen && !savedOpen && !helpOpen && !recentOpen && !feedbackOpen && !ordersOpen && (
                <CategoryIsland
                    categories={categories}
                    active={category}
                    onPick={pickCategory}
                    savedCount={wishlist.length}
                    account={account}
                    accountActive={accountPage}
                    onSaved={openSaved}
                    onAccount={openAccount}
                />
            )}

            {!cartOpen && !openProduct && !storyOpen && !savedOpen && !helpOpen && !recentOpen && !feedbackOpen && !ordersOpen && !menuOpen && !searchOpen && !accountPage && !privacyPage && (
                <BackToTop />
            )}

            {!cartOpen && !openProduct && !storyOpen && !savedOpen && !helpOpen && !recentOpen && !feedbackOpen && !ordersOpen && !menuOpen && (
                <a
                    className="whatsapp-float"
                    href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(t("Hi AMBERQUILL, I have a question."))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("Chat with us on WhatsApp")}
                >
                    <MessageCircle size={28} />
                </a>
            )}

            {openProduct && (
                <ProductPage
                    key={openProduct.id}
                    product={liveProduct(openProduct.id) || openProduct}
                    whatsapp={contact.whatsapp}
                    onClose={closeProduct}
                    onAdd={addToCart}
                    saved={wishlist.includes(openProduct.id)}
                    onToggleSave={() => toggleWishlist(openProduct.id)}
                    onViewBag={() => { closeProduct(); setCartOpen(true); }}
                />
            )}

            {cartOpen && (
                <div className="overlay" onClick={e => e.target === e.currentTarget && closeCart()}>
                    <div className="cart-panel">
                        {checkingOut ? (
                            <Checkout
                                customer={account.user}
                                cart={cart}
                                subtotal={totalPrice}
                                blocked={cartBlocked}
                                whatsapp={contact.whatsapp}
                                orders={orders}
                                onBack={() => setCheckingOut(false)}
                                onClose={closeCart}
                                onLock={lockOrder}
                                nudge={sendNudge}
                                onSent={code => { reportSent(code); setOrders(list => list.map(o => (o.code === code ? { ...o, sent: true } : o))); }}
                                onPaid={code => { reportPaid(code); setOrders(list => list.map(o => (o.code === code ? { ...o, paymentSent: true, paymentSentAt: Date.now() } : o))); }}
                                onComplete={order => { track("order", { code: order.code, total: order.total, items: order.items.reduce((s, i) => s + i.qty, 0) }); reportOrder(order); setCart([]); setOrders(list => [{ ...order, sent: false }, ...list.filter(o => o.code !== order.code)]); setJustOrdered(true); }}
                            />
                        ) : (
                            <>
                                <div className="cart-heading">
                                    <h2>{t("YOUR CART")} ({totalItems})</h2>
                                    <button onClick={closeCart} aria-label={t("Close")}><X /></button>
                                </div>

                                {cart.length === 0 ? (
                                    <p>{t("Your cart is empty.")}</p>
                                ) : (
                                    <>
                                        {cart.map(item => (
                                            <div className="cart-item" key={item.key}>
                                                <img {...pic(item.image, "thumb")} alt={item.name} />
                                                <div>
                                                    <h3>{item.name}</h3>
                                                    {item.size && <p className="cart-size">{t("Size")}: {item.size}</p>}
                                                    <p>{money(item.price)}</p>
                                                    <div className="quantity">
                                                        <button onClick={() => changeQuantity(item.key, -1)} aria-label={t("Remove one")}><Minus size={14} /></button>
                                                        {item.qty}
                                                        <button onClick={() => changeQuantity(item.key, 1)} disabled={!canAddMore(item.id, item.size)} aria-label={t("Add one")}><Plus size={14} /></button>
                                                    </div>
                                                    {stockProblem(item) && (
                                                        <p className="cart-stock" role="alert">{stockProblem(item)} <button className="text-button" onClick={() => changeQuantity(item.key, -item.qty)}>{t("REMOVE")}</button></p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}

                                        <section className="cart-summary" aria-labelledby="cart-summary-title">
                                            <h3 id="cart-summary-title">{t("CART SUMMARY")}</h3>
                                            <ul>
                                                {cart.map(item => (
                                                    <li key={item.key}>
                                                        <span>{item.qty} × {item.name}{item.size ? <small> · {item.size}</small> : null}</span>
                                                        <span>{money(item.price * item.qty)}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                            <div className="cart-summary-row"><span>{t("Items")}</span><span>{totalItems}</span></div>
                                            <div className="cart-summary-row"><span>{t("Subtotal")}</span><span>{money(totalPrice)}</span></div>
                                            <div className="cart-summary-row"><span>{t("Delivery")}</span><span>{t("Clarified on WhatsApp")}</span></div>
                                            <div className="cart-summary-total"><span>{t("TOTAL")}</span><span>{money(totalPrice)} <small>{t("+ delivery")}</small></span></div>
                                            <p className="free-delivery-note"><Truck size={15} /> <span><b>{t("Delivery to KNUST campus is free.")}</b></span></p>
                                            <p className="cart-note">{t("We deliver nationwide across Ghana. The delivery fee and time depend on your location, and we'll clarify both with you on WhatsApp.")}</p>
                                        </section>

                                        <button className="checkout" disabled={cartBlocked} onClick={() => requireAccount(() => { setCheckingOut(true); track("checkout", { total: totalPrice, items: totalItems }); }, t("Please sign in or create a free account to place your order. Your cart is saved."))}>
                                            {t("PROCEED TO CHECKOUT")}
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
        <LangRoot>
            <App />
            <UpdatePrompt />
            <ConnectionStatus />
            <HumanCheck />
        </LangRoot>
        <AdminGate />
        <Analytics />
    </React.StrictMode>
);
