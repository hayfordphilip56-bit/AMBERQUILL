// Faster photos. Unsplash can resize photos and send them in modern formats (AVIF/WebP),
// which are about 3× smaller than JPEG. Photos from our own folder are used as they are.
// Fixed sizes are used on purpose, so the offline helper can save exactly the files the page asks for.

export const SIZES = { card: 500, recent: 300, thumb: 200, main: 1000 };

const isUnsplash = url => /^https:\/\/images\.unsplash\.com\//.test(url || "");

// The photo at a given width, in the smallest format the phone supports.
export function sized(url, width, quality = 70) {
    if (!isUnsplash(url)) return url;
    const u = new URL(url);
    u.searchParams.set("w", String(width));
    u.searchParams.set("auto", "format");
    u.searchParams.set("q", String(quality));
    u.searchParams.set("fit", "max");
    return u.toString();
}

// Props for an <img>: right size, modern format, decoded off the main thread,
// and fetched in a way the offline helper is allowed to save.
export function photo(url, size = "card") {
    return {
        src: sized(url, SIZES[size] || SIZES.card),
        decoding: "async",
        crossOrigin: isUnsplash(url) ? "anonymous" : undefined
    };
}

// Card-size versions of every product photo, for saving ahead of time.
export function cardUrls(products) {
    return [...new Set(products.map(p => sized(p.image, SIZES.card)).filter(isUnsplash))];
}
