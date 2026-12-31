# Adding products to AMBERQUILL

Only people who can edit the GitHub repository can add products. Customers can't.
Every change you save on GitHub goes live on the website about a minute later.

## 1. Upload the photos

1. Go to the repository on github.com and open the folder `public/products`.
2. Click **Add file → Upload files** and drag in the photos (you can upload several at once).
3. Give them simple names with no spaces, for example `black-hoodie-front.jpg`, `black-hoodie-back.jpg`.
4. Click **Commit changes**.

Tips: use portrait photos (3:4, around 900–1200 px wide). JPG or WEBP files keep the site fast.

## 2. Add the product to `products.json`

1. Open `products.json` and click the pencil icon (Edit).
2. Copy an existing product block and paste it at the end, before the final `]`.
3. Change the details:

```json
  {
    "id": 9,
    "name": "Black Hoodie",
    "brand": "AMBERQUILL",
    "category": "Tops",
    "gender": "Unisex",
    "price": 350,
    "description": "Heavyweight cotton hoodie with a relaxed fit.",
    "sizes": ["M", "L", "XL"],
    "soldOut": false,
    "image": "/products/black-hoodie-front.jpg",
    "images": ["/products/black-hoodie-back.jpg", "/products/black-hoodie-detail.jpg"]
  }
```

| Field | What to put |
|---|---|
| `id` | A number no other product uses (just go one higher than the last). |
| `name` | The product name shown on the site. |
| `brand` | The label, e.g. `AMBERQUILL` or a partner brand. |
| `category` | e.g. `Tops`, `Joggers`. A new category gets its own button automatically. |
| `gender` | Who it's for: `Men`, `Women` or `Unisex`. On the Tops page, customers can tap **Men** or **Women**; unisex pieces (or no `gender` line at all) show under **both**. |
| `price` | Price in GH₵, numbers only (no `GH₵`, no commas). **`0` shows "Price coming soon"** and the item can't be ordered yet. |
| `description` | A sentence or two shown on the product page (fabric, fit, care). Can be left as `""`. |
| `sizes` | The sizes customers can choose. Normally `["M", "L", "XL"]`. For one-size items (bags, caps) use `[]`. |
| `soldOut` | `true` to show **SOLD OUT** and stop orders, `false` when it's available. |
| `image` | The main photo: `/products/` + the file name. This is the photo shown in the shop grid. |
| `images` | Extra photos for the product page, in the order you want them. Use `[]` for none. |

4. Click **Commit changes**.

### How many are left?

Set the number of units of each size in the owner dashboard (`amberquill.vercel.app/owner`), under **STOCK**. You can also mark a
product out of stock there. No need to edit this file.

### Only some sizes sold out?

Add a `soldOutSizes` line. Those sizes are crossed out and can't be picked:

```json
    "sizes": ["M", "L", "XL"],
    "soldOutSizes": ["XL"],
```

## Watch the commas

Each product block is wrapped in `{ }`, and blocks are separated by a comma, **except the last one**.
Inside a block, every line ends with a comma **except the last line**:

```json
  { ... },
  { ... },
  { ... }
]
```

A missing or extra comma stops the site from updating. If that happens, Vercel's deployment shows **Error**, and the live site keeps showing the last version that worked. Fix the comma and commit again.

## Editing or removing a product

- **Change a price or name:** edit that block in `products.json` and commit.
- **Mark as sold out:** change `"soldOut": false` to `"soldOut": true`.
- **Remove a product:** delete its whole `{ ... }` block (and the comma before it if it was the last one), then commit.

## Sharing a product

Every product has its own link. Open the product on the site and copy the address from the browser, e.g.
`https://amberquill.vercel.app/#product-9`, then share it on WhatsApp or Instagram.
