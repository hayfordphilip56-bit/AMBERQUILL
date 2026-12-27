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

// Samsung's model codes ("SM-A155F") → the name on the box. The letters after the number are only the
// region / version (F, F/DS, N, U, B…), so the first part is enough.
const SAMSUNG = {
    A032: "Galaxy A03 Core", A035: "Galaxy A03", A037: "Galaxy A03s", A045: "Galaxy A04", A047: "Galaxy A04s", A042: "Galaxy A04e",
    A055: "Galaxy A05", A057: "Galaxy A05s", A065: "Galaxy A06", A105: "Galaxy A10", A107: "Galaxy A10s", A115: "Galaxy A11",
    A125: "Galaxy A12", A127: "Galaxy A12", A135: "Galaxy A13", A137: "Galaxy A13", A136: "Galaxy A13 5G", A145: "Galaxy A14",
    A146: "Galaxy A14 5G", A155: "Galaxy A15", A156: "Galaxy A15 5G", A165: "Galaxy A16", A166: "Galaxy A16 5G",
    A205: "Galaxy A20", A207: "Galaxy A20s", A215: "Galaxy A21", A217: "Galaxy A21s", A225: "Galaxy A22", A226: "Galaxy A22 5G",
    A235: "Galaxy A23", A236: "Galaxy A23 5G", A245: "Galaxy A24", A253: "Galaxy A25", A256: "Galaxy A25 5G", A266: "Galaxy A26",
    A305: "Galaxy A30", A307: "Galaxy A30s", A315: "Galaxy A31", A325: "Galaxy A32", A326: "Galaxy A32 5G", A336: "Galaxy A33 5G",
    A346: "Galaxy A34 5G", A356: "Galaxy A35", A366: "Galaxy A36", A505: "Galaxy A50", A507: "Galaxy A50s", A515: "Galaxy A51",
    A516: "Galaxy A51 5G", A525: "Galaxy A52", A526: "Galaxy A52 5G", A528: "Galaxy A52s", A536: "Galaxy A53 5G", A546: "Galaxy A54 5G",
    A556: "Galaxy A55", A566: "Galaxy A56", A705: "Galaxy A70", A715: "Galaxy A71", A725: "Galaxy A72", A736: "Galaxy A73 5G",
    A750: "Galaxy A7 (2018)", A920: "Galaxy A9 (2018)",
    M115: "Galaxy M11", M127: "Galaxy M12", M135: "Galaxy M13", M145: "Galaxy M14", M146: "Galaxy M14 5G", M156: "Galaxy M15",
    M215: "Galaxy M21", M315: "Galaxy M31", M325: "Galaxy M32", M336: "Galaxy M33", M346: "Galaxy M34", M515: "Galaxy M51",
    G970: "Galaxy S10e", G973: "Galaxy S10", G975: "Galaxy S10+", G977: "Galaxy S10 5G", G770: "Galaxy S10 Lite",
    G980: "Galaxy S20", G981: "Galaxy S20", G985: "Galaxy S20+", G986: "Galaxy S20+", G988: "Galaxy S20 Ultra", G780: "Galaxy S20 FE", G781: "Galaxy S20 FE",
    G990: "Galaxy S21 FE", G991: "Galaxy S21", G996: "Galaxy S21+", G998: "Galaxy S21 Ultra",
    S901: "Galaxy S22", S906: "Galaxy S22+", S908: "Galaxy S22 Ultra", S911: "Galaxy S23", S916: "Galaxy S23+", S918: "Galaxy S23 Ultra",
    S711: "Galaxy S23 FE", S921: "Galaxy S24", S926: "Galaxy S24+", S928: "Galaxy S24 Ultra", S721: "Galaxy S24 FE",
    S931: "Galaxy S25", S936: "Galaxy S25+", S938: "Galaxy S25 Ultra", S937: "Galaxy S25 Edge", S731: "Galaxy S25 FE",
    G960: "Galaxy S9", G965: "Galaxy S9+", G950: "Galaxy S8", G955: "Galaxy S8+",
    N960: "Galaxy Note 9", N970: "Galaxy Note 10", N975: "Galaxy Note 10+", N770: "Galaxy Note 10 Lite",
    N980: "Galaxy Note 20", N981: "Galaxy Note 20", N985: "Galaxy Note 20 Ultra", N986: "Galaxy Note 20 Ultra",
    F700: "Galaxy Z Flip", F707: "Galaxy Z Flip 5G", F711: "Galaxy Z Flip3", F721: "Galaxy Z Flip4", F731: "Galaxy Z Flip5",
    F741: "Galaxy Z Flip6", F761: "Galaxy Z Flip7", F766: "Galaxy Z Flip7", F916: "Galaxy Z Fold2", F926: "Galaxy Z Fold3",
    F936: "Galaxy Z Fold4", F946: "Galaxy Z Fold5", F956: "Galaxy Z Fold6", F966: "Galaxy Z Fold7",
    X110: "Galaxy Tab A9", X115: "Galaxy Tab A9", X210: "Galaxy Tab A9+", X216: "Galaxy Tab A9+", T220: "Galaxy Tab A7 Lite", T225: "Galaxy Tab A7 Lite",
    T500: "Galaxy Tab A7", T505: "Galaxy Tab A7", X200: "Galaxy Tab A8", X205: "Galaxy Tab A8"
};

