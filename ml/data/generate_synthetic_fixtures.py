"""Generate tiny, clearly-labeled synthetic fixtures for offline tests and Demo Mode.

NEVER represents real H&M data. Every customer ID starts with `SYN-` and every
product thumbnail is an original geometric garment illustration (MIT-licensed).
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from PIL import Image, ImageDraw

CATEGORIES = [
    "T-shirt",
    "Trousers",
    "Dress",
    "Sweater",
    "Jacket",
    "Skirt",
    "Shirt",
    "Hoodie",
    "Blazer",
    "Shorts",
    "Coat",
    "Jeans",
]

DEPARTMENTS = {
    "T-shirt": "Jersey",
    "Trousers": "Trouser",
    "Dress": "Dress",
    "Sweater": "Knitwear",
    "Jacket": "Outerwear",
    "Skirt": "Skirt",
    "Shirt": "Blouse & Shirt",
    "Hoodie": "Jersey",
    "Blazer": "Tailoring",
    "Shorts": "Trouser",
    "Coat": "Outerwear",
    "Jeans": "Denim",
}

COLOR_PALETTES = [
    ("Obsidian", (34, 38, 46)),
    ("Ivory", (232, 226, 214)),
    ("Terracotta", (186, 92, 68)),
    ("Sage", (102, 134, 112)),
    ("Navy", (42, 64, 108)),
    ("Sand", (196, 174, 138)),
    ("Burgundy", (128, 44, 60)),
    ("Slate", (110, 126, 146)),
    ("Mustard", (206, 162, 64)),
    ("Rose", (196, 126, 134)),
]

BASE_PRICES = {
    "T-shirt": 0.022,
    "Trousers": 0.048,
    "Dress": 0.056,
    "Sweater": 0.044,
    "Jacket": 0.072,
    "Skirt": 0.038,
    "Shirt": 0.040,
    "Hoodie": 0.046,
    "Blazer": 0.078,
    "Shorts": 0.030,
    "Coat": 0.095,
    "Jeans": 0.052,
}


def draw_garment_image(category: str, color_rgb: tuple[int, int, int], size: int = 96) -> Image.Image:
    """Render a crisp, original geometric garment illustration onto a warm studio card."""
    bg = (245, 242, 236)
    img = Image.new("RGB", (size, size), bg)
    draw = ImageDraw.Draw(img)

    # Subtle studio pedestal / shadow
    s = size / 96.0
    shadow = (228, 223, 214)
    draw.ellipse([22 * s, 80 * s, 74 * s, 88 * s], fill=shadow)

    r, g, b = color_rgb
    dark = (max(0, r - 35), max(0, g - 35), max(0, b - 35))
    light = (min(255, r + 35), min(255, g + 35), min(255, b + 35))

    def pts(coords: list[tuple[float, float]]) -> list[tuple[float, float]]:
        return [(x * s, y * s) for x, y in coords]

    if category == "T-shirt":
        draw.polygon(pts([(30, 22), (40, 18), (56, 18), (66, 22), (82, 34), (72, 46), (64, 40), (64, 78), (32, 78), (32, 40), (24, 46), (14, 34)]), fill=color_rgb, outline=dark)
        draw.arc(pts([(39, 13), (57, 26)]), start=0, end=180, fill=dark, width=max(1, int(2 * s)))
    elif category == "Shirt":
        draw.polygon(pts([(32, 20), (48, 16), (64, 20), (80, 44), (70, 50), (63, 38), (63, 80), (33, 80), (33, 38), (26, 50), (16, 44)]), fill=color_rgb, outline=dark)
        draw.polygon(pts([(40, 18), (48, 28), (56, 18)]), fill=light, outline=dark)
        for y in (34, 46, 58, 70):
            draw.ellipse([46.5 * s, (y - 1.5) * s, 49.5 * s, (y + 1.5) * s], fill=light)
    elif category == "Sweater":
        draw.rounded_rectangle(pts([(26, 22), (70, 76)]), radius=6 * s, fill=color_rgb, outline=dark)
        draw.polygon(pts([(28, 24), (14, 62), (24, 66), (34, 38)]), fill=color_rgb, outline=dark)
        draw.polygon(pts([(68, 24), (82, 62), (72, 66), (62, 38)]), fill=color_rgb, outline=dark)
        draw.rectangle(pts([(28, 70), (68, 76)]), fill=dark)
        draw.line(pts([(34, 46), (62, 46)]), fill=light, width=max(1, int(3 * s)))
        draw.line(pts([(34, 56), (62, 56)]), fill=light, width=max(1, int(2 * s)))
    elif category == "Hoodie":
        draw.polygon(pts([(30, 26), (48, 10), (66, 26), (82, 66), (70, 70), (66, 42), (66, 78), (30, 78), (30, 42), (26, 70), (14, 66)]), fill=color_rgb, outline=dark)
        draw.polygon(pts([(38, 16), (48, 26), (58, 16)]), fill=dark)
        draw.rectangle(pts([(38, 56), (58, 68)]), fill=light, outline=dark)
        draw.line(pts([(44, 28), (44, 44)]), fill=light, width=max(1, int(1.5 * s)))
        draw.line(pts([(52, 28), (52, 44)]), fill=light, width=max(1, int(1.5 * s)))
    elif category == "Jacket":
        draw.polygon(pts([(28, 18), (68, 18), (82, 64), (72, 68), (66, 38), (66, 76), (30, 76), (30, 38), (24, 68), (14, 64)]), fill=color_rgb, outline=dark)
        draw.line(pts([(48, 20), (48, 76)]), fill=light, width=max(1, int(2.5 * s)))
        draw.rectangle(pts([(35, 52), (43, 62)]), fill=dark)
        draw.rectangle(pts([(53, 52), (61, 62)]), fill=dark)
    elif category == "Blazer":
        draw.polygon(pts([(30, 18), (66, 18), (80, 66), (69, 68), (64, 38), (64, 80), (32, 80), (32, 38), (27, 68), (16, 66)]), fill=color_rgb, outline=dark)
        draw.polygon(pts([(36, 18), (48, 46), (41, 18)]), fill=dark)
        draw.polygon(pts([(60, 18), (48, 46), (55, 18)]), fill=dark)
        draw.polygon(pts([(43, 18), (48, 38), (53, 18)]), fill=bg)
    elif category == "Coat":
        draw.polygon(pts([(30, 14), (66, 14), (80, 64), (70, 66), (65, 36), (68, 86), (28, 86), (31, 36), (26, 66), (16, 64)]), fill=color_rgb, outline=dark)
        draw.line(pts([(48, 16), (48, 86)]), fill=dark, width=max(1, int(2 * s)))
        draw.rectangle(pts([(30, 48), (66, 53)]), fill=dark)
        for y in (32, 42, 62):
            draw.ellipse([41 * s, (y - 1.5) * s, 44 * s, (y + 1.5) * s], fill=light)
            draw.ellipse([52 * s, (y - 1.5) * s, 55 * s, (y + 1.5) * s], fill=light)
    elif category == "Dress":
        draw.polygon(pts([(36, 14), (60, 14), (58, 38), (76, 82), (20, 82), (38, 38)]), fill=color_rgb, outline=dark)
        draw.line(pts([(38, 38), (58, 38)]), fill=light, width=max(1, int(2.5 * s)))
        draw.ellipse([40 * s, 8 * s, 56 * s, 20 * s], fill=bg)
    elif category == "Skirt":
        draw.rectangle(pts([(34, 24), (62, 31)]), fill=dark)
        draw.polygon(pts([(34, 31), (62, 31), (76, 78), (20, 78)]), fill=color_rgb, outline=dark)
        for x in (34, 48, 62):
            draw.line(pts([(x, 32), (x + (x - 48) * 0.65, 76)]), fill=dark, width=max(1, int(1.5 * s)))
    elif category == "Trousers":
        draw.rectangle(pts([(32, 16), (64, 23)]), fill=dark)
        draw.polygon(pts([(32, 23), (64, 23), (68, 84), (53, 84), (48, 44), (43, 84), (28, 84)]), fill=color_rgb, outline=dark)
        draw.line(pts([(48, 23), (48, 44)]), fill=dark, width=max(1, int(1.5 * s)))
    elif category == "Jeans":
        draw.rectangle(pts([(32, 18), (64, 25)]), fill=dark)
        draw.polygon(pts([(32, 25), (64, 25), (67, 84), (52, 84), (48, 46), (44, 84), (29, 84)]), fill=color_rgb, outline=light)
        draw.line(pts([(48, 25), (48, 46)]), fill=light, width=max(1, int(1.5 * s)))
        draw.rectangle(pts([(35, 30), (43, 36)]), outline=light, width=max(1, int(1.5 * s)))
        draw.rectangle(pts([(53, 30), (61, 36)]), outline=light, width=max(1, int(1.5 * s)))
    elif category == "Shorts":
        draw.rectangle(pts([(28, 28), (68, 35)]), fill=dark)
        draw.polygon(pts([(28, 35), (68, 35), (72, 68), (52, 68), (48, 50), (44, 68), (24, 68)]), fill=color_rgb, outline=dark)
        draw.line(pts([(48, 35), (48, 50)]), fill=dark, width=max(1, int(1.5 * s)))

    return img


def generate_fixtures(
    out_dir: Path | str = "tests/fixtures",
    n_customers: int = 800,
    n_product_codes: int = 60,
    seed: int = 42,
    save_images: bool = True,
) -> dict[str, int]:
    """Create reproducible synthetic articles, customers, transactions, and PNG images."""
    rng = np.random.default_rng(seed)
    out = Path(out_dir)
    img_dir = out / "synthetic_images"
    out.mkdir(parents=True, exist_ok=True)
    if save_images:
        img_dir.mkdir(parents=True, exist_ok=True)

    # 1. Articles: 60 product_codes x 2 color variants = 120 articles across 12 categories
    articles_rows = []
    article_id = 100001
    for p_idx in range(n_product_codes):
        cat = CATEGORIES[p_idx % len(CATEGORIES)]
        dept = DEPARTMENTS[cat]
        p_code = f"P{1000 + p_idx:04d}"
        chosen_colors = rng.choice(len(COLOR_PALETTES), size=2, replace=False)
        for _v_idx, c_idx in enumerate(chosen_colors):
            color_name, rgb = COLOR_PALETTES[int(c_idx)]
            aid = f"{article_id:06d}"
            article_id += 1
            articles_rows.append(
                {
                    "article_id": aid,
                    "product_code": p_code,
                    "prod_name": f"Demo {color_name} {cat} #{p_idx + 1}",
                    "product_group_name": cat,
                    "department_name": dept,
                    "colour_group_name": color_name,
                    "base_price": round(float(BASE_PRICES[cat] * rng.uniform(0.85, 1.25)), 4),
                    "image_relpath": f"synthetic_images/{aid}.png",
                    "color_r": rgb[0],
                    "color_g": rgb[1],
                    "color_b": rgb[2],
                    "is_synthetic": True,
                }
            )
            if save_images:
                img = draw_garment_image(cat, rgb, size=64)
                img.save(img_dir / f"{aid}.png", format="PNG", optimize=True)

    articles_df = pd.DataFrame(articles_rows)
    articles_df.to_csv(out / "synthetic_articles.csv", index=False)

    # 2. Customers with latent engagement & category affinities
    club_choices = ["ACTIVE", "PRE-CREATE", "LEFT CLUB"]
    news_choices = ["Regularly", "NONE", "Monthly"]
    cust_rows = []
    cust_activity = {}
    cust_cat_prefs = {}
    cust_channel = {}
    cust_end_risk = {}

    for i in range(n_customers):
        cid = f"SYN-{1000 + i:05d}"
        age = int(np.clip(rng.normal(33, 12), 18, 72))
        engagement = float(np.clip(rng.gamma(2.0, 0.45), 0.12, 3.0))
        churn_tendency = float(rng.beta(2.2, 2.5))
        # Subtle noisy correlation with club/news (simulating end-of-dataset signal)
        p_active = np.clip(0.85 - 0.35 * churn_tendency, 0.25, 0.95)
        club = str(rng.choice(club_choices, p=[p_active, (1 - p_active) * 0.7, (1 - p_active) * 0.3]))
        news_probs = np.array([0.42 * p_active + 0.10, 0.48 - 0.30 * p_active, 0.12 + 0.20 * (1.0 - p_active)])
        news_probs = np.clip(news_probs, 0.02, None)
        news_probs /= news_probs.sum()
        news = str(rng.choice(news_choices, p=news_probs))
        online_pref = float(np.clip(rng.beta(3.0, 1.8), 0.15, 0.98))

        # Each customer favors 2-3 categories so visual recommendations have real signal
        fav_cats = rng.choice(len(CATEGORIES), size=int(rng.integers(2, 4)), replace=False)
        cust_cat_prefs[cid] = set(CATEGORIES[int(k)] for k in fav_cats)
        cust_activity[cid] = engagement
        cust_channel[cid] = online_pref
        cust_end_risk[cid] = churn_tendency

        cust_rows.append(
            {
                "customer_id": cid,
                "age": age,
                "club_member_status": club,
                "fashion_news_frequency": news,
                "is_synthetic": True,
            }
        )

    customers_df = pd.DataFrame(cust_rows)
    customers_df.to_csv(out / "synthetic_customers.csv", index=False)

    # 3. Transactions spanning 2018-09-20 to 2020-09-22 (matching H&M date range)
    start_ts = pd.Timestamp("2018-09-20")
    end_ts = pd.Timestamp("2020-09-22")
    total_days = (end_ts - start_ts).days  # 733 days

    # Popularity weights (head items sell more frequently)
    pop_weights = np.array([1.0 / ((i + 2) ** 0.75) for i in range(len(articles_df))])
    pop_weights /= pop_weights.sum()
    cat_to_indices = {
        cat: articles_df.index[articles_df["product_group_name"] == cat].to_numpy()
        for cat in CATEGORIES
    }
    article_ids = articles_df["article_id"].to_numpy()
    article_prices = articles_df["base_price"].to_numpy()

    tx_rows = []
    # Precompute a mild early-2020 COVID dip (Feb-May 2020)
    covid_start = (pd.Timestamp("2020-02-15") - start_ts).days
    covid_end = (pd.Timestamp("2020-05-15") - start_ts).days

    for c in cust_rows:
        cid = c["customer_id"]
        eng = cust_activity[cid]
        risk = cust_end_risk[cid]
        # Decide a random lifecycle: start day, possible pause/churn drift
        join_day = int(rng.integers(0, int(total_days * 0.55)))
        # Higher churn tendency -> earlier fadeout probability
        stop_prob = 0.25 + 0.55 * risk
        if rng.random() < stop_prob:
            # Soft stop anywhere in the second half (or even before test)
            effective_end = int(rng.integers(join_day + 90, total_days + 40))
            effective_end = min(effective_end, total_days)
        else:
            effective_end = total_days

        # Latent churn tendency drives both purchase cadence AND gradual slowdown
        mean_gap = float(np.clip(18.0 + 48.0 * risk + 24.0 / (eng + 0.35), 10.0, 95.0))
        day = join_day + int(rng.exponential(mean_gap * 0.45))
        while day <= effective_end:
            # Slight COVID slowdown in early 2020
            if covid_start <= day <= covid_end and rng.random() < 0.22:
                day += int(max(10, rng.exponential(mean_gap)))
                continue

            t_str = (start_ts + pd.Timedelta(days=day)).strftime("%Y-%m-%d")
            n_items = int(rng.choice([1, 1, 2, 2, 3]) if risk < 0.45 else rng.choice([1, 1, 1, 2]))
            channel = 2 if rng.random() < cust_channel[cid] else 1
            for _ in range(n_items):
                if rng.random() < 0.65:
                    fav_cat = str(rng.choice(list(cust_cat_prefs[cid])))
                    idx = int(rng.choice(cat_to_indices[fav_cat]))
                else:
                    idx = int(rng.choice(len(articles_df), p=pop_weights))
                price = round(float(article_prices[idx] * rng.uniform(0.92, 1.08)), 4)
                tx_rows.append(
                    {
                        "t_dat": t_str,
                        "customer_id": cid,
                        "article_id": article_ids[idx],
                        "price": price,
                        "sales_channel_id": channel,
                    }
                )
            # Customers heading toward effective_end gradually slow down
            progress = (day - join_day) / max(1.0, float(effective_end - join_day))
            slowdown = 1.0 + (1.25 * risk * progress if stop_prob > 0.52 else 0.15 * progress)
            step = rng.exponential(mean_gap * slowdown)
            day += int(max(3, min(step, 180)))

    tx_df = pd.DataFrame(tx_rows).sort_values(["t_dat", "customer_id"]).reset_index(drop=True)
    tx_df.to_csv(out / "synthetic_transactions.csv", index=False)

    return {
        "articles": len(articles_df),
        "product_codes": int(articles_df["product_code"].nunique()),
        "customers": len(customers_df),
        "transactions": len(tx_df),
        "images": len(articles_df) if save_images else 0,
    }


if __name__ == "__main__":
    stats = generate_fixtures()
    print(f"Generated synthetic fixtures: {stats}")
