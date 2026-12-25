// Body measurements each size fits, in centimetres (ranges are [from, to]).
// Edit these numbers to match your own garments. A product in products.json can
// override them with its own "measurements" object in the same shape.
export const SIZE_CHARTS = {
    Tops: {
        note: "Body measurements. Our tops have a relaxed fit, so if you're between sizes, pick the smaller size for a neater fit or the larger one for an oversized look.",
        rows: [
            { label: "Chest", values: { M: [96, 101], L: [102, 107], XL: [108, 113] } },
            { label: "Waist", values: { M: [81, 86], L: [87, 92], XL: [93, 98] } },
            { label: "Top length", values: { M: [72], L: [74], XL: [76] } },
            { label: "Height", values: { M: [170, 176], L: [176, 182], XL: [182, 188] } }
        ]
    },
    Joggers: {
        note: "Body measurements. The waistband is elastic with a drawstring, so it stretches to fit within each range.",
        rows: [
            { label: "Waist", values: { M: [76, 81], L: [82, 87], XL: [88, 94] } },
            { label: "Hips", values: { M: [96, 101], L: [102, 107], XL: [108, 113] } },
            { label: "Inside leg", values: { M: [76], L: [78], XL: [80] } },
            { label: "Height", values: { M: [170, 176], L: [176, 182], XL: [182, 188] } }
        ]
    }
};

export function chartFor(product) {
    return product.measurements || SIZE_CHARTS[product.category] || null;
}

const inches = cm => Math.round((cm / 2.54) * 2) / 2; // nearest half inch

export function formatRange(range, unit) {
    if (!range) return "–";
    const nums = unit === "in" ? range.map(inches) : range;
    return nums.join("–") + (unit === "in" ? " in" : " cm");
}