// iPhones never tell websites their model. The screen size (in points) and sharpness narrow it down to
// the few models that share that screen.
const IPHONES = {
    "320x568@2": "iPhone SE (1st gen) / 5s",
    "375x667@2": "iPhone SE (2nd/3rd gen) / 8 / 7 / 6s",
    "414x736@3": "iPhone 8 Plus / 7 Plus / 6s Plus",
    "375x812@3": "iPhone 13 mini / 12 mini / 11 Pro / XS / X",
    "414x896@2": "iPhone 11 / XR",
    "414x896@3": "iPhone 11 Pro Max / XS Max",
    "390x844@3": "iPhone 16e / 14 / 13 / 13 Pro / 12 / 12 Pro",
    "428x926@3": "iPhone 14 Plus / 13 Pro Max / 12 Pro Max",
    "393x852@3": "iPhone 16 / 15 / 15 Pro / 14 Pro",
    "430x932@3": "iPhone 16 Plus / 15 Plus / 15 Pro Max / 14 Pro Max",
    "402x874@3": "iPhone 17 / 17 Pro / 16 Pro",
    "420x912@3": "iPhone Air",
    "440x956@3": "iPhone 17 Pro Max / 16 Pro Max"
};

function browserOf(ua) {
    if (/FBAN|FBAV|FB_IAB/.test(ua)) return "Facebook app";
    if (/Instagram/.test(ua)) return "Instagram app";
    if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "TikTok app";
    if (/Snapchat/.test(ua)) return "Snapchat app";
    if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
    if (/PHX\//.test(ua)) return "Phoenix browser";
    if (/OPT\/|Opera Mini|OPiOS|OPR\/|OPX\//.test(ua)) return "Opera";
    if (/EdgA?\/|EdgiOS/.test(ua)) return "Edge";
    if (/Firefox\/|FxiOS/.test(ua)) return "Firefox";
    if (/CriOS|Chrome\//.test(ua)) return /; wv\)/.test(ua) ? "App browser" : "Chrome";
    if (/Safari\//.test(ua)) return "Safari";
    return "";
}

// "SM-A155F", "TECNO KI7", "Infinix X6833B", "Redmi Note 13"… → the brand, and the shop name when known.
function androidName(brand, code) {
    if (brand === "Samsung") {
        const key = (code.toUpperCase().match(/^SM-([A-Z]\d{3})/) || [])[1];
        if (key && SAMSUNG[key]) return SAMSUNG[key];
    }
    // Most other brands already give a readable name ("Pixel 8", "Redmi Note 13", "TECNO KI7").
    return code.replace(/^(TECNO|Infinix|itel|SAMSUNG)\s+/i, "");
}

// info: { model, osVersion, screen } from the phone (see deviceInfo in track.js); a plain string is the model.
export function deviceOf(ua = "", info = {}) {
    ua = String(ua);
    if (typeof info === "string") info = { model: info };
    const code = String(info.model || "").replace(/\s+Build.*$/, "").trim().slice(0, 40);
    const browser = browserOf(ua);
    let brand = "", os = "Other";

    if (/iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && /^\d+x\d+@\d/.test(info.screen || "") && Number(info.touch) > 1)) {
        const ipad = /iPad/.test(ua) || /Macintosh/.test(ua);
        const iosVersion = (ua.match(/OS (\d+)[_.](\d+)/) || []).slice(1, 3).join(".");
        const name = ipad ? "" : IPHONES[String(info.screen || "")] || "";
        return {
            brand: ipad ? "Apple iPad" : "Apple iPhone", model: name, code: "",
            os: ipad ? "iPadOS" : "iOS", osVersion: iosVersion ? `${ipad ? "iPadOS" : "iOS"} ${iosVersion}` : "",
            browser, kind: ipad ? "Tablet" : "Phone"
        };
    }
    if (/Android/.test(ua)) {
        os = "Android";
        // Older browsers still put the model in the user agent: "Android 13; SM-A145F)".
        const fromUa = (ua.match(/Android [\d.]+; ([^;)]+?)(?: Build|\))/) || [])[1] || "";
        const model = code || (fromUa && fromUa !== "K" ? fromUa.trim() : "");
        brand = (MODEL_BRANDS.find(([re]) => re.test(model)) || [])[1] || (model ? "Other Android" : "Android (model hidden)");
        const version = String(info.osVersion || "").match(/^\d+/)?.[0] || (ua.match(/Android (\d+)/) || [])[1] || "";
        return {
            brand, model: model ? androidName(brand, model).slice(0, 40) : "", code: model.slice(0, 40),
            os, osVersion: version && version !== "10" || info.osVersion ? `Android ${version}` : "",
            browser, kind: /Mobile/.test(ua) ? "Phone" : "Tablet"
        };
    }
    if (/Macintosh/.test(ua)) { brand = "Mac"; os = "macOS"; }
    else if (/Windows/.test(ua)) { brand = "Windows PC"; os = "Windows"; }
    else if (/CrOS/.test(ua)) { brand = "Chromebook"; os = "ChromeOS"; }
    else if (/Linux/.test(ua)) { brand = "Linux PC"; os = "Linux"; }
    else brand = "Other";

    const kind = /Tablet/i.test(ua) ? "Tablet" : /Mobi/i.test(ua) ? "Phone" : "Computer";
    return { brand, model: "", code: "", os, osVersion: "", browser, kind };
}
