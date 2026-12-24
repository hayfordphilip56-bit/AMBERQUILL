# Adding products to AMBERQUILL

Only people who can edit the GitHub repository can add products. Customers can't.
Every change you save on GitHub goes live on the website about a minute later.

## 1. Upload the photo

1. Go to the repository on github.com and open the folder `public/products`.
2. Click **Add file → Upload files** and drag in the photo.
3. Give it a simple name with no spaces, for example `black-hoodie.jpg`.
4. Click **Commit changes**.

Tips: use square or portrait photos (around 700–1200 px wide). JPG or WEBP files keep the site fast.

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
    "price": 350,
    "image": "/products/black-hoodie.jpg"
  }
```

| Field | What to put |
|---|---|
| `id` | A number no other product uses (just go one higher than the last). |
| `name` | The product name shown on the site. |
| `brand` | The label, e.g. `AMBERQUILL` or a partner brand. |
| `category` | e.g. `Tops`, `Bottoms`, `Shoes`, `Accessories`. A new category gets its own button automatically. |
| `price` | Price in GH₵, numbers only (no `GH₵`, no commas). |
| `image` | `/products/` + the photo's file name from step 1. |

4. Click **Commit changes**.

## Watch the commas

Each product block is wrapped in `{ }`, and blocks are separated by a comma, **except the last one**:

```json
  { ... },
  { ... },
  { ... }
]
```

A missing or extra comma stops the site from updating. If that happens, Vercel's deployment shows **Error**, and the live site keeps showing the last version that worked. Fix the comma and commit again.

## Editing or removing a product

- **Change a price or name:** edit that block in `products.json` and commit.
- **Remove a product:** delete its whole `{ ... }` block (and the comma before it if it was the last one), then commit.
