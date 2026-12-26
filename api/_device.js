// Works out the phone or computer from the browser's description (user agent) and, on Android
// Chrome, the model code the page reads from the browser (e.g. "SM-A155F" → Samsung).
// Only the make and model are kept: nothing that identifies a person.

// Model-code beginnings → brand. Checked in order.
const MODEL_BRANDS = [
    [/^(SM-|GT-|SAMSUNG|Galaxy)/i, "Samsung"],
    [/^(Infinix|X\d{3,4}[A-Z]?$)/i, "Infinix"],
    [/^(TECNO|KE\d|KG\d|KH\d|KI\d|KJ\d|CK\d|CL\d|BG\d|BF\d|LH\d|LI\d|AD\d|BE\d)/i, "Tecno"],
    [/^(itel|[AWPLS]\d{3}[A-Z]?$|A6\d{2})/i, "itel"],
    [/^(Redmi|Mi |MI |POCO|M\d{4}[A-Z]\d|2\d{5,}[A-Z]|Xiaomi)/i, "Xiaomi"],
    [/^(CPH|OPPO|PB|PD|PE|PF)/i, "Oppo"],
    [/^(RMX|realme)/i, "Realme"],
    [/^(V2\d{3}|vivo|I2\d{3})/i, "vivo"],
    [/^(Pixel)/i, "Google Pixel"],
    [/^(moto|XT\d)/i, "Motorola"],
    [/^(Nokia|TA-)/i, "Nokia"],
    [/^(HUAWEI|[A-Z]{3}-(L|AL|LX|TL)\d)/i, "Huawei"],
    [/^(HONOR|[A-Z]{3}-NX\d)/i, "Honor"],
    [/^(ONEPLUS|[A-Z]{2}\d{4}$|NE\d|CPH2\d{3})/i, "OnePlus"],
    [/^(LM-|LG)/i, "LG"],
    [/^(Lenovo|TB-)/i, "Lenovo"],
    [/^(Nothing|A0\d{2})/i, "Nothing"],
    [/^(ZTE|Blade)/i, "ZTE"],
    [/^(SONY|XQ-|SO-)/i, "Sony"]
];

export function deviceOf(ua = "", modelCode = "") {
    ua = String(ua);
    const model = String(modelCode || "").replace(/\s+Build.*$/, "").trim().slice(0, 40);
    let brand = "", os = "Other";

    if (/iPhone/.test(ua)) { brand = "Apple iPhone"; os = "iOS"; }
    else if (/iPad/.test(ua)) { brand = "Apple iPad"; os = "iPadOS"; }
    else if (/Android/.test(ua)) {
        os = "Android";
        // Older browsers still put the model in the user agent: "Android 13; SM-A145F)".
        const fromUa = (ua.match(/Android [\d.]+; ([^;)]+?)(?: Build|\))/) || [])[1] || "";
        const code = model || (fromUa && fromUa !== "K" ? fromUa.trim() : "");
        brand = (MODEL_BRANDS.find(([re]) => re.test(code)) || [])[1] || (code ? "Other Android" : "Android (model hidden)");
        return { brand, model: code.slice(0, 40), os, kind: /Mobile/.test(ua) ? "Phone" : "Tablet" };
    }
    else if (/Macintosh/.test(ua)) { brand = "Mac"; os = "macOS"; }
    else if (/Windows/.test(ua)) { brand = "Windows PC"; os = "Windows"; }
    else if (/CrOS/.test(ua)) { brand = "Chromebook"; os = "ChromeOS"; }
    else if (/Linux/.test(ua)) { brand = "Linux PC"; os = "Linux"; }
    else brand = "Other";

    const kind = /iPad|Tablet/i.test(ua) ? "Tablet" : /Mobi|iPhone/i.test(ua) ? "Phone" : "Computer";
    return { brand, model: "", os, kind };
}
